import type { Metadata } from "next";
import Link from "next/link";
import LegalPage, { H, P } from "@/components/legal/LegalPage";
import SubpageSeo from "@/components/seo/SubpageSeo";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Privacy Policy | Highlander REI",
  description: "How Highlander REI LLC collects, uses and protects your information, including phone numbers and text messages.",
  path: "/privacy",
});

export default function PrivacyPage() {
  return (
    <>
    <SubpageSeo crumbs={[{ name: "Home", path: "/" }, { name: "Privacy Policy", path: "/privacy" }]} />
    <LegalPage title="Privacy Policy" updated="December 28, 2026">
      <P>
        Highlander REI LLC (&quot;Highlander REI,&quot; &quot;we,&quot; &quot;us&quot;) buys, sells and invests in residential real estate in Phoenix and across Arizona.
        This policy explains what we collect when you use highlanderrei.com, fill out one of our forms, call us or text us, and what we do with it.
      </P>

      <H>What we collect</H>
      <P>
        Information you give us: your name, phone number, email address, property address, what you&apos;re looking to buy or sell, financing, and anything you write
        in a message. Information from your calls and texts with us: the number you called or texted from, the time, and what was said in texts. Basic site data:
        pages visited and the browser or device used, through standard analytics.
      </P>

      <H>How we use it</H>
      <P>
        To answer your inquiry; to send you properties, offers and updates you asked for; to follow up by phone, text or email about buying, selling or investing;
        to schedule calls and showings; and to keep records of our conversations.
      </P>

      <H>Text messages</H>
      <P>
        If you give us your mobile number and agree to receive texts, we may text you about properties, offers and your inquiry. Message frequency varies. Message
        and data rates may apply. Reply STOP to opt out at any time, or HELP for help. Agreeing to texts is never a condition of buying or selling anything. See
        our <Link href="/sms-terms" style={{ color: "var(--blue)" }}>SMS Terms</Link> for details.
      </P>
      <P>
        <strong>We do not sell, rent or share your mobile number or text message opt-in with third parties or affiliates for their marketing or promotional
        purposes.</strong> Text messaging originator opt-in data and consent are not shared with any third parties, except the service providers that deliver
        our messages for us.
      </P>

      <H>Who we share it with</H>
      <P>
        Service providers that run our business for us: our customer relationship software, phone and text carriers, email and hosting providers. They may use your
        information only to provide their service to us. We may also share information when the law requires it, or with a title company, lender or agent you are
        working with on a transaction you asked us to help with. We do not sell personal information.
      </P>

      <H>How long we keep it</H>
      <P>As long as needed to work with you and to meet legal and record-keeping duties, then we delete or anonymize it.</P>

      <H>Your choices</H>
      <P>
        You can ask us to see, correct or delete your information, or to stop contacting you, by emailing{" "}
        <a href="mailto:invest@highlanderrei.com" style={{ color: "var(--blue)" }}>invest@highlanderrei.com</a>. Reply STOP to any text to stop texts.
      </P>

      <H>Security</H>
      <P>We use reasonable safeguards to protect your information. No method of storage or transmission is completely secure.</P>

      <H>Children</H>
      <P>Our services are for adults. We don&apos;t knowingly collect information from anyone under 18.</P>

      <H>Changes</H>
      <P>We may update this policy and will change the date above when we do.</P>

      <H>Contact</H>
      <P>
        Highlander REI LLC · <a href="tel:+14809192344" style={{ color: "var(--blue)" }}>(480) 919-2344</a> ·{" "}
        <a href="mailto:invest@highlanderrei.com" style={{ color: "var(--blue)" }}>invest@highlanderrei.com</a> ·{" "}
        <Link href="/contact" style={{ color: "var(--blue)" }}>Contact Us</Link>
      </P>
    </LegalPage>
    </>
  );
}
