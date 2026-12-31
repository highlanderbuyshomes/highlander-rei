"use client";
import Link from "next/link";

// Two separate, unchecked boxes: texts about their inquiry, and marketing texts.
// Neither is required to submit. The wording is what carriers look for in 10DLC review;
// bump CONSENT_VERSION (lib/site/contact.ts) when it changes.
const t = {
  en: {
    texts:
      "I agree to receive text messages from Highlander REI LLC at the number I provided about my inquiry, such as property details, offers, appointment reminders and follow-ups. Message frequency varies. Message and data rates may apply. Reply STOP to opt out or HELP for help.",
    marketing:
      "I also agree to receive marketing text messages from Highlander REI LLC, such as new properties, deals and promotions, which may be sent using automated technology.",
    fine: "Consent is not a condition of any purchase or service. See our",
    terms: "SMS Terms",
    and: "and",
    privacy: "Privacy Policy",
  },
  es: {
    texts:
      "Acepto recibir mensajes de texto de Highlander REI LLC al número que proporcioné sobre mi consulta, como detalles de propiedades, ofertas, recordatorios de citas y seguimientos. La frecuencia de mensajes varía. Pueden aplicarse tarifas de mensajes y datos. Responde STOP para cancelar o HELP para ayuda.",
    marketing:
      "También acepto recibir mensajes de texto de marketing de Highlander REI LLC, como nuevas propiedades, ofertas y promociones, que pueden enviarse mediante tecnología automatizada.",
    fine: "El consentimiento no es condición de ninguna compra o servicio. Consulta nuestros",
    terms: "Términos de SMS",
    and: "y",
    privacy: "Política de Privacidad",
  },
};

const box = { display: "flex", gap: "10px", alignItems: "flex-start", cursor: "pointer" } as const;

export default function SmsConsent({ lang }: { lang: "en" | "es" }) {
  const c = t[lang];
  return (
    <fieldset style={{ border: "none", padding: 0, margin: "0 0 20px", display: "grid", gap: "10px", fontSize: "12px", lineHeight: 1.6, color: "var(--mid)" }}>
      <label style={box}>
        <input type="checkbox" name="smsConsent" value="yes" style={{ marginTop: "3px", flexShrink: 0 }} />
        <span>{c.texts}</span>
      </label>
      <label style={box}>
        <input type="checkbox" name="smsMarketing" value="yes" style={{ marginTop: "3px", flexShrink: 0 }} />
        <span>{c.marketing}</span>
      </label>
      <p style={{ margin: 0, fontSize: "11.5px", color: "var(--muted)" }}>
        {c.fine}{" "}
        <Link href="/sms-terms" target="_blank" style={{ color: "var(--blue)", textDecoration: "underline" }}>{c.terms}</Link> {c.and}{" "}
        <Link href="/privacy" target="_blank" style={{ color: "var(--blue)", textDecoration: "underline" }}>{c.privacy}</Link>.
      </p>
    </fieldset>
  );
}
