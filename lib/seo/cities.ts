import type { LandingPageContent } from "./types";

export const CITY_PAGES: LandingPageContent[] = [
  {
    slug: "phoenix",
    kind: "city",
    path: "/sell/phoenix",
    name: { en: "Phoenix", es: "Phoenix" },
    title: {
      en: "Sell Your House Fast in Phoenix, AZ | Highlander REI",
      es: "Vende tu casa rápido en Phoenix, AZ | Highlander REI",
    },
    description: {
      en: "Get a fair cash offer on a Phoenix house in any condition. Local buyers covering Maryvale, Ahwatukee, Arcadia, and the rest of the Valley. Close on your timeline.",
      es: "Recibe una oferta justa en efectivo por una casa en Phoenix, en cualquier condición. Cubrimos Maryvale, Ahwatukee, Arcadia y el resto del Valle.",
    },
    h1: { en: "Sell your Phoenix house without the listing grind.", es: "Vende tu casa en Phoenix sin el proceso de listado." },
    eyebrow: { en: "Phoenix, Arizona", es: "Phoenix, Arizona" },
    intro: {
      en: "Phoenix is a wide city with very different housing pockets — 1950s block homes in Maryvale, hillside houses in Ahwatukee, mid-century ranches near Arcadia, and newer infill closer to downtown. We buy in all of them, as-is, and we price off Phoenix comps rather than a statewide average.",
      es: "Phoenix es una ciudad amplia con zonas muy distintas: casas de los años 50 en Maryvale, casas en ladera en Ahwatukee, ranchos de mediados de siglo cerca de Arcadia y proyectos más nuevos cerca del centro. Compramos en todas, tal como están, con comparables de Phoenix.",
    },
    localContext: {
      en: "Maricopa County title work, HOA resale packets, and summer HVAC age all show up in Phoenix sales. A roof that made it through monsoon season, a pool with old equipment, or a swamp-cooler conversion can change both the repair list and the buyer pool. If you need to sell a Phoenix house that would struggle on the MLS — tenants in place, deferred maintenance, or a tight deadline — a cash sale is often the cleaner path.",
      es: "En Phoenix pesan el trabajo de título del Condado de Maricopa, los paquetes de reventa de HOA y la edad del aire acondicionado. Un techo después del monzón, una alberca con equipo viejo o un cambio de cooler pueden cambiar la lista de reparaciones y el tipo de comprador. Si tu casa en Phoenix tendría problemas en el MLS, una venta en efectivo suele ser el camino más limpio.",
    },
    highlights: [
      {
        title: { en: "Neighborhood-level comps", es: "Comparables por vecindario" },
        body: {
          en: "A 3-bed in Maryvale and a 3-bed in Arcadia are not the same market. We underwrite the pocket, not a Phoenix ZIP-code average.",
          es: "Una casa de 3 recámaras en Maryvale y otra en Arcadia no son el mismo mercado. Analizamos la zona, no un promedio de código postal.",
        },
      },
      {
        title: { en: "As-is, including heat wear", es: "Tal como está, incluido el desgaste del calor" },
        body: {
          en: "Aging AC, stucco cracks, and older plumbing are common here. You do not need to repair them before we make an offer.",
          es: "El aire acondicionado viejo, grietas en el estuco y plomería antigua son comunes. No necesitas repararlos antes de recibir una oferta.",
        },
      },
      {
        title: { en: "Close around your move", es: "Cierra según tu mudanza" },
        body: {
          en: "Phoenix sellers often need 7 days or 60. We can close quickly or wait while you line up the next place.",
          es: "Muchos vendedores en Phoenix necesitan 7 días o 60. Podemos cerrar rápido o esperar mientras encuentras tu siguiente casa.",
        },
      },
    ],
    sections: [
      {
        title: { en: "Where we buy in Phoenix", es: "Dónde compramos en Phoenix" },
        body: {
          en: "We look at houses across Phoenix, including Maryvale, Alhambra, Sunnyslope, Arcadia, Encanto, downtown and Roosevelt Row edges, Laveen, South Phoenix, and Ahwatukee. Condos, townhomes, and small multifamily are in range too when the numbers work.",
          es: "Compramos casas en Phoenix, incluyendo Maryvale, Alhambra, Sunnyslope, Arcadia, Encanto, el centro, Laveen, South Phoenix y Ahwatukee. También consideramos condos, townhomes y multifamiliares pequeños cuando los números funcionan.",
        },
      },
      {
        title: { en: "Phoenix sale issues we already know", es: "Temas de venta en Phoenix que ya conocemos" },
        body: {
          en: "HOA architectural rules, unpermitted patio covers, and older electrical panels come up constantly. We would rather hear about them up front than discover them after a retail buyer walks. Cash closings also avoid the appraisal gap that can stall a financed Phoenix sale.",
          es: "Las reglas de HOA, patios sin permiso y paneles eléctricos antiguos aparecen todo el tiempo. Preferimos saberlo desde el inicio. Un cierre en efectivo también evita problemas de avalúo que pueden frenar una venta financiada.",
        },
      },
    ],
    faqs: [
      {
        q: { en: "Do you buy houses in every part of Phoenix?", es: "¿Compran casas en todas las zonas de Phoenix?" },
        a: {
          en: "Yes. We buy across Phoenix, from central neighborhoods to Ahwatukee and the west side. Condition and occupancy matter less than a clear conversation about title, timeline, and price.",
          es: "Sí. Compramos en todo Phoenix, desde vecindarios centrales hasta Ahwatukee y el oeste. La condición y la ocupación importan menos que una conversación clara sobre título, plazo y precio.",
        },
      },
      {
        q: { en: "Will monsoon or roof damage stop a cash offer?", es: "¿El daño por monzón o techo impide una oferta en efectivo?" },
        a: {
          en: "No. We buy Phoenix houses with roof leaks, stucco damage, and deferred exterior work. Tell us what you know so the offer reflects the real repair picture.",
          es: "No. Compramos casas en Phoenix con goteras, daño en estuco y trabajo exterior pendiente. Cuéntanos lo que sabes para que la oferta refleje las reparaciones reales.",
        },
      },
      {
        q: { en: "How fast can you close in Phoenix?", es: "¿Qué tan rápido pueden cerrar en Phoenix?" },
        a: {
          en: "If title is clean, we can often close in as little as 7 days. Most Phoenix cash sales land in the 14–21 day range, or longer if you need time to move.",
          es: "Si el título está limpio, a menudo podemos cerrar en tan solo 7 días. La mayoría de las ventas en efectivo en Phoenix cierran en 14–21 días, o más si necesitas tiempo para mudarte.",
        },
      },
      {
        q: { en: "Do I have to pay Phoenix agent commissions?", es: "¿Tengo que pagar comisiones de agente en Phoenix?" },
        a: {
          en: "Not on a direct cash sale to Highlander. There is no listing commission and we cover standard closing costs. The offer is the amount you walk with, assuming title is clear.",
          es: "No en una venta directa en efectivo a Highlander. No hay comisión de listado y cubrimos los costos de cierre estándar. La oferta es lo que recibes, si el título está limpio.",
        },
      },
    ],
    relatedSlugs: ["mesa", "glendale", "tempe", "south-phoenix", "laveen", "maryvale", "west-phoenix", "foreclosure", "sell-as-is"],
  },
  {
    slug: "mesa",
    kind: "city",
    path: "/sell/mesa",
    name: { en: "Mesa", es: "Mesa" },
    title: { en: "Sell Your House Fast in Mesa, AZ | Highlander REI", es: "Vende tu casa rápido en Mesa, AZ | Highlander REI" },
    description: {
      en: "Cash offers for Mesa, AZ homes — including older East Valley houses, rentals, and inherited properties. No repairs, no commissions, close on your timeline.",
      es: "Ofertas en efectivo por casas en Mesa, AZ — incluyendo casas antiguas del East Valley, rentas y propiedades heredadas. Sin reparaciones ni comisiones.",
    },
    h1: { en: "Sell a Mesa house as-is, on a timeline that fits.", es: "Vende una casa en Mesa tal como está, a tu ritmo." },
    eyebrow: { en: "Mesa, Arizona", es: "Mesa, Arizona" },
    intro: {
      en: "Mesa has a deep stock of East Valley homes: older ranch houses near downtown, 1970s–90s subdivisions, and later builds toward Eastmark and the Superstition edge. We buy across that range, including houses that need work a retail buyer will not take on.",
      es: "Mesa tiene un inventario amplio del East Valley: ranchos cerca del centro, subdivisiones de los 70 a 90, y construcciones más nuevas hacia Eastmark. Compramos en todo ese rango, incluyendo casas que un comprador tradicional no quiere reparar.",
    },
    localContext: {
      en: "A lot of Mesa sales involve long-time owners, seasonal residents, or landlords who are done with a rental. Older plumbing, original roofs, and dated kitchens are normal here. If the house sits vacant through a Mesa summer, utilities, pool care, and insurance keep adding cost while a listing waits on showings.",
      es: "Muchas ventas en Mesa involucran dueños de muchos años, residentes de temporada o propietarios que ya no quieren rentar. Plomería vieja, techos originales y cocinas anticuadas son normales. Si la casa queda vacía en el verano, los servicios y el seguro siguen sumando costo.",
    },
    highlights: [
      {
        title: { en: "Older Mesa housing stock", es: "Casas más antiguas en Mesa" },
        body: {
          en: "We underwrite original roofs, galvanized or aging supply lines, and 1980s interiors without asking you to remodel first.",
          es: "Analizamos techos originales, tuberías antiguas e interiores de los 80 sin pedirte que remodeles primero.",
        },
      },
      {
        title: { en: "Rentals and vacant homes", es: "Rentas y casas vacías" },
        body: {
          en: "Occupied rentals, tired landlord specials, and vacant inherited houses in Mesa are all properties we can buy as-is.",
          es: "Rentas ocupadas, propiedades de inversionistas y casas heredadas vacías en Mesa son propiedades que podemos comprar tal como están.",
        },
      },
      {
        title: { en: "East Valley timing", es: "Tiempos del East Valley" },
        body: {
          en: "Need to be out before a job start, a family move, or the next HOA assessment? We can match a Mesa closing date to that calendar.",
          es: "¿Necesitas salir antes de un trabajo, una mudanza familiar o la siguiente cuota de HOA? Podemos ajustar el cierre en Mesa a ese calendario.",
        },
      },
    ],
    sections: [
      {
        title: { en: "Mesa neighborhoods we cover", es: "Zonas de Mesa que cubrimos" },
        body: {
          en: "Downtown Mesa, Dobson Ranch, Las Sendas, Red Mountain, Eastmark, and the neighborhoods between Main Street and the 202 are all in our Mesa buy area. We also look at nearby East Valley pockets when the house is a fit.",
          es: "El centro de Mesa, Dobson Ranch, Las Sendas, Red Mountain, Eastmark y los vecindarios entre Main Street y la 202 están en nuestra zona de compra. También vemos áreas cercanas del East Valley.",
        },
      },
      {
        title: { en: "When a Mesa listing is the harder option", es: "Cuando listar en Mesa es más difícil" },
        body: {
          en: "If the house needs a roof, the tenant will not leave for showings, or heirs live out of state, a traditional Mesa listing can drag. A cash sale keeps the process to one buyer, one walkthrough, and a closing date you choose.",
          es: "Si la casa necesita techo, el inquilino no deja hacer visitas, o los herederos viven fuera del estado, un listado en Mesa puede alargarse. Una venta en efectivo deja un solo comprador, una visita y una fecha de cierre que tú eliges.",
        },
      },
    ],
    faqs: [
      {
        q: { en: "Do you buy older homes in Mesa?", es: "¿Compran casas antiguas en Mesa?" },
        a: {
          en: "Yes. Many of the Mesa houses we look at were built decades ago and have not been updated. Age and condition are part of the offer, not a reason to decline.",
          es: "Sí. Muchas casas en Mesa se construyeron hace décadas y no se han actualizado. La edad y la condición forman parte de la oferta, no son motivo para rechazarla.",
        },
      },
      {
        q: { en: "Can you buy a Mesa rental with tenants?", es: "¿Pueden comprar una renta en Mesa con inquilinos?" },
        a: {
          en: "Yes. We buy occupied Mesa rentals. Share the lease status and we will talk through access, timing, and how closing works with tenants in place.",
          es: "Sí. Compramos rentas ocupadas en Mesa. Comparte el estado del contrato y hablamos del acceso, los tiempos y cómo funciona el cierre con inquilinos.",
        },
      },
      {
        q: { en: "What if I inherited a house in Mesa?", es: "¿Qué pasa si heredé una casa en Mesa?" },
        a: {
          en: "Inherited Mesa properties are common for us. We can work with a personal representative, out-of-state heirs, and a house that still has belongings inside.",
          es: "Las propiedades heredadas en Mesa son comunes para nosotros. Podemos trabajar con un representante personal, herederos fuera del estado y una casa que todavía tiene pertenencias.",
        },
      },
    ],
    relatedSlugs: ["gilbert", "chandler", "phoenix", "apache-junction", "queen-creek", "inherited-property", "problem-tenants", "sell-as-is"],
  },
  {
    slug: "scottsdale",
    kind: "city",
    path: "/sell/scottsdale",
    name: { en: "Scottsdale", es: "Scottsdale" },
    title: { en: "Sell Your House Fast in Scottsdale, AZ | Highlander REI", es: "Vende tu casa rápido en Scottsdale, AZ | Highlander REI" },
    description: {
      en: "Sell a Scottsdale home for cash without repairs or showings. We buy in south Scottsdale, central neighborhoods, and north Scottsdale, including HOA and luxury-adjacent properties.",
      es: "Vende una casa en Scottsdale en efectivo, sin reparaciones ni visitas. Compramos en el sur, el centro y el norte de Scottsdale, incluyendo propiedades con HOA.",
    },
    h1: { en: "A straightforward cash sale for a Scottsdale home.", es: "Una venta en efectivo, clara, para una casa en Scottsdale." },
    eyebrow: { en: "Scottsdale, Arizona", es: "Scottsdale, Arizona" },
    intro: {
      en: "Scottsdale is not one market. South Scottsdale condos and patio homes trade differently from central ranch houses, and north Scottsdale HOA communities have their own buyer pool, dues, and design rules. We price the specific property, not a Scottsdale postcard average.",
      es: "Scottsdale no es un solo mercado. Los condos del sur se venden distinto a las casas del centro, y las comunidades con HOA del norte tienen su propio grupo de compradores, cuotas y reglas. Ponemos precio a la propiedad específica.",
    },
    localContext: {
      en: "HOA resale documents, architectural approvals, and higher insurance costs come up often in Scottsdale. Some owners also need a quiet sale — a divorce, a trust, or a second home they no longer use. Cash can close without staging a house for weekend traffic through a gated community.",
      es: "Los documentos de reventa de HOA, las aprobaciones arquitectónicas y seguros más altos aparecen seguido en Scottsdale. Algunos dueños también necesitan una venta discreta — un divorcio, un fideicomiso o una segunda casa. El efectivo puede cerrar sin preparar la casa para visitas de fin de semana.",
    },
    highlights: [
      {
        title: { en: "HOA-aware closings", es: "Cierres que consideran la HOA" },
        body: {
          en: "We know Scottsdale HOA packets take time. We start that process early so dues, transfer fees, and documents do not surprise you at the table.",
          es: "Sabemos que los paquetes de HOA en Scottsdale toman tiempo. Empezamos temprano para que cuotas, tarifas y documentos no sorprendan al cierre.",
        },
      },
      {
        title: { en: "Second homes and seasonal owners", es: "Segundas casas y dueños de temporada" },
        body: {
          en: "If you live out of state and the Scottsdale house is sitting, we can handle access, walkthroughs, and closing logistics without a full listing campaign.",
          es: "Si vives fuera del estado y la casa en Scottsdale está sola, podemos manejar el acceso, la visita y el cierre sin una campaña de listado.",
        },
      },
      {
        title: { en: "As-is at any price point", es: "Tal como está, en cualquier rango" },
        body: {
          en: "A tired south Scottsdale condo and a dated north Scottsdale house can both be cash-sale candidates. You do not have to renovate to our taste.",
          es: "Un condo cansado en el sur y una casa anticuada en el norte pueden venderse en efectivo. No tienes que renovar a nuestro gusto.",
        },
      },
    ],
    sections: [
      {
        title: { en: "Scottsdale areas we buy in", es: "Zonas de Scottsdale donde compramos" },
        body: {
          en: "We buy in south Scottsdale, Old Town edges, McCormick Ranch, Gainey Ranch area homes, DC Ranch and north Scottsdale communities, plus patio-home and condo product where the HOA allows a transfer.",
          es: "Compramos en el sur de Scottsdale, cerca de Old Town, McCormick Ranch, la zona de Gainey Ranch, DC Ranch y comunidades del norte, además de patio homes y condos cuando la HOA permite la transferencia.",
        },
      },
      {
        title: { en: "Privacy and speed", es: "Privacidad y rapidez" },
        body: {
          en: "Some Scottsdale sellers do not want a sign in the yard or weeks of showings. A direct sale keeps the circle small: you, our team, title, and a closing date.",
          es: "Algunos vendedores en Scottsdale no quieren un letrero ni semanas de visitas. Una venta directa mantiene el círculo pequeño: tú, nuestro equipo, título y una fecha de cierre.",
        },
      },
    ],
    faqs: [
      {
        q: { en: "Do you buy Scottsdale condos and patio homes?", es: "¿Compran condos y patio homes en Scottsdale?" },
        a: {
          en: "Yes, when the HOA allows the transfer and the numbers work. We will ask about dues, rental restrictions, and any pending assessments.",
          es: "Sí, cuando la HOA permite la transferencia y los números funcionan. Preguntaremos por cuotas, restricciones de renta y cualquier assessment pendiente.",
        },
      },
      {
        q: { en: "Can I sell a Scottsdale house I do not live in?", es: "¿Puedo vender una casa en Scottsdale en la que no vivo?" },
        a: {
          en: "Yes. Out-of-state and seasonal owners sell to us regularly. We can coordinate access and a remote-friendly closing through title.",
          es: "Sí. Dueños de temporada o de otro estado nos venden con frecuencia. Podemos coordinar el acceso y un cierre a distancia a través de título.",
        },
      },
      {
        q: { en: "Will you buy a Scottsdale home that needs updating?", es: "¿Compran una casa en Scottsdale que necesita actualización?" },
        a: {
          en: "Yes. Dated interiors, older systems, and deferred exterior work are fine. We buy as-is and handle the updates after closing.",
          es: "Sí. Interiores anticuados, sistemas viejos y trabajo exterior pendiente están bien. Compramos tal como está y hacemos las actualizaciones después del cierre.",
        },
      },
    ],
    relatedSlugs: ["phoenix", "tempe", "chandler", "divorce", "inherited-property", "sell-as-is"],
  },
];
