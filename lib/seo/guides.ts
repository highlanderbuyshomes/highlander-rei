import type { FaqItem } from "./jsonld";
import type { Localized } from "./types";
import { PHASE5_GUIDES } from "./guides-phase5";

export type GuideSection = { title: string; body: string[] };

export type GuideHowTo = {
  name: string;
  description: string;
  steps: { name: string; text: string }[];
};

export type SellerGuide = {
  slug: string;
  path: string;
  title: string;
  description: string;
  h1: string;
  eyebrow: string;
  intro: string;
  sections: GuideSection[];
  faqs: FaqItem[];
  relatedPaths: { href: string; label: string }[];
  disclaimer?: string;
  howTo?: GuideHowTo;
};

export const GUIDE_DISCLAIMER =
  "This guide is general information for Arizona homeowners. It is not legal, tax, or financial advice. Foreclosure, probate, lien, and tax rules can change, and every file is different. Talk with an Arizona attorney, a title company, or a HUD-approved housing counselor about your situation before you sign anything.";

export const SELLER_GUIDES: SellerGuide[] = [
  {
    slug: "arizona-foreclosure-timeline",
    path: "/sell/guides/arizona-foreclosure-timeline",
    title: "Arizona Foreclosure Timeline: Trustee Sale Basics | Highlander REI",
    description:
      "A plain-language overview of Arizona's non-judicial trustee sale timeline, what notices usually mean, and when a cash sale may still be possible. Not legal advice.",
    h1: "Arizona foreclosure timeline: what a trustee sale usually looks like",
    eyebrow: "Arizona seller guide",
    intro:
      "Arizona is primarily a non-judicial foreclosure state. That means many home loans can move from missed payments to a trustee sale without a full court case. The calendar is often measured in weeks after a notice is recorded, which is why homeowners who still have equity usually want a clear picture early.",
    sections: [
      {
        title: "Missed payments come first",
        body: [
          "A foreclosure file usually starts with default: missed mortgage payments, unpaid taxes or insurance that the lender advanced, or another breach of the loan documents. Late fees and collection letters often arrive before any public notice.",
          "If you can catch up, reinstatement or a repayment plan may still be possible. A HUD-approved housing counselor can walk through those options. Selling is one path, not the only path.",
        ],
      },
      {
        title: "Notice of trustee sale",
        body: [
          "In a typical Arizona non-judicial foreclosure, a notice of trustee sale is recorded and the sale is scheduled. After that recording, the remaining time is limited. County recording practices and the loan documents control the exact dates, so the notice itself is the document that matters.",
          "A listing on the MLS does not pause a trustee sale. Showings, inspections, and a buyer's loan can take longer than the remaining calendar. That is why some Arizona homeowners look at a cash sale once a notice is recorded.",
        ],
      },
      {
        title: "What a sale can and cannot do",
        body: [
          "If a sale can pay off the loan, liens, and closing costs, closing can transfer the house and generally stop the trustee sale. An offer alone does not stop it. Title has to finish the payoff.",
          "If the numbers are short, a standard cash purchase may not work. That is a different conversation, and it is better to know early. Highlander REI is a real estate investment company, not a law firm, and cannot give legal advice or stop a sale by itself.",
        ],
      },
      {
        title: "What to gather if you call",
        body: [
          "A recent mortgage statement, any default or trustee-sale notice, a rough payoff, HOA balance, and a list of other liens are enough to start. We can tell you quickly whether a purchase looks realistic and what timeline title would need.",
        ],
      },
    ],
    faqs: [
      {
        q: "How long does an Arizona trustee sale take after the notice is recorded?",
        a: "The remaining time is limited and is controlled by the notice, the loan documents, and Arizona law. Treat the date on the notice as the deadline that matters, and get advice early rather than waiting for the auction week.",
      },
      {
        q: "Can I sell my Arizona house after a trustee sale is scheduled?",
        a: "Often yes, if there is enough time for title work and the sale price covers the payoff. The closer the auction date, the harder it gets.",
      },
      {
        q: "Does a cash offer stop the foreclosure?",
        a: "No. A completed closing that pays off the loan generally stops the trustee sale. An offer by itself does not.",
      },
      {
        q: "Is this legal advice?",
        a: "No. This is a general overview. For rights, reinstatement, or bankruptcy questions, talk with an Arizona attorney or a HUD-approved housing counselor.",
      },
    ],
    relatedPaths: [
      { href: "/sell/foreclosure", label: "Sell before foreclosure" },
      { href: "/sell/behind-on-payments", label: "Behind on payments" },
      { href: "/sell/bankruptcy", label: "Bankruptcy and a house sale" },
      { href: "/sell/tax-liens", label: "Tax liens" },
      { href: "/sell/phoenix", label: "Sell in Phoenix" },
      { href: "/sell/tucson", label: "Sell in Tucson" },
    ],
  },
  {
    slug: "maricopa-county-probate-home-sale",
    path: "/sell/guides/maricopa-county-probate-home-sale",
    title: "Selling a Probate House in Maricopa County | Highlander REI",
    description:
      "A practical overview of selling an inherited or probate house in Maricopa County, Arizona: who can sign, what title usually needs, and how an as-is sale can work. Not legal advice.",
    h1: "Selling a probate or inherited house in Maricopa County",
    eyebrow: "Arizona seller guide",
    intro:
      "An inherited house in Phoenix, Mesa, Scottsdale, or elsewhere in Maricopa County often comes with a to-do list nobody asked for: utilities, insurance, HOA dues, a yard in July, and heirs who live in different states. Some estates need probate. Others pass through a trust. The first question is almost always the same: who has authority to sell?",
    sections: [
      {
        title: "Probate, trusts, and who can sign",
        body: [
          "Arizona probate can be informal or formal depending on the estate. Title will need the right documents before closing — letters, a trustee certificate, or other proof of authority. If the house is in a trust, the successor trustee is often the person who can sell.",
          "If several heirs must sign, say so early. Disagreements are easier to surface before a closing date is set. This guide cannot tell you which procedure your estate needs.",
        ],
      },
      {
        title: "What title usually asks for",
        body: [
          "Expect questions about the death certificate, the will or trust, who the personal representative or trustee is, and whether any creditor claims or liens are open. A reverse mortgage, HOA balance, or unpaid taxes can all affect the net to the estate.",
          "Out-of-state heirs can often close remotely once authority is clear. You do not have to fly in for every step.",
        ],
      },
      {
        title: "The house itself",
        body: [
          "Many inherited Maricopa County houses still have belongings inside, deferred maintenance, or a pool that sat through a Valley summer. An as-is cash sale can skip the estate sale, the cleanout, and the repair list. Take what matters and leave the rest.",
          "Carrying costs continue while the family decides: insurance, power for the AC, pool service, and HOA dues. If nobody plans to keep the house, a known closing date can stop those bills.",
        ],
      },
      {
        title: "Pima County and the rest of Arizona",
        body: [
          "The same questions come up in Tucson and elsewhere in Arizona. County probate practice can differ, but title still needs authority to transfer. Tell us where the estate stands and we will loop in title early.",
        ],
      },
    ],
    faqs: [
      {
        q: "Can I sell an inherited Maricopa County house before probate is finished?",
        a: "Sometimes a sale can be lined up while probate is underway, but closing usually needs legal authority to transfer title. We can start the conversation now and close when the paperwork allows.",
      },
      {
        q: "Do all heirs have to agree?",
        a: "Title will follow Arizona law and the estate documents. If several heirs must sign, we can work with that. Surface disagreements early.",
      },
      {
        q: "Do we have to clean out the house first?",
        a: "No. We buy inherited Arizona houses as-is, including homes that still have furniture and household goods inside.",
      },
      {
        q: "Is this legal advice?",
        a: "No. Probate procedure depends on the estate. Talk with an Arizona probate attorney or the estate's counsel about authority to sell.",
      },
    ],
    relatedPaths: [
      { href: "/sell/inherited-property", label: "Inherited property" },
      { href: "/sell/vacant-house", label: "Vacant house" },
      { href: "/sell/hoarder-house", label: "Hoarder / major repairs" },
      { href: "/sell/mesa", label: "Sell in Mesa" },
      { href: "/sell/peoria", label: "Sell in Peoria" },
      { href: "/sell/tucson", label: "Sell in Tucson" },
    ],
  },
  {
    slug: "selling-house-as-is-liens-repairs-arizona",
    path: "/sell/guides/selling-house-as-is-liens-repairs-arizona",
    title: "Selling an Arizona House As-Is With Liens or Repairs | Highlander REI",
    description:
      "How as-is cash sales work in Arizona when a house needs repairs or has mortgage, tax, HOA, or other liens. General information, not legal or tax advice.",
    h1: "Selling an Arizona house as-is when there are repairs or liens",
    eyebrow: "Arizona seller guide",
    intro:
      "Arizona houses take a beating from sun, monsoon storms, hard water, and long summers. Roofs age, stucco cracks, AC units fail, and pools need plaster. At the same time, title may show a mortgage, HOA balance, tax lien, or judgment. An as-is cash sale can still work when those items are disclosed and the numbers support a payoff.",
    sections: [
      {
        title: "What as-is means here",
        body: [
          "As-is means you do not have to repair, paint, stage, or clean out the house before closing. It does not mean hidden problems should stay hidden. Roof leaks, foundation movement, unpermitted work, and HOA violations change the offer. They do not mean you have to fix them first.",
          "A retail buyer often reopens the price after inspection. A cash as-is sale is meant to avoid that second negotiation, as long as the condition was described honestly up front.",
        ],
      },
      {
        title: "Common Arizona repair issues",
        body: [
          "Monsoon roof leaks, aging swamp-to-AC conversions, cracked pool plaster, galvanized plumbing, and sun-baked exteriors are all normal. Fire or water damage, vacant houses, and rental wear are in range too.",
          "You can leave furniture and junk. The point of an as-is sale is that the house does not have to become a project before you can move on.",
        ],
      },
      {
        title: "Liens, taxes, and HOA balances",
        body: [
          "A mortgage payoff, HOA dues, special assessments, property-tax balances, and recorded liens are usually paid from seller proceeds at closing. Title orders the statements. If the sale price cannot cover those items, a standard purchase may not close.",
          "Tell us about known liens early. A surprise payoff found late can delay or kill a closing, cash or financed.",
        ],
      },
      {
        title: "When a cash sale is the simpler path",
        body: [
          "If the house needs work a retail buyer will not take on, or the calendar is tight because of payments, probate, or a move, a cash sale can be cleaner. If the house is updated and you have time, listing may net more. We can give you a cash number so you can compare.",
        ],
      },
    ],
    faqs: [
      {
        q: "Do I need to repair anything before an as-is sale?",
        a: "No. We buy Arizona houses as-is. Repairs, cleaning, and trash-out happen after closing. Disclose known issues so the offer reflects the work.",
      },
      {
        q: "Can I sell if there are liens or back taxes?",
        a: "Often yes, if the sale price can cover the payoffs and closing costs. Title pays those items from the proceeds at closing.",
      },
      {
        q: "What if the HOA has a balance or a violation?",
        a: "Share what you know. HOA balances are commonly paid at closing. Open violations can affect the offer and the transfer.",
      },
      {
        q: "Is this tax or legal advice?",
        a: "No. Lien priority, tax consequences, and title requirements depend on the file. Talk with title, a tax advisor, or an Arizona attorney as needed.",
      },
    ],
    relatedPaths: [
      { href: "/sell/sell-as-is", label: "Sell as-is" },
      { href: "/sell/tax-liens", label: "Tax liens" },
      { href: "/sell/code-violations", label: "Code violations" },
      { href: "/sell/problem-tenants", label: "Problem tenants" },
      { href: "/sell/cash", label: "Cash offer" },
      { href: "/sell/phoenix", label: "Sell in Phoenix" },
    ],
  },
  ...PHASE5_GUIDES,
];

export function getSellerGuide(slug: string): SellerGuide | undefined {
  return SELLER_GUIDES.find((guide) => guide.slug === slug);
}

export const GUIDE_PATHS = ["/sell/guides", ...SELLER_GUIDES.map((guide) => guide.path)];

export function guideFaqs(guide: SellerGuide): FaqItem[] {
  return guide.faqs;
}

export function guideTitle(guide: SellerGuide): Localized {
  return { en: guide.title, es: guide.title };
}
