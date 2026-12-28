import type { Metadata } from "next";
import Link from "next/link";
import LegalPage, { H, P } from "@/components/legal/LegalPage";

export const metadata: Metadata = {
  title: "SMS Terms | Highlander REI",
  description: "Terms for text messages from Highlander REI LLC: what we send, how often, and how to opt out.",
};

export default function SmsTermsPage() {
  return (
    <LegalPage title="SMS Terms" updated="December 28, 2026">
      <H>Program</H>
      <P>
        Highlander REI LLC sends text messages about real estate: replies to your inquiry, properties that match what you&apos;re looking for, offers on a home you
        want to sell, appointment reminders, and follow-ups. We also text real estate agents about specific listings, such as asking permission to share a listing
        with buyers.
      </P>

      <H>How you opt in</H>
      <P>
        You agree to receive texts when you check the text-message box on one of our forms on highlanderrei.com, when you text us first, or when you tell us by phone
        that we may text you. Agreeing to texts is never a condition of any purchase or sale.
      </P>

      <H>Frequency and cost</H>
      <P>Message frequency varies with your inquiry. Message and data rates may apply. Carriers are not liable for delayed or undelivered messages.</P>

      <H>Opting out and help</H>
      <P>
        Reply <strong>STOP</strong> to any message to stop all texts from that number; we&apos;ll send one confirmation and nothing more. Reply <strong>START</strong> to
        opt back in. Reply <strong>HELP</strong> for help, or email{" "}
        <a href="mailto:invest@highlanderrei.com" style={{ color: "var(--blue)" }}>invest@highlanderrei.com</a>.
      </P>

      <H>Privacy</H>
      <P>
        We do not sell or share your mobile number or opt-in with third parties for their marketing. See our{" "}
        <Link href="/privacy" style={{ color: "var(--blue)" }}>Privacy Policy</Link>.
      </P>
    </LegalPage>
  );
}
