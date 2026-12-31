// Highlander REI brand marks. Same shapes as public/brand/highlander-mark.svg (the two-house mark from the logo PNG).
import Image from "next/image";

export const BRAND = { dark: "#03944c", light: "#4ed688", ink: "#022818" } as const;

/** The two-house mark. Size it with className (e.g. "h-8 w-8"). */
export function HubMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="190.5 130 472 472" className={`shrink-0 ${className}`}>
      <path fill={BRAND.dark} d="M225 574A20 20 0 0 1 205 554L205 333A28 28 0 0 1 216.2 310.6L407.2 167.6A48 48 0 0 1 484 206L484 574Z" />
      <path fill={BRAND.light} d="M324 574L324 405A30.9 30.9 0 0 1 337.1 379.8L513.1 255.1A43.7 43.7 0 0 1 565.7 256.7L637.1 314.2A29.3 29.3 0 0 1 648 337L648 554A20 20 0 0 1 628 574Z" />
      <path fill="#fff" d="M383 574L383 459A26 26 0 0 1 409 433L458 433A26 26 0 0 1 484 459L484 574Z" />
    </svg>
  );
}

/** The full "highlanderrei" logo (mark + wordmark). Height-driven; pass a width class or height class. */
export function HubLogo({ className = "h-8 w-auto", priority }: { className?: string; priority?: boolean }) {
  return (
    <Image
      src="/brand/highlanderrei-logo.png"
      alt="Highlander REI"
      width={1775}
      height={434}
      preload={priority || undefined}
      sizes="186px"
      className={className}
    />
  );
}
