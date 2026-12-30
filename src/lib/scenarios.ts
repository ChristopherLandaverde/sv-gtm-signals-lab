export type ScenarioId =
  | "dte_invoicing"
  | "whatsapp_crm_ops"
  | "payroll_isss_afp"
  | "custom_offer";

export interface GtmScenario {
  id: ScenarioId;
  shortLabel: string;
  title: string;
  problemStatement: string;
  defaultCohort: "accounting_clerks" | "smb_owners" | "logistics_ops";
  signalLabel: string;
  armAOpenerEs: string;
  armBOpenerEs: string;
  armBOpenerEnGloss: string;
  operatorRelief: string;
  ownerFriction: string;
  survivingAngle: string;
  fieldQuestions: string[];
  accentDot: string;
}

export const GTM_SCENARIOS: GtmScenario[] = [
  {
    id: "dte_invoicing",
    shortLabel: "DTE & DGII Tax",
    title: "DTE Electronic Invoicing & Tax Sync",
    problemStatement:
      "Turn PLG DTE volume limits and messy Salvadoran SMB accounts into locally credible plays—without losing to the free DGII portal or stiff US SaaS copy.",
    defaultCohort: "accounting_clerks",
    signalLabel: "dte_limit_hit / DGII closing spike",
    armAOpenerEs:
      "Hola, equipo: ayudamos a negocios en El Salvador a optimizar sus procesos y escalar sus operaciones. ¿Agendamos una llamada rápida de 30 minutos por Zoom para mostrarles nuestra plataforma?",
    armBOpenerEs:
      "Hola, ¿cómo están? Vi que ya están moviendo bastante factura electrónica este mes. Si el volumen de DTE les está quitando horas antes de la declaración ante la DGII, podemos revisar por WhatsApp un ejemplo concreto sin costo inicial. ¿Les sirve que lo veamos?",
    armBOpenerEnGloss:
      "Hi, how are things? I saw you're moving solid e-invoice volume this month. If DTE volume is eating hours before monthly DGII filing, we can walk through one real example over WhatsApp with no upfront cost. Would that help?",
    operatorRelief:
      "Eliminates manual DTE re-entry, invoice mismatch chasing, and month-end DGII filing bottlenecks.",
    ownerFriction:
      "Compares any recurring USD fee against the free DGII portal and the $408.80/mo wage floor unless time saved is immediate.",
    survivingAngle:
      "Anchor on the exact monthly DTE volume spike and offer a 2-minute WhatsApp check on rejected invoices—zero Zoom demo.",
    fieldQuestions: [
      "Which step between issuing a DTE and filing with DGII still takes the most manual checking?",
      "What made your team look beyond the free DGII portal in the first place?",
      "What would the owner need to see in week one for a paid tool to justify itself?",
    ],
    accentDot: "#3965ff",
  },
  {
    id: "whatsapp_crm_ops",
    shortLabel: "WhatsApp Order Ops",
    title: "WhatsApp-to-CRM Order & Delivery Ops",
    problemStatement:
      "Reach Salvadoran distributors and SMBs losing orders across personal WhatsApp chats and paper notas de remisión without forcing a heavy enterprise CRM.",
    defaultCohort: "logistics_ops",
    signalLabel: "high_dispatch_volume / WhatsApp order drop-offs",
    armAOpenerEs:
      "Hola, ¿te gustaría transformar tu experiencia de cliente y escalar tus ventas con nuestro CRM omnicanal impulsado por IA? Agenda una demo de 30 minutos hoy.",
    armBOpenerEs:
      "Hola, ¿qué tal? En distribuidoras que reciben pedidos por WhatsApp, lo más común es que se pierdan cambios de último minuto o se atrasen los motoristas esperando la nota de remisión. ¿Cómo están pasando hoy esos pedidos de WhatsApp a despacho? Si les sirve, les muestro por aquí en 2 minutos cómo lo ordenan sin cambiar de número.",
    armBOpenerEnGloss:
      "Hi—at distributors taking orders over WhatsApp, last-minute changes often get lost or drivers wait on remission notes. How are you moving orders from WhatsApp to dispatch today? If helpful, I can show you here in 2 minutes how teams organize it without changing numbers.",
    operatorRelief:
      "Stops copying orders out of WhatsApp voice notes and chats into spreadsheets while drivers wait at the loading bay.",
    ownerFriction:
      "Fears disrupting active WhatsApp numbers, retraining warehouse staff, or paying per-seat US CRM pricing.",
    survivingAngle:
      "Keep their existing WhatsApp number and fix dropped dispatch orders—never pitch 'omnicanal AI CRM' jargon.",
    fieldQuestions: [
      "When a customer changes an order over WhatsApp after noon, how does that update reach the driver?",
      "How many orders a week get re-typed manually between WhatsApp, Excel, and invoicing?",
      "If a tool required zero change to how customers message you, what would still make you hesitate?",
    ],
    accentDot: "#0f9d7a",
  },
  {
    id: "payroll_isss_afp",
    shortLabel: "Payroll & ISSS/AFP",
    title: "SMB Payroll, ISSS & AFP Compliance",
    problemStatement:
      "Help growing Salvadoran SMBs calculate quincena payroll, overtime, and ~16.25%–17.25% employer ISSS/AFP loads without Excel formula errors or fines.",
    defaultCohort: "smb_owners",
    signalLabel: "headcount_growth / quincena planilla errors",
    armAOpenerEs:
      "Hola, optimiza tu gestión de talento humano y maximiza el ROI de tu nómina con nuestra solución integral en la nube. ¿Agendamos una llamada rápida?",
    armBOpenerEs:
      "Hola, ¿cómo están? Cuando una pyme pasa de 10 personas, cuadrar la planilla cada quincena entre horas extra, ISSS y AFP en Excel suele quitar medio día y cualquier error cuesta multa. ¿Hoy lo llevan interno o con despacho contable? Si les sirve, les comparto por WhatsApp una plantilla limpia para revisar cargas patronales.",
    armBOpenerEnGloss:
      "Hi—once an SMB passes 10 staff, reconciling biweekly payroll across overtime, ISSS, and AFP in Excel eats half a day and mistakes trigger fines. Do you run it in-house or with an accounting firm? If useful, I can share a clean employer-load checklist over WhatsApp.",
    operatorRelief:
      "Cuts biweekly (quincena) Excel reconciliation errors across ISSS, AFP, and overtime before bank payout deadlines.",
    ownerFriction:
      "Tight USD cash flow (~$475/mo loaded cost per minimum-wage employee) makes owners resist new fixed overhead unless it prevents real fines.",
    survivingAngle:
      "Lead with biweekly quincena planilla reconciliation and ISSS/AFP penalty avoidance—offer a free WhatsApp check first.",
    fieldQuestions: [
      "How many hours does each quincena payroll run take between Excel, ISSS, and AFP?",
      "Have you ever had to redo a planilla because of an overtime or deduction mismatch?",
      "What would it take to trust software over your current spreadsheet or outside accountant?",
    ],
    accentDot: "#f28a6b",
  },
  {
    id: "custom_offer",
    shortLabel: "Custom GTM Offer",
    title: "Bring Your Own B2B Offer & Signal",
    problemStatement:
      "Paste any Salvadoran or LATAM B2B offer, choose a Nemotron cohort and market constraints, and stress-test register, inertia, and Clay webhook routing live.",
    defaultCohort: "smb_owners",
    signalLabel: "custom_hypothesis",
    armAOpenerEs:
      "Hola, somos una plataforma innovadora que ayuda a empresas como la tuya a acelerar su crecimiento. ¿Tienes 15 minutos esta semana para una llamada?",
    armBOpenerEs:
      "Hola, ¿qué tal? Escribe aquí tu propio mensaje de WhatsApp o correo en español (o pega un prompt de Clay) y haz clic en Run Pre-Flight QA para probar fricción, registro salvadoreño y reglas de enrutamiento.",
    armBOpenerEnGloss:
      "Paste your own Spanish WhatsApp/email opener or Clay prompt here and click Run Pre-Flight QA to test friction, Salvadoran register, and routing gates live.",
    operatorRelief:
      "Tests whether your offer speaks to concrete daily operational relief instead of abstract SaaS promises.",
    ownerFriction:
      "Pressure-tests your offer against Salvadoran cash-flow constraints, free alternatives, and local skepticism.",
    survivingAngle:
      "Edit Zone 2 and run Pre-Flight QA to generate a hypothesis-tagged angle and live webhook telemetry.",
    fieldQuestions: [
      "What manual workaround does your prospect already use today—and why haven't they replaced it?",
      "Which part of the offer sounds like it was translated from a US sales deck?",
      "What is the smallest low-friction next step a buyer in San Salvador would actually reply to on WhatsApp?",
    ],
    accentDot: "#7579d7",
  },
];
