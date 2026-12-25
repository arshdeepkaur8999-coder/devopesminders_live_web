import { performance } from "node:perf_hooks";

const MAX_INPUT_LENGTH = 1200;
const MAX_BODY_BYTES = 8192;
const MODES = new Set(["knowledge", "summary", "triage"]);

const KNOWLEDGE = [
  {
    title: "Custom AI development and knowledge assistants",
    path: "/ai-development",
    keywords: "rag retrieval chatbot question answer knowledge assistant documents llm openai langchain embeddings search generative ai artificial intelligence model",
    text: "DevOps Minders builds custom AI applications, knowledge assistants and retrieval-augmented generation (RAG) systems around business data. These solutions can help teams find relevant information from their own documents and workflows.",
  },
  {
    title: "Voice AI and intelligent agents",
    path: "/ai-agents",
    keywords: "voice phone call calls conversational speech agent agents customer support inbound outbound booking assistant",
    text: "DevOps Minders develops conversational assistants and intelligent agents to support customers, streamline work and integrate actions into business workflows.",
  },
  {
    title: "Workflow automation",
    path: "/ai-solutions",
    keywords: "workflow integration automation automate repetitive operations tasks systems n8n zapier webhook process crm",
    text: "DevOps Minders connects business tools and automates repetitive processes, integrating AI and other software into existing business systems.",
  },
  {
    title: "Cloud and DevOps",
    path: "/services",
    keywords: "cloud aws azure gcp google kubernetes docker terraform ansible infrastructure migration devops pipeline cicd deployment scalable",
    text: "DevOps Minders helps businesses migrate to AWS, Azure or Google Cloud and deliver software with CI/CD, Kubernetes and Infrastructure as Code.",
  },
  {
    title: "Software engineering",
    path: "/services",
    keywords: "software web website application api backend frontend python django fastapi engineering database custom development",
    text: "DevOps Minders provides custom websites, web applications, APIs and backend services designed to scale with business needs.",
  },
  {
    title: "Security and reliability",
    path: "/services",
    keywords: "security devsecops monitoring observability reliability uptime infrastructure support incident",
    text: "DevOps Minders supports secure software and cloud infrastructure through DevSecOps, observability, monitoring and ongoing technical support.",
  },
  {
    title: "Practical IT training",
    path: "/contact",
    keywords: "training course learning students internship teaching skills practical ai cloud automation software",
    text: "DevOps Minders offers practical IT training in AI, software development, cloud computing and automation. Contact the team to discuss training requirements.",
  },
];

const STOPWORDS = new Set("a an the and or but for to of with from in on at by is are was were be been being do does did can could would should will shall have has had i you we they our your their my me us them it its this that these those what which who where when why how about please need needs want looking help team business businesses company provide provides offer offers build builds make create develop development solution solutions service services system systems project projects support work working".split(" "));

function terms(text) {
  return (text.toLowerCase().normalize("NFKC").match(/[a-z0-9]+/g) ?? [])
    .filter((word) => word.length > 1 && !STOPWORDS.has(word))
    .map((word) => word.length > 4 && word.endsWith("s") ? word.slice(0, -1) : word);
}

function rankKnowledge(input) {
  const query = [...new Set(terms(input))];
  const docs = KNOWLEDGE.map((doc) => ({ ...doc, tokens: new Set(terms(doc.title + " " + doc.keywords + " " + doc.text)) }));
  const ranked = docs.map((doc) => {
    const hits = query.filter((word) => doc.tokens.has(word));
    const weight = hits.reduce((score, word) => score + Math.log(1 + docs.length / docs.filter((d) => d.tokens.has(word)).length), 0);
    return { doc, hits, weight };
  }).filter((result) => result.hits.length > 0).sort((a, b) => b.weight - a.weight);
  const matches = ranked.slice(0, 2);
  if (!matches.length) {
    return {
      title: "No relevant company information found",
      output: "Try asking about AI agents, RAG, automation, cloud migration, software development or training. This demo only searches the sample company knowledge base.",
      details: [{ label: "Matched sources", value: "0" }],
      sources: [],
    };
  }
  return {
    title: matches[0].doc.title,
    output: matches[0].doc.text,
    details: [
      { label: "Matched sources", value: String(matches.length) },
      { label: "Matched search terms", value: matches[0].hits.join(", ") },
    ],
    sources: matches.map(({ doc }) => ({ title: doc.title, path: doc.path, excerpt: doc.text })),
  };
}

function summarize(input) {
  const sentences = [...new Intl.Segmenter("en", { granularity: "sentence" }).segment(input)]
    .map((item) => item.segment.trim()).filter(Boolean);
  const allTerms = terms(input);
  const frequencies = new Map();
  for (const word of allTerms) frequencies.set(word, (frequencies.get(word) || 0) + 1);
  const ranked = sentences.map((sentence, index) => {
    const words = terms(sentence);
    const weight = words.reduce((sum, word) => sum + (frequencies.get(word) || 0), 0) / Math.sqrt(Math.max(words.length, 1));
    return { sentence, index, weight };
  }).sort((a, b) => b.weight - a.weight || a.index - b.index);
  const selected = ranked.slice(0, 2).sort((a, b) => a.index - b.index);
  const output = selected.map((item) => item.sentence).join(" ");
  const countWords = (text) => text.trim().split(/\s+/).filter(Boolean).length;
  return {
    title: "Key information extracted",
    output,
    details: [
      { label: "Sentences selected", value: selected.length + " of " + sentences.length },
      { label: "Words", value: countWords(input) + " input → " + countWords(output) + " output" },
    ],
    sources: [],
  };
}

const CATEGORIES = [
  { title: "Voice AI & agents", path: "/ai-agents", patterns: [/\bvoice\s+ai\b/i, /\bvoice\s+agent(s)?\b/i, /\b(?:inbound|outbound)\s+call(s)?\b/i, /\bphone\s+assistant\b/i, /\bcall\s+center\b/i, /\b(?:speech|telephony)\b/i] },
  { title: "AI development & knowledge assistants", path: "/ai-development", patterns: [/\brag\b/i, /\bknowledge\s+(?:base|assistant)\b/i, /\b(?:llm|chatbot|embeddings|generative ai|machine learning|openai|langchain)\b/i, /\bdocument\s+(?:search|retrieval|processing)\b/i] },
  { title: "Workflow automation", path: "/ai-solutions", patterns: [/\b(?:n8n|zapier|webhook|automation|automate|workflow)\b/i, /\brepetitive\s+tasks\b/i, /\b(?:crm|integration)\b/i] },
  { title: "Cloud & DevOps", path: "/services", patterns: [/\b(?:aws|azure|gcp|kubernetes|docker|terraform|devops|cloud|migration)\b/i, /\bci\s*\/\s*cd\b/i, /\bdeployment\s+pipeline\b/i] },
  { title: "Software engineering", path: "/services", patterns: [/\b(?:website|frontend|backend|django|fastapi|react|api|software|database)\b/i, /\bweb\s+app(?:lication)?\b/i] },
  { title: "Security & reliability", path: "/services", patterns: [/\b(?:devsecops|security|observability|monitoring|uptime)\b/i, /\bincident\s+response\b/i] },
];

const TECH = [
  ["OpenAI", /\bopenai\b/i], ["LangChain", /\blangchain\b/i], ["Python", /\bpython\b/i],
  ["Django", /\bdjango\b/i], ["FastAPI", /\bfastapi\b/i], ["React", /\breact\b/i],
  ["AWS", /\baws\b/i], ["Azure", /\bazure\b/i], ["Google Cloud", /\b(?:gcp|google cloud)\b/i],
  ["Docker", /\bdocker\b/i], ["Kubernetes", /\bkubernetes\b/i], ["Terraform", /\bterraform\b/i],
  ["n8n", /\bn8n\b/i], ["PostgreSQL", /\b(?:postgres|postgresql)\b/i], ["Vapi", /\bvapi\b/i], ["Retell", /\bretell\b/i],
];

function triage(input) {
  const ranked = CATEGORIES.map((category) => ({
    ...category,
    hits: category.patterns.flatMap((pattern) => {
      const match = input.match(pattern);
      return match ? [match[0].toLowerCase()] : [];
    }),
  })).filter((category) => category.hits.length).sort((a, b) => b.hits.length - a.hits.length);
  const best = ranked[0];
  const tech = TECH.filter(([, pattern]) => pattern.test(input)).map(([label]) => label);
  const timeline = input.match(/\b(?:(?:\d{1,3}|one|two|three|four|five|six)\s*(?:[-–]\s*\d{1,3}\s*)?(?:business\s+)?(?:days?|weeks?|months?)|asap|urgent|next\s+(?:week|month))\b/i)?.[0];
  return {
    title: best ? "Suggested service: " + best.title : "General project inquiry",
    output: best
      ? "This sample routes the inquiry to a service area using the detected project keywords. A specialist would confirm the actual scope."
      : "No specific service keywords matched. The project can be routed to the general consultation team for discovery.",
    details: [
      { label: "Suggested service", value: best?.title || "General consultation" },
      { label: "Other possible services", value: ranked.slice(1, 3).map((item) => item.title).join(", ") || "None detected" },
      { label: "Technologies mentioned", value: tech.join(", ") || "Not specified" },
      { label: "Timeline mentioned", value: timeline || "Not specified" },
      { label: "Routing signals", value: best?.hits.join(", ") || "No matching keywords" },
    ],
    sources: best ? [{ title: best.title, path: best.path }] : [{ title: "Discuss your project", path: "/contact" }],
  };
}

export function runDemo(mode, input) {
  const start = performance.now();
  const result = mode === "knowledge" ? rankKnowledge(input) : mode === "summary" ? summarize(input) : triage(input);
  const technique = {
    knowledge: "Keyword-weighted retrieval",
    summary: "Extractive NLP summarization",
    triage: "Rule-based classification & extraction",
  }[mode];
  return { mode, technique, ...result, processingMs: Math.max(0, Number((performance.now() - start).toFixed(2))) };
}

class RequestError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

function sendJson(res, status, data) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  return res.end(JSON.stringify(data));
}

async function readJson(req) {
  const length = Number(req.headers?.["content-length"]);
  if (Number.isFinite(length) && length > MAX_BODY_BYTES) throw new RequestError(413, "Request is too large.");
  let raw = req.body;
  if (raw && typeof raw === "object" && !Buffer.isBuffer(raw)) return raw;
  if (raw === undefined) {
    raw = await new Promise((resolve, reject) => {
      const chunks = [];
      let bytes = 0;
      req.on("data", (chunk) => {
        const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        bytes += buffer.length;
        if (bytes <= MAX_BODY_BYTES) chunks.push(buffer);
      });
      req.on("end", () => bytes > MAX_BODY_BYTES
        ? reject(new RequestError(413, "Request is too large."))
        : resolve(Buffer.concat(chunks)));
      req.on("error", () => reject(new RequestError(400, "Could not read request.")));
      req.on("aborted", () => reject(new RequestError(400, "Request was interrupted.")));
    });
  }
  if (typeof raw !== "string" && !Buffer.isBuffer(raw)) throw new RequestError(400, "A JSON body is required.");
  if (Buffer.byteLength(raw) > MAX_BODY_BYTES) throw new RequestError(413, "Request is too large.");
  try { return JSON.parse(raw.toString()); }
  catch { throw new RequestError(400, "Invalid JSON body."); }
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return sendJson(res, 405, { success: false, message: "Use POST." });
  }
  const contentType = String(req.headers?.["content-type"] || "").toLowerCase().split(";")[0].trim();
  if (contentType !== "application/json") {
    return sendJson(res, 415, { success: false, message: "Use application/json." });
  }
  try {
    const body = await readJson(req);
    if (!body || typeof body !== "object" || Array.isArray(body)
        || Object.keys(body).some((key) => key !== "mode" && key !== "input")
        || !MODES.has(body.mode) || typeof body.input !== "string") {
      throw new RequestError(400, "Provide a supported mode and input text.");
    }
    const input = body.input.trim();
    if (!input || input.length > MAX_INPUT_LENGTH) throw new RequestError(400, "Enter 1–1200 characters.");
    return sendJson(res, 200, { success: true, result: runDemo(body.mode, input) });
  } catch (error) {
    if (error instanceof RequestError) return sendJson(res, error.status, { success: false, message: error.message });
    return sendJson(res, 500, { success: false, message: "Demo unavailable. Please try again." });
  }
}
