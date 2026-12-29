export type BrowserVoiceTurn = { role: "user" | "assistant"; text: string };
export type BrowserVoiceState = { active: boolean; phase: "idle" | "ready" | "requesting" | "listening" | "speaking"; micEnabled: boolean; remaining: number; canReplay: boolean };
export type BrowserVoiceSession = {
  start(options?: { useMic?: boolean; selectedVoice?: string; locale?: string; rate?: number }): boolean;
  submit(input: string): boolean;
  toggleMic(): void;
  replay(): void;
  end(message?: string): void;
  dispose(): void;
};
export function getBrowserVoiceCapabilities(scope?: Window | typeof globalThis): { canListen: boolean; canSpeak: boolean; micBlockedByPolicy?: boolean };
export function createBrowserVoiceSession(options: { scope?: Window | typeof globalThis; onState: (state: BrowserVoiceState) => void; onTurn: (turn: BrowserVoiceTurn) => void; onNotice: (notice: string) => void; duration?: number }): BrowserVoiceSession;

