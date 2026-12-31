"use client";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { buildOfferUrl, readUtmParams } from "@/lib/seo/attribution";

const GMAPS_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const w = () => (typeof window !== "undefined" ? (window as any) : null);

function loadPlaces(cb: () => void) {
  const win = w();
  if (!win) return;
  if (win.google?.maps?.places) {
    cb();
    return;
  }
  if (!win._gplQueue) win._gplQueue = [];
  win._gplQueue.push(cb);
  if (document.getElementById("gpl-script")) return;
  win._gplInit = () => {
    (win._gplQueue as (() => void)[]).forEach((fn) => fn());
  };
  const s = document.createElement("script");
  s.id = "gpl-script";
  s.src = `https://maps.googleapis.com/maps/api/js?key=${GMAPS_KEY}&libraries=places&callback=_gplInit`;
  s.async = true;
  s.defer = true;
  document.head.appendChild(s);
}

export default function AddressOfferForm({
  placeholder,
  cta,
  style,
  landing,
  sourceSlug,
  formId,
}: {
  placeholder: string;
  cta: string;
  style?: React.CSSProperties;
  landing?: string;
  sourceSlug?: string;
  formId?: string;
}) {
  const search = useSyncExternalStore(
    () => () => {},
    () => window.location.search,
    () => "",
  );
  const queryAddress = useSyncExternalStore(
    () => () => {},
    () => new URLSearchParams(window.location.search).get("address")?.trim() ?? "",
    () => "",
  );
  const [typedAddress, setTypedAddress] = useState<string | null>(null);
  const address = typedAddress ?? queryAddress;
  const ref = useRef<HTMLInputElement>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ac = useRef<any>(null);

  const initPlaces = () => {
    if (!GMAPS_KEY || !ref.current) return;
    loadPlaces(() => {
      const win = w();
      if (!ref.current || ac.current || !win) return;
      ac.current = new win.google.maps.places.Autocomplete(ref.current, {
        types: ["address"],
        componentRestrictions: { country: "us" },
        fields: ["formatted_address"],
      });
      ac.current.addListener("place_changed", () => {
        const place = ac.current.getPlace();
        if (place?.formatted_address) setTypedAddress(place.formatted_address);
      });
    });
  };

  useEffect(() => {
    return () => {
      const win = w();
      if (ac.current) {
        win?.google?.maps?.event?.clearInstanceListeners(ac.current);
        ac.current = null;
      }
    };
  }, []);

  const dest = useMemo(
    () =>
      buildOfferUrl({
        address,
        landing,
        sourceSlug,
        utm: readUtmParams(search),
      }),
    [address, landing, sourceSlug, search],
  );

  return (
    <div
      id={formId}
      className="hl-address"
      style={{
        display: "flex",
        borderRadius: "50px",
        overflow: "visible",
        background: "#fff",
        boxShadow: "0 4px 32px rgba(0,0,0,0.22)",
        border: "1.5px solid rgba(255,255,255,0.2)",
        minHeight: "64px",
        ...style,
      }}
    >
      <div style={{ position: "relative", flex: 1, minWidth: 0, display: "flex", alignItems: "center" }}>
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="var(--muted)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ position: "absolute", left: "20px", flexShrink: 0, pointerEvents: "none" }}
        >
          <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z" />
          <circle cx="12" cy="9" r="2.5" />
        </svg>
        <input
          ref={ref}
          id={formId ? "cash-offer-address" : undefined}
          type="text"
          value={address}
          onChange={(e) => setTypedAddress(e.target.value)}
          onFocus={initPlaces}
          aria-label={placeholder}
          placeholder={placeholder}
          autoComplete="off"
          style={{
            width: "100%",
            padding: "18px 16px 18px 48px",
            fontSize: "15px",
            border: "none",
            outline: "none",
            background: "transparent",
            color: "var(--near-black)",
            fontFamily: "var(--font-body), system-ui, sans-serif",
            borderRadius: "50px 0 0 50px",
          }}
        />
      </div>
      <a
        href={dest}
        style={{
          padding: "14px 28px",
          background: "var(--blue)",
          color: "#fff",
          cursor: "pointer",
          fontSize: "14px",
          fontWeight: 700,
          whiteSpace: "nowrap",
          fontFamily: "var(--font-body), system-ui, sans-serif",
          flexShrink: 0,
          transition: "background 0.15s",
          textDecoration: "none",
          display: "flex",
          alignItems: "center",
          borderRadius: "50px",
          margin: "5px",
        }}
        onMouseEnter={(e) => ((e.currentTarget as HTMLAnchorElement).style.background = "var(--blue-hover)")}
        onMouseLeave={(e) => ((e.currentTarget as HTMLAnchorElement).style.background = "var(--blue)")}
      >
        {cta}
      </a>
    </div>
  );
}
