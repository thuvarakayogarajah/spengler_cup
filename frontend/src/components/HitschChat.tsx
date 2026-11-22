import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useLocation } from "react-router";
import { askHitsch, ChatError, type ChatMessage } from "../lib/chatApi";
import { useSignedIn } from "../lib/useSignedIn";
import { readFanProfile } from "../lib/fanProfile";
import { setChristmasPreview, useChristmas } from "../lib/seasonThemes";
import { unlockStamp } from "../lib/fanStamps";
import { CHRISTMAS_STAMP } from "../lib/passStamps";
import SantaHat from "./SantaHat";
import "./HitschChat.css";

/** Window event that opens the chat panel from anywhere, e.g. the top bar. */
export const OPEN_HITSCH = "hitsch:open";

const SUGGESTIONS = ["When is the final?", "How do points work?", "What is Fan Duel?"];

function HitschWelcome() {
  const { team } = readFanProfile();
  return <div className="hc-welcome">
    <p>Hoi! I'm Hitsch. Ask me about the games, the challenges or the rules.</p>
    <img className="hc-welcome-mascot" src={`/images/mascots/${team ?? "cup"}_mascot2.png`}
      alt="Hitsch waving hello" width={160} height={180}
      onError={(event) => {
        const fallback = "/images/mascots/cup_mascot2.png";
        if (!event.currentTarget.src.endsWith(fallback)) event.currentTarget.src = fallback;
      }} />
  </div>;
}

/** The chatbot portrait of Hitsch; in the Christmas theme he wears a Santa hat. */
function HitschFace({ className, size }: { className: string; size: number }) {
  const christmas = useChristmas();
  return <span className={`hc-face ${className}`}>
    <img src="/images/mascots/chatbot.png" alt="" width={size} height={size} draggable={false} />
    {christmas && <SantaHat />}
  </span>;
}

// Easter egg: tapping Hitsch in the chat header five times in a row (each tap within this gap)
// switches the Christmas theme on and unlocks the secret Christmas Hitsch badge. No points, so it
// stays fair; the badge is kept on this device only.
const TAPS = 5;
const TAP_GAP_MS = 1200;

function errorMessage(cause: unknown): string {
  if (cause instanceof ChatError) {
    if (cause.status === 401) return "Please log in to chat with Hitsch.";
    if (cause.status === 403) return "Verify your email address to chat with Hitsch.";
    if (cause.status === 429) return cause.message;
  }
  return "Hitsch can't answer right now. Please try again in a moment.";
}

/** Floating Hitsch button with a chat panel. Hidden while a challenge is being played. */
export default function HitschChat() {
  const { pathname } = useLocation();
  const signedIn = useSignedIn();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [taps, setTaps] = useState({ count: 0, at: 0 });
  const [surprise, setSurprise] = useState<"new" | "again" | null>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const listRef = useRef<HTMLOListElement>(null);

  useEffect(() => { if (open) inputRef.current?.focus(); }, [open]);
  // The "Ask Hitsch" button in the top bar opens the same panel.
  useEffect(() => {
    const openChat = () => setOpen(true);
    window.addEventListener(OPEN_HITSCH, openChat);
    return () => window.removeEventListener(OPEN_HITSCH, openChat);
  }, []);
  useEffect(() => { listRef.current?.scrollTo({ top: listRef.current.scrollHeight }); }, [messages]);

  // A game is running on /challenges/<game>; the hub itself (/challenges) keeps the chat.
  if (/^\/challenges\/.+/.test(pathname)) return null;

  function close() { setOpen(false); setSurprise(null); toggleRef.current?.focus(); }

  function tapHitsch() {
    const now = Date.now();
    const count = now - taps.at < TAP_GAP_MS ? taps.count + 1 : 1;
    setTaps({ count: count % TAPS, at: now });
    if (count < TAPS) return;
    setChristmasPreview(true);
    const fresh = unlockStamp(CHRISTMAS_STAMP.id, "You tapped Hitsch five times in the chat. Schöni Wiehnacht!");
    setSurprise(fresh ? "new" : "again");
  }

  async function send(text: string) {
    const question = text.trim();
    if (!question || busy) return;
    const history: ChatMessage[] = [...messages, { role: "user", content: question }];
    setMessages([...history, { role: "assistant", content: "" }]);
    setInput(""); setError(""); setBusy(true);
    try {
      await askHitsch(history, (piece) => setMessages((current) => {
        const last = current[current.length - 1];
        return [...current.slice(0, -1), { ...last, content: last.content + piece }];
      }));
    } catch (cause) {
      setError(errorMessage(cause));
      setMessages(history); // drop the empty answer
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent) { event.preventDefault(); void send(input); }

  return <div className="hc" onKeyDown={(event) => { if (event.key === "Escape" && open) close(); }}>
    {open && <section id="hitsch-chat" className="hc-panel" role="dialog" aria-labelledby="hc-title">
      <header className="hc-head">
        <button type="button" className="hc-head-tap" onClick={tapHitsch} aria-label="Hitsch">
          <HitschFace className="hc-head-ibex" size={44} />
        </button>
        <div><h2 id="hc-title">Ask Hitsch</h2><p>Schedule, challenges, points and hockey rules</p></div>
        <button type="button" className="hc-close" onClick={close} aria-label="Close chat">×</button>
      </header>
      {surprise && <p className="hc-surprise" role="status">
        <span><b>Schöni Wiehnacht!</b> {surprise === "new" ? "You found a secret badge: Christmas Hitsch is now in your pass." : "Hitsch says hoi again. Your Christmas badge is in your pass."}</span>
        <Link to={`/profile?tab=pass&stamp=${CHRISTMAS_STAMP.id}`} onClick={() => setOpen(false)}>See it <span aria-hidden="true">→</span></Link>
      </p>}

      {!signedIn ? <div className="hc-empty">
        <HitschWelcome />
        <p>Log in to chat with Hitsch.</p>
        <Link className="hc-login" to={`/register?mode=login&next=${encodeURIComponent(pathname)}`}>Log in</Link>
      </div> : <>
        <ol ref={listRef} className="hc-messages" aria-live="polite" aria-busy={busy}>
          {messages.length === 0 && <li className="hc-empty">
            <HitschWelcome />
            <div className="hc-suggestions">{SUGGESTIONS.map((s) => <button type="button" key={s} onClick={() => void send(s)}>{s}</button>)}</div>
          </li>}
          {messages.map((message, index) => <li key={index} className="hc-msg" data-role={message.role}>
            <span className="sr-only">{message.role === "user" ? "You:" : "Hitsch:"}</span>
            {message.content || <span className="hc-typing" aria-label="Hitsch is typing"><i /><i /><i /></span>}
          </li>)}
        </ol>
        {error && <p className="hc-error" role="alert">{error}</p>}
        <form className="hc-form" onSubmit={submit}>
          <label htmlFor="hc-input" className="sr-only">Your question</label>
          <textarea id="hc-input" ref={inputRef} rows={1} maxLength={1000} value={input} placeholder="Ask Hitsch…"
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) submit(event); }} />
          <button type="submit" disabled={busy || !input.trim()} aria-label="Send">→</button>
        </form>
        <p className="hc-note">AI answers can be wrong.</p>
      </>}
    </section>}

    <button ref={toggleRef} type="button" className="hc-toggle" aria-expanded={open} aria-controls="hitsch-chat"
      aria-label={open ? "Close chat with Hitsch" : "Chat with Hitsch"} onClick={() => (open ? close() : setOpen(true))}>
      <HitschFace className="hc-toggle-icon" size={60} />
    </button>
  </div>;
}
