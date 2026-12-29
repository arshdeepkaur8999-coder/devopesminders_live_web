import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Mic, MicOff, PhoneOff, Volume2, MessageCircle, ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import "../../styles/voice-agent.css";

const VOICES = [
  { id: "marin", name: "Marin", description: "Warm & natural" },
  { id: "cedar", name: "Cedar", description: "Clear & confident" },
  { id: "alloy", name: "Alloy", description: "Balanced & friendly" },
] as const;
type Voice = typeof VOICES[number]["id"];
type Phase = "idle" | "connecting" | "listening" | "thinking" | "responding";
type Turn = { id: string; role: "user" | "assistant"; text: string };
type Session = {
  peer: RTCPeerConnection;
  channel: RTCDataChannel;
  abort: AbortController;
  stream?: MediaStream;
  callId?: string;
  endToken?: string;
  timeout?: number;
  interval?: number;
  closed: boolean;
};
const ENDPOINT = "/api/voice-agent";
const EXAMPLES = [
  "What is DevOpsMinders?",
  "How can AI agents improve my business?",
  "Can you develop a RAG chatbot for my company?",
  "What cloud and DevOps services do you offer?",
];

function endRemote(callId?: string, token?: string) {
  if (callId && token) void fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "end", callId, token }),
    keepalive: true,
  }).catch(() => { /* The server also schedules an independent expiry. */ });
}
function dispose(session: Session, audio: HTMLAudioElement | null) {
  if (session.closed) return;
  session.closed = true;
  window.clearTimeout(session.timeout);
  window.clearInterval(session.interval);
  session.abort.abort();
  session.stream?.getTracks().forEach((track) => track.stop());
  session.channel.onclose = null;
  session.channel.onerror = null;
  session.channel.close();
  session.peer.onconnectionstatechange = null;
  session.peer.ontrack = null;
  session.peer.close();
  if (audio) {
    audio.pause();
    audio.srcObject = null;
  }
  endRemote(session.callId, session.endToken);
}

export default function VoiceAgent() {
  const [available, setAvailable] = useState<boolean | null>(null);
  const [availabilityCheck, setAvailabilityCheck] = useState(0);
  const [supported, setSupported] = useState(true);
  const [voice, setVoice] = useState<Voice>("marin");
  const [phase, setPhase] = useState<Phase>("idle");
  const [notice, setNotice] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [question, setQuestion] = useState("");
  const [hasMic, setHasMic] = useState(false);
  const [muted, setMuted] = useState(false);
  const [remaining, setRemaining] = useState(0);
  const [playbackBlocked, setPlaybackBlocked] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);
  const sessionRef = useRef<Session | null>(null);
  const transcriptRef = useRef<HTMLDivElement>(null);
  const active = phase !== "idle";
  const connected = active && phase !== "connecting";
  const busy = phase === "thinking" || phase === "responding";
  const ready = available === true && supported;
  const canMic = typeof window !== "undefined" && window.isSecureContext && Boolean(navigator.mediaDevices?.getUserMedia);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => { if (!controller.signal.aborted) setSupported(typeof RTCPeerConnection !== "undefined"); });
    const timeout = window.setTimeout(() => {
      if (!controller.signal.aborted) {
        controller.abort();
        setAvailable(false);
      }
    }, 10000);
    void fetch(ENDPOINT, { signal: controller.signal, cache: "no-store" })
      .then((res) => res.ok ? res.json() : Promise.reject())
      .then((data) => { if (!controller.signal.aborted) setAvailable(data.available === true); })
      .catch(() => { if (!controller.signal.aborted) setAvailable(false); })
      .finally(() => window.clearTimeout(timeout));
    return () => { window.clearTimeout(timeout); controller.abort(); };
  }, [availabilityCheck]);
  useEffect(() => {
    function leave() {
      const current = sessionRef.current;
      if (current) dispose(current, audioRef.current);
      sessionRef.current = null;
    }
    window.addEventListener("pagehide", leave);
    return () => {
      window.removeEventListener("pagehide", leave);
      leave();
    };
  }, []);
  useEffect(() => {
    const el = transcriptRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [turns]);

  function addTurn(id: string, role: Turn["role"], content: string, append = false) {
    if (!content) return;
    setTurns((current) => {
      const existing = current.find((turn) => turn.id === id);
      if (!existing) return [...current, { id, role, text: content.slice(0, 2000) }].slice(-16);
      return current.map((turn) => turn.id === id ? { ...turn, text: (append ? turn.text + content : content).slice(0, 2000) } : turn);
    });
  }
  function stop(message = "Call ended. You can start a new conversation.") {
    const current = sessionRef.current;
    sessionRef.current = null;
    if (current) dispose(current, audioRef.current);
    setPhase("idle");
    setRemaining(0);
    setHasMic(false);
    setMuted(false);
    setPlaybackBlocked(false);
    setNotice(message);
  }

  async function start(useMic: boolean) {
    if (!ready || sessionRef.current) return;
    setNotice("");
    setTurns([]);
    setQuestion("");
    setRemaining(0);
    setPhase("connecting");
    setHasMic(useMic);
    setMuted(false);
    setPlaybackBlocked(false);

    let session: Session | undefined;
    try {
      const peer = new RTCPeerConnection();
      const channel = peer.createDataChannel("oai-events");
      const current: Session = { peer, channel, abort: new AbortController(), closed: false };
      session = current;
      sessionRef.current = current;
      const isCurrent = () => sessionRef.current === current && !current.closed;
      current.timeout = window.setTimeout(() => {
        if (isCurrent()) stop("Connection timed out. Please try again.");
      }, 42000);
      peer.ontrack = (event) => {
        if (!isCurrent() || !audioRef.current) return;
        const audio = audioRef.current;
        audio.srcObject = event.streams[0] ?? new MediaStream([event.track]);
        void audio.play().catch(() => { if (isCurrent()) setPlaybackBlocked(true); });
      };
      peer.onconnectionstatechange = () => {
        if (isCurrent() && peer.connectionState === "failed") stop("Connection lost. Please start a new call.");
      };
      channel.onclose = () => { if (isCurrent()) stop("Voice connection ended. Start a new call to continue."); };
      channel.onerror = () => { if (isCurrent()) stop("The voice connection encountered a problem. Please try again."); };
      channel.onopen = () => {
        if (!isCurrent()) return;
        window.clearTimeout(current.timeout);
        current.stream?.getAudioTracks().forEach((track) => { track.enabled = true; });
        setPhase("listening");
      };
      // Audio is streamed by WebRTC: a completed response may still be playing.
      let outputPlaying = false;
      channel.onmessage = (event) => {
        if (!isCurrent()) return;
        let data: { type?: string; item_id?: string; transcript?: string; delta?: string };
        try { data = JSON.parse(event.data); } catch { return; }
        const id = data.item_id || "assistant-current";
        switch (data.type) {
          case "input_audio_buffer.speech_started":
            outputPlaying = false;
            setPhase("listening");
            break;
          case "output_audio_buffer.started":
            outputPlaying = true;
            setPhase("responding");
            break;
          case "output_audio_buffer.stopped":
          case "output_audio_buffer.cleared":
            outputPlaying = false;
            setPhase("listening");
            break;
          case "input_audio_buffer.speech_stopped":
          case "response.created":
            setPhase("thinking");
            break;
          case "conversation.item.input_audio_transcription.completed":
            if (typeof data.transcript === "string") addTurn(id, "user", data.transcript);
            break;
          case "response.output_audio_transcript.delta":
            setPhase("responding");
            if (typeof data.delta === "string") addTurn(id, "assistant", data.delta, true);
            break;
          case "response.output_audio_transcript.done":
            if (typeof data.transcript === "string") addTurn(id, "assistant", data.transcript);
            break;
          case "response.done":
            if (!outputPlaying) setPhase("listening");
            break;
          case "error":
            setNotice("The AI could not process that turn. Please try another question or restart the call.");
            setPhase("listening");
            break;
        }
      };
      if (useMic) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
        if (!isCurrent()) { stream.getTracks().forEach((track) => track.stop()); return; }
        current.stream = stream;
        for (const track of stream.getAudioTracks()) {
          track.enabled = false;
          peer.addTrack(track, stream);
        }
      } else {
        peer.addTransceiver("audio", { direction: "recvonly" });
      }
      if (!isCurrent()) return;
      const offer = await peer.createOffer();
      await peer.setLocalDescription(offer);
      if (!isCurrent()) return;
      const res = await fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "start", voice, sdp: peer.localDescription?.sdp ?? offer.sdp }),
        signal: current.abort.signal,
      });
      const data = await res.json();
      if (!res.ok || !data.success || typeof data.sdp !== "string") {
        throw new Error(typeof data.message === "string" ? data.message : "Unable to start the voice session.");
      }
      if (!isCurrent()) { endRemote(data.callId, data.endToken); return; }
      current.callId = data.callId;
      current.endToken = data.endToken;
      const seconds = typeof data.sessionSeconds === "number" ? Math.min(105, Math.max(1, data.sessionSeconds)) : 105;
      const deadline = Date.now() + seconds * 1000;
      setRemaining(seconds);
      current.interval = window.setInterval(() => {
        if (!isCurrent()) return;
        const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
        setRemaining(left);
        if (left === 0) stop("Your demo session has ended. Contact us to discuss a custom voice agent.");
      }, 250);
      await peer.setRemoteDescription({ type: "answer", sdp: data.sdp });
    } catch (error) {
      if (session && sessionRef.current !== session) return;
      const microphoneDenied = error instanceof DOMException && ["NotAllowedError", "NotFoundError", "NotReadableError"].includes(error.name);
      stop(microphoneDenied ? "Microphone unavailable. Allow access or start with typing instead." :
        error instanceof Error && !(error instanceof DOMException) ? error.message : "Could not connect to the voice assistant. Please try again.");
    }
  }

  function toggleMute() {
    const current = sessionRef.current;
    if (!current?.stream) return;
    const next = !muted;
    current.stream.getAudioTracks().forEach((track) => { track.enabled = !next; });
    setMuted(next);
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const current = sessionRef.current;
    const value = question.trim();
    if (!connected || busy || !current || current.channel.readyState !== "open" || !value) return;
    try {
      const clientId = "typed-" + Date.now();
      current.channel.send(JSON.stringify({ type: "conversation.item.create", item: { type: "message", role: "user", content: [{ type: "input_text", text: value }] } }));
      current.channel.send(JSON.stringify({ type: "response.create" }));
      addTurn(clientId, "user", value);
      setQuestion("");
      setPhase("thinking");
      setNotice("");
    } catch { stop("The connection closed. Please start a new call."); }
  }

  // Never substitute prerecorded Q&A or browser synthesis for a live model.
  const stateLabel = !supported ? "Browser not supported" : available === null ? "Checking availability" :
    available === false ? "Voice service not yet available" : phase === "connecting" ? "Connecting…" :
      phase === "thinking" ? "Thinking…" : phase === "responding" ? "Speaking…" :
        connected ? (hasMic && !muted ? "Listening…" : "Ready for your question") : "Ready to talk";

  return (
    <section className="dm-voice" id="voice-agent" aria-labelledby="voice-agent-title">
      <div className="dm-shell">
        <div className="dm-voice-heading">
          <div>
            <p className="dm-eyebrow">Experience our technology</p>
            <h2 id="voice-agent-title">Meet your AI voice assistant.</h2>
            <p>Ask about DevOpsMinders, explore our services, or tell us about your project. Hear an AI-generated answer in a natural voice, in real time.</p>
          </div>
          <div className="dm-voice-heading-links">
            <Link className="dm-voice-contact" to="/contact">Discuss a custom solution <ArrowUpRight size={17} aria-hidden="true" /></Link>
          </div>
        </div>
        <div className="dm-voice-grid">
          <div className="dm-voice-controls">
            <div className="dm-voice-status" role="status"><span className={connected ? "dm-voice-dot dm-voice-dot-live" : "dm-voice-dot"} />{stateLabel}{connected && <span className="dm-voice-time">{Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, "0")}</span>}</div>
            <div className={"dm-voice-orb" + (connected && !muted ? " dm-voice-orb-live" : "")}>
              <div className="dm-voice-orb-inner">{phase === "responding" ? <Volume2 size={42} aria-hidden="true" /> : muted ? <MicOff size={42} aria-hidden="true" /> : <Mic size={42} aria-hidden="true" />}</div>
            </div>
            <div className="dm-voice-control-title">{active ? "Your conversation" : "Choose an AI voice"}</div>
            <div className="dm-voice-choices" role="group" aria-label="Assistant voice">
              {VOICES.map((item) => <button type="button" className="dm-voice-choice" key={item.id} aria-pressed={voice === item.id} disabled={active} onClick={() => setVoice(item.id)}><strong>{item.name}</strong><span>{item.description}</span></button>)}
            </div>
            <p className="dm-voice-help">Voice selection applies to the next call. Each demo lasts up to 1 minute 45 seconds.</p>
            {available === false && supported && !active && <button type="button" className="dm-voice-secondary dm-voice-play" onClick={() => { setAvailable(null); setNotice(""); setAvailabilityCheck((value) => value + 1); }}>Check live service again</button>}
            {ready && !canMic && !active && <p className="dm-voice-help">Microphone access is unavailable in this browser. Start with typing to hear a generated answer.</p>}
            {!active ? (
              <div className="dm-voice-actions">
                <button type="button" className="dm-voice-primary" disabled={!ready || !canMic} onClick={() => void start(true)}><Mic size={18} aria-hidden="true" /> Start voice call</button>
                <button type="button" className="dm-voice-secondary" disabled={!ready} onClick={() => void start(false)}><MessageCircle size={18} aria-hidden="true" /> Start with typing</button>
              </div>
            ) : (
              <div className="dm-voice-actions">
                {hasMic && <button type="button" className="dm-voice-secondary" disabled={!connected} aria-pressed={muted} onClick={toggleMute}>{muted ? <MicOff size={18} aria-hidden="true" /> : <Mic size={18} aria-hidden="true" />}{muted ? "Unmute" : "Mute"}</button>}
                <button type="button" className="dm-voice-primary" onClick={() => stop()}><PhoneOff size={18} aria-hidden="true" />{connected ? "End call" : "Cancel"}</button>
              </div>
            )}
            {playbackBlocked && <button type="button" className="dm-voice-secondary dm-voice-play" onClick={() => { void audioRef.current?.play().then(() => setPlaybackBlocked(false)).catch(() => setNotice("Please check your audio settings.")); }}><Volume2 size={18} aria-hidden="true" /> Enable sound</button>}
            <audio ref={audioRef} autoPlay playsInline />
            <p className="dm-voice-privacy">AI-generated voice. Audio and text are processed by OpenAI during the call. Please do not share confidential or personal information.</p>
          </div>
          <div className="dm-voice-conversation">
            <div className="dm-voice-conversation-head"><MessageCircle size={21} aria-hidden="true" /><h3>Live conversation</h3></div>
            <div className="dm-voice-transcript" ref={transcriptRef} role="log" aria-label="Conversation transcript" aria-live="polite">
              {turns.length ? turns.map((turn) => <div className={"dm-voice-turn dm-voice-turn-" + turn.role} key={turn.id}><span>{turn.role === "user" ? "You" : "DevOpsMinders AI"}</span><p>{turn.text}</p></div>) : (
                <div className="dm-voice-examples"><p>{connected ? "Ask a question to begin." : "Try asking the assistant:"}</p>
                  {EXAMPLES.map((example) => <button key={example} type="button" disabled={!connected || busy} onClick={() => setQuestion(example)}>{example}<ArrowUpRight size={15} aria-hidden="true" /></button>)}
                </div>
              )}
            </div>
            <div className="dm-voice-feedback" role="status">{notice || (!supported ? "Please use a browser that supports WebRTC." : available === false ? "The live AI service is not connected. No audio will play until it is available. Contact our team or check again." : connected ? "Speak naturally or type a question below." : "Start a voice session to hear the assistant.")}</div>
            <form className="dm-voice-form" onSubmit={submit}>
              <input aria-label="Ask a question" placeholder="Ask about DevOpsMinders…" value={question} maxLength={300} disabled={!connected || busy} onChange={(event) => setQuestion(event.target.value)} />
              <button type="submit" disabled={!connected || busy || !question.trim()} aria-label="Send question">Ask <ArrowUpRight size={16} aria-hidden="true" /></button>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}

