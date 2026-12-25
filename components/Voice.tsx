"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";

// Most natural female voices first; what exists depends on the browser and device
const VOICES = [/Neerja.*Natural/i, /(Swara|Aria|Jenny|Sonia).*Natural/i, /Google UK English Female/i, /Heera|Zira|Samantha/i];

function pickVoice() {
  const all = window.speechSynthesis.getVoices();
  return VOICES.map((v) => all.find((x) => v.test(x.name))).find(Boolean);
}

// Rewrites a chat reply the way a person would say it
function speakable(reply: string) {
  return reply.replaceAll("**", "")
    .replace(/^\d+\.\s*(.+?),\s*(.+?),\s*₹\s?([\d,]+).*$/gm, "$1 from $2, for $3 rupees.")
    .replace(/₹\s?([\d,]+)/g, "$1 rupees")
    .replace(/\((.+?)\)/g, ", $1,")
    .replace(/\n+/g, " ");
}

// Speech in and out using the browser's own Web Speech API (no extra service or key)
// children is the send button: it takes the mic's place once something is typed
export function Voice({ onSpeech, reply, busy, typing, children }: { onSpeech: (text: string) => void; reply: string; busy: boolean; typing: boolean; children: ReactNode }) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [aloud, setAloud] = useState(false);
  const [problem, setProblem] = useState("");
  const recognition = useRef<any>(null);
  const spoken = useRef("");

  // Checked after loading, because the server has no browser to ask
  useEffect(() => {
    const w = window as any;
    setSupported(Boolean(w.SpeechRecognition ?? w.webkitSpeechRecognition));
    return () => { recognition.current?.abort(); window.speechSynthesis?.cancel(); };
  }, []);

  // Reads each new reply once, if voice replies are on
  useEffect(() => {
    if (!reply || reply === spoken.current) return;
    spoken.current = reply;
    if (!aloud) return;
    const speech = new SpeechSynthesisUtterance(speakable(reply));
    const voice = pickVoice();
    if (voice) speech.voice = voice;
    speech.lang = voice?.lang ?? "en-IN";
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(speech);
  }, [reply, aloud]);

  function listen() {
    if (listening) return recognition.current?.stop();
    const w = window as any;
    const r = new (w.SpeechRecognition ?? w.webkitSpeechRecognition)();
    r.lang = "en-IN";
    r.onresult = (e: any) => onSpeech(e.results[0][0].transcript);
    r.onerror = (e: any) => setProblem(e.error === "not-allowed" ? "Allow microphone access to use voice." : "I didn't catch that. Try again.");
    r.onend = () => setListening(false);
    window.speechSynthesis.cancel(); // so the mic does not hear Genie
    recognition.current = r;
    setProblem("");
    r.onaudiostart = () => setListening(true);
    setAloud(true);
    r.start();
  }

  function toggleAloud() {
    if (aloud) window.speechSynthesis.cancel();
    setAloud(!aloud);
  }

  if (!supported) return <>{children}</>;
  return (
    <div className="relative flex items-center gap-2">
      {problem && <p role="alert" className="absolute bottom-14 left-0 w-60 rounded-xl border border-sand bg-white p-2 text-xs shadow">{problem}</p>}
            <button type="button" onClick={toggleAloud} aria-pressed={aloud} aria-label={aloud ? "Voice replies on" : "Voice replies off"} title="Read replies aloud"
        className={`grid h-12 w-12 shrink-0 place-items-center rounded-full ${aloud ? "bg-orange-600/10 text-orange-600" : "bg-sand text-gray-500"}`}>
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="h-6 w-6">
          <path d="M3 9v6h4l5 5V4L7 9z" />
                    {aloud && <path d="M15 9a4.5 4.5 0 0 1 0 6M18 5.5a9.5 9.5 0 0 1 0 13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />}
        </svg>
      </button>
      {typing ? children : (
        <button type="button" onClick={listen} disabled={busy && !listening} aria-label={listening ? "Stop listening" : "Speak your order"}
          className={`grid h-12 w-12 shrink-0 place-items-center rounded-full bg-orange-600 text-white disabled:opacity-50 ${listening ? "animate-pulse ring-4 ring-orange-600/30" : ""}`}>
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="h-5 w-5">
            <rect x="9" y="2" width="6" height="12" rx="3" />
            <path d="M5 11a7 7 0 0 0 14 0h-2a5 5 0 0 1-10 0zM11 18h2v4h-2z" />
          </svg>
        </button>
      )}
    </div>
  );
}
