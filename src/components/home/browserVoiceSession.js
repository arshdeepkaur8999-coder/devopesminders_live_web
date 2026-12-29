import { answerCompanyQuestion } from "./browserVoiceKnowledge.js";
import { BUNDLED_VOICES } from "./browserVoiceAudio.js";

const DEFAULT_VOICE = "demo-bright";
const DEFAULT_PLAYBACK_RATE = 1.2;
function microphoneBlocked(scope) {
  try {
    const policy = scope.document?.permissionsPolicy || scope.document?.featurePolicy;
    return typeof policy?.allowsFeature === "function" && !policy.allowsFeature("microphone");
  } catch { return false; }
}
function microphoneError(error) {
  switch (error?.name) {
    case "NotAllowedError": case "PermissionDeniedError":
      return "Microphone access was denied. Check this site's microphone permission in your browser, then tap Speak again.";
    case "NotFoundError": case "DevicesNotFoundError":
      return "No microphone was found. Connect or select a microphone and tap Speak again.";
    case "NotReadableError": case "TrackStartError":
      return "The browser could not read your microphone. Check whether another app is using it and try again.";
    case "SecurityError":
      return "Microphone access is blocked by the browser or site security settings. You can type your question instead.";
    default:
      return "The microphone could not start. Check your device and browser permissions, or type your question.";
  }
}
const hasSystemSpeech = (scope) => Boolean(scope.speechSynthesis && scope.SpeechSynthesisUtterance);

export function getBrowserVoiceCapabilities(scope = globalThis) {
  const micBlockedByPolicy = microphoneBlocked(scope);
  return {
    canListen: !micBlockedByPolicy && scope.isSecureContext !== false && Boolean(scope.SpeechRecognition || scope.webkitSpeechRecognition),
    canSpeak: typeof scope.Audio === "function" || hasSystemSpeech(scope),
    ...(micBlockedByPolicy ? { micBlockedByPolicy: true } : {}),
  };
}

const DEFAULT_LIMIT = 105;
export function createBrowserVoiceSession({ scope = globalThis, onState, onTurn, onNotice, duration = DEFAULT_LIMIT }) {
  let active = false, phase = "idle", micEnabled = false, recognition = null, utterance = null, media = null;
  let interval = null, deadline = 0, language = "en-US", voiceURI = "", previousTopic = null, lastAnswer = "";
  let disposed = false, remaining = 0, playbackRate = DEFAULT_PLAYBACK_RATE;
  let micAttempt = 0, permissionPending = false;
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
    const playing = media;
    media = null;
    if (playing) {
      playing.onended = playing.onerror = playing.ontimeupdate = playing.onloadedmetadata = null;
      try { playing.pause(); playing.remove?.(); } catch { /* Already stopped. */ }
    }
    const current = utterance;
    utterance = null;
    if (!current) return;
    current.onend = current.onerror = null;
    try { scope.speechSynthesis.cancel(); } catch { /* Already stopped. */ }
  }
  function cancelMicRequest() { micAttempt++; permissionPending = false; }
  function requestMic() {
    if (!active || !micEnabled) return;
    const devices = scope.navigator?.mediaDevices;
    // Some recognition implementations request permission themselves.
    if (typeof devices?.getUserMedia !== "function") { listen(); return; }
    const attempt = ++micAttempt;
    permissionPending = true;
    if (!media && !utterance) setPhase("requesting");
    notice("Allow microphone access when your browser asks.");
    const fail = (error) => {
      if (attempt !== micAttempt || !active) return;
      permissionPending = false;
      micEnabled = false;
      if (!media && !utterance) setPhase("ready"); else publish();
      notice(microphoneError(error));
    };
    try {
      Promise.resolve(devices.getUserMedia({ audio: true, video: false })).then((stream) => {
        // Release the permission-check stream immediately; recognition manages its own input.
        for (const track of stream.getTracks()) track.stop();
        if (attempt !== micAttempt || !active || !micEnabled) return;
        permissionPending = false;
        notice("");
        listen();
      }).catch(fail);
    } catch (error) { fail(error); }
  }
  function end(message = "Demo ended. Start a new conversation whenever you like.") {
    active = false;
    micEnabled = false;
    phase = "idle";
    remaining = 0;
    if (interval !== null) scope.clearInterval(interval);
    interval = null;
    cancelMicRequest();
    stopRecognition();
    cancelSpeech();
    notice(message);
    publish();
  }
  function listen() {
    if (!active || !micEnabled || permissionPending || utterance || media || recognition) return;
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
        if (event.error === "not-allowed") notice("Microphone access is denied or blocked. Check this site's microphone permission and tap Speak again.");
        else if (event.error === "service-not-allowed") notice("The browser's speech recognition service is unavailable even if microphone access is allowed. Try a supported browser or type your question.");
        else if (event.error === "audio-capture") notice("No microphone audio could be captured. Check your selected input device and tap Speak again.");
        else if (event.error === "network") notice("The speech recognition service could not connect. Check your network or type a question.");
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
  function playBundled(text, requestedVoice) {
    if (!active || typeof scope.Audio !== "function") return false;
    const entry = BUNDLED_VOICES[requestedVoice] || BUNDLED_VOICES[DEFAULT_VOICE];
    const clip = entry?.clips?.[text];
    if (!clip) return false;
    try {
      const audio = new scope.Audio(entry.url);
      media = audio;
      audio.preload = "auto";
      audio.playbackRate = playbackRate;
      if ("preservesPitch" in audio) audio.preservesPitch = true;
      if (scope.document?.body && audio.dataset) { audio.hidden = true; audio.dataset.devopsVoice = "true"; scope.document.body.append(audio); }
      const [start, end] = clip;
      const finish = (failed = false) => {
        if (media !== audio || !active) return;
        media = null;
        audio.onended = audio.onerror = audio.ontimeupdate = audio.onloadedmetadata = null;
        try { audio.pause(); audio.remove?.(); } catch { /* Already stopped. */ }
        setPhase(permissionPending ? "requesting" : "ready");
        if (failed) { cancelMicRequest(); micEnabled = false; setPhase("ready"); notice("Audio could not play. Check your sound settings and select Replay answer."); }
        else if (micEnabled) listen();
      };
      audio.onerror = () => finish(true);
      audio.onended = () => finish();
      audio.ontimeupdate = () => { if (media === audio && audio.currentTime >= end) finish(); };
      audio.onloadedmetadata = () => { if (media === audio && audio.currentTime < start - 0.1) audio.currentTime = start; };
      // Setting currentTime before metadata sets the default playback start position.
      audio.currentTime = start;
      setPhase("speaking");
      Promise.resolve(audio.play()).catch(() => finish(true));
      return true;
    } catch {
      const audio = media;
      media = null;
      if (audio) { try { audio.pause(); audio.remove?.(); } catch { /* Already stopped. */ } }
      return false;
    }
  }
  function speak(text) {
    if (!active) return;
    stopRecognition();
    cancelSpeech();
    // Offer two cached offline voices as the reliable default; system voices remain optional.
    if ((!voiceURI || BUNDLED_VOICES[voiceURI] || !hasSystemSpeech(scope)) && playBundled(text, voiceURI)) return;
    if (!hasSystemSpeech(scope)) { micEnabled = false; setPhase("ready"); notice("Speech playback is not supported for this answer in this browser. You can read the answer."); return; }
    try {
      const current = new scope.SpeechSynthesisUtterance(text);
      utterance = current;
      const selected = scope.speechSynthesis.getVoices().find((voice) => voice.voiceURI === voiceURI);
      if (selected) { current.voice = selected; current.lang = selected.lang; }
      else current.lang = language;
      current.rate = playbackRate;
      const finish = (failed = false) => {
        if (utterance !== current || !active) return;
        utterance = null;
        setPhase(permissionPending ? "requesting" : "ready");
        if (failed) {
          if (playBundled(text, DEFAULT_VOICE)) return;
          cancelMicRequest();
          micEnabled = false; publish(); notice("Audio could not play. Select Replay answer or try another browser.");
        }
        else if (micEnabled) listen();
      };
      current.onend = () => finish();
      current.onerror = () => finish(true);
      setPhase("speaking");
      scope.speechSynthesis.speak(current);
    } catch {
      utterance = null;
      if (playBundled(text, DEFAULT_VOICE)) return;
      micEnabled = false;
      setPhase("ready");
      notice("Audio could not play. Select Replay answer or try another browser.");
    }
  }
  function submit(input) {
    if (!active || phase === "speaking") return false;
    const text = String(input ?? "").trim().slice(0, 300);
    if (!text) return false;
    if (permissionPending) { cancelMicRequest(); micEnabled = false; }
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
  function start({ useMic = false, selectedVoice = "", locale = "en-US", rate = DEFAULT_PLAYBACK_RATE } = {}) {
    if (disposed || active) return false;
    active = true;
    phase = "ready";
    micEnabled = useMic && capabilities.canListen;
    previousTopic = null;
    lastAnswer = "";
    language = /^en(?:-|$)/i.test(locale) ? locale : "en-US";
    voiceURI = selectedVoice;
    playbackRate = Number.isFinite(rate) ? Math.min(1.4, Math.max(0.85, rate)) : DEFAULT_PLAYBACK_RATE;
    remaining = duration;
    deadline = Date.now() + duration * 1000;
    notice("");
    publish();
    // A button press initiates both session and speech capability checks.
    if (hasSystemSpeech(scope)) {
      try { scope.speechSynthesis.resume(); } catch { /* Playback can be retried via Replay. */ }
    }
    interval = scope.setInterval(() => {
      if (!active) return;
      remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      if (!remaining) end("Demo time is up. Start a new conversation or contact our team.");
      else publish();
    }, 250);
    if (micEnabled) requestMic();
    else if (useMic) notice(capabilities.micBlockedByPolicy ? "Microphone access is blocked in this embedded view. Open the demo in its own tab or type a question." : "Speech recognition is unavailable in this browser. Type a question instead.");
    return true;
  }
  function toggleMic() {
    if (!active || !capabilities.canListen) return;
    micEnabled = !micEnabled;
    if (!micEnabled) { cancelMicRequest(); stopRecognition(); notice(""); if (phase !== "speaking") setPhase("ready"); else publish(); }
    else { publish(); requestMic(); }
  }
  function replay() {
    if (!active || !lastAnswer || phase === "speaking" || permissionPending) return;
    notice("");
    speak(lastAnswer);
  }
  function dispose() {
    disposed = true;
    end("");
  }
  return { start, submit, toggleMic, replay, end, dispose };
}

