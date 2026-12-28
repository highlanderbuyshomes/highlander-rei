/** Plain long-form page (Privacy Policy, SMS Terms) in the public site's type. */
export default function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <section className="section" style={{ background: "var(--white)" }}>
      <div style={{ maxWidth: "760px", margin: "0 auto" }}>
        <h1 style={{ fontFamily: "var(--font-display)", fontSize: "44px", letterSpacing: "1.5px", textTransform: "uppercase", color: "var(--black)", marginBottom: "8px" }}>{title}</h1>
        <p style={{ fontSize: "12.5px", color: "var(--muted)", marginBottom: "36px" }}>Last updated {updated}</p>
        <div className="legal-body" style={{ fontSize: "15px", lineHeight: 1.8, color: "var(--mid)" }}>
          {children}
        </div>
      </div>
    </section>
  );
}

export function H({ children }: { children: React.ReactNode }) {
  return <h2 style={{ fontSize: "18px", fontWeight: 600, color: "var(--black)", margin: "32px 0 10px" }}>{children}</h2>;
}

export function P({ children }: { children: React.ReactNode }) {
  return <p style={{ marginBottom: "14px" }}>{children}</p>;
}
