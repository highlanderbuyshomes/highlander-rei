import type { Metadata } from "next";
import Link from "next/link";
import LegalPage, { H, P } from "@/components/legal/LegalPage";
import SubpageSeo from "@/components/seo/SubpageSeo";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = pageMetadata({
  title: "SMS Terms | Highlander REI",
  description: "Terms for text messages from Highlander REI LLC: what we send, how often, and how to opt out.",
  path: "/sms-terms",
});

export default function SmsTermsPage() {
  return (
    <>
    <SubpageSeo crumbs={[{ name: "Home", path: "/" }, { name: "SMS Terms", path: "/sms-terms" }]} />
    <LegalPage title="SMS Terms" updated="December 28, 2026">
      <H>Program</H>
      <P>
        Highlander REI LLC sends text messages about real estate: replies to your inquiry, properties that match what you&apos;re looking for, offers on a home you
        want to sell, appointment reminders, and follow-ups. We also text real estate agents about specific listings, such as asking permission to share a listing
        with buyers.
      </P>

      <H>How you opt in</H>
      <P>
        You agree to receive texts when you check a text-message box on one of our forms on highlanderrei.com (Contact Us, Find a Home, Investment Property), when
        you text us first, or when you tell us by phone that we may text you. There are two separate boxes: one for texts about your inquiry (property details,
        offers, appointments, follow-ups) and one for marketing texts (new properties, deals and promotions), which may be sent using automated technology. Both
        are optional, and agreeing is never a condition of any purchase or sale.
      </P>

      <H>Who sends them</H>
      <P>Texts come from Highlander REI LLC, including from (480) 919-2344, (480) 791-2957 and (480) 790-4067.</P>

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
    </>
  );
}
