import { describe, expect, it } from "vitest";
import { executedEmail, signRequestEmail } from "./emails";

const sender = { name: "Steven Culebro", company: "Highlander REI LLC", phone: "(213) 479-3113", email: "steven@example.com" };

describe("E-Sign emails", () => {
  it("signature request names the role, terms and forms, and escapes input", () => {
    const m = signRequestEmail({
      base: "https://highlanderrei.com", signerName: "Doris <b>Palmer", role: "Seller 1", typeLabel: "Purchase Offer", address: "10317 W Andover Ave",
      details: [["Offer price", "$250,000"], ["Earnest money", ""]], documents: ["Purchase Contract", "Seller Compensation"], pages: 11,
      url: "https://highlanderrei.com/sign/abc", sender,
    });
    expect(m.subject).toBe("Signature requested: Purchase Offer for 10317 W Andover Ave");
    expect(m.html).toContain("Seller 1");
    expect(m.html).toContain("$250,000");
    expect(m.html).not.toContain("Earnest money");
    expect(m.html).not.toContain("<b>Palmer");
    expect(m.text).toContain("Review and sign: https://highlanderrei.com/sign/abc");
  });
  it("executed email lists signers and attachments", () => {
    const m = executedEmail({ base: "https://x", recipientName: "Highlander REI", typeLabel: "Purchase Offer", address: "1 Main", signers: [{ name: "A", signedAt: new Date("2026-12-29T20:00:00Z") }], pdfUrl: null, attached: ["Purchase Contract - 1 Main (signed).pdf"] });
    expect(m.subject).toBe("Fully signed: Purchase Offer for 1 Main");
    expect(m.text).toContain("Attached: Purchase Contract - 1 Main (signed).pdf");
  });
});
