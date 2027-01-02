"use client";
import { useState } from "react";
import SmsConsent from "@/components/SmsConsent";
import { useLanguage } from "@/lib/LanguageContext";
import { readUtmParams } from "@/lib/seo/attribution";

export default function SellerLeadForm({
  landing,
  sourceSlug,
  forceLang,
}: {
  landing: string;
  sourceSlug: string;
  forceLang?: "en" | "es";
}) {
  const { lang: siteLang } = useLanguage();
  const lang = forceLang ?? siteLang;
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");

  const copy = {
    en: {
      title: "Prefer we call you?",
      sub: "Send your details and we'll follow up within 24 hours. No obligation.",
      firstName: "First name *",
      lastName: "Last name *",
      email: "Email *",
      phone: "Phone *",
      address: "Property address",
      submit: "Request a call →",
      sending: "Sending…",
      done: "Got it. We'll reach out within 24 hours.",
      failed: "Something went wrong. Please call (480) 919-2344 or try again.",
    },
    es: {
      title: "¿Prefieres que te llamemos?",
      sub: "Envía tus datos y te contactamos en 24 horas. Sin obligación.",
      firstName: "Nombre *",
      lastName: "Apellido *",
      email: "Correo *",
      phone: "Teléfono *",
      address: "Dirección de la propiedad",
      submit: "Pedir una llamada →",
      sending: "Enviando…",
      done: "Listo. Te contactaremos en 24 horas.",
      failed: "Algo salió mal. Llama al (480) 919-2344 o inténtalo de nuevo.",
    },
  }[lang];

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setState("sending");
    const data = {
      ...Object.fromEntries(new FormData(e.currentTarget)),
      role: "seller",
      landing,
      sourceSlug,
      ...readUtmParams(window.location.search),
    };
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        body: JSON.stringify(data),
        headers: { "Content-Type": "application/json" },
      });
      setState(res.ok || res.status === 204 ? "done" : "error");
    } catch {
      setState("error");
    }
  }

  if (state === "done") {
    return (
      <div className="seller-lead-form" style={{ background: "var(--white)", border: "1px solid var(--border-light)", borderRadius: "var(--radius)", padding: "28px 24px", minHeight: "420px" }}>
        <p style={{ fontSize: "15px", color: "var(--mid)", lineHeight: 1.7 }}>{copy.done}</p>
      </div>
    );
  }

  return (
    <form className="seller-lead-form" onSubmit={submit} style={{ background: "var(--white)", border: "1px solid var(--border-light)", borderRadius: "var(--radius)", padding: "28px 24px", minHeight: "420px" }}>
      <h2 style={{ fontFamily: "var(--font-display)", fontSize: "26px", letterSpacing: "0.8px", textTransform: "uppercase", marginBottom: "8px" }}>{copy.title}</h2>
      <p style={{ fontSize: "13.5px", color: "var(--mid)", lineHeight: 1.7, marginBottom: "18px" }}>{copy.sub}</p>
      <input name="website" type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: "1px", height: "1px", opacity: 0 }} />
      <div className="form-row-2">
        <div className="form-field">
          <label className="form-label" htmlFor={`firstName-${sourceSlug}`}>{copy.firstName}</label>
          <input id={`firstName-${sourceSlug}`} name="firstName" type="text" required className="form-input" />
        </div>
        <div className="form-field">
          <label className="form-label" htmlFor={`lastName-${sourceSlug}`}>{copy.lastName}</label>
          <input id={`lastName-${sourceSlug}`} name="lastName" type="text" required className="form-input" />
        </div>
      </div>
      <div className="form-row-2">
        <div className="form-field">
          <label className="form-label" htmlFor={`email-${sourceSlug}`}>{copy.email}</label>
          <input id={`email-${sourceSlug}`} name="email" type="email" required className="form-input" />
        </div>
        <div className="form-field">
          <label className="form-label" htmlFor={`phone-${sourceSlug}`}>{copy.phone}</label>
          <input id={`phone-${sourceSlug}`} name="phone" type="tel" required className="form-input" />
        </div>
      </div>
      <div className="form-field" style={{ marginBottom: "14px" }}>
        <label className="form-label" htmlFor={`address-${sourceSlug}`}>{copy.address}</label>
        <input id={`address-${sourceSlug}`} name="address" type="text" className="form-input" />
      </div>
      <SmsConsent lang={lang} />
      <p role="status" aria-live="polite" style={{ minHeight: "20px", fontSize: "13px", color: "#b42318", marginBottom: "12px" }}>
        {state === "error" ? copy.failed : ""}
      </p>
      <button type="submit" disabled={state === "sending"} className="btn-blue" style={{ width: "100%", justifyContent: "center", minHeight: "46px" }}>
        {state === "sending" ? copy.sending : copy.submit}
      </button>
    </form>
  );
}
