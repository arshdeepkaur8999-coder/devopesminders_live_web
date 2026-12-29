# DevOpsMinders real-time voice agent

The homepage Voice Agent is a real, model-generated speech-to-speech conversation using OpenAI Realtime over WebRTC. It replaces the prior sample AI lab. There are three voice choices (Marin, Cedar and Alloy), microphone and typed-question modes, live generated transcripts, mute/end controls and a session countdown. The voice is selected before opening a call. No prerecorded or fixed Q&A answers are used by the generative Realtime mode. If the live service is not configured or the browser cannot use WebRTC, the homepage shows the live service's unavailable state and does not play a synthetic sample or substitute a prerecorded answer. The visitor can retry the availability check.

The company grounding instructions are maintained in `api/voice-agent.js`. Update these when public service information changes. Generative models can still make mistakes; verify accuracy with real calls before publication. This is a public, company-information demo only, not a system for confidential documents or business actions.

## Configure the site owner’s server environment

Use your existing authorized provider accounts. Create or reuse a dedicated OpenAI project with appropriate Realtime access and provider-level usage/rate limits, a Redis database with Upstash REST access, and a QStash service for independent scheduled session termination. The website does not require any browser-side API key. Configure the following on the Vercel project, not inside source files, chat, or `VITE_*` variables:

| Variable | Purpose |
| --- | --- |
| `VOICE_AGENT_ENABLED` | Set to `false` until deployment and provider setup are ready; then `true` to allow calls. |
| `OPENAI_API_KEY` | Dedicated server-only OpenAI project key. |
| `UPSTASH_REDIS_REST_URL` | HTTPS Redis REST URL. |
| `UPSTASH_REDIS_REST_TOKEN` | Redis REST token. |
| `QSTASH_TOKEN` | Server-only QStash publishing token. |
| `VOICE_AGENT_CALLBACK_URL` | Public HTTPS callback at the same deployment's `/api/voice-agent` route. For production: `https://www.devopsminders.com/api/voice-agent`. |
| `VOICE_AGENT_SIGNING_SECRET` | Random secret of 32+ characters, e.g. generated locally with `openssl rand -hex 32`. |
| `VOICE_AGENT_DAILY_LIMIT` | Global starts per UTC day. Default 20, capped at 100. |
| `VOICE_AGENT_CLIENT_HOURLY_LIMIT` | Starts per hashed client address per UTC hour. Default 3, capped at 15. |

The callback must be publicly reachable (including by QStash) and return successfully for signed expiry requests. Do not point preview deployments at production unless they use the same signing secret and configuration; use isolated preview resources and a public preview callback. Verify the Vercel plan supports the function timeout (45 seconds). Do not rotate credentials while calls are active; allow scheduled cleanup first.

The endpoint fails closed if the configuration or Redis quota service is missing. When a call is created, it schedules a signed server-side hangup at approximately 120 seconds before returning the SDP. The browser stops at 105 seconds, on manual end, or when it leaves the page. Scheduled delivery/retries and provider availability can affect termination timing; monitor provider usage and callback failures. Never treat a client-side timer or prompting as a security boundary. WebRTC data channel clients can send supported Realtime events, so use a dedicated project with no privileged tools or confidential data. Redis counts attempts (including failed starts) to avoid repeated expensive retries. IP-derived keys are HMAC-hashed and expire.

## Verify before publishing

- Run `npm ci`, `npm run build`, and `npm run test:voice-agent`.
- The test script mocks Redis, OpenAI and QStash; it checks validation, quotas, model/voice configuration, signed cleanup, failure handling and disabled operation without incurring provider charges.
- Deploy an isolated preview, set the environment variables, and verify `GET /api/voice-agent` reports availability. This only checks configuration presence, not provider health.
- Start a microphone call, grant browser permission, and ask “What is DevOpsMinders?” Verify that sound, transcript, and company answer are generated; ask an unrelated question and a service follow-up. Try a different voice in a new session, typed mode, microphone denial, mute, end, and mobile Safari/Chrome.
- Confirm that the scheduled expiry job actually reaches the callback and that the upstream call ends even if the browser disconnects. Inspect server-side errors and provider usage; check the per-client and global limits.
- After successful preview testing, enable the feature in production. No provider credentials or live testing are included in this change.

## Local preview

`npm run dev` serves the endpoint via the Vite dev middleware. Without local provider settings the UI is visible but calls are unavailable; localhost cannot receive public delayed callbacks. For live call testing, use an isolated accessible deployment and valid provider settings (never commit a secret).

 
## Previous browser voice demonstration (retained for development only)

The previous offline voice demonstration is no longer presented on the homepage or selectable as a fallback. Its development-only controller and existing tests remain in the source tree for regression history. The live agent uses only dynamically generated Realtime audio when an authorized server-side model connection is configured and available. There is no offline simulated conversation presented as the model. The preview must be verified using actual live audio and microphone input before any production rollout.
