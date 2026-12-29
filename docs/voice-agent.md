# DevOpsMinders real-time voice agent

The homepage Voice Agent is a real, model-generated speech-to-speech conversation using OpenAI Realtime over WebRTC. It replaces the prior sample AI lab. There are three voice choices (Marin, Cedar and Alloy), microphone and typed-question modes, live generated transcripts, mute/end controls and a session countdown. The voice is selected before opening a call. No prerecorded or fixed Q&A answers are used by the generative Realtime mode. If the server is not configured or the browser cannot use WebRTC, the homepage automatically offers the separate browser voice demonstration described below.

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

 
## Browser voice-to-voice demonstration (no provider key required)

When Realtime is unavailable, visitors see a clearly labeled browser voice demo. It uses the Web Speech APIs for speech recognition and text-to-speech. Visitors may speak a question, type it, or select a sample question, and hear a spoken company-specific response. The answer engine is a bounded public-information knowledge guide with intent matching and basic follow-up context, not an LLM. It does not make any generative provider call or use a Google API key. Voice names and recognition support depend on the device/browser. Speech recognition may use the browser vendor's recognition service; don't provide private information. English recognition and responses are supported in this demo.

On a secure deployment, test microphone permission, recognized questions, audio playback, selected device voices, typed/question examples, mute, replay, and ending the demo. If microphone recognition is not supported or fails, type a question to hear a voice answer. If synthesis is unavailable, the transcript remains accessible. The assistant pauses recognition during playback, resumes listening after the response, and stops both on end or page departure.

`npm run test:browser-voice` exercises the company knowledge guide and recognition-to-answer-to-synthesis controller with mocked browser APIs. These checks do not prove physical microphone/audio playback compatibility on every device. A real browser microphone test is still required.

 
### Reliable built-in audio playback

The browser demo defaults to two built-in synthetic voice banks (Demo voice 1 and Demo voice 2). These are MP3 audio caches synthesized offline from the complete set of company-guide responses using FFmpeg's Flite filter. Each question selects the matching audio segment and displays the identical transcript; microphone recognition remains turn-based. This avoids the previous failure on browsers with no installed system speech voices. Device voices remain optional; if a device voice fails, the controller tries the built-in voice. No paid voice API is involved.

When updating the bounded knowledge guide, update the enumerated answer texts, regenerate `public/voice-demo/demo-bright.mp3`, `public/voice-demo/demo-deep.mp3` and the matching `browserVoiceAudio.js` clip index with `python scripts/build-browser-voice-audio.py` (requires Python and FFmpeg with libflite and libmp3lame), and retest response coverage. The cached voices are intentionally a limited demonstration, not on-demand synthesis for arbitrary text.

The private preview's two audio banks were tested in a real browser: media playback advanced for the company introduction and for a cloud-service question in the second voice. Physical microphone recognition on the site owner's device still needs confirmation.
