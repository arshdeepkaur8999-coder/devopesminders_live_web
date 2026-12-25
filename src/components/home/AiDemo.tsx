import { useState } from "react";
import { Link } from "react-router-dom";
import { BrainCircuit, FileText, Workflow, ArrowRight } from "lucide-react";
import "../../styles/ai-demo.css";

type DemoMode = "knowledge" | "summary" | "triage";
type DemoResult = {
  mode: DemoMode;
  technique: string;
  title: string;
  output: string;
  details: { label: string; value: string }[];
  sources: { title: string; path: string; excerpt?: string }[];
  processingMs: number;
};

const scenarios = {
  knowledge: {
    label: "Knowledge assistant", icon: BrainCircuit,
    description: "Ask a question about our services. The API searches a small company knowledge base and returns the most relevant information and source links.",
    inputLabel: "Your question",
    example: "Can you build a RAG assistant that searches our business documents?",
    action: "Search knowledge",
  },
  summary: {
    label: "Text summarization", icon: FileText,
    description: "Turn a business note into a short, extractive summary. The API selects key sentences from the original text.",
    inputLabel: "Business note",
    example: "Our customer support team receives repeated questions about orders and delivery. Agents spend hours searching the same documentation. An automated knowledge assistant could retrieve relevant answers from company policies. The development team will test the assistant with sample queries before deployment. We will monitor customer feedback and improve the workflow.",
    action: "Summarize text",
  },
  triage: {
    label: "Intelligent routing", icon: Workflow,
    description: "Turn a project inquiry into structured information. The API identifies service needs, technologies, timeline and routing signals.",
    inputLabel: "Sample project inquiry",
    example: "We need a voice AI agent for inbound calls using Vapi and Python. It should qualify customer queries and connect to our CRM. We want a prototype in 4 weeks.",
    action: "Analyze inquiry",
  },
};

const modes: DemoMode[] = ["knowledge", "summary", "triage"];
const limit = 1200;
const allowedPaths = new Set(["/ai-development", "/ai-agents", "/ai-solutions", "/services", "/contact"]);

export default function AiDemo() {
  const [mode, setMode] = useState<DemoMode>("knowledge");
  const [input, setInput] = useState(scenarios.knowledge.example);
  const [result, setResult] = useState<DemoResult | null>(null);
  const [elapsed, setElapsed] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const scenario = scenarios[mode];

  function clearResult() {
    setResult(null);
    setElapsed(null);
    setError("");
  }

  function selectMode(next: DemoMode) {
    if (next === mode) return;
    setMode(next);
    setInput(scenarios[next].example);
    clearResult();
  }

  async function run() {
    if (busy || !input.trim() || input.trim().length > limit) return;
    setBusy(true);
    clearResult();
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 12000);
    const start = performance.now();
    try {
      const response = await fetch("/api/ai-demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, input: input.trim() }),
        signal: controller.signal,
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || data?.success !== true || data?.result?.mode !== mode
          || typeof data.result.output !== "string" || !Array.isArray(data.result.details)
          || !Array.isArray(data.result.sources) || !Number.isFinite(data.result.processingMs)) {
        throw new Error("The demo couldn't process that request. Please try again.");
      }
      setResult(data.result as DemoResult);
      setElapsed(Math.round(performance.now() - start));
    } catch (err) {
      setError(err instanceof Error && err.name === "AbortError"
        ? "The request timed out. Please try again."
        : "The demo is temporarily unavailable. Please try again.");
    } finally {
      window.clearTimeout(timeout);
      setBusy(false);
    }
  }

  return (
    <section className="dm-section dm-demo" id="ai-demo" aria-labelledby="dm-demo-heading">
      <div className="dm-shell">
        <div className="dm-section-heading">
          <div><p className="dm-eyebrow">Interactive AI lab</p><h2 id="dm-demo-heading">Try AI in action.</h2></div>
          <p>Experience three practical AI workflows. Change the sample input and see the results from our demo API.</p>
        </div>
        <div className="dm-demo-card">
          <div className="dm-demo-modes" role="group" aria-label="Choose a demo">
            {modes.map((name) => {
              const item = scenarios[name];
              const Icon = item.icon;
              return <button type="button" className="dm-demo-mode" aria-pressed={mode === name}
                key={name} onClick={() => selectMode(name)} disabled={busy}>
                <Icon size={20} aria-hidden="true" /><span>{item.label}</span>
              </button>;
            })}
          </div>
          <div className="dm-demo-grid">
            <div className="dm-demo-input">
              <h3>{scenario.label}</h3>
              <p className="dm-demo-description">{scenario.description}</p>
              <form onSubmit={(event) => { event.preventDefault(); void run(); }}>
                <div className="dm-demo-label-row">
                  <label htmlFor="dm-demo-input">{scenario.inputLabel}</label>
                  <button className="dm-demo-reset" type="button" disabled={busy}
                    onClick={() => { setInput(scenario.example); clearResult(); }}>Use sample</button>
                </div>
                <textarea id="dm-demo-input" value={input} maxLength={limit} rows={6} disabled={busy}
                  onChange={(event) => { setInput(event.target.value); clearResult(); }}
                  aria-describedby="dm-demo-privacy" />
                <div className="dm-demo-meta">
                  <span id="dm-demo-privacy">Use sample or non-sensitive text only.</span><span>{input.length}/{limit}</span>
                </div>
                <button type="submit" className="dm-button dm-button-primary dm-demo-run"
                  disabled={busy || !input.trim()}>{busy ? "Processing…" : scenario.action} <ArrowRight size={18} aria-hidden="true" /></button>
              </form>
              <p className="dm-demo-note">This demonstration uses retrieval, extractive NLP and rule-based routing. It does not call a generative language model or send text to a third-party AI provider.</p>
            </div>
            <div className="dm-demo-output" aria-live="polite" aria-busy={busy}>
              <div className="dm-demo-output-header"><h3>Demo output</h3><span>API response</span></div>
              {busy ? <div className="dm-demo-empty"><span className="dm-demo-spinner" aria-hidden="true" /><p>Processing your input…</p></div>
                : error ? <div className="dm-demo-empty dm-demo-error" role="alert">{error}</div>
                : result ? (
                  <div className="dm-demo-results">
                    <p className="dm-demo-technique">{result.technique}</p>
                    <h4>{result.title}</h4><p className="dm-demo-answer">{result.output}</p>
                    <dl className="dm-demo-details">
                      {result.details.map((detail) => <div key={detail.label}><dt>{detail.label}</dt><dd>{detail.value}</dd></div>)}
                    </dl>
                    {result.sources.length > 0 && (
                      <div className="dm-demo-sources"><h4>Related sources</h4>
                        {result.sources.filter((source) => allowedPaths.has(source.path)).map((source, index) => (
                          <Link key={source.title + index} to={source.path}>{source.title} <ArrowRight size={15} aria-hidden="true" /></Link>
                        ))}
                      </div>
                    )}
                    <div className="dm-demo-timing">
                      <div><span>Server processing</span><strong>{result.processingMs.toFixed(2)} ms</strong></div>
                      {elapsed !== null && <div><span>Request round trip</span><strong>{elapsed} ms</strong></div>}
                    </div>
                    <p className="dm-demo-timing-note">Measured for this request only. Not a production AI benchmark.</p>
                  </div>
                ) : <div className="dm-demo-empty"><BrainCircuit size={38} aria-hidden="true" /><h4>Ready when you are</h4><p>Run a sample to view the API output and actual response time.</p></div>}
            </div>
          </div>
        </div>
        <div className="dm-demo-cta">
          <p>Want an AI solution connected to your own data and business systems?</p>
          <Link to="/contact" className="dm-text-link">Discuss your use case <ArrowRight size={17} aria-hidden="true" /></Link>
        </div>
      </div>
    </section>
  );
}
