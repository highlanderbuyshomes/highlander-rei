"use client";
import { useState, useSyncExternalStore } from "react";
import { useLanguage } from "@/lib/LanguageContext";
import SmsConsent from "@/components/SmsConsent";
import { CONTACT } from "@/lib/site/contact";

const t = {
  en: {
    label: "Contact Us",
    h1a: "LET'S",
    h1b: "TALK.",
    sub: "Selling a home, looking to buy, investing, or an agent with a deal? Tell us a little about you and we'll reach out within 24 hours.",
    orReach: "Or reach us directly",
    firstName: "First Name *",
    lastName: "Last Name *",
    email: "Email *",
    phone: "Phone *",
    role: "I'm… *",
    roles: [
      { value: "seller", label: "Selling a home" },
      { value: "buyer", label: "Looking to buy a home" },
      { value: "investor", label: "An investor" },
      { value: "agent", label: "A real estate agent or wholesaler" },
      { value: "other", label: "Something else" },
    ],
    address: "Property Address",
    addressHint: "(if you're selling or have a deal)",
    message: "How can we help?",
    optional: "(optional)",
    submit: "Send →",
    submitting: "Sending…",
    successTitle: "Got It",
    successBody: "Thanks for reaching out. Someone from Highlander REI will be in touch within 24 hours.",
    failed: "Something went wrong. Please try again, or email us directly.",
  },
  es: {
    label: "Contáctanos",
    h1a: "HABLEMOS",
    h1b: "HOY.",
    sub: "¿Vendes una casa, buscas comprar, inviertes o eres agente con un trato? Cuéntanos un poco sobre ti y te contactaremos en 24 horas.",
    orReach: "O contáctanos directamente",
    firstName: "Nombre *",
    lastName: "Apellido *",
    email: "Correo *",
    phone: "Teléfono *",
    role: "Soy… *",
    roles: [
      { value: "seller", label: "Vendiendo una casa" },
      { value: "buyer", label: "Buscando comprar una casa" },
      { value: "investor", label: "Inversionista" },
      { value: "agent", label: "Agente inmobiliario o mayorista" },
      { value: "other", label: "Otra cosa" },
    ],
    address: "Dirección de la Propiedad",
    addressHint: "(si vendes o tienes un trato)",
    message: "¿Cómo podemos ayudarte?",
    optional: "(opcional)",
    submit: "Enviar →",
    submitting: "Enviando…",
    successTitle: "Recibido",
    successBody: "Gracias por contactarnos. Alguien de Highlander REI se comunicará contigo en 24 horas.",
    failed: "Algo salió mal. Inténtalo de nuevo o escríbenos directamente.",
  },
};

const hint = { color: "var(--muted)", fontWeight: 400, textTransform: "none", letterSpacing: 0, fontSize: "11px" } as const;

export default function ContactView() {
  const { lang } = useLanguage();
  const c = t[lang];
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const prefillAddress = useSyncExternalStore(
    () => () => {},
    () => new URLSearchParams(window.location.search).get("address")?.trim() ?? "",
    () => "",
  );

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setState("sending");
    const data = Object.fromEntries(new FormData(e.currentTarget));
    try {
      const res = await fetch("/api/contact", { method: "POST", body: JSON.stringify(data), headers: { "Content-Type": "application/json" } });
      setState(res.ok || res.status === 204 ? "done" : "error");
    } catch {
      setState("error");
    }
  }

  return (
    <div style={{ background: "var(--off-white)" }}>
    <section className="section">
      <div style={{ maxWidth: "1060px", margin: "0 auto", display: "grid", gap: "48px", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", alignItems: "start" }}>
        <div>
          <div className="section-label">{c.label}</div>
          <h1 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(44px, 7vw, 72px)", lineHeight: 0.95, letterSpacing: "1.5px", color: "var(--black)", margin: "10px 0 18px" }}>
            {c.h1a} <span style={{ color: "var(--blue)" }}>{c.h1b}</span>
          </h1>
          <p style={{ fontSize: "15px", lineHeight: 1.8, color: "var(--mid)", maxWidth: "420px" }}>{c.sub}</p>
          <div style={{ marginTop: "28px", fontSize: "14px", lineHeight: 2 }}>
            <div style={{ fontSize: "11px", textTransform: "uppercase", letterSpacing: "1.2px", color: "var(--muted)" }}>{c.orReach}</div>
            <div><a href={CONTACT.phoneHref} style={{ color: "var(--black)", textDecoration: "none", fontWeight: 600 }}>{CONTACT.phone}</a></div>
            <div><a href={`mailto:${CONTACT.email}`} style={{ color: "var(--blue)", textDecoration: "none" }}>{CONTACT.email}</a></div>
            <div style={{ color: "var(--mid)" }}>Phoenix, AZ · Tucson · Arizona</div>
          </div>
        </div>

        {state === "done" ? (
          <div className="form-success-card" style={{ background: "var(--white)", border: "1px solid var(--border-light)", borderRadius: "var(--radius)", textAlign: "center", minHeight: "520px" }}>
            <h2 style={{ fontFamily: "var(--font-display)", fontSize: "34px", color: "var(--black)", letterSpacing: "1.5px", textTransform: "uppercase", marginBottom: "12px" }}>{c.successTitle}</h2>
            <p style={{ fontSize: "14px", color: "var(--mid)", lineHeight: 1.8, maxWidth: "380px", margin: "0 auto" }}>{c.successBody}</p>
          </div>
        ) : (
          <form onSubmit={submit} style={{ background: "var(--white)", border: "1px solid var(--border-light)", borderRadius: "var(--radius)", padding: "clamp(24px, 4vw, 40px)", minHeight: "520px" }}>
            <input name="website" type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: "1px", height: "1px", opacity: 0 }} />

            <div className="form-field" style={{ marginBottom: "14px" }}>
              <label className="form-label" htmlFor="role">{c.role}</label>
              <select id="role" name="role" required className="form-input" defaultValue="">
                <option value="" disabled>—</option>
                {c.roles.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
              </select>
            </div>

            <div className="form-row-2">
              <div className="form-field">
                <label className="form-label" htmlFor="firstName">{c.firstName}</label>
                <input id="firstName" name="firstName" type="text" required autoComplete="given-name" className="form-input" />
              </div>
              <div className="form-field">
                <label className="form-label" htmlFor="lastName">{c.lastName}</label>
                <input id="lastName" name="lastName" type="text" required autoComplete="family-name" className="form-input" />
              </div>
            </div>

            <div className="form-row-2">
              <div className="form-field">
                <label className="form-label" htmlFor="email">{c.email}</label>
                <input id="email" name="email" type="email" required autoComplete="email" className="form-input" />
              </div>
              <div className="form-field">
                <label className="form-label" htmlFor="phone">{c.phone}</label>
                <input id="phone" name="phone" type="tel" required autoComplete="tel" className="form-input" placeholder="(602) 555-0100" />
              </div>
            </div>

            <div className="form-field" style={{ marginBottom: "14px" }}>
              <label className="form-label" htmlFor="address">{c.address} <span style={hint}>{c.addressHint}</span></label>
              <input id="address" name="address" type="text" autoComplete="street-address" className="form-input" defaultValue={prefillAddress} key={prefillAddress} />
            </div>

            <div className="form-field" style={{ marginBottom: "20px" }}>
              <label className="form-label" htmlFor="message">{c.message} <span style={hint}>{c.optional}</span></label>
              <textarea id="message" name="message" rows={3} className="form-input" style={{ resize: "vertical" }} />
            </div>

            <SmsConsent lang={lang} />

            <p role="status" aria-live="polite" style={{ minHeight: "20px", fontSize: "13px", color: "#b42318", marginBottom: "12px" }}>{state === "error" ? c.failed : ""}</p>
            <button type="submit" disabled={state === "sending"} className="btn-blue btn-blue-lg" style={{ width: "100%", justifyContent: "center", minHeight: "48px" }}>
              {state === "sending" ? c.submitting : c.submit}
            </button>
          </form>
        )}
      </div>
    </section>
    </div>
  );
}
