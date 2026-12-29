import test from "node:test";
import assert from "node:assert/strict";
import { makeHandler } from "../api/voice-agent.js";

const ENV = {
  VOICE_AGENT_ENABLED: "true",
  OPENAI_API_KEY: "example-test-key",
  UPSTASH_REDIS_REST_URL: "https://redis.example.test",
  UPSTASH_REDIS_REST_TOKEN: "redis-test-token",
  QSTASH_TOKEN: "qstash-test-token",
  VOICE_AGENT_CALLBACK_URL: "https://www.example.test/api/voice-agent",
  VOICE_AGENT_SIGNING_SECRET: "test-secret-with-at-least-thirty-two-characters",
};
const SDP = "v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\nm=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\n";
const ANSWER = "v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n";
const START = { action: "start", voice: "marin", sdp: SDP };
const TIMESTAMP = Date.parse("2026-12-25T12:00:00Z");
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });

async function request(handler, body, opts = {}) {
  const req = { method: "POST", headers: { "content-type": "application/json" }, body, ...opts };
  let resolve;
  const completion = new Promise((r) => { resolve = r; });
  const res = { statusCode: 200, headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(value) { resolve({ status: this.statusCode, headers: this.headers, body: JSON.parse(value) }); } };
  await handler(req, res);
  return completion;
}
function rig({ env = ENV, quota = 1, scheduled = true, providerStatus = 201 } = {}) {
  const calls = [];
  const fetcher = async (url, init) => {
    calls.push({ url, init });
    if (url.startsWith("https://redis.example.test")) return json({ result: quota });
    if (url === "https://api.openai.com/v1/realtime/calls") return new Response(providerStatus === 201 ? ANSWER : "", { status: providerStatus, headers: { location: "/v1/realtime/calls/rtc_test_123" } });
    if (url.startsWith("https://qstash.upstash.io/v2/publish/")) return scheduled ? json({ messageId: "msg_test" }) : json({ error: "unavailable" }, 503);
    if (url.endsWith("/hangup")) return new Response(null, { status: 200 });
    throw new Error("Unexpected request");
  };
  return { handler: makeHandler({ env, fetcher, now: () => TIMESTAMP }), calls };
}

test("defaults disabled without configuration and reports no secrets", async () => {
  const { handler, calls } = rig({ env: {} });
  const get = await request(handler, undefined, { method: "GET" });
  assert.deepEqual(get.body, { available: false, sessionSeconds: 105 });
  assert.equal((await request(handler, START)).status, 503);
  assert.deepEqual(calls, []);
});
test("configured status is available but does not issue external requests", async () => {
  const { handler, calls } = rig();
  assert.equal((await request(handler, undefined, { method: "GET" })).body.available, true);
  assert.equal(calls.length, 0);
});
test("voice start validates all client inputs and request method/content type", async () => {
  const { handler, calls } = rig();
  for (const value of [{ ...START, voice: "invalid" }, { ...START, sdp: "invalid" }, { ...START, instructions: "override" }, { action: "other" }, "malformed", []]) {
    assert.equal((await request(handler, value)).status, 400);
  }
  assert.equal((await request(handler, START, { method: "DELETE" })).status, 405);
  assert.equal((await request(handler, START, { headers: { "content-type": "text/plain" } })).status, 415);
  assert.equal((await request(handler, START, { headers: { "content-type": "application/json", "content-length": "70000" } })).status, 413);
  assert.equal(calls.length, 0);
});
test("starts a real Realtime call only after quota check and schedules provider hangup", async () => {
  const { handler, calls } = rig();
  const result = await request(handler, { ...START, voice: "cedar" });
  assert.equal(result.status, 200);
  assert.equal(result.body.sdp, ANSWER);
  assert.equal(result.body.sessionSeconds, 105);
  assert.equal(result.body.callId, "rtc_test_123");
  assert.match(result.body.endToken, /^[a-f0-9]{64}$/);
  assert.equal(calls.length, 3);
  const quota = JSON.parse(calls[0].init.body);
  assert.equal(quota[0], "EVAL");
  assert.equal(quota[3], "{dm-voice}:daily:2026-12-25");
  assert.deepEqual(quota.slice(-2), ["20", "3"]);
  assert.equal(calls[1].init.body.get("sdp"), SDP);
  const session = JSON.parse(calls[1].init.body.get("session"));
  assert.equal(session.model, "gpt-realtime-2.1-mini");
  assert.equal(session.audio.output.voice, "cedar");
  assert.deepEqual(session.output_modalities, ["audio"]);
  assert.match(session.instructions, /DevOpsMinders/);
  assert.match(session.instructions, /remember relevant context from earlier turns/);
  assert.match(session.instructions, /20 and 55 spoken words/);
  assert.equal(session.audio.input.turn_detection.interrupt_response, true);
  assert.equal(session.audio.input.turn_detection.create_response, true);
  assert.equal(session.audio.input.turn_detection.silence_duration_ms, 550);
  assert.equal(calls[2].init.headers["Upstash-Not-Before"], String(Math.floor(TIMESTAMP / 1000) + 120));
  const scheduled = JSON.parse(calls[2].init.body);
  assert.equal(scheduled.action, "expire");
  assert.equal(scheduled.callId, result.body.callId);
  assert.notEqual(scheduled.token, result.body.endToken);
  assert.ok(!JSON.stringify(result.body).includes(ENV.OPENAI_API_KEY));
  assert.equal(result.headers["Cache-Control"], "no-store");
  const end = await request(handler, { action: "end", callId: result.body.callId, token: result.body.endToken });
  assert.equal(end.status, 200);
  assert.match(calls[3].url, /rtc_test_123\/hangup$/);
  assert.equal((await request(handler, { ...scheduled, token: result.body.endToken })).status, 403);
  assert.equal((await request(handler, scheduled)).status, 200);
});
test("quota denial and unavailable quota backend stop before paid provider", async () => {
  for (const [quota, status] of [[0, 429], [null, 503]]) {
    const { handler, calls } = rig({ quota });
    assert.equal((await request(handler, START)).status, status);
    assert.equal(calls.length, 1);
  }
});
test("failed expiry scheduling hangs up and withholds the SDP", async () => {
  const { handler, calls } = rig({ scheduled: false });
  const response = await request(handler, START);
  assert.equal(response.status, 503);
  assert.equal(response.body.sdp, undefined);
  assert.equal(calls.length, 4);
  assert.match(calls[3].url, /\/hangup$/);
});
test("provider failure is generic and no SDP or expiry job is returned", async () => {
  const { handler, calls } = rig({ providerStatus: 401 });
  const response = await request(handler, START);
  assert.equal(response.status, 502);
  assert.equal(response.body.sdp, undefined);
  assert.equal(calls.length, 2);
});
test("cleanup with scoped token stays available after start switch is disabled", async () => {
  const { handler, calls } = rig();
  const start = await request(handler, START);
  const disabled = rig({ env: { ...ENV, VOICE_AGENT_ENABLED: "false" } });
  assert.equal((await request(disabled.handler, START)).status, 503);
  assert.equal((await request(disabled.handler, { action: "end", callId: start.body.callId, token: start.body.endToken })).status, 200);
  assert.equal(disabled.calls.length, 1);
  assert.equal((await request(disabled.handler, { action: "end", callId: "another-call", token: start.body.endToken })).status, 403);
  assert.equal((await request(disabled.handler, JSON.parse(calls[2].init.body))).status, 200);
});

