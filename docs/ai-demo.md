# Interactive AI demo

The homepage contains an interactive demo backed by `POST /api/ai-demo`.
It is available in local Vite development and as a Vercel Node function.
No OpenAI key, external provider, storage, network API, or additional npm dependency is required.

## Modes

- `knowledge`: keyword-weighted retrieval over a small, curated company knowledge base (a retrieval building block of RAG, not an LLM-generated answer).
- `summary`: extractive text summarization; selects up to two relevant source sentences in original order.
- `triage`: rule-based classification and extraction of service, mentioned technologies and timeline.

Request format: `{"mode":"knowledge","input":"Can you build a RAG assistant?"}`.
Maximum text length: 1,200 characters. Only POST with JSON is accepted. Requests are not logged by the handler or sent to a third-party AI provider. The deployment platform may have its own request logging; use only non-sensitive sample text.

Responses include the mode, technique, output, structured details, related links, and measured server processing time. The frontend also measures the request round trip. Neither timing is a production LLM quality or latency benchmark.

## Test

```sh
npm run test:ai-demo
npm run dev
```

Then open the homepage and select **Try AI demo**. The website's contact API is unchanged.

To offer a production generative AI demo later, use a server-side model integration with appropriate abuse protection, rate limits, data controls and spending limits. Do not expose a provider API key in the browser.
