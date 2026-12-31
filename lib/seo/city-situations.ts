import type { FaqItem } from "./jsonld";

export type CitySituationKind = "foreclosure" | "inherited";

export type CitySituationPage = {
  slug: string;
  citySlug: string;
  situationSlug: CitySituationKind;
  path: string;
  cityName: string;
  situationName: string;
  title: string;
  description: string;
  h1: string;
  eyebrow: string;
  intro: string;
  localContext: string;
  highlights: { title: string; body: string }[];
  sections: { title: string; body: string }[];
  faqs: FaqItem[];
  relatedPaths: { href: string; label: string }[];
  disclaimer: string;
};

export const CITY_SITUATION_CITIES = ["phoenix", "mesa", "glendale", "chandler", "gilbert", "peoria"] as const;
export const CITY_SITUATION_KINDS = ["foreclosure", "inherited"] as const;

const FORECLOSURE_DISCLAIMER =
  "This page is general information for Arizona homeowners. It is not legal, tax, or financial advice. A notice of trustee sale, reinstatement rights, and payoff amounts depend on the loan documents and Arizona law. Talk with an Arizona attorney or a HUD-approved housing counselor before you rely on any timeline.";

const INHERITED_DISCLAIMER =
  "This page is general information for Arizona families. It is not legal or tax advice. Probate, trust administration, and who can sign a deed depend on the estate documents and Maricopa County Superior Court procedure. Talk with an Arizona probate attorney or the estate's counsel about authority to sell.";

export const CITY_SITUATION_PAGES: CitySituationPage[] = [
  {
    slug: "phoenix-foreclosure",
    citySlug: "phoenix",
    situationSlug: "foreclosure",
    path: "/sell/phoenix/foreclosure",
    cityName: "Phoenix",
    situationName: "Foreclosure",
    title: "Sell a Phoenix House Before Foreclosure | Highlander REI",
    description:
      "Facing a trustee sale on a Phoenix house? Learn how Maricopa County timing, city neighborhoods, and a cash close can work before auction. Not legal advice.",
    h1: "Facing foreclosure on a Phoenix house? The trustee-sale calendar is local.",
    eyebrow: "Phoenix foreclosure",
    intro:
      "Phoenix foreclosure files do not all look the same. A 1950s block house in Maryvale (85033, 85035), a hillside home in Ahwatukee (85044, 85045), and a rental near South Phoenix (85040, 85041) can share the same Maricopa County trustee-sale process and still have very different repair lists, HOA issues, and buyer pools. If a notice of trustee sale is already recorded, the remaining weeks matter more than a listing slogan.",
    localContext:
      "Maricopa County Recorder filings, not a City of Phoenix hearing, usually drive the public foreclosure calendar. City of Phoenix Neighborhood Services cases, unpaid utilities, or an HOA balance can still slow title. A live MLS listing in Arcadia or Desert Ridge does not pause a trustee sale. Cash can close faster when the payoff, liens, and occupancy are clear. Highlander REI is a buyer, not a law firm, and cannot stop a sale by itself.",
    highlights: [
      {
        title: "Maryvale to Ahwatukee",
        body: "We underwrite the Phoenix pocket. A west-side rental and an Ahwatukee house are not the same comps, even if both have a trustee-sale date.",
      },
      {
        title: "Bring the notice",
        body: "The recorded notice, sale date, and a rough payoff tell us whether title can still finish before auction week.",
      },
      {
        title: "As-is in Phoenix heat",
        body: "Failed AC, monsoon roof leaks, and pool equipment problems are common. You do not need to repair them to talk about a cash close.",
      },
    ],
    sections: [
      {
        title: "Phoenix neighborhoods where foreclosure timing shows up",
        body: "We see Phoenix files from Maryvale and Alhambra, Sunnyslope, Encanto-area ranches, Laveen, South Phoenix, and Ahwatukee. Some houses are owner-occupied. Others are rentals with tenants who will not leave for showings. Occupancy changes the calendar, not the need to read the trustee-sale notice first.",
      },
      {
        title: "Why a Phoenix listing often loses the race",
        body: "Photography, weekend showings in July, inspection, and a financed buyer's underwriting can take longer than the weeks left after a Maricopa County notice. If the house also needs a roof or has code notes with the City of Phoenix, retail buyers often walk. A cash sale is one path when the numbers can still pay off the loan.",
      },
      {
        title: "What we need to review a Phoenix foreclosure file",
        body: "A mortgage statement, the notice of trustee sale, HOA contact if any, solar papers if any, and who lives in the house. If the payoff is higher than a realistic sale price, a standard purchase may not work. Better to know that early.",
      },
      {
        title: "City of Phoenix issues that still matter at closing",
        body: "Open permits, unpermitted patio covers, and Neighborhood Services cases come up on older Phoenix houses. They do not automatically kill a cash sale. They do change the offer and the title checklist. Tell us what you know.",
      },
    ],
    faqs: [
      {
        q: "Can I sell a Phoenix house after a trustee sale is scheduled?",
        a: "Often yes, if there is enough time for Maricopa County title work and the price covers the payoff. The closer the auction date, the harder it gets. An offer alone does not stop the sale.",
      },
      {
        q: "Does a Phoenix MLS listing pause foreclosure?",
        a: "No. A listing does not pause a trustee sale. Showings and a buyer's loan can take longer than the remaining calendar.",
      },
      {
        q: "Do you buy Phoenix houses in foreclosure that need repairs?",
        a: "Yes. We buy as-is, including houses with roof, AC, pool, or interior work. Disclose what you know so the offer matches the real condition.",
      },
      {
        q: "Is this legal advice for a Phoenix foreclosure?",
        a: "No. For reinstatement, bankruptcy, or rights under the loan documents, talk with an Arizona attorney or a HUD-approved housing counselor.",
      },
    ],
    relatedPaths: [
      { href: "/sell/phoenix", label: "Sell in Phoenix" },
      { href: "/sell/foreclosure", label: "Arizona foreclosure" },
      { href: "/sell/phoenix/inherited", label: "Inherited house in Phoenix" },
      { href: "/sell/guides/arizona-foreclosure-timeline", label: "Arizona foreclosure timeline" },
      { href: "/sell/maryvale", label: "Maryvale" },
      { href: "/sell/south-phoenix", label: "South Phoenix" },
    ],
    disclaimer: FORECLOSURE_DISCLAIMER,
  },
  {
    slug: "phoenix-inherited",
    citySlug: "phoenix",
    situationSlug: "inherited",
    path: "/sell/phoenix/inherited",
    cityName: "Phoenix",
    situationName: "Inherited / probate",
    title: "Sell an Inherited or Probate House in Phoenix | Highlander REI",
    description:
      "Inherited a Phoenix house? Overview of Maricopa County Superior Court probate, who can sign, vacant-house carrying costs, and as-is cash sales. Not legal advice.",
    h1: "Inherited a Phoenix house? Authority to sell comes before the cleanout.",
    eyebrow: "Phoenix inherited / probate",
    intro:
      "A Phoenix inheritance often means a house that sat through a Valley summer: AC off or running, a pool turning, mail piled up, and heirs in different states. Some estates go through Maricopa County Superior Court probate. Others pass through a trust. The first practical question is who can sign the deed, not whether the kitchen is updated.",
    localContext:
      "Maricopa County Superior Court probate is centered in downtown Phoenix. Title will still need letters, a trustee certificate, or other proof of authority before a Phoenix closing. City of Phoenix utility bills, HOA dues in Ahwatukee or Desert Ridge, and a vacant house in Maryvale keep adding cost while the family decides. Out-of-state heirs can often close remotely once authority is clear.",
    highlights: [
      {
        title: "Leave the belongings",
        body: "Take photos, papers, and keepsakes. Furniture and household goods can stay. We handle the Phoenix cleanout after closing.",
      },
      {
        title: "Downtown probate, local house",
        body: "The court file may be in downtown Phoenix even if the house is in Laveen, Sunnyslope, or Ahwatukee. Title still cares about the property address.",
      },
      {
        title: "Summer vacancy costs",
        body: "Insurance, power for the AC, pool service, and yard work continue. A known closing date can stop those Phoenix carrying costs.",
      },
    ],
    sections: [
      {
        title: "Phoenix houses families inherit",
        body: "We see inherited Phoenix houses in Maryvale, Alhambra, Sunnyslope, Arcadia-adjacent pockets, Encanto, Laveen, South Phoenix, and Ahwatukee. Some are paid off. Others still have a mortgage, reverse mortgage, or HOA balance. The estate's net depends on those payoffs, not on a citywide average.",
      },
      {
        title: "Probate, trusts, and several heirs",
        body: "If the house is in a trust, the successor trustee is often the person who can sell. If several heirs must sign, say so early. Disagreements are easier to surface before a Phoenix closing date is set. This page cannot tell you which procedure your estate needs.",
      },
      {
        title: "Vacant Phoenix houses in July",
        body: "A vacant house in Phoenix is not idle. Monsoon leaks, pool chemistry, and HOA notices show up quickly. Neighbors and the city may also notice tall grass or an open gate. An as-is sale can skip the estate sale and the repair list.",
      },
      {
        title: "What title usually asks the Phoenix estate",
        body: "Expect questions about the death certificate, will or trust, personal representative or trustee, and open liens. A reverse mortgage or unpaid property taxes can change the net. Share what you know so title can order the right statements.",
      },
    ],
    faqs: [
      {
        q: "Can we sell a Phoenix probate house before the court case is finished?",
        a: "Sometimes a sale can be lined up while probate is underway, but closing usually needs legal authority to transfer title. We can start now and close when the paperwork allows.",
      },
      {
        q: "Do all Phoenix heirs have to fly in to close?",
        a: "Not always. Out-of-state heirs can often sign remotely once Maricopa County title has the right authority documents.",
      },
      {
        q: "Do we have to clean out the Phoenix house first?",
        a: "No. We buy inherited Phoenix houses as-is, including homes that still have furniture and household goods inside.",
      },
      {
        q: "Is this probate legal advice?",
        a: "No. Talk with an Arizona probate attorney or the estate's counsel about Maricopa County Superior Court procedure and who can sell.",
      },
    ],
    relatedPaths: [
      { href: "/sell/phoenix", label: "Sell in Phoenix" },
      { href: "/sell/inherited-property", label: "Inherited property" },
      { href: "/sell/phoenix/foreclosure", label: "Phoenix foreclosure" },
      { href: "/sell/guides/maricopa-county-probate-home-sale", label: "Maricopa probate guide" },
      { href: "/sell/vacant-house", label: "Vacant house" },
      { href: "/sell/laveen", label: "Laveen" },
    ],
    disclaimer: INHERITED_DISCLAIMER,
  },
  {
    slug: "mesa-foreclosure",
    citySlug: "mesa",
    situationSlug: "foreclosure",
    path: "/sell/mesa/foreclosure",
    cityName: "Mesa",
    situationName: "Foreclosure",
    title: "Sell a Mesa House Before Foreclosure | Highlander REI",
    description:
      "Behind on a Mesa mortgage or facing a trustee sale? Local East Valley context for older Mesa houses, rentals, and Maricopa County timing. Not legal advice.",
    h1: "Mesa foreclosure: older East Valley houses still run on the county clock.",
    eyebrow: "Mesa foreclosure",
    intro:
      "Mesa has a deep stock of long-time owners, seasonal residents, and landlords. A ranch near downtown Mesa (85201, 85210), a Dobson Ranch house (85202), and a later build toward Eastmark (85212) can all face the same Maricopa County trustee-sale process. The houses differ. The calendar does not wait for a Mesa listing to find a financed buyer.",
    localContext:
      "Trustee-sale notices for Mesa houses are recorded in Maricopa County, not at Mesa City Hall. Older west and central Mesa homes often have original roofs, aging plumbing, and dated interiors that retail buyers reopen after inspection. If a tenant is in place near Main Street or west Mesa, showings get harder. A cash as-is sale can skip that second negotiation when the payoff still works.",
    highlights: [
      {
        title: "West Mesa vs Eastmark",
        body: "A 1970s Mesa house and a newer Eastmark home are different comps. We price the pocket, then check whether the foreclosure payoff still fits.",
      },
      {
        title: "Rentals on a short clock",
        body: "Occupied Mesa rentals headed toward foreclosure rarely have time for a vacant retail listing. We can buy occupied.",
      },
      {
        title: "HOA packets in Dobson Ranch",
        body: "Some Mesa communities need HOA resale documents. Order them early if a trustee-sale date is already set.",
      },
    ],
    sections: [
      {
        title: "Where Mesa foreclosure files usually sit",
        body: "We look at houses across Mesa, including downtown and west Mesa, Dobson Ranch, Red Mountain, Las Sendas, and Eastmark. Long-time owners sometimes have equity and a short fuse. Landlords sometimes have a tenant, deferred maintenance, and missed payments at the same time.",
      },
      {
        title: "Why Mesa retail buyers struggle with the remaining weeks",
        body: "A Mesa listing still needs photos, showings, inspection, and often a loan. Older roofs and original systems give financed buyers a reason to renegotiate. If the trustee-sale date is measured in weeks, that second negotiation can miss the window.",
      },
      {
        title: "Seasonal owners and vacant Mesa houses",
        body: "Some Mesa owners spend summers elsewhere. A vacant house still needs insurance, utilities, and a watch on the pool or yard. If payments are already behind, vacancy plus a trustee-sale notice is a tight combination. Tell us the occupancy and the sale date.",
      },
      {
        title: "What to gather for a Mesa foreclosure conversation",
        body: "Mortgage statement, notice of trustee sale, HOA contact, lease if tenant-occupied, and a rough list of repairs. We can say quickly whether a cash close looks realistic before auction week.",
      },
    ],
    faqs: [
      {
        q: "Can I sell a Mesa house after the trustee sale is scheduled?",
        a: "Often yes, if title can finish and the price covers the payoff. Bring the notice and sale date so we can talk about the real remaining time.",
      },
      {
        q: "Do you buy older Mesa houses in foreclosure as-is?",
        a: "Yes. Original roofs, aging plumbing, and dated interiors are common in Mesa. You do not need to remodel before a cash offer.",
      },
      {
        q: "What if a tenant is still in the Mesa house?",
        a: "We can review occupied Mesa rentals. You do not have to deliver the house vacant for a cash conversation.",
      },
      {
        q: "Is this legal advice for Mesa foreclosure?",
        a: "No. For rights, reinstatement, or bankruptcy questions, talk with an Arizona attorney or a HUD-approved housing counselor.",
      },
    ],
    relatedPaths: [
      { href: "/sell/mesa", label: "Sell in Mesa" },
      { href: "/sell/foreclosure", label: "Arizona foreclosure" },
      { href: "/sell/mesa/inherited", label: "Inherited house in Mesa" },
      { href: "/sell/guides/arizona-foreclosure-timeline", label: "Foreclosure timeline" },
      { href: "/sell/behind-on-payments", label: "Behind on payments" },
      { href: "/sell/gilbert", label: "Gilbert" },
    ],
    disclaimer: FORECLOSURE_DISCLAIMER,
  },
  {
    slug: "mesa-inherited",
    citySlug: "mesa",
    situationSlug: "inherited",
    path: "/sell/mesa/inherited",
    cityName: "Mesa",
    situationName: "Inherited / probate",
    title: "Sell an Inherited or Probate House in Mesa | Highlander REI",
    description:
      "Inherited a Mesa house? Practical notes on Maricopa County probate, out-of-state heirs, older East Valley homes, and as-is sales. Not legal advice.",
    h1: "Inherited a Mesa house? Start with who can sign, then the house.",
    eyebrow: "Mesa inherited / probate",
    intro:
      "Mesa inheritances often involve a parent who lived in the house for decades. The kitchen may be original, the garage full, and the heirs spread across Arizona and other states. Some files need Maricopa County Superior Court probate. Others use a trust. Either way, title needs authority before a Mesa closing.",
    localContext:
      "The probate court file is in Maricopa County, even when the house is in Mesa. Older Mesa neighborhoods near 85201 and 85210 often still hold a lifetime of belongings. Dobson Ranch and Las Sendas may add HOA transfer rules. A vacant Mesa house in summer still needs power, insurance, and someone watching the property while the estate decides.",
    highlights: [
      {
        title: "Long-time Mesa owners",
        body: "Original interiors and deferred maintenance are normal. The estate does not have to remodel a Mesa house before talking with a cash buyer.",
      },
      {
        title: "Heirs outside the East Valley",
        body: "If nobody lives nearby, we can walk the house and title can coordinate remote signing once the estate can sell.",
      },
      {
        title: "HOA and 55+ pockets",
        body: "Some Mesa communities have transfer rules. Share the HOA contact so those documents start early.",
      },
    ],
    sections: [
      {
        title: "Mesa houses families inherit",
        body: "We see inherited Mesa houses near downtown, west Mesa, Dobson Ranch, Red Mountain, Las Sendas, and Eastmark. Some are paid off. Others still have a mortgage or reverse mortgage. The estate's walk-away number depends on those payoffs and the house condition.",
      },
      {
        title: "Cleanout is optional",
        body: "An estate sale can take weeks and still leave furniture. If the family wants the keepsakes and not the project, an as-is Mesa sale can close with belongings left behind. Take what matters.",
      },
      {
        title: "When several heirs must agree",
        body: "If siblings disagree about listing versus selling as-is, surface that before a closing date. Title will follow Arizona law and the estate documents. We can work with multiple signers once authority is clear.",
      },
      {
        title: "Carrying costs while Mesa probate moves",
        body: "Insurance, utilities, pool care, and HOA dues continue. If nobody plans to keep the Mesa house, a known cash closing date can stop those bills after authority and title are ready.",
      },
    ],
    faqs: [
      {
        q: "Can we sell an inherited Mesa house before probate is finished?",
        a: "A sale can sometimes be lined up during probate, but closing usually needs legal authority. We can start the conversation now.",
      },
      {
        q: "Do we have to empty a Mesa inherited house?",
        a: "No. We buy as-is, including Mesa houses that still have furniture and household goods inside.",
      },
      {
        q: "What if the heirs live outside Arizona?",
        a: "We can walk the Mesa house and title can often coordinate a remote closing once the estate has authority to sell.",
      },
      {
        q: "Is this legal advice for a Mesa probate sale?",
        a: "No. Talk with an Arizona probate attorney about Maricopa County procedure and who can sign.",
      },
    ],
    relatedPaths: [
      { href: "/sell/mesa", label: "Sell in Mesa" },
      { href: "/sell/inherited-property", label: "Inherited property" },
      { href: "/sell/mesa/foreclosure", label: "Mesa foreclosure" },
      { href: "/sell/guides/maricopa-county-probate-home-sale", label: "Maricopa probate guide" },
      { href: "/sell/vacant-house", label: "Vacant house" },
      { href: "/sell/chandler", label: "Chandler" },
    ],
    disclaimer: INHERITED_DISCLAIMER,
  },
  {
    slug: "glendale-foreclosure",
    citySlug: "glendale",
    situationSlug: "foreclosure",
    path: "/sell/glendale/foreclosure",
    cityName: "Glendale",
    situationName: "Foreclosure",
    title: "Sell a Glendale House Before Foreclosure | Highlander REI",
    description:
      "Facing foreclosure in Glendale, AZ? West Valley context for older core neighborhoods, Arrowhead, and Maricopa County trustee-sale timing. Not legal advice.",
    h1: "Glendale foreclosure: west Valley houses still follow the Maricopa County notice.",
    eyebrow: "Glendale foreclosure",
    intro:
      "Glendale stretches from older neighborhoods near downtown and Grand Avenue (85301, 85302) through 1980s tracts to later growth around Arrowhead (85308, 85310). A trustee-sale notice does not care which pocket the house sits in. What changes is the repair list, the buyer pool, and whether a west Valley listing can finish before the auction date.",
    localContext:
      "Glendale foreclosure filings still run through Maricopa County. City of Glendale code or water bills can appear on older core houses. Arrowhead-area HOAs may need resale documents. Sports-district traffic does not pause a trustee sale. If the remaining time is short, a cash as-is sale is often more realistic than waiting on a financed buyer.",
    highlights: [
      {
        title: "Core Glendale vs Arrowhead",
        body: "An older house near 85301 and a later Arrowhead home are different comps. We underwrite the Glendale pocket, then the payoff.",
      },
      {
        title: "West Valley repair wear",
        body: "Aging roofs, original windows, and tired HVAC are common. You do not need to repair them before a cash conversation.",
      },
      {
        title: "Bring the county notice",
        body: "The recorded notice and sale date matter more than a City of Glendale mailing. Share both the loan papers and any city or HOA letters.",
      },
    ],
    sections: [
      {
        title: "Glendale areas where foreclosure files show up",
        body: "We review Glendale houses near downtown and Catlin Court, west Glendale, the 1980s tracts, and Arrowhead / north Glendale. Some are owner-occupied. Others are rentals. Occupancy and condition change the offer, not the need to read the trustee-sale date first.",
      },
      {
        title: "Why a Glendale listing can miss the window",
        body: "West Valley retail buyers often ask for roof, window, or HVAC credits after inspection. That renegotiation takes time a trustee-sale calendar may not have. A cash sale is meant to avoid that second round when the payoff still works.",
      },
      {
        title: "Older core houses and city notes",
        body: "Houses near Grand Avenue and the older core sometimes have unpermitted work, aging electrical, or city notices. Tell us what you know. Those items change price. They do not mean you have to finish a repair list before talking.",
      },
      {
        title: "What we need on a Glendale foreclosure file",
        body: "Mortgage statement, notice of trustee sale, HOA contact if any, and who lives in the house. If the numbers cannot cover the payoff, we will say so early.",
      },
    ],
    faqs: [
      {
        q: "Can I sell a Glendale house after a trustee sale is scheduled?",
        a: "Often yes, if Maricopa County title can finish and the price covers the payoff. The auction date on the notice is the deadline that matters.",
      },
      {
        q: "Do you buy older Glendale houses in foreclosure?",
        a: "Yes. We buy as-is across Glendale, including older core houses and later Arrowhead-area homes.",
      },
      {
        q: "Does a Glendale listing stop the trustee sale?",
        a: "No. A listing does not pause the sale. A completed closing that pays off the loan generally does.",
      },
      {
        q: "Is this legal advice for Glendale foreclosure?",
        a: "No. Talk with an Arizona attorney or a HUD-approved housing counselor about rights and reinstatement.",
      },
    ],
    relatedPaths: [
      { href: "/sell/glendale", label: "Sell in Glendale" },
      { href: "/sell/foreclosure", label: "Arizona foreclosure" },
      { href: "/sell/glendale/inherited", label: "Inherited house in Glendale" },
      { href: "/sell/guides/arizona-foreclosure-timeline", label: "Foreclosure timeline" },
      { href: "/sell/peoria", label: "Peoria" },
      { href: "/sell/phoenix", label: "Phoenix" },
    ],
    disclaimer: FORECLOSURE_DISCLAIMER,
  },
  {
    slug: "glendale-inherited",
    citySlug: "glendale",
    situationSlug: "inherited",
    path: "/sell/glendale/inherited",
    cityName: "Glendale",
    situationName: "Inherited / probate",
    title: "Sell an Inherited or Probate House in Glendale | Highlander REI",
    description:
      "Inherited a Glendale house? Notes on Maricopa County probate, older west Valley homes, Arrowhead HOAs, and as-is sales for heirs. Not legal advice.",
    h1: "Inherited a Glendale house? West Valley carrying costs keep running.",
    eyebrow: "Glendale inherited / probate",
    intro:
      "A Glendale inheritance is often a parent's house near the older core or a later home toward Arrowhead. Heirs may live in Phoenix, out of state, or both. Maricopa County Superior Court probate or a trust still decides who can sign. The house itself may need a cleanout, roof work, or nothing more than a closing date.",
    localContext:
      "The court file is county-level, but the house is a Glendale property with city utilities, possible HOA rules, and west Valley summer vacancy. Older 85301 and 85303 houses often still hold belongings. Arrowhead-area communities may need HOA transfer packets. If nobody is local, a vacant Glendale house still needs insurance and someone to check it after monsoon storms.",
    highlights: [
      {
        title: "Older core inheritances",
        body: "Long-time Glendale owners often leave original interiors. The estate does not have to update the house before an as-is sale.",
      },
      {
        title: "Arrowhead HOA transfers",
        body: "Some north Glendale communities need resale documents. Start that packet once the estate can sell.",
      },
      {
        title: "Heirs who are not local",
        body: "We can walk the Glendale house and title can coordinate remote signing after authority is clear.",
      },
    ],
    sections: [
      {
        title: "Glendale houses families inherit",
        body: "We see inherited houses near downtown Glendale, west Glendale, 1980s tracts, and Arrowhead. Some are paid off. Others still have a loan or HOA balance. We price the Glendale pocket, not a west Valley average.",
      },
      {
        title: "Probate authority before the cleanout",
        body: "Cleaning out a Glendale house before anyone can sign wastes time. Confirm who the personal representative or trustee is, then decide whether to list, sell as-is, or keep the house.",
      },
      {
        title: "Vacant west Valley houses",
        body: "A vacant Glendale house still needs power, insurance, and a check after storms. Neighbors notice quickly. If the family will not keep the house, a cash close can stop those carrying costs.",
      },
      {
        title: "What title asks the Glendale estate",
        body: "Death certificate, will or trust, letters or trustee certificate, and lien payoffs. Share known HOA or tax balances early so the estate's net is realistic.",
      },
    ],
    faqs: [
      {
        q: "Can we sell an inherited Glendale house during probate?",
        a: "Sometimes the sale can be prepared during probate, but closing usually needs legal authority to transfer title.",
      },
      {
        q: "Do we have to clean out the Glendale house?",
        a: "No. We buy inherited Glendale houses as-is, including homes with belongings still inside.",
      },
      {
        q: "What if the Glendale house is in an HOA near Arrowhead?",
        a: "Share the HOA contact. Transfer documents and balances are commonly handled through title at closing.",
      },
      {
        q: "Is this legal advice for a Glendale probate sale?",
        a: "No. Talk with an Arizona probate attorney about authority to sell.",
      },
    ],
    relatedPaths: [
      { href: "/sell/glendale", label: "Sell in Glendale" },
      { href: "/sell/inherited-property", label: "Inherited property" },
      { href: "/sell/glendale/foreclosure", label: "Glendale foreclosure" },
      { href: "/sell/guides/maricopa-county-probate-home-sale", label: "Maricopa probate guide" },
      { href: "/sell/peoria", label: "Peoria" },
      { href: "/sell/hoarder-house", label: "Major cleanout" },
    ],
    disclaimer: INHERITED_DISCLAIMER,
  },
  {
    slug: "chandler-foreclosure",
    citySlug: "chandler",
    situationSlug: "foreclosure",
    path: "/sell/chandler/foreclosure",
    cityName: "Chandler",
    situationName: "Foreclosure",
    title: "Sell a Chandler House Before Foreclosure | Highlander REI",
    description:
      "Facing foreclosure in Chandler, AZ? East Valley context for HOA communities, Ocotillo, downtown Chandler, and Maricopa County trustee-sale timing. Not legal advice.",
    h1: "Chandler foreclosure: HOA houses still run on the county trustee-sale clock.",
    eyebrow: "Chandler foreclosure",
    intro:
      "Chandler mixes older streets near downtown (85225) with master-planned communities such as Ocotillo (85249, 85248) and later southeast builds (85286). Many of those houses have HOAs, solar leases, or pools. A notice of trustee sale still comes through Maricopa County. A pretty listing in Ocotillo does not pause the auction date.",
    localContext:
      "Tech-corridor job changes and missed payments both show up in Chandler files. HOA balances, solar UCC filings, and architectural notes can slow title even when the house looks retail-ready. If the trustee-sale calendar is short, waiting on a financed buyer's appraisal and HOA review can miss the window. A cash close can work around that calendar when the payoff is covered.",
    highlights: [
      {
        title: "Ocotillo vs downtown Chandler",
        body: "A master-planned Ocotillo house and an older downtown Chandler house are different comps. We price the pocket, then the payoff.",
      },
      {
        title: "Solar and HOA paperwork",
        body: "Chandler files often include solar leases and HOA balances. Share those early if a sale date is already set.",
      },
      {
        title: "Relocation plus default",
        body: "Some Chandler owners need to leave for a job and are also behind. Tell us both clocks.",
      },
    ],
    sections: [
      {
        title: "Chandler areas we review on foreclosure files",
        body: "We look at downtown and west Chandler, the Price Road corridor, Ocotillo, and southeast Chandler. Condition ranges from updated HOA homes to houses with deferred pool or roof work. The trustee-sale notice is still the first document that matters.",
      },
      {
        title: "Why Chandler retail sales can stall",
        body: "HOA documents, solar transfers, appraisals, and buyer inspections all take time. If a notice is recorded, those steps can outlast the remaining weeks. A cash buyer can often close on a shorter Chandler timeline when title is clear enough.",
      },
      {
        title: "Updated houses can still be in default",
        body: "Foreclosure is not only a repair story. A well-kept Chandler house can still be behind on payments after a job loss or rate change. We can review the payoff and timeline without asking you to stage the house.",
      },
      {
        title: "What to send for a Chandler foreclosure review",
        body: "Mortgage statement, trustee-sale notice, HOA contact, solar papers if any, and occupancy. We will say quickly whether a cash close looks realistic.",
      },
    ],
    faqs: [
      {
        q: "Can I sell a Chandler house after a trustee sale is scheduled?",
        a: "Often yes, if title can finish and the price covers the payoff, HOA items, and other liens. The notice date is the deadline that matters.",
      },
      {
        q: "Do Chandler HOA rules stop a cash sale?",
        a: "Usually they add documents, not a ban. Share the HOA contact so title can order the packet early.",
      },
      {
        q: "What if the Chandler house has a solar lease?",
        a: "Tell us up front. Solar leases and loans affect title and the offer. They do not automatically block a cash conversation.",
      },
      {
        q: "Is this legal advice for Chandler foreclosure?",
        a: "No. Talk with an Arizona attorney or a HUD-approved housing counselor about rights and reinstatement.",
      },
    ],
    relatedPaths: [
      { href: "/sell/chandler", label: "Sell in Chandler" },
      { href: "/sell/foreclosure", label: "Arizona foreclosure" },
      { href: "/sell/chandler/inherited", label: "Inherited house in Chandler" },
      { href: "/sell/guides/arizona-foreclosure-timeline", label: "Foreclosure timeline" },
      { href: "/sell/gilbert", label: "Gilbert" },
      { href: "/sell/relocation", label: "Relocation" },
    ],
    disclaimer: FORECLOSURE_DISCLAIMER,
  },
  {
    slug: "chandler-inherited",
    citySlug: "chandler",
    situationSlug: "inherited",
    path: "/sell/chandler/inherited",
    cityName: "Chandler",
    situationName: "Inherited / probate",
    title: "Sell an Inherited or Probate House in Chandler | Highlander REI",
    description:
      "Inherited a Chandler house? Maricopa County probate notes, HOA and solar transfers, Ocotillo vs downtown, and as-is sales. Not legal advice.",
    h1: "Inherited a Chandler house? HOA and solar papers matter as much as probate.",
    eyebrow: "Chandler inherited / probate",
    intro:
      "Chandler inheritances often involve a house in an HOA, sometimes with a pool or solar lease, and heirs who may already live outside the East Valley. Maricopa County Superior Court probate or a trust decides who can sign. After that, title still needs the Chandler HOA packet and any solar transfer before closing.",
    localContext:
      "Ocotillo and southeast Chandler communities commonly have association rules. Downtown Chandler houses may be older and hold more belongings. Either way, a vacant Chandler house still needs insurance, pool care, and HOA dues while the estate decides. Out-of-state heirs can often close remotely once authority is clear.",
    highlights: [
      {
        title: "HOA transfer packets",
        body: "Start the Chandler HOA documents once the estate can sell. Waiting until the last week is how closings slip.",
      },
      {
        title: "Solar leases on inherited homes",
        body: "If the parent had solar, find the lease or loan papers. Title will ask.",
      },
      {
        title: "As-is, including a lived-in house",
        body: "The estate does not have to update an Ocotillo or downtown Chandler house before a cash sale.",
      },
    ],
    sections: [
      {
        title: "Chandler houses families inherit",
        body: "We see inherited houses near downtown Chandler, west Chandler, Ocotillo, and southeast 85286. Some look retail-ready. Others need pool, roof, or interior work. We price the Chandler pocket either way.",
      },
      {
        title: "Probate first, then the association",
        body: "An HOA cannot transfer a house the estate cannot sell. Confirm the personal representative or trustee, then order HOA and solar documents. This page cannot tell you which probate path your estate needs.",
      },
      {
        title: "Carrying costs in Chandler HOAs",
        body: "Dues, insurance, pool service, and utilities continue. If the family will not keep the house, a known closing date can stop those bills after title is ready.",
      },
      {
        title: "Several heirs and a Chandler house",
        body: "If siblings disagree about listing versus selling as-is, say so early. We can work with multiple signers once authority is clear.",
      },
    ],
    faqs: [
      {
        q: "Can we sell an inherited Chandler house before probate ends?",
        a: "A sale can sometimes be prepared during probate, but closing usually needs legal authority to transfer title.",
      },
      {
        q: "Does a Chandler HOA have to approve the buyer?",
        a: "Most associations need transfer documents and payment of balances. Share the HOA contact so title can handle the packet.",
      },
      {
        q: "Do we have to clean out the Chandler house?",
        a: "No. We buy inherited Chandler houses as-is, including homes that still have belongings inside.",
      },
      {
        q: "Is this legal advice for a Chandler probate sale?",
        a: "No. Talk with an Arizona probate attorney about authority to sell.",
      },
    ],
    relatedPaths: [
      { href: "/sell/chandler", label: "Sell in Chandler" },
      { href: "/sell/inherited-property", label: "Inherited property" },
      { href: "/sell/chandler/foreclosure", label: "Chandler foreclosure" },
      { href: "/sell/guides/maricopa-county-probate-home-sale", label: "Maricopa probate guide" },
      { href: "/sell/gilbert", label: "Gilbert" },
      { href: "/sell/vacant-house", label: "Vacant house" },
    ],
    disclaimer: INHERITED_DISCLAIMER,
  },
  {
    slug: "gilbert-foreclosure",
    citySlug: "gilbert",
    situationSlug: "foreclosure",
    path: "/sell/gilbert/foreclosure",
    cityName: "Gilbert",
    situationName: "Foreclosure",
    title: "Sell a Gilbert House Before Foreclosure | Highlander REI",
    description:
      "Facing foreclosure in Gilbert, AZ? Town of Gilbert and East Valley context for HOA subdivisions, Heritage District homes, and trustee-sale timing. Not legal advice.",
    h1: "Gilbert foreclosure: family subdivisions still follow the Maricopa County notice.",
    eyebrow: "Gilbert foreclosure",
    intro:
      "Gilbert grew as a family suburb. Many houses sit in HOA subdivisions with similar floor plans (85295, 85296, 85298), plus older pockets near the Heritage District (85233, 85234). A missed-payment file in Power Ranch and a trustee-sale notice near downtown Gilbert still go through Maricopa County. School calendars and HOA rules do not pause that date.",
    localContext:
      "Gilbert retail buyers often expect updated kitchens, clean pools, and HOA compliance. A house headed toward foreclosure rarely has time or cash for that prep. Town of Gilbert permits and association documents can still show up at title. If the trustee-sale calendar is short, a cash as-is sale is often the realistic path when the payoff works.",
    highlights: [
      {
        title: "HOA subdivisions",
        body: "Val Vista Lakes, Morrison Ranch, Agritopia, and Power Ranch files often need association documents. Order them early.",
      },
      {
        title: "Heritage District houses",
        body: "Older Gilbert houses near the Heritage District can have different repair lists than 2000s subdivisions. We price both.",
      },
      {
        title: "Family timelines",
        body: "Some Gilbert owners are also trying to finish a school year. Tell us the trustee-sale date and the move date.",
      },
    ],
    sections: [
      {
        title: "Gilbert areas on foreclosure files",
        body: "We review houses near the Heritage District, west Gilbert, and the later subdivisions toward Queen Creek Road and the 202. Many are owner-occupied family homes. Some are rentals. Occupancy changes the walkthrough, not the need to read the notice first.",
      },
      {
        title: "Why Gilbert listings can miss a short clock",
        body: "Photo prep, HOA packets, showings, and a financed buyer's inspection take time. If payments are behind and a notice is recorded, that retail path can outlast the remaining weeks. Cash can close without waiting on a buyer's loan.",
      },
      {
        title: "Updated Gilbert houses can still be in default",
        body: "A clean subdivision house can still be behind after a job loss or divorce. You do not have to stage it for a cash conversation. Bring the payoff and the notice.",
      },
      {
        title: "What we need on a Gilbert foreclosure file",
        body: "Mortgage statement, trustee-sale notice, HOA contact, and who lives in the house. If the numbers cannot cover the payoff, we will say so early.",
      },
    ],
    faqs: [
      {
        q: "Can I sell a Gilbert house after a trustee sale is scheduled?",
        a: "Often yes, if title can finish and the price covers the payoff and HOA items. The notice date is the deadline that matters.",
      },
      {
        q: "Do Gilbert HOA rules block a cash sale?",
        a: "Usually they add documents and balances. Share the HOA contact so title can order the packet.",
      },
      {
        q: "Do you buy Gilbert houses in foreclosure as-is?",
        a: "Yes. You do not need to update the kitchen, pool, or landscaping before a cash offer.",
      },
      {
        q: "Is this legal advice for Gilbert foreclosure?",
        a: "No. Talk with an Arizona attorney or a HUD-approved housing counselor about rights and reinstatement.",
      },
    ],
    relatedPaths: [
      { href: "/sell/gilbert", label: "Sell in Gilbert" },
      { href: "/sell/foreclosure", label: "Arizona foreclosure" },
      { href: "/sell/gilbert/inherited", label: "Inherited house in Gilbert" },
      { href: "/sell/guides/arizona-foreclosure-timeline", label: "Foreclosure timeline" },
      { href: "/sell/chandler", label: "Chandler" },
      { href: "/sell/queen-creek", label: "Queen Creek" },
    ],
    disclaimer: FORECLOSURE_DISCLAIMER,
  },
  {
    slug: "gilbert-inherited",
    citySlug: "gilbert",
    situationSlug: "inherited",
    path: "/sell/gilbert/inherited",
    cityName: "Gilbert",
    situationName: "Inherited / probate",
    title: "Sell an Inherited or Probate House in Gilbert | Highlander REI",
    description:
      "Inherited a Gilbert house? Notes on Maricopa County probate, HOA subdivisions, Heritage District homes, and as-is sales for heirs. Not legal advice.",
    h1: "Inherited a Gilbert house? Association rules and probate both have to clear.",
    eyebrow: "Gilbert inherited / probate",
    intro:
      "Gilbert inheritances often involve a family house in an HOA subdivision or an older home near the Heritage District. Adult children may already live elsewhere in the Valley or out of state. Maricopa County Superior Court probate or a trust decides who can sign. Then the Gilbert HOA packet and the house condition decide how fast closing can happen.",
    localContext:
      "Town of Gilbert utilities and association rules both show up on inherited files. A vacant subdivision house still owes HOA dues, insurance, and pool care. Heritage District houses may hold more belongings and older systems. If the family will not keep the house, an as-is cash sale can skip the photo-prep Gilbert retail buyers often expect.",
    highlights: [
      {
        title: "Subdivision HOA packets",
        body: "Start association documents once the estate can sell. Gilbert closings slip when the packet is ordered late.",
      },
      {
        title: "Heritage District inheritances",
        body: "Older Gilbert houses may need a cleanout more than a remodel. We buy as-is.",
      },
      {
        title: "Heirs across the East Valley",
        body: "If nobody lives in the house, we can walk it and title can coordinate remote signing after authority is clear.",
      },
    ],
    sections: [
      {
        title: "Gilbert houses families inherit",
        body: "We see inherited houses near the Heritage District, west Gilbert, Val Vista Lakes, Morrison Ranch, Agritopia, and Power Ranch. Some look updated. Others have deferred pool or roof work. We price the Gilbert pocket either way.",
      },
      {
        title: "Who can sell the Gilbert house",
        body: "If the house is in a trust, the successor trustee is often the signer. If probate is open, title will need letters. If several heirs must sign, say so early. This page cannot choose the procedure for your estate.",
      },
      {
        title: "Skipping the Gilbert retail prep cycle",
        body: "Listing a Gilbert house often means paint, landscaping, and weekend showings. An estate that wants a known date can sell as-is instead. Take keepsakes and leave the rest.",
      },
      {
        title: "Carrying costs while the family decides",
        body: "HOA dues, insurance, utilities, and pool service continue. A cash closing date can stop those bills after authority and title are ready.",
      },
    ],
    faqs: [
      {
        q: "Can we sell an inherited Gilbert house during probate?",
        a: "Sometimes the sale can be prepared during probate, but closing usually needs legal authority to transfer title.",
      },
      {
        q: "Do we have to update a Gilbert inherited house before selling?",
        a: "No. We buy as-is. The estate does not have to paint, landscape, or remodel first.",
      },
      {
        q: "What if the Gilbert house is in an HOA?",
        a: "Share the association contact. Transfer documents and balances are commonly handled through title.",
      },
      {
        q: "Is this legal advice for a Gilbert probate sale?",
        a: "No. Talk with an Arizona probate attorney about authority to sell.",
      },
    ],
    relatedPaths: [
      { href: "/sell/gilbert", label: "Sell in Gilbert" },
      { href: "/sell/inherited-property", label: "Inherited property" },
      { href: "/sell/gilbert/foreclosure", label: "Gilbert foreclosure" },
      { href: "/sell/guides/maricopa-county-probate-home-sale", label: "Maricopa probate guide" },
      { href: "/sell/mesa", label: "Mesa" },
      { href: "/sell/vacant-house", label: "Vacant house" },
    ],
    disclaimer: INHERITED_DISCLAIMER,
  },
  {
    slug: "peoria-foreclosure",
    citySlug: "peoria",
    situationSlug: "foreclosure",
    path: "/sell/peoria/foreclosure",
    cityName: "Peoria",
    situationName: "Foreclosure",
    title: "Sell a Peoria House Before Foreclosure | Highlander REI",
    description:
      "Facing foreclosure in Peoria, AZ? West Valley context for south Peoria, north Peoria, 55+ communities, and Maricopa County trustee-sale timing. Not legal advice.",
    h1: "Peoria foreclosure: south and north Peoria still share the county clock.",
    eyebrow: "Peoria foreclosure",
    intro:
      "Peoria stretches from older south and central neighborhoods (85345) through later west Valley growth and Vistancia / Lake Pleasant-area communities (85383). Some files are 55+ houses. Others are family homes or rentals. A notice of trustee sale is still a Maricopa County document. A Peoria listing does not pause the auction date.",
    localContext:
      "Age-restricted communities can have a smaller retail buyer pool. Older south Peoria houses can have repair lists that financed buyers reopen. North Peoria HOAs may need resale packets. If the trustee-sale calendar is short, waiting on the right retail buyer can miss the window. A cash as-is sale can close on a shorter timeline when the payoff works.",
    highlights: [
      {
        title: "South Peoria vs Vistancia",
        body: "An older 85345 house and a later north Peoria home are different comps. We price the pocket, then the payoff.",
      },
      {
        title: "55+ buyer pools",
        body: "Age-restricted Peoria houses can sit longer on the MLS. That delay is costly if a trustee-sale date is already set.",
      },
      {
        title: "West Valley summer vacancy",
        body: "If the owner already left, insurance, utilities, and yard care continue while the foreclosure clock runs.",
      },
    ],
    sections: [
      {
        title: "Peoria areas on foreclosure files",
        body: "We review houses in south and central Peoria, the Arrowhead-adjacent west side, and north Peoria toward Lake Pleasant. Some owners are downsizing. Others are behind after a job change. The notice and payoff still come first.",
      },
      {
        title: "Why a Peoria listing can miss the remaining weeks",
        body: "A 55+ house or a home that needs work can take longer to find a financed buyer. Inspection credits add more time. If a notice is recorded, that retail path may not fit the calendar.",
      },
      {
        title: "HOA and city items in Peoria",
        body: "Association balances, architectural notes, and City of Peoria utility items can appear at title. Share what you know. They change the offer more often than they block a cash conversation.",
      },
      {
        title: "What we need on a Peoria foreclosure file",
        body: "Mortgage statement, trustee-sale notice, HOA contact if any, and occupancy. We will say quickly whether a cash close looks realistic.",
      },
    ],
    faqs: [
      {
        q: "Can I sell a Peoria house after a trustee sale is scheduled?",
        a: "Often yes, if title can finish and the price covers the payoff. The notice date is the deadline that matters.",
      },
      {
        q: "Do you buy 55+ Peoria houses in foreclosure?",
        a: "Yes. We can review age-restricted Peoria houses as-is and work with the HOA transfer rules.",
      },
      {
        q: "Does a Peoria listing stop the trustee sale?",
        a: "No. A listing does not pause the sale. A completed closing that pays off the loan generally does.",
      },
      {
        q: "Is this legal advice for Peoria foreclosure?",
        a: "No. Talk with an Arizona attorney or a HUD-approved housing counselor about rights and reinstatement.",
      },
    ],
    relatedPaths: [
      { href: "/sell/peoria", label: "Sell in Peoria" },
      { href: "/sell/foreclosure", label: "Arizona foreclosure" },
      { href: "/sell/peoria/inherited", label: "Inherited house in Peoria" },
      { href: "/sell/guides/arizona-foreclosure-timeline", label: "Foreclosure timeline" },
      { href: "/sell/glendale", label: "Glendale" },
      { href: "/sell/surprise", label: "Surprise" },
    ],
    disclaimer: FORECLOSURE_DISCLAIMER,
  },
  {
    slug: "peoria-inherited",
    citySlug: "peoria",
    situationSlug: "inherited",
    path: "/sell/peoria/inherited",
    cityName: "Peoria",
    situationName: "Inherited / probate",
    title: "Sell an Inherited or Probate House in Peoria | Highlander REI",
    description:
      "Inherited a Peoria house? Maricopa County probate notes, 55+ communities, south vs north Peoria, and as-is sales for heirs. Not legal advice.",
    h1: "Inherited a Peoria house? 55+ rules and probate both need a plan.",
    eyebrow: "Peoria inherited / probate",
    intro:
      "Peoria inheritances often involve a parent's house in a 55+ community or a long-time home in south or central Peoria. Adult children may live in Phoenix, out of state, or both. Maricopa County Superior Court probate or a trust decides who can sign. Age-restriction and HOA transfer rules then shape how a retail buyer pool looks.",
    localContext:
      "A 55+ Peoria house can take longer to list because the buyer pool is narrower. An inherited south Peoria house may still hold a lifetime of belongings. North Peoria HOAs may need resale packets. Vacant west Valley houses still need insurance, utilities, and someone watching the property. An as-is cash sale can skip the retail prep cycle once the estate can sell.",
    highlights: [
      {
        title: "55+ inheritances",
        body: "If the house is age-restricted, say so. We can buy as-is and work with the community transfer rules.",
      },
      {
        title: "South Peoria cleanouts",
        body: "Long-time owners often leave furniture and papers. The estate does not have to empty the house first.",
      },
      {
        title: "Heirs who are not local",
        body: "We can walk the Peoria house and title can coordinate remote signing after authority is clear.",
      },
    ],
    sections: [
      {
        title: "Peoria houses families inherit",
        body: "We see inherited houses in south and central Peoria, Arrowhead-adjacent neighborhoods, and north Peoria / Vistancia. Some are 55+. Others are family homes. We price the Peoria pocket, not a west Valley average.",
      },
      {
        title: "Probate authority before the listing debate",
        body: "Families often argue about listing versus selling as-is before anyone can sign. Confirm the personal representative or trustee first. This page cannot tell you which probate path your estate needs.",
      },
      {
        title: "Why some Peoria estates skip the MLS",
        body: "A 55+ buyer pool, a full house, or heirs who cannot manage showings can make a listing slow. A cash sale is one path when the family wants a known date and an as-is close.",
      },
      {
        title: "Carrying costs in Peoria",
        body: "HOA dues, insurance, utilities, and yard care continue. If nobody will keep the house, a known closing date can stop those bills after title is ready.",
      },
    ],
    faqs: [
      {
        q: "Can we sell an inherited Peoria house during probate?",
        a: "Sometimes the sale can be prepared during probate, but closing usually needs legal authority to transfer title.",
      },
      {
        q: "Do you buy inherited 55+ houses in Peoria?",
        a: "Yes. We can review age-restricted Peoria houses as-is and work with the HOA transfer process.",
      },
      {
        q: "Do we have to clean out the Peoria house?",
        a: "No. We buy inherited Peoria houses as-is, including homes that still have belongings inside.",
      },
      {
        q: "Is this legal advice for a Peoria probate sale?",
        a: "No. Talk with an Arizona probate attorney about authority to sell.",
      },
    ],
    relatedPaths: [
      { href: "/sell/peoria", label: "Sell in Peoria" },
      { href: "/sell/inherited-property", label: "Inherited property" },
      { href: "/sell/peoria/foreclosure", label: "Peoria foreclosure" },
      { href: "/sell/guides/maricopa-county-probate-home-sale", label: "Maricopa probate guide" },
      { href: "/sell/glendale", label: "Glendale" },
      { href: "/sell/vacant-house", label: "Vacant house" },
    ],
    disclaimer: INHERITED_DISCLAIMER,
  },
];

export function getCitySituationPage(citySlug: string, situationSlug: string): CitySituationPage | undefined {
  return CITY_SITUATION_PAGES.find((page) => page.citySlug === citySlug && page.situationSlug === situationSlug);
}

export function citySituationPagesForCity(citySlug: string): CitySituationPage[] {
  return CITY_SITUATION_PAGES.filter((page) => page.citySlug === citySlug);
}

export function citySituationPagesForSituation(situationSlug: string): CitySituationPage[] {
  const kind = situationSlug === "inherited-property" ? "inherited" : situationSlug;
  return CITY_SITUATION_PAGES.filter((page) => page.situationSlug === kind);
}

export const CITY_SITUATION_PATHS = CITY_SITUATION_PAGES.map((page) => page.path);
