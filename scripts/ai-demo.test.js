import { createServer } from "node:http";
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import handler, { runDemo } from "../api/ai-demo.js";

let server;
let url;

before(async () => {
  server = createServer(handler);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  url = "http://127.0.0.1:" + server.address().port + "/api/ai-demo";
});

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
});

async function post(body, headers = { "Content-Type": "application/json" }) {
  const response = await fetch(url, { method: "POST", headers, body: typeof body === "string" ? body : JSON.stringify(body) });
  return { status: response.status, headers: response.headers, data: await response.json() };
}

test("knowledge retrieval returns a relevant source and measured processing time", async () => {
  const { status, headers, data } = await post({ mode: "knowledge", input: "Can you build a RAG assistant that searches our business documents?" });
  assert.equal(status, 200);
  assert.equal(headers.get("cache-control"), "no-store");
  assert.equal(data.success, true);
  assert.equal(data.result.mode, "knowledge");
  assert.equal(data.result.sources[0].path, "/ai-development");
  assert.match(data.result.output, /retrieval-augmented generation/);
  assert.ok(Number.isFinite(data.result.processingMs));
  assert.ok(data.result.processingMs >= 0);
});

test("unknown knowledge questions are not hallucinated", async () => {
  const { data } = await post({ mode: "knowledge", input: "What is the capital of France?" });
  assert.equal(data.result.sources.length, 0);
  assert.match(data.result.title, /No relevant/);
});

test("a different service query changes the returned source", async () => {
  const { data } = await post({ mode: "knowledge", input: "We need a Kubernetes deployment and Terraform infrastructure migration." });
  assert.match(data.result.title, /Cloud and DevOps/);
  assert.equal(data.result.sources[0].path, "/services");
});

test("extractive summary selects original sentences and preserves ordering", async () => {
  const input = "A team needs faster responses. Customer support processes repeated questions. Customer support searches company policies. The engineering team tests a prototype.";
  const { data } = await post({ mode: "summary", input });
  assert.equal(data.result.mode, "summary");
  assert.equal(data.result.details[0].value, "2 of 4");
  const fragments = [...new Intl.Segmenter("en", { granularity: "sentence" }).segment(data.result.output)].map((item) => item.segment.trim());
  assert.equal(fragments.length, 2);
  for (const fragment of fragments) assert.ok(input.includes(fragment));
  assert.ok(input.indexOf(fragments[0]) < input.indexOf(fragments[1]));
});

test("summarization of a single sentence remains accurate", () => {
  const result = runDemo("summary", "Please configure the project.");
  assert.equal(result.output, "Please configure the project.");
  assert.equal(result.details[0].value, "1 of 1");
});

test("triage extracts service, technologies, and timeline", async () => {
  const { data } = await post({ mode: "triage", input: "We need a voice AI agent for inbound calls using Vapi and Python. It should qualify customer queries and connect to our CRM. We want a prototype in 4 weeks." });
  assert.equal(data.result.sources[0].path, "/ai-agents");
  assert.match(data.result.title, /Voice AI/);
  assert.equal(data.result.details.find((item) => item.label === "Technologies mentioned").value, "Python, Vapi");
  assert.equal(data.result.details.find((item) => item.label === "Timeline mentioned").value, "4 weeks");
});

test("triage does not invent missing information", () => {
  const result = runDemo("triage", "I would like to discuss an idea.");
  assert.equal(result.title, "General project inquiry");
  assert.equal(result.details.find((item) => item.label === "Technologies mentioned").value, "Not specified");
  assert.equal(result.details.find((item) => item.label === "Timeline mentioned").value, "Not specified");
});

test("rejects non-POST and advertises the allowed method", async () => {
  const response = await fetch(url);
  assert.equal(response.status, 405);
  assert.equal(response.headers.get("allow"), "POST");
});

test("rejects missing, blank, unknown or oversized input and unexpected keys", async () => {
  for (const body of [
    { mode: "invalid", input: "Test" },
    { mode: "knowledge" },
    { mode: "knowledge", input: "   " },
    { mode: "summary", input: "x".repeat(1201) },
    { mode: "triage", input: 42 },
    { mode: "knowledge", input: "RAG", extra: true },
    [],
    null,
  ]) {
    const response = await post(body);
    assert.equal(response.status, 400, JSON.stringify(body).slice(0, 80));
    assert.equal(response.data.success, false);
  }
});

test("rejects malformed JSON and mismatched content type", async () => {
  assert.equal((await post("{broken")).status, 400);
  assert.equal((await post("hello", { "Content-Type": "text/plain" })).status, 415);
});

test("rejects large request bodies", async () => {
  const { status } = await post({ mode: "summary", input: "x".repeat(9000) });
  assert.equal(status, 413);
});

test("supports Vercel-style pre-parsed request bodies", async () => {
  const headers = {};
  let response;
  const req = { method: "POST", headers: { "content-type": "application/json" }, body: { mode: "knowledge", input: "What can you do with workflow automation?" } };
  const res = { statusCode: 0, setHeader: (name, value) => { headers[name] = value; }, end: (body) => { response = JSON.parse(body); } };
  await handler(req, res);
  assert.equal(res.statusCode, 200);
  assert.equal(response.result.sources[0].path, "/ai-solutions");
  assert.equal(headers["Cache-Control"], "no-store");
});
