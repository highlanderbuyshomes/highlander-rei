import type { FaqItem } from "./jsonld";

export type SpanishGuideSection = { title: string; body: string[] };

export type SpanishSellerGuide = {
  slug: string;
  path: string;
  englishPath: string;
  title: string;
  description: string;
  h1: string;
  eyebrow: string;
  intro: string;
  sections: SpanishGuideSection[];
  faqs: FaqItem[];
  relatedPaths: { href: string; label: string }[];
  disclaimer: string;
};

export const SPANISH_GUIDE_DISCLAIMER =
  "Esta guía es información general para dueños de casa en Arizona. No es consejo legal, fiscal ni financiero. Las reglas de ejecución hipotecaria, sucesión, gravámenes e impuestos pueden cambiar, y cada expediente es distinto. Habla con un abogado de Arizona, una compañía de título o un consejero de vivienda aprobado por HUD antes de firmar cualquier documento.";

export const SPANISH_GUIDES_HUB_PATH = "/es/guias";

export const SPANISH_SELLER_GUIDES: SpanishSellerGuide[] = [
  {
    slug: "linea-de-tiempo-ejecucion-hipotecaria-arizona",
    path: "/es/guias/linea-de-tiempo-ejecucion-hipotecaria-arizona",
    englishPath: "/sell/guides/arizona-foreclosure-timeline",
    title: "Línea de tiempo de ejecución hipotecaria en Arizona | Highlander REI",
    description:
      "Resumen claro de la venta del trustee en Arizona, qué suelen significar los avisos y cuándo una venta en efectivo todavía puede ser posible. No es consejo legal.",
    h1: "Línea de tiempo de ejecución hipotecaria en Arizona",
    eyebrow: "Guía para vendedores en Arizona",
    intro:
      "Arizona es principalmente un estado de ejecución no judicial. Eso significa que muchos préstamos pueden pasar de pagos atrasados a una venta del trustee sin un juicio largo. El calendario suele medirse en semanas después de que se registra un aviso. Por eso conviene entender el proceso temprano si todavía hay plusvalía.",
    sections: [
      {
        title: "Primero vienen los pagos atrasados",
        body: [
          "Un expediente de ejecución suele empezar con un incumplimiento: pagos hipotecarios atrasados, impuestos o seguro que el prestamista adelantó, u otro incumplimiento del contrato. Las cartas de cobro suelen llegar antes de cualquier aviso público.",
          "Si puedes ponerte al corriente, todavía puede haber reinstalación o un plan de pago. Un consejero de vivienda aprobado por HUD puede revisar esas opciones. Vender es un camino, no el único.",
        ],
      },
      {
        title: "Aviso de venta del trustee",
        body: [
          "En una ejecución no judicial típica de Arizona se registra un aviso de venta del trustee y se programa la subasta. Después de ese registro, el tiempo restante es limitado. Las prácticas del condado y el contrato del préstamo controlan las fechas exactas, así que el aviso mismo es el documento que importa.",
          "Un listado en el MLS no pausa la venta del trustee. Las visitas, inspecciones y el préstamo de un comprador pueden tardar más que el calendario restante. Por eso algunos dueños en Arizona consideran una venta en efectivo cuando ya hay un aviso registrado.",
        ],
      },
      {
        title: "Lo que una venta puede y no puede hacer",
        body: [
          "Si una venta puede pagar el préstamo, los gravámenes y los costos de cierre, el cierre puede transferir la casa y por lo general detener la venta del trustee. Una oferta sola no la detiene. Título tiene que terminar el pago.",
          "Si los números no alcanzan, una compra en efectivo estándar puede no funcionar. Highlander REI es una compañía de inversión inmobiliaria, no un bufete, y no puede dar consejo legal ni detener una venta por sí sola.",
        ],
      },
      {
        title: "Qué reunir si nos llamas",
        body: [
          "Un estado de cuenta hipotecario reciente, cualquier aviso de incumplimiento o de venta del trustee, un pago aproximado, el saldo de HOA y una lista de otros gravámenes bastan para empezar. Podemos decirte rápido si una compra parece realista y qué plazo necesitaría título.",
        ],
      },
    ],
    faqs: [
      {
        q: "¿Cuánto tarda una venta del trustee en Arizona después del aviso?",
        a: "El tiempo restante es limitado y lo controlan el aviso, el contrato del préstamo y la ley de Arizona. Toma la fecha del aviso como el plazo que importa y busca orientación temprano.",
      },
      {
        q: "¿Puedo vender mi casa en Arizona después de que se programa la venta del trustee?",
        a: "A menudo sí, si hay tiempo para el trabajo de título y el precio cubre el pago pendiente. Mientras más cerca esté la subasta, más difícil se vuelve.",
      },
      {
        q: "¿Una oferta en efectivo detiene la ejecución?",
        a: "No. Un cierre completado que paga el préstamo por lo general detiene la venta del trustee. Una oferta sola no lo hace.",
      },
      {
        q: "¿Esto es consejo legal?",
        a: "No. Es un resumen general. Para derechos, reinstalación o bancarrota, habla con un abogado de Arizona o un consejero de vivienda aprobado por HUD.",
      },
    ],
    relatedPaths: [
      { href: "/sell/guides/arizona-foreclosure-timeline", label: "English foreclosure guide" },
      { href: "/es/oferta-en-efectivo", label: "Oferta en efectivo" },
      { href: "/es/vender-casa-rapido-arizona", label: "Vender casa rápido en Arizona" },
      { href: "/sell/foreclosure", label: "Ejecución hipotecaria" },
      { href: "/sell/phoenix/foreclosure", label: "Ejecución en Phoenix" },
      { href: "/es/guias", label: "Guías en español" },
    ],
    disclaimer: SPANISH_GUIDE_DISCLAIMER,
  },
  {
    slug: "venta-casa-sucesion-probate-condado-maricopa",
    path: "/es/guias/venta-casa-sucesion-probate-condado-maricopa",
    englishPath: "/sell/guides/maricopa-county-probate-home-sale",
    title: "Vender una casa en sucesión en el Condado de Maricopa | Highlander REI",
    description:
      "Resumen práctico para vender una casa heredada o en probate en el Condado de Maricopa: quién puede firmar, qué suele pedir título y cómo funciona una venta tal como está. No es consejo legal.",
    h1: "Vender una casa heredada o en sucesión en el Condado de Maricopa",
    eyebrow: "Guía para vendedores en Arizona",
    intro:
      "Una casa heredada en Phoenix, Mesa, Glendale u otra ciudad del Condado de Maricopa suele traer una lista que nadie pidió: servicios, seguro, cuotas de HOA, un patio en julio y herederos en distintos estados. Algunas sucesiones necesitan probate. Otras pasan por un fideicomiso. La primera pregunta casi siempre es la misma: ¿quién tiene autoridad para vender?",
    sections: [
      {
        title: "Probate, fideicomisos y quién puede firmar",
        body: [
          "El probate en Arizona puede ser informal o formal según la sucesión. Título necesitará los documentos correctos antes del cierre: cartas, un certificado del trustee u otra prueba de autoridad. Si la casa está en un fideicomiso, el trustee sucesor suele ser quien puede vender.",
          "Si varios herederos deben firmar, dilo temprano. Los desacuerdos son más fáciles de ver antes de fijar una fecha de cierre. Esta guía no puede decirte qué procedimiento necesita tu sucesión.",
        ],
      },
      {
        title: "Lo que título suele pedir",
        body: [
          "Espera preguntas sobre el certificado de defunción, el testamento o fideicomiso, quién es el representante personal o trustee, y si hay reclamaciones de acreedores o gravámenes abiertos. Una hipoteca inversa, un saldo de HOA o impuestos atrasados pueden cambiar el neto de la sucesión.",
          "Los herederos fuera del estado a menudo pueden cerrar a distancia cuando la autoridad está clara. No tienes que volar para cada paso.",
        ],
      },
      {
        title: "La casa misma",
        body: [
          "Muchas casas heredadas en Maricopa todavía tienen pertenencias, mantenimiento pendiente o una alberca que pasó un verano del Valle. Una venta en efectivo tal como está puede saltarse la venta de bienes, la limpieza y la lista de reparaciones. Llévate lo que importa y deja el resto.",
          "Los costos siguen mientras la familia decide: seguro, luz para el aire acondicionado, servicio de alberca y cuotas de HOA. Si nadie piensa quedarse con la casa, una fecha de cierre conocida puede detener esas cuentas.",
        ],
      },
      {
        title: "Condado de Pima y el resto de Arizona",
        body: [
          "Las mismas preguntas aparecen en Tucson y en otras partes de Arizona. La práctica de probate puede cambiar por condado, pero título sigue necesitando autoridad para transferir. Dinos en qué punto está la sucesión y involucramos a título temprano.",
        ],
      },
    ],
    faqs: [
      {
        q: "¿Puedo vender una casa heredada en Maricopa antes de terminar el probate?",
        a: "A veces se puede preparar la venta mientras el probate avanza, pero el cierre suele necesitar autoridad legal para transferir el título. Podemos empezar ahora y cerrar cuando el papeleo lo permita.",
      },
      {
        q: "¿Todos los herederos tienen que estar de acuerdo?",
        a: "Título seguirá la ley de Arizona y los documentos de la sucesión. Si varios herederos deben firmar, podemos trabajar con eso. Saca los desacuerdos a tiempo.",
      },
      {
        q: "¿Tenemos que vaciar la casa primero?",
        a: "No. Compramos casas heredadas en Arizona tal como están, incluyendo casas que todavía tienen muebles y cosas del hogar.",
      },
      {
        q: "¿Esto es consejo legal?",
        a: "No. El procedimiento de probate depende de la sucesión. Habla con un abogado de probate en Arizona o con el abogado de la sucesión sobre la autoridad para vender.",
      },
    ],
    relatedPaths: [
      { href: "/sell/guides/maricopa-county-probate-home-sale", label: "English probate guide" },
      { href: "/es/oferta-en-efectivo", label: "Oferta en efectivo" },
      { href: "/sell/inherited-property", label: "Propiedad heredada" },
      { href: "/sell/phoenix/inherited", label: "Casa heredada en Phoenix" },
      { href: "/sell/mesa/inherited", label: "Casa heredada en Mesa" },
      { href: "/es/guias", label: "Guías en español" },
    ],
    disclaimer: SPANISH_GUIDE_DISCLAIMER,
  },
  {
    slug: "como-vender-casa-rapido-como-esta-arizona",
    path: "/es/guias/como-vender-casa-rapido-como-esta-arizona",
    englishPath: "/sell/guides/selling-house-as-is-liens-repairs-arizona",
    title: "Cómo vender una casa rápido y tal como está en Arizona | Highlander REI",
    description:
      "Cómo funcionan las ventas en efectivo tal como están en Arizona cuando la casa necesita reparaciones o tiene hipoteca, impuestos, HOA u otros gravámenes. Información general, no consejo legal ni fiscal.",
    h1: "Cómo vender una casa en Arizona tal como está, incluso con reparaciones o gravámenes",
    eyebrow: "Guía para vendedores en Arizona",
    intro:
      "Las casas en Arizona sufren sol, tormentas de monzón, agua dura y veranos largos. Los techos envejecen, el estuco se agrieta, el aire acondicionado falla y las albercas necesitan yeso. Al mismo tiempo, el título puede mostrar una hipoteca, un saldo de HOA, un gravamen fiscal o una sentencia. Una venta en efectivo tal como está todavía puede funcionar cuando esos puntos se revelan y los números cubren el pago.",
    sections: [
      {
        title: "Qué significa tal como está",
        body: [
          "Tal como está significa que no tienes que reparar, pintar, amueblar ni limpiar la casa antes del cierre. No significa que los problemas ocultos deban quedarse ocultos. Goteras, movimiento de cimentación, trabajo sin permiso y violaciones de HOA cambian la oferta. No significan que tengas que arreglarlos primero.",
          "Un comprador tradicional a menudo reabre el precio después de la inspección. Una venta en efectivo tal como está busca evitar esa segunda negociación, siempre que la condición se haya descrito con honestidad desde el inicio.",
        ],
      },
      {
        title: "Reparaciones comunes en Arizona",
        body: [
          "Goteras de monzón, cambios de cooler a aire acondicionado, yeso viejo de alberca, plomería galvanizada y exteriores quemados por el sol son normales. También entran daño por fuego o agua, casas vacías y desgaste de renta.",
          "Puedes dejar muebles y cosas. El punto de una venta tal como está es que la casa no tiene que convertirse en un proyecto antes de que puedas seguir adelante.",
        ],
      },
      {
        title: "Gravámenes, impuestos y saldos de HOA",
        body: [
          "El pago de la hipoteca, las cuotas de HOA, las evaluaciones especiales, los impuestos atrasados y los gravámenes registrados suelen pagarse con el producto de la venta al cierre. Título pide los estados de cuenta. Si el precio no cubre esos puntos, una compra estándar puede no cerrar.",
          "Dinos los gravámenes conocidos desde el inicio. Un pago sorpresa encontrado tarde puede retrasar o cancelar un cierre, en efectivo o financiado.",
        ],
      },
      {
        title: "Cuándo una venta en efectivo es el camino más simple",
        body: [
          "Si la casa necesita trabajo que un comprador tradicional no quiere asumir, o el calendario es corto por pagos, probate o una mudanza, una venta en efectivo puede ser más limpia. Si la casa está actualizada y tienes tiempo, listar puede dejar más. Podemos darte un número en efectivo para que compares.",
        ],
      },
    ],
    faqs: [
      {
        q: "¿Tengo que reparar algo antes de una venta tal como está?",
        a: "No. Compramos casas en Arizona tal como están. Las reparaciones, la limpieza y el desalojo de cosas ocurren después del cierre. Revela los problemas conocidos para que la oferta refleje el trabajo.",
      },
      {
        q: "¿Puedo vender si hay gravámenes o impuestos atrasados?",
        a: "A menudo sí, si el precio puede cubrir los pagos y los costos de cierre. Título paga esos puntos con el producto al cierre.",
      },
      {
        q: "¿Qué pasa si la HOA tiene un saldo o una violación?",
        a: "Comparte lo que sepas. Los saldos de HOA suelen pagarse al cierre. Las violaciones abiertas pueden afectar la oferta y la transferencia.",
      },
      {
        q: "¿Esto es consejo fiscal o legal?",
        a: "No. La prioridad de gravámenes, las consecuencias fiscales y los requisitos de título dependen del expediente. Habla con título, un asesor fiscal o un abogado de Arizona según haga falta.",
      },
    ],
    relatedPaths: [
      { href: "/sell/guides/selling-house-as-is-liens-repairs-arizona", label: "English as-is guide" },
      { href: "/es/oferta-en-efectivo", label: "Oferta en efectivo" },
      { href: "/es/calculadora-vender-casa", label: "Calculadora para vender" },
      { href: "/sell/sell-as-is", label: "Vender tal como está" },
      { href: "/sell/cash", label: "Cash offer" },
      { href: "/es/guias", label: "Guías en español" },
    ],
    disclaimer: SPANISH_GUIDE_DISCLAIMER,
  },
];

export function getSpanishSellerGuide(slug: string): SpanishSellerGuide | undefined {
  return SPANISH_SELLER_GUIDES.find((guide) => guide.slug === slug);
}

export const SPANISH_GUIDE_PATHS = [SPANISH_GUIDES_HUB_PATH, ...SPANISH_SELLER_GUIDES.map((guide) => guide.path)];
