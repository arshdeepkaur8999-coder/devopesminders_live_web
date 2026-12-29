import { answerCompanyQuestion } from "./browserVoiceKnowledge.js";

export function getBrowserVoiceCapabilities(scope = globalThis) {
  return {
    canListen: scope.isSecureContext !== false && Boolean(scope.SpeechRecognition || scope.webkitSpeechRecognition),
    canSpeak: Boolean(scope.speechSynthesis && scope.SpeechSynthesisUtterance),
  };
}

const DEFAULT_LIMIT = 105;
export function createBrowserVoiceSession({ scope = globalThis, onState, onTurn, onNotice, duration = DEFAULT_LIMIT }) {
  let active = false, phase = "idle", micEnabled = false, recognition = null, utterance = null;
  let interval = null, deadline = 0, language = "en-US", voiceURI = "", previousTopic = null, lastAnswer = "";
  let disposed = false, remaining = 0;
  const capabilities = getBrowserVoiceCapabilities(scope);
  const state = () => ({ active, phase, micEnabled, remaining, canReplay: Boolean(lastAnswer) });
  function publish() { if (!disposed) onState(state()); }
  function notice(message) { if (!disposed) onNotice(message); }
  function setPhase(value) { phase = value; publish(); }
  function stopRecognition() {
    const current = recognition;
    recognition = null;
    if (!current) return;
    current.onresult = current.onerror = current.onend = null;
    try { current.abort(); } catch { /* Already stopped. */ }
  }
  function cancelSpeech() {
    const current = utterance;
    utterance = null;
    if (!current) return;
    current.onend = current.onerror = null;
    try { scope.speechSynthesis.cancel(); } catch { /* Already stopped. */ }
  }
  function end(message = "Demo ended. Start a new conversation whenever you like.") {
    active = false;
    micEnabled = false;
    phase = "idle";
    remaining = 0;
    if (interval !== null) scope.clearInterval(interval);
    interval = null;
    stopRecognition();
    cancelSpeech();
    notice(message);
    publish();
  }
  function listen() {
    if (!active || !micEnabled || utterance || recognition) return;
    if (!capabilities.canListen) { micEnabled = false; setPhase("ready"); return; }
    notice("");
    const Recognition = scope.SpeechRecognition || scope.webkitSpeechRecognition;
    let current;
    try {
      current = new Recognition();
      recognition = current;
      current.lang = language;
      current.continuous = false;
      current.interimResults = false;
      current.maxAlternatives = 1;
      let transcript = "";
      current.onresult = (event) => {
        if (recognition !== current || !active) return;
        const parts = [];
        for (let i = event.resultIndex || 0; i < event.results.length; i++) {
          if (event.results[i].isFinal !== false && event.results[i][0]?.transcript) parts.push(event.results[i][0].transcript);
        }
        if (parts.length) transcript = (transcript + " " + parts.join(" ")).trim().slice(0, 300);
      };
      current.onerror = (event) => {
        if (recognition !== current || !active) return;
        stopRecognition();
        micEnabled = false;
        setPhase("ready");
        if (event.error === "not-allowed" || event.error === "service-not-allowed") notice("Microphone access is unavailable. Allow it and try again, or type your question.");
        else if (event.error === "no-speech") notice("No speech detected. Tap Speak to try again or type a question.");
        else notice("Speech recognition could not complete. Tap Speak to retry or type your question.");
      };
      current.onend = () => {
        if (recognition !== current || !active) return;
        recognition = null;
        if (transcript) submit(transcript);
        else {
          micEnabled = false;
          setPhase("ready");
          notice("No speech detected. Tap Speak to try again or type a question.");
        }
      };
      current.start();
      setPhase("listening");
    } catch {
      stopRecognition();
      micEnabled = false;
      setPhase("ready");
      notice("Microphone could not start. You can type a question instead.");
    }
  }
  function speak(text) {
    if (!active) return;
    stopRecognition();
    cancelSpeech();
    if (!capabilities.canSpeak) { micEnabled = false; setPhase("ready"); notice("Speech playback is not supported in this browser. You can read the answer."); return; }
    try {
      const current = new scope.SpeechSynthesisUtterance(text);
      utterance = current;
      const selected = scope.speechSynthesis.getVoices().find((voice) => voice.voiceURI === voiceURI);
      if (selected) { current.voice = selected; current.lang = selected.lang; }
      else current.lang = language;
      current.rate = 0.97;
      const finish = (failed = false) => {
        if (utterance !== current || !active) return;
        utterance = null;
        setPhase("ready");
        if (failed) { micEnabled = false; publish(); notice("Audio could not play. Select Replay answer or try another browser."); }
        else if (micEnabled) listen();
      };
      current.onend = () => finish();
      current.onerror = () => finish(true);
      setPhase("speaking");
      scope.speechSynthesis.speak(current);
    } catch {
      utterance = null;
      micEnabled = false;
      setPhase("ready");
      notice("Audio could not play. Select Replay answer or try another browser.");
    }
  }
  function submit(input) {
    if (!active || phase === "speaking") return false;
    const text = String(input ?? "").trim().slice(0, 300);
    if (!text) return false;
    stopRecognition();
    notice("");
    const result = answerCompanyQuestion(text, previousTopic);
    previousTopic = result.topic;
    lastAnswer = result.text;
    if (!disposed) {
      onTurn({ role: "user", text });
      onTurn({ role: "assistant", text: lastAnswer });
    }
    speak(lastAnswer);
    return true;
  }
  function start({ useMic = false, selectedVoice = "", locale = "en-US" } = {}) {
    if (disposed || active) return false;
    active = true;
    phase = "ready";
    micEnabled = useMic && capabilities.canListen;
    previousTopic = null;
    lastAnswer = "";
    language = /^en(?:-|$)/i.test(locale) ? locale : "en-US";
    voiceURI = selectedVoice;
    remaining = duration;
    deadline = Date.now() + duration * 1000;
    notice("");
    publish();
    // A button press initiates both session and speech capability checks.
    if (capabilities.canSpeak) {
      try { scope.speechSynthesis.resume(); } catch { /* Playback can be retried via Replay. */ }
    }
    interval = scope.setInterval(() => {
      if (!active) return;
      remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      if (!remaining) end("Demo time is up. Start a new conversation or contact our team.");
      else publish();
    }, 250);
    if (micEnabled) listen();
    else if (useMic) notice("Speech recognition is unavailable in this browser. Type a question instead.");
    return true;
  }
  function toggleMic() {
    if (!active || !capabilities.canListen) return;
    micEnabled = !micEnabled;
    if (!micEnabled) { stopRecognition(); if (phase !== "speaking") setPhase("ready"); else publish(); }
    else { publish(); if (phase !== "speaking") listen(); }
  }
  function replay() {
    if (!active || !lastAnswer || phase === "speaking") return;
    notice("");
    speak(lastAnswer);
  }
  function dispose() {
    disposed = true;
    end("");
  }
  return { start, submit, toggleMic, replay, end, dispose };
}
