import type { LandingPageContent } from "./types";

export const SITUATION_PAGES: LandingPageContent[] = [
  {
    slug: "foreclosure",
    kind: "situation",
    path: "/sell/foreclosure",
    name: { en: "Foreclosure", es: "Ejecución hipotecaria" },
    title: { en: "Sell Before Foreclosure in Arizona | Highlander REI", es: "Vende antes de la ejecución hipotecaria en Arizona | Highlander REI" },
    description: {
      en: "Facing foreclosure in Phoenix, Tucson, or elsewhere in Arizona? A cash sale may close before a trustee sale. Talk through your timeline with a local buyer.",
      es: "¿Enfrentas una ejecución hipotecaria en Phoenix, Tucson u otra parte de Arizona? Una venta en efectivo puede cerrar antes de la venta del trustee.",
    },
    h1: { en: "Facing foreclosure in Arizona? There may still be time to sell.", es: "¿Enfrentas una ejecución en Arizona? Todavía puede haber tiempo para vender." },
    eyebrow: { en: "Arizona foreclosure help", es: "Ayuda con ejecución en Arizona" },
    intro: {
      en: "Arizona is primarily a non-judicial foreclosure state. After a notice of trustee sale is recorded, the clock is measured in weeks, not a long court case. If you still have equity or a path to a payoff, selling before the auction can protect credit and put cash in your pocket. Waiting usually narrows the options.",
      es: "Arizona es principalmente un estado de ejecución no judicial. Después de que se registra el aviso de venta del trustee, el reloj se mide en semanas. Si todavía hay plusvalía o un camino para pagar el préstamo, vender antes de la subasta puede proteger el crédito. Esperar suele reducir las opciones.",
    },
    localContext: {
      en: "A trustee sale date in Maricopa or Pima County does not pause because a listing is live. Showings, inspections, and a buyer's loan can take longer than the remaining calendar. A cash buyer can often close on a shorter timeline if title can clear the loan and any liens. We are not a law firm and cannot stop a sale by ourselves — but we can tell you quickly whether a purchase is realistic.",
      es: "Una fecha de venta del trustee en el Condado de Maricopa o Pima no se pausa porque haya un listado. Las visitas, inspecciones y el préstamo de un comprador pueden tardar más que el calendario restante. Un comprador en efectivo a menudo puede cerrar más rápido si título puede liquidar el préstamo y los gravámenes. No somos un bufete y no podemos detener una venta por nuestra cuenta, pero sí podemos decirte rápido si una compra es realista.",
    },
    highlights: [
      {
        title: { en: "Arizona trustee-sale timing", es: "Tiempos de venta del trustee en Arizona" },
        body: {
          en: "Bring the notice, the sale date, and a rough payoff. Those three facts tell us whether a cash close can still happen.",
          es: "Trae el aviso, la fecha de venta y un pago aproximado. Esos tres datos nos dicen si un cierre en efectivo todavía puede ocurrir.",
        },
      },
      {
        title: { en: "Talk before the auction", es: "Habla antes de la subasta" },
        body: {
          en: "The earlier we see the file, the more room there is to order title, clear liens, and pick a closing date.",
          es: "Mientras antes veamos el expediente, más margen hay para pedir título, limpiar gravámenes y elegir fecha de cierre.",
        },
      },
      {
        title: { en: "No repair delay", es: "Sin retraso por reparaciones" },
        body: {
          en: "A house headed toward foreclosure rarely has time for a remodel. We buy as-is so condition does not eat the remaining weeks.",
          es: "Una casa rumbo a ejecución rara vez tiene tiempo para una remodelación. Compramos tal como está.",
        },
      },
    ],
    sections: [
      {
        title: { en: "What a cash sale can and cannot do", es: "Lo que una venta en efectivo puede y no puede hacer" },
        body: {
          en: "If the sale price can pay off the loan, liens, and closing costs, a purchase can stop the foreclosure by transferring the house. If the numbers are short, we will say so. You may still want to talk with a housing counselor or attorney about reinstatement or other options.",
          es: "Si el precio de venta puede pagar el préstamo, los gravámenes y los costos de cierre, una compra puede detener la ejecución al transferir la casa. Si los números no alcanzan, te lo diremos. También puedes hablar con un consejero de vivienda o un abogado sobre otras opciones.",
        },
      },
      {
        title: { en: "Phoenix metro and Tucson", es: "Metro de Phoenix y Tucson" },
        body: {
          en: "We review foreclosure situations across the Phoenix metro and in Tucson. County recording and trustee timelines are Arizona-specific, and we work with local title companies that already handle these files.",
          es: "Revisamos situaciones de ejecución en el metro de Phoenix y en Tucson. Los tiempos del trustee son específicos de Arizona, y trabajamos con compañías de título locales.",
        },
      },
    ],
    faqs: [
      {
        q: { en: "Can I sell my Arizona house after a trustee sale is scheduled?", es: "¿Puedo vender mi casa en Arizona después de que se programe la venta del trustee?" },
        a: {
          en: "Often yes, if there is enough time for title work and the sale price covers the payoff. The closer the auction date, the harder it gets. Contact us as soon as you have a notice.",
          es: "A menudo sí, si hay tiempo para el trabajo de título y el precio cubre el pago. Mientras más cerca esté la subasta, más difícil es. Contáctanos en cuanto tengas un aviso.",
        },
      },
      {
        q: { en: "Will selling stop the foreclosure?", es: "¿Vender detiene la ejecución?" },
        a: {
          en: "A completed sale that pays off the loan generally stops the trustee sale. An offer alone does not. Closing has to happen, which is why timing matters.",
          es: "Una venta completada que paga el préstamo por lo general detiene la venta del trustee. Una oferta sola no. El cierre tiene que ocurrir, por eso el tiempo importa.",
        },
      },
      {
        q: { en: "Do I need to be current on payments to sell?", es: "¿Necesito estar al corriente en los pagos para vender?" },
        a: {
          en: "No. Many Arizona sellers who call us are behind. Title uses the payoff statement at closing. Tell us how far behind you are so we can judge the calendar.",
          es: "No. Muchos vendedores en Arizona que nos llaman están atrasados. Título usa el estado de pago al cierre. Dinos qué tan atrasado estás.",
        },
      },
      {
        q: { en: "Are you a foreclosure attorney?", es: "¿Son abogados de ejecución hipotecaria?" },
        a: {
          en: "No. Highlander REI is a real estate investment company. We buy houses. For legal advice about foreclosure rights, talk with an Arizona attorney or a HUD-approved housing counselor.",
          es: "No. Highlander REI es una compañía de inversión inmobiliaria. Compramos casas. Para consejo legal, habla con un abogado de Arizona o un consejero de vivienda aprobado.",
        },
      },
    ],
    relatedSlugs: ["behind-on-payments", "sell-as-is", "tax-liens", "bankruptcy", "phoenix", "tucson", "divorce", "inherited-property"],
  },
  {
    slug: "inherited-property",
    kind: "situation",
    path: "/sell/inherited-property",
    name: { en: "Inherited property", es: "Propiedad heredada" },
    title: { en: "Sell an Inherited House in Arizona | Highlander REI", es: "Vende una casa heredada en Arizona | Highlander REI" },
    description: {
      en: "Inherited a house in Phoenix, Mesa, Tucson, or elsewhere in Arizona? We buy probate and inherited properties as-is, including homes that still have belongings inside.",
      es: "¿Heredaste una casa en Phoenix, Mesa, Tucson u otra parte de Arizona? Compramos propiedades en sucesión y heredadas tal como están.",
    },
    h1: { en: "Sell an inherited Arizona house without cleaning it out first.", es: "Vende una casa heredada en Arizona sin vaciarla primero." },
    eyebrow: { en: "Inherited and probate property", es: "Propiedad heredada y en sucesión" },
    intro: {
      en: "An inherited house in Arizona often comes with a to-do list nobody asked for: utilities, insurance, HOA dues, a yard in July, and siblings who live in different states. Some estates need probate. Others pass through a trust. Either way, you can sell as-is once the person with authority is ready to sign.",
      es: "Una casa heredada en Arizona suele traer una lista que nadie pidió: servicios, seguro, cuotas de HOA, un patio en julio y hermanos en distintos estados. Algunas sucesiones necesitan probate. Otras pasan por un fideicomiso. En cualquier caso, puedes vender tal como está cuando la persona con autoridad esté lista para firmar.",
    },
    localContext: {
      en: "Arizona probate can be informal or formal depending on the estate. Title will need the right documents before closing — letters, a trustee certificate, or other authority. We have bought inherited houses across the Phoenix metro and in Tucson, including properties with deferred maintenance and a garage full of belongings. You do not have to run an estate sale before talking with us.",
      es: "El probate en Arizona puede ser informal o formal según la sucesión. Título necesitará los documentos correctos antes del cierre. Hemos comprado casas heredadas en el metro de Phoenix y en Tucson, incluyendo propiedades con mantenimiento pendiente y un garage lleno. No tienes que hacer una venta de bienes antes de hablar con nosotros.",
    },
    highlights: [
      {
        title: { en: "Leave the belongings", es: "Deja las pertenencias" },
        body: {
          en: "Take the items that matter. Furniture, paperwork, and leftover household goods can stay. We handle the cleanout after closing.",
          es: "Llévate lo que importa. Muebles, papeles y cosas de la casa pueden quedarse. Nosotros limpiamos después del cierre.",
        },
      },
      {
        title: { en: "Out-of-state heirs", es: "Herederos fuera del estado" },
        body: {
          en: "If you live outside Arizona, we can walk the house and title can coordinate a remote closing once the estate can sell.",
          es: "Si vives fuera de Arizona, podemos visitar la casa y título puede coordinar un cierre a distancia.",
        },
      },
      {
        title: { en: "As-is inherited condition", es: "Condición heredada, tal como está" },
        body: {
          en: "Dated kitchens, old roofs, and houses that sat empty through a Valley summer are all fine. We price the house as it stands.",
          es: "Cocinas anticuadas, techos viejos y casas que pasaron un verano vacías están bien. Ponemos precio a la casa como está.",
        },
      },
    ],
    sections: [
      {
        title: { en: "Probate, trusts, and who can sign", es: "Probate, fideicomisos y quién puede firmar" },
        body: {
          en: "The person who can sell is whoever has legal authority: a personal representative, a successor trustee, or the heirs after title is clear. If you are not sure where the estate stands, tell us what you know and we will loop in title early.",
          es: "Quien puede vender es quien tiene autoridad legal: un representante personal, un trustee sucesor o los herederos cuando el título está claro. Si no estás seguro, dinos lo que sabes y involucramos a título temprano.",
        },
      },
      {
        title: { en: "Carrying costs while you decide", es: "Costos mientras decides" },
        body: {
          en: "An empty Arizona house still costs money: insurance, power for the AC, pool service, and HOA dues. If the family does not plan to keep it, a cash sale can stop those monthly bills on a known date.",
          es: "Una casa vacía en Arizona sigue costando: seguro, luz para el aire, servicio de alberca y cuotas de HOA. Si la familia no piensa quedársela, una venta en efectivo puede detener esas cuentas en una fecha conocida.",
        },
      },
    ],
    faqs: [
      {
        q: { en: "Can I sell an inherited Arizona house before probate is finished?", es: "¿Puedo vender una casa heredada en Arizona antes de terminar el probate?" },
        a: {
          en: "Sometimes a sale can be lined up while probate is underway, but closing usually needs legal authority to transfer title. We can start the conversation now and close when the paperwork allows.",
          es: "A veces se puede preparar la venta mientras el probate avanza, pero el cierre normalmente necesita autoridad legal. Podemos empezar ahora y cerrar cuando los papeles lo permitan.",
        },
      },
      {
        q: { en: "Do all heirs have to agree?", es: "¿Tienen que estar de acuerdo todos los herederos?" },
        a: {
          en: "Title will follow Arizona law and the estate documents. If several heirs must sign, we can work with that. It is better to surface disagreements early.",
          es: "Título seguirá la ley de Arizona y los documentos de la sucesión. Si varios herederos deben firmar, podemos trabajar así. Es mejor sacar los desacuerdos temprano.",
        },
      },
      {
        q: { en: "What if the inherited house has a reverse mortgage or liens?", es: "¿Qué pasa si la casa heredada tiene hipoteca inversa o gravámenes?" },
        a: {
          en: "Those payoffs are common on inherited Arizona homes. Share what you know. Title will order the statements and we will see whether a sale still nets the estate money.",
          es: "Esos pagos son comunes en casas heredadas en Arizona. Comparte lo que sabes. Título pedirá los estados de cuenta.",
        },
      },
    ],
    relatedSlugs: ["sell-as-is", "foreclosure", "vacant-house", "hoarder-house", "phoenix", "mesa", "tucson", "peoria"],
  },
  {
    slug: "divorce",
    kind: "situation",
    path: "/sell/divorce",
    name: { en: "Divorce", es: "Divorcio" },
    title: { en: "Sell a House During Divorce in Arizona | Highlander REI", es: "Vende una casa durante un divorcio en Arizona | Highlander REI" },
    description: {
      en: "Need to sell a shared house during an Arizona divorce? A cash sale can close on a set date, without repairs or months of showings. Both parties get a clear number.",
      es: "¿Necesitan vender una casa compartida durante un divorcio en Arizona? Una venta en efectivo puede cerrar en una fecha fija, sin reparaciones ni meses de visitas.",
    },
    h1: { en: "Sell the house during an Arizona divorce without dragging it out.", es: "Vendan la casa durante un divorcio en Arizona sin alargar el proceso." },
    eyebrow: { en: "Divorce and shared property", es: "Divorcio y propiedad compartida" },
    intro: {
      en: "Arizona is a community-property state, so the house is often the largest shared asset in a divorce. Listing it can mean months of joint decisions about repairs, price cuts, and showings. A cash sale gives both parties one offer, one closing date, and a cleaner split of proceeds through title.",
      es: "Arizona es un estado de bienes gananciales, así que la casa suele ser el activo compartido más grande en un divorcio. Listarla puede significar meses de decisiones conjuntas. Una venta en efectivo da a ambas partes una oferta, una fecha de cierre y una división más clara por medio de título.",
    },
    localContext: {
      en: "Some divorcing owners still live in the Phoenix-area house together. Others have already moved out and the property is vacant or rented. Either way, a traditional sale requires cooperation on access and repairs. We can work with both parties, or with attorneys, and close when the decree or agreement allows the transfer.",
      es: "Algunos dueños en divorcio todavía viven juntos en la casa del área de Phoenix. Otros ya se mudaron y la propiedad está vacía o rentada. Una venta tradicional requiere cooperación. Podemos trabajar con ambas partes, o con abogados, y cerrar cuando el acuerdo permita la transferencia.",
    },
    highlights: [
      {
        title: { en: "One offer, fewer arguments", es: "Una oferta, menos discusiones" },
        body: {
          en: "Both parties see the same cash number. There is no listing price to debate and no repair credit after a buyer's inspection.",
          es: "Ambas partes ven el mismo número en efectivo. No hay precio de listado que discutir ni crédito de reparación después de una inspección.",
        },
      },
      {
        title: { en: "A date you can plan around", es: "Una fecha que pueden planear" },
        body: {
          en: "Divorce timelines often depend on a closing. We can set a date that matches the court calendar or a move-out plan.",
          es: "Los tiempos del divorcio a menudo dependen de un cierre. Podemos fijar una fecha que coincida con el calendario del tribunal o la mudanza.",
        },
      },
      {
        title: { en: "As-is, even if the house is tense", es: "Tal como está, aunque la casa esté tensa" },
        body: {
          en: "You do not have to remodel a shared house to sell it. Leave it as-is and let title split the proceeds as instructed.",
          es: "No tienen que remodelar una casa compartida para venderla. Déjenla tal como está y título divide el dinero según las instrucciones.",
        },
      },
    ],
    sections: [
      {
        title: { en: "How proceeds are handled", es: "Cómo se maneja el dinero" },
        body: {
          en: "Title follows the written instructions from the parties or the court. We do not referee the divorce. Our job is a clear purchase, a reliable close, and no last-minute repair negotiations.",
          es: "Título sigue las instrucciones escritas de las partes o del tribunal. No arbitraremos el divorcio. Nuestro trabajo es una compra clara y un cierre confiable.",
        },
      },
      {
        title: { en: "Arizona community property", es: "Bienes gananciales en Arizona" },
        body: {
          en: "Because Arizona is a community-property state, both spouses often need to sign. If one party is hard to reach, tell us early so title can plan the signing.",
          es: "Como Arizona es un estado de bienes gananciales, a menudo ambos cónyuges deben firmar. Si una parte es difícil de localizar, dínoslo temprano.",
        },
      },
    ],
    faqs: [
      {
        q: { en: "Can we sell the house before the divorce is final?", es: "¿Podemos vender la casa antes de que el divorcio sea final?" },
        a: {
          en: "Often yes, if both parties can sign or the court has authorized the sale. Title will confirm what is required for your file.",
          es: "A menudo sí, si ambas partes pueden firmar o el tribunal autorizó la venta. Título confirmará lo que se requiere.",
        },
      },
      {
        q: { en: "What if one spouse wants to list and the other wants cash?", es: "¿Qué pasa si un cónyuge quiere listar y el otro quiere efectivo?" },
        a: {
          en: "We can still make an offer so both of you can compare a certain cash number with a possible retail price. You do not have to accept.",
          es: "Igual podemos hacer una oferta para que ambos comparen un número cierto en efectivo con un posible precio de mercado. No están obligados a aceptar.",
        },
      },
      {
        q: { en: "Do you work with Arizona divorce attorneys?", es: "¿Trabajan con abogados de divorcio en Arizona?" },
        a: {
          en: "Yes. We can send the offer and timeline to counsel and close through title once everyone is ready to sign.",
          es: "Sí. Podemos enviar la oferta y el plazo al abogado y cerrar por título cuando todos estén listos para firmar.",
        },
      },
    ],
    relatedSlugs: ["sell-as-is", "behind-on-payments", "phoenix", "scottsdale", "chandler", "gilbert"],
  },
  {
    slug: "behind-on-payments",
    kind: "situation",
    path: "/sell/behind-on-payments",
    name: { en: "Behind on payments", es: "Pagos atrasados" },
    title: { en: "Sell a House When Behind on Payments in Arizona | Highlander REI", es: "Vende una casa con pagos atrasados en Arizona | Highlander REI" },
    description: {
      en: "Behind on a mortgage in Phoenix, Mesa, Tucson, or elsewhere in Arizona? A cash sale may pay off the loan before the default becomes a foreclosure.",
      es: "¿Estás atrasado en la hipoteca en Phoenix, Mesa, Tucson u otra parte de Arizona? Una venta en efectivo puede pagar el préstamo antes de que el atraso se vuelva ejecución.",
    },
    h1: { en: "Behind on the mortgage in Arizona? Selling may still be an option.", es: "¿Atrasado en la hipoteca en Arizona? Vender todavía puede ser una opción." },
    eyebrow: { en: "Behind on payments", es: "Pagos atrasados" },
    intro: {
      en: "Missing mortgage payments in Arizona does not mean the house is already gone. There is usually a window before a trustee sale is even scheduled. If the house has enough equity, selling for cash can pay off the loan, stop the late fees from growing, and let you leave with money instead of a foreclosure on the record.",
      es: "Atrasarse en la hipoteca en Arizona no significa que la casa ya se perdió. Suele haber una ventana antes de que se programe una venta del trustee. Si hay suficiente plusvalía, vender en efectivo puede pagar el préstamo y detener los cargos.",
    },
    localContext: {
      en: "Arizona lenders can move from default to a recorded notice faster than people expect. Meanwhile the house still needs insurance, HOA dues, and summer cooling. If you cannot catch up, waiting for a retail buyer can burn the remaining equity. We will look at the payoff, the condition, and the calendar and tell you whether a cash sale works.",
      es: "Los prestamistas en Arizona pueden pasar del atraso a un aviso registrado más rápido de lo que la gente espera. Mientras tanto la casa sigue necesitando seguro, HOA y enfriamiento. Si no puedes ponerte al corriente, esperar a un comprador tradicional puede consumir la plusvalía.",
    },
    highlights: [
      {
        title: { en: "Payoff at closing", es: "Pago al cierre" },
        body: {
          en: "You do not have to catch up the loan yourself before selling. Title pays the lender from the sale proceeds.",
          es: "No tienes que ponerte al corriente tú mismo antes de vender. Título paga al prestamista con el producto de la venta.",
        },
      },
      {
        title: { en: "Earlier is easier", es: "Más temprano es más fácil" },
        body: {
          en: "A few missed payments is a simpler file than a scheduled trustee sale. Call while there is still calendar room.",
          es: "Unos pagos atrasados son un expediente más simple que una venta del trustee ya programada. Llama mientras todavía hay tiempo.",
        },
      },
      {
        title: { en: "Honest numbers", es: "Números honestos" },
        body: {
          en: "If the payoff is higher than a cash sale can support, we will say so. A clear no is better than a stalled listing.",
          es: "Si el pago es más alto de lo que una venta en efectivo puede sostener, te lo diremos. Un no claro es mejor que un listado estancado.",
        },
      },
    ],
    sections: [
      {
        title: { en: "What to gather before you call", es: "Qué reunir antes de llamar" },
        body: {
          en: "A recent mortgage statement, any default letters, HOA balance, and a rough idea of other liens are enough to start. We can request a formal payoff through title once you want to move forward.",
          es: "Un estado de cuenta reciente, cartas de atraso, saldo de HOA y una idea de otros gravámenes bastan para empezar.",
        },
      },
      {
        title: { en: "Other options besides selling", es: "Otras opciones además de vender" },
        body: {
          en: "Reinstatement, a loan modification, or a repayment plan may still be possible. A HUD-approved housing counselor can walk through those. If selling is the better path, we can move quickly.",
          es: "Todavía puede ser posible ponerse al corriente, modificar el préstamo o un plan de pagos. Un consejero de vivienda puede explicar esas opciones. Si vender es el mejor camino, podemos movernos rápido.",
        },
      },
    ],
    faqs: [
      {
        q: { en: "Can I sell if I am three months behind in Arizona?", es: "¿Puedo vender si llevo tres meses de atraso en Arizona?" },
        a: {
          en: "Yes, as long as the sale price can cover the payoff and closing costs. Being behind does not block a sale. It does make timing more important.",
          es: "Sí, siempre que el precio de venta cubra el pago y los costos de cierre. Estar atrasado no bloquea una venta. Sí hace que el tiempo importe más.",
        },
      },
      {
        q: { en: "Will the lender have to approve the sale?", es: "¿El prestamista tiene que aprobar la venta?" },
        a: {
          en: "If the loan is paid in full at closing, you generally do not need a short-sale approval. If the price cannot cover the payoff, that is a different conversation.",
          es: "Si el préstamo se paga completo al cierre, por lo general no necesitas aprobación de short sale. Si el precio no cubre el pago, es otra conversación.",
        },
      },
      {
        q: { en: "Do late fees and HOA balances get paid at closing?", es: "¿Los cargos por atraso y saldos de HOA se pagan al cierre?" },
        a: {
          en: "Yes, those items typically come out of the seller proceeds at closing, the same way the mortgage payoff does. We will walk through an estimated net with you.",
          es: "Sí, esos puntos normalmente salen del producto del vendedor al cierre, igual que el pago de la hipoteca.",
        },
      },
    ],
    relatedSlugs: ["foreclosure", "divorce", "sell-as-is", "tax-liens", "bankruptcy", "phoenix", "mesa", "tucson"],
  },
  {
    slug: "problem-tenants",
    kind: "situation",
    path: "/sell/problem-tenants",
    name: { en: "Problem tenants", es: "Inquilinos problemáticos" },
    title: { en: "Sell a Rental With Problem Tenants in Arizona | Highlander REI", es: "Vende una renta con inquilinos problemáticos en Arizona | Highlander REI" },
    description: {
      en: "Tired of a problem rental in Phoenix, Tempe, Tucson, or elsewhere in Arizona? We buy occupied houses as-is, tenants and all, so you can stop being the landlord.",
      es: "¿Cansado de una renta problemática en Phoenix, Tempe, Tucson u otra parte de Arizona? Compramos casas ocupadas tal como están, con inquilinos.",
    },
    h1: { en: "Sell the Arizona rental without waiting for the tenants to leave.", es: "Vende la renta en Arizona sin esperar a que se vayan los inquilinos." },
    eyebrow: { en: "Problem tenants and rentals", es: "Inquilinos problemáticos y rentas" },
    intro: {
      en: "Arizona landlords deal with late rent, property damage, and tenants who will not allow showings. Listing an occupied house to an owner-occupant is hard when nobody can get inside on a Saturday. We buy rentals as-is, occupied or vacant, and take on the tenant situation after closing.",
      es: "Los propietarios en Arizona lidian con renta atrasada, daños y inquilinos que no permiten visitas. Listar una casa ocupada a alguien que quiere vivir ahí es difícil cuando nadie puede entrar un sábado. Compramos rentas tal como están, ocupadas o vacías.",
    },
    localContext: {
      en: "Arizona landlord-tenant rules set notice periods and limit how a tenancy can end. You do not have to finish an eviction before asking for an offer. Share the lease, the payment history, and whether anyone is still living there. We will tell you how we would handle access and closing.",
      es: "Las reglas de arrendamiento en Arizona marcan plazos de aviso y limitan cómo puede terminar un contrato. No tienes que terminar un desalojo antes de pedir una oferta. Comparte el contrato, el historial de pagos y si alguien sigue viviendo ahí.",
    },
    highlights: [
      {
        title: { en: "Occupied is fine", es: "Ocupada está bien" },
        body: {
          en: "We buy Arizona rentals with tenants in place. You do not have to deliver a vacant house.",
          es: "Compramos rentas en Arizona con inquilinos. No tienes que entregar una casa vacía.",
        },
      },
      {
        title: { en: "Damage stays with the house", es: "El daño se queda con la casa" },
        body: {
          en: "Holes, pets, and deferred repairs are part of the as-is purchase. You do not have to restore the rental first.",
          es: "Hoyos, mascotas y reparaciones pendientes forman parte de la compra tal como está.",
        },
      },
      {
        title: { en: "Stop the landlord job", es: "Deja el trabajo de propietario" },
        body: {
          en: "Once we close, the rent calls, repair texts, and turnover costs are no longer yours.",
          es: "Cuando cerramos, las llamadas de renta, los mensajes de reparación y los costos de rotación ya no son tuyos.",
        },
      },
    ],
    sections: [
      {
        title: { en: "Tempe, Tucson, and Valley rentals", es: "Rentas en Tempe, Tucson y el Valle" },
        body: {
          en: "Student rentals in Tempe, workforce rentals across the Phoenix metro, and Tucson houses near the university all come through our pipeline. Occupancy is a fact we underwrite, not a reason to walk away.",
          es: "Las rentas estudiantiles en Tempe, las rentas de trabajo en el metro de Phoenix y las casas en Tucson cerca de la universidad llegan a nuestra cartera. La ocupación es un dato que analizamos, no un motivo para irnos.",
        },
      },
      {
        title: { en: "What we need from you", es: "Qué necesitamos de ti" },
        body: {
          en: "The lease, deposit amount, rent amount, and a honest picture of access. If the tenant will not allow a walkthrough, we can still start from photos, records, and an exterior visit.",
          es: "El contrato, el depósito, la renta y una imagen honesta del acceso. Si el inquilino no permite una visita, igual podemos empezar con fotos, registros y una visita exterior.",
        },
      },
    ],
    faqs: [
      {
        q: { en: "Do I have to evict the tenant before selling?", es: "¿Tengo que desalojar al inquilino antes de vender?" },
        a: {
          en: "No. We buy occupied Arizona rentals. Eviction is not a prerequisite for an offer.",
          es: "No. Compramos rentas ocupadas en Arizona. El desalojo no es requisito para una oferta.",
        },
      },
      {
        q: { en: "What if the tenant is not paying rent?", es: "¿Qué pasa si el inquilino no paga la renta?" },
        a: {
          en: "That is a common reason owners sell. Tell us the payment status. We can still buy the property and deal with the occupancy after closing.",
          es: "Esa es una razón común por la que los dueños venden. Dinos el estado de los pagos. Igual podemos comprar la propiedad.",
        },
      },
      {
        q: { en: "Can you buy a rental that the tenant damaged?", es: "¿Pueden comprar una renta que el inquilino dañó?" },
        a: {
          en: "Yes. We buy as-is. Damage affects the offer price, not whether we will look at the house.",
          es: "Sí. Compramos tal como está. El daño afecta el precio de la oferta, no si revisamos la casa.",
        },
      },
    ],
    relatedSlugs: ["sell-as-is", "tired-landlord", "vacant-house", "tempe", "tucson", "mesa", "phoenix", "inherited-property"],
  },
  {
    slug: "sell-as-is",
    kind: "situation",
    path: "/sell/sell-as-is",
    name: { en: "Sell as-is", es: "Vender tal como está" },
    title: { en: "Sell Your Arizona House As-Is for Cash | Highlander REI", es: "Vende tu casa en Arizona tal como está, en efectivo | Highlander REI" },
    description: {
      en: "Sell an Arizona house as-is — no repairs, no cleanout, no commissions. We buy fixer-uppers across the Phoenix metro and in Tucson.",
      es: "Vende una casa en Arizona tal como está — sin reparaciones, sin limpieza, sin comisiones. Compramos casas para reparar en el metro de Phoenix y en Tucson.",
    },
    h1: { en: "Sell your Arizona house as-is. Leave the repairs to us.", es: "Vende tu casa en Arizona tal como está. Déjanos las reparaciones." },
    eyebrow: { en: "Sell as-is in Arizona", es: "Vender tal como está en Arizona" },
    intro: {
      en: "Arizona houses take a beating from sun, monsoon storms, hard water, and long summers. Roofs age, stucco cracks, AC units fail, and pools need plaster. A retail buyer often asks for those repairs after inspection. We buy as-is, so you can skip the contractor bids and the credit negotiations.",
      es: "Las casas en Arizona sufren sol, tormentas de monzón, agua dura y veranos largos. Los techos envejecen, el estuco se agrieta, el aire falla y las albercas necesitan yeso. Un comprador tradicional suele pedir esas reparaciones. Nosotros compramos tal como está.",
    },
    localContext: {
      en: "As-is in Arizona still means we need a honest picture: roof leaks, foundation movement, unpermitted work, and HOA violations. Those items change the offer. They do not mean you have to fix them. You can also leave furniture and junk. The point of an as-is cash sale is that the house does not have to become a project before you can move on.",
      es: "Tal como está en Arizona igual significa que necesitamos una imagen honesta: goteras, movimiento de cimentación, trabajo sin permiso y violaciones de HOA. Esos puntos cambian la oferta. No significan que tengas que repararlos. También puedes dejar muebles.",
    },
    highlights: [
      {
        title: { en: "No repair list", es: "Sin lista de reparaciones" },
        body: {
          en: "Roof, HVAC, plumbing, pool, and cosmetic work can all wait until after closing. We handle it.",
          es: "Techo, aire, plomería, alberca y trabajo cosmético pueden esperar hasta después del cierre.",
        },
      },
      {
        title: { en: "No cleanout", es: "Sin limpieza" },
        body: {
          en: "Take what you want. Leave the rest, including furniture and garage contents.",
          es: "Llévate lo que quieras. Deja el resto, incluyendo muebles y cosas del garage.",
        },
      },
      {
        title: { en: "No inspection renegotiation", es: "Sin renegociar por inspección" },
        body: {
          en: "A cash as-is sale does not reopen the price because a retail inspector found old caulk or a worn water heater.",
          es: "Una venta en efectivo tal como está no reabre el precio porque un inspector encontró detalles viejos.",
        },
      },
    ],
    sections: [
      {
        title: { en: "Arizona issues we buy through", es: "Problemas de Arizona con los que compramos" },
        body: {
          en: "Monsoon roof leaks, aging swamp-to-AC conversions, cracked pool plaster, galvanized plumbing, and sun-baked exteriors are all normal. Fire or water damage, hoarder conditions, and vacant houses are in range too.",
          es: "Goteras de monzón, conversiones de cooler a aire, yeso de alberca agrietado, plomería galvanizada y exteriores quemados por el sol son normales. También el daño por fuego o agua y las casas vacías.",
        },
      },
      {
        title: { en: "As-is does not mean as-unknown", es: "Tal como está no significa a ciegas" },
        body: {
          en: "Tell us what you know. Hidden issues found later can slow title or change the close. A straight conversation up front keeps the as-is sale simple.",
          es: "Cuéntanos lo que sabes. Los problemas ocultos que aparecen después pueden frenar el título. Una conversación clara al inicio mantiene simple la venta.",
        },
      },
    ],
    faqs: [
      {
        q: { en: "Do I need to repair anything before you buy?", es: "¿Necesito reparar algo antes de que compren?" },
        a: {
          en: "No. We buy Arizona houses as-is. Repairs, cleaning, and trash-out happen after closing.",
          es: "No. Compramos casas en Arizona tal como están. Las reparaciones y la limpieza ocurren después del cierre.",
        },
      },
      {
        q: { en: "Will you buy a house with foundation or roof problems?", es: "¿Compran una casa con problemas de cimentación o techo?" },
        a: {
          en: "Yes. Those are common as-is purchases. Share any reports you have so the offer reflects the work.",
          es: "Sí. Esas son compras tal como está muy comunes. Comparte cualquier reporte que tengas.",
        },
      },
      {
        q: { en: "Can I sell as-is if the house is full of belongings?", es: "¿Puedo vender tal como está si la casa está llena de cosas?" },
        a: {
          en: "Yes. Leave what you do not want. We handle the cleanout after we own the property.",
          es: "Sí. Deja lo que no quieras. Nosotros limpiamos después de que la propiedad es nuestra.",
        },
      },
    ],
    relatedSlugs: ["inherited-property", "problem-tenants", "foreclosure", "fire-water-damage", "code-violations", "hoarder-house", "phoenix", "mesa", "tucson"],
  },
];
