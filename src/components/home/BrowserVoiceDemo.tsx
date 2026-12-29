import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Mic, MicOff, PhoneOff, Volume2, MessageCircle, ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import { createBrowserVoiceSession, getBrowserVoiceCapabilities } from "./browserVoiceSession.js";
import type { BrowserVoiceSession, BrowserVoiceState, BrowserVoiceTurn } from "./browserVoiceSession.js";
import "../../styles/voice-agent.css";

const EXAMPLES = [
  "What is DevOpsMinders?",
  "Can you build a voice agent for my business?",
  "What cloud and DevOps services do you offer?",
  "Can you develop a RAG chatbot for my company?",
];
const INITIAL: BrowserVoiceState = { active: false, phase: "idle", micEnabled: false, remaining: 0, canReplay: false };

export default function BrowserVoiceDemo({ onUseRealtime }: { onUseRealtime?: () => void }) {
  const [capabilities, setCapabilities] = useState<{canListen: boolean; canSpeak: boolean; micBlockedByPolicy?: boolean} | null>(null);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoice, setSelectedVoice] = useState("demo-bright");
  const [rate, setRate] = useState(1.2);
  const [state, setState] = useState(INITIAL);
  const [notice, setNotice] = useState("");
  const [question, setQuestion] = useState("");
  const [turns, setTurns] = useState<Array<BrowserVoiceTurn & { id: number }>>([]);
  const controller = useRef<BrowserVoiceSession | null>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const serial = useRef(0);
  const sessionActive = state.active;
  const speaking = state.phase === "speaking";
  const requesting = state.phase === "requesting";
  const ready = capabilities !== null;
  const canListen = capabilities?.canListen === true;
  const canSpeak = capabilities?.canSpeak === true;

  useEffect(() => {
    let disposed = false;
    const refreshVoices = () => {
      if (disposed || !window.speechSynthesis) return;
      const list = window.speechSynthesis.getVoices().filter((voice) => /^en(?:-|$)/i.test(voice.lang));
      const unique = Array.from(new Map(list.map((voice) => [voice.voiceURI, voice])).values());
      unique.sort((a,b) => Number(b.lang === "en-IN") - Number(a.lang === "en-IN") || a.name.localeCompare(b.name));
      setVoices(unique);
    };
    void Promise.resolve().then(() => {
      if (disposed) return;
      setCapabilities(getBrowserVoiceCapabilities(window));
      refreshVoices();
    });
    window.speechSynthesis?.addEventListener("voiceschanged", refreshVoices);
    const close = () => { controller.current?.end("Demo ended."); };
    window.addEventListener("pagehide", close);
    return () => {
      disposed = true;
      window.speechSynthesis?.removeEventListener("voiceschanged", refreshVoices);
      window.removeEventListener("pagehide", close);
      controller.current?.dispose();
      controller.current = null;
    };
  }, []);
  useEffect(() => { if (scroll.current) scroll.current.scrollTop = scroll.current.scrollHeight; }, [turns]);

  function start(useMic: boolean): BrowserVoiceSession | null {
    if (!ready || state.active) return null;
    controller.current?.dispose();
    setTurns([]);
    setQuestion("");
    setNotice("");
    const session = createBrowserVoiceSession({
      scope: window,
      onState: setState,
      onNotice: setNotice,
      onTurn: (turn) => {
        const id = ++serial.current;
        setTurns((current) => [...current, { ...turn, id }].slice(-16));
      },
    });
    controller.current = session;
    const voice = voices.find((voice) => voice.voiceURI === selectedVoice);
    const locale = voice?.lang ?? (navigator.language.startsWith("en") ? navigator.language : "en-US");
    session.start({ useMic, selectedVoice, locale, rate });
    return session;
  }

  function ask(value: string) {
    if (speaking || !ready) return;
    const session = sessionActive ? controller.current : start(false);
    if (session?.submit(value)) setQuestion("");
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (question.trim()) ask(question);
  }
  const status = !ready ? "Checking speech support" : speaking ? "Speaking…" : requesting ? "Requesting microphone…" : state.phase === "listening" ? "Listening…" : sessionActive ? "Ready for your question" : canSpeak ? "Ready to talk" : "Text mode available";

  return (
    <section className="dm-voice" id="voice-agent" aria-labelledby="browser-voice-title">
      <div className="dm-shell">
        <div className="dm-voice-heading">
          <div>
            <p className="dm-eyebrow">Interactive voice demo</p>
            <h2 id="browser-voice-title">Talk to DevOpsMinders.</h2>
            <p>Speak a question about our company and services, and hear the answer in a voice from your device. Try our browser voice demo without creating an account.</p>
          </div>
          <div className="dm-voice-heading-links">
            {onUseRealtime && <button type="button" className="dm-voice-contact dm-voice-mode-switch" onClick={onUseRealtime}>Use live AI voice <ArrowUpRight size={17} aria-hidden="true" /></button>}
            <Link className="dm-voice-contact" to="/contact">Discuss a custom solution <ArrowUpRight size={17} aria-hidden="true" /></Link>
          </div>
        </div>
        <div className="dm-voice-grid">
          <div className="dm-voice-controls">
            <div className="dm-voice-status" role="status">
              <span className={sessionActive ? "dm-voice-dot dm-voice-dot-live" : "dm-voice-dot"} />
              {status}
              {sessionActive && <span className="dm-voice-time">{Math.floor(state.remaining / 60)}:{String(state.remaining % 60).padStart(2, "0")}</span>}
            </div>
            <div className={"dm-voice-orb" + (state.phase === "listening" || speaking ? " dm-voice-orb-live" : "")}>
              <div className="dm-voice-orb-inner">{speaking ? <Volume2 size={42} aria-hidden="true" /> : sessionActive && !state.micEnabled ? <MicOff size={42} aria-hidden="true" /> : <Mic size={42} aria-hidden="true" />}</div>
            </div>
            <label className="dm-voice-control-title dm-voice-label" htmlFor="dm-browser-voice">Choose a speaking voice</label>
            <select id="dm-browser-voice" className="dm-voice-select" value={selectedVoice} onChange={(event) => setSelectedVoice(event.target.value)} disabled={sessionActive || !canSpeak}>
              <option value="demo-bright">Demo voice 1 (synthetic)</option>
              <option value="demo-deep">Demo voice 2 (synthetic)</option>
              <option value="system-default">Device default voice</option>
              {voices.map((voice) => <option key={voice.voiceURI} value={voice.voiceURI}>{voice.name} ({voice.lang})</option>)}
            </select>
            <label className="dm-voice-control-title dm-voice-label" htmlFor="dm-browser-rate">Speaking speed</label>
            <select id="dm-browser-rate" className="dm-voice-select" value={rate} onChange={(event) => setRate(Number(event.target.value))} disabled={sessionActive || !canSpeak}>
              <option value={1}>Standard</option><option value={1.2}>Faster (recommended)</option><option value={1.35}>Quick</option>
            </select>
            <p className="dm-voice-help">Built-in voices are synthetic. A device voice may sound more natural, depending on your browser and installed voices.</p>
            {capabilities?.micBlockedByPolicy && <p className="dm-voice-help">This embedded view cannot use your microphone. <a href={window.location.href} target="_blank" rel="noreferrer">Open in a new tab</a> to try the voice demo.</p>}
            {!sessionActive ? <div className="dm-voice-actions">
              <button type="button" className="dm-voice-primary" disabled={!ready || !canListen} onClick={() => start(true)}><Mic size={18} aria-hidden="true" /> Start voice demo</button>
              <button type="button" className="dm-voice-secondary" disabled={!ready} onClick={() => start(false)}><MessageCircle size={18} aria-hidden="true" /> Start with typing</button>
            </div> : <>
              <div className="dm-voice-actions">
                {canListen && <button type="button" className="dm-voice-secondary" aria-pressed={state.micEnabled} onClick={() => controller.current?.toggleMic()}>{state.micEnabled ? <MicOff size={18} aria-hidden="true" /> : <Mic size={18} aria-hidden="true" />}{requesting ? "Cancel microphone" : state.micEnabled ? "Mute mic" : "Speak"}</button>}
                <button type="button" className="dm-voice-primary" onClick={() => controller.current?.end()}><PhoneOff size={18} aria-hidden="true" /> End demo</button>
              </div>
              <button type="button" className="dm-voice-secondary dm-voice-play" onClick={() => controller.current?.replay()} disabled={!canSpeak || !state.canReplay || speaking || requesting}><Volume2 size={18} aria-hidden="true" /> Replay answer</button>
            </>}
            <p className="dm-voice-privacy">Browser voice demo: company-guide answers use cached synthetic speech or your selected system voice, not a live generative model. Your browser may send microphone audio to its speech recognition service. Please do not share sensitive information.</p>
          </div>
          <div className="dm-voice-conversation">
            <div className="dm-voice-conversation-head"><MessageCircle size={21} aria-hidden="true" /><h3>Live conversation</h3></div>
            <div className="dm-voice-transcript" ref={scroll} role="log" aria-label="Conversation transcript" aria-live="polite">
              {turns.length ? turns.map((turn) => <div className={"dm-voice-turn dm-voice-turn-" + turn.role} key={turn.id}><span>{turn.role === "user" ? "You" : "DevOpsMinders voice demo"}</span><p>{turn.text}</p></div>) : <div className="dm-voice-examples">
                <p>{sessionActive ? "Say a question or choose an example:" : "Select a question to hear an answer:"}</p>
                {EXAMPLES.map((example) => <button key={example} type="button" disabled={!ready || speaking} onClick={() => ask(example)}>{example}<Volume2 size={15} aria-hidden="true" /></button>)}
              </div>}
            </div>
            <div className="dm-voice-feedback" role="status">{notice || (!ready ? "Checking your browser…" : !canSpeak ? "Voice playback is unavailable in this browser; text answers are still available." : capabilities?.micBlockedByPolicy ? "Microphone access is blocked in this embedded view. Open it in a new tab or type a question." : !canListen ? "Microphone recognition is unavailable. Type a question or select an example to hear the answer." : speaking ? "Playing your answer…" : requesting ? "Allow microphone access when prompted." : state.phase === "listening" ? "Listening to your question. You can also type below." : "Speak, type, or choose an example question.")}</div>
            <form className="dm-voice-form" onSubmit={submit}>
              <input aria-label="Ask a question" placeholder="Ask about DevOpsMinders…" value={question} maxLength={300} disabled={!ready || speaking} onChange={(event) => setQuestion(event.target.value)} />
              <button type="submit" disabled={!ready || speaking || !question.trim()} aria-label="Send question">Ask <ArrowUpRight size={16} aria-hidden="true" /></button>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}

