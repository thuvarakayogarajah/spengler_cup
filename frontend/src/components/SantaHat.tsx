/** Santa hat for Hitsch, laid over the chatbot portrait between the horns. Decorative. */
export default function SantaHat({ className = "" }: { className?: string }) {
  return <svg className={`santa-hat ${className}`} viewBox="0 0 100 84" aria-hidden="true" focusable="false">
    <path d="M12 62C14 34 34 10 60 9c16-1 28 8 31 24l-9 3c-3-9-9-13-16-12 9 11 15 24 17 38z" fill="#d7263d" />
    <path d="M60 9c16-1 28 8 31 24l-9 3c-3-9-9-13-16-12C58 16 48 14 40 17 46 12 53 9 60 9z" fill="#a3172b" opacity=".55" />
    <rect x="5" y="56" width="88" height="20" rx="10" fill="#f6f2ea" />
    <path d="M10 70c20 4 58 4 80 0" stroke="#d9d2c4" strokeWidth="3" fill="none" strokeLinecap="round" />
    <circle cx="88" cy="38" r="10" fill="#f6f2ea" />
    <circle cx="85" cy="35" r="3.5" fill="#fff" />
  </svg>;
}
