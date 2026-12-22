/** HighLevel's mark (three rising arrows: yellow, blue, green), for "Open in GHL" buttons. */
export function GhlMark({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path d="M0.5 10 4.25 5.5 8 10H5.9V21.5H2.6V10Z" fill="#F9B300" />
      <path d="M8.25 7 12 2.5 15.75 7H13.65V21.5H10.35V7Z" fill="#188BF6" />
      <path d="M16 12.5 19.75 8 23.5 12.5H21.4V21.5H18.1V12.5Z" fill="#37CA37" />
    </svg>
  );
}
