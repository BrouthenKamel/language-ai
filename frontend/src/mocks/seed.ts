import type { Gender, Lang, LinkType, Register, Target } from "@/api/types";

/** Compact seed DSL for the mock server. Brackets in example text mark the target word. */
export interface FSeed {
  l: string;
  g?: Gender;
  a?: string;
  p?: string;
  ipa?: string;
  v?: string;
  alt?: string[];
}
export interface ExSeed {
  r: Register;
  t: Record<Lang, string>;
}
export interface ConceptSeed {
  id: string;
  sub: string;
  pos?: string;
  cefr: string;
  freq: number;
  emoji: string;
  gloss: string;
  packs?: string[];
  note?: string;
  forms: Record<Lang, FSeed>;
  etym?: { langs: Lang[]; src: string; form: string; native?: string; gloss?: string; note?: string; conf?: "high" | "medium" | "low" }[];
  links?: { a: Lang; b: Lang; type: LinkType; note?: string }[];
  ex: ExSeed[];
  /** per-target hand overrides of transfer */
  tr?: Partial<Record<Target, { score: number; via?: "fr" | "en" | "ar" | "es" | null; viaWord?: string; rule?: string; label?: "free" | "bridge" | "new" | "trap" }>>;
  ff?: string[];
  rules?: string[];
}

const e = (r: Register, en: string, fr: string, ar: string, es: string, ca: string, it: string): ExSeed => ({
  r,
  t: { en, fr, ar, es, ca, it },
});

export const CONCEPTS: ConceptSeed[] = [
  {
    id: "home.flat", sub: "renting", cefr: "A1", freq: 5, emoji: "🏠", gloss: "flat, apartment", packs: ["first_72h"],
    note: "In Spain 'piso' is the everyday word for a flat you share or rent. 'Apartamento' suggests something smaller or holiday-ish.",
    forms: {
      en: { l: "flat" }, fr: { l: "appartement", g: "m", a: "l'" },
      ar: { l: "شقة", v: "شَقَّة", g: "f" },
      es: { l: "piso", g: "m", a: "el", p: "pisos", ipa: "ˈpiso", alt: ["apartamento"] },
      ca: { l: "pis", g: "m", a: "el", p: "pisos", ipa: "ˈpis", alt: ["apartament"] },
      it: { l: "appartamento", g: "m", a: "l'", p: "appartamenti", ipa: "appartaˈmento", alt: ["casa"] },
    },
    links: [
      { a: "it", b: "fr", type: "cognate", note: "appartamento ~ appartement" },
      { a: "es", b: "it", type: "divergent", note: "Spanish and Catalan say piso / pis; Italian keeps appartamento." },
    ],
    ex: [
      e("informal", "We're looking for a flat near the university.", "On cherche un appartement près de l'université.", "نبحث عن شقة قرب الجامعة.", "Buscamos un [piso] cerca de la universidad.", "Busquem un [pis] a prop de la universitat.", "Cerchiamo un [appartamento] vicino all'università."),
    ],
    tr: { es: { score: 28, label: "new" }, ca: { score: 30, label: "new" }, it: { score: 88, via: "fr", viaWord: "appartement", label: "free" } },
  },
  {
    id: "home.rent", sub: "renting", cefr: "A2", freq: 5, emoji: "🧾", gloss: "rent (monthly payment)", packs: ["first_72h"],
    forms: {
      en: { l: "rent" }, fr: { l: "loyer", g: "m", a: "le" },
      ar: { l: "إيجار", v: "إِيجَار", g: "m" },
      es: { l: "alquiler", g: "m", a: "el", p: "alquileres", ipa: "alkiˈler" },
      ca: { l: "lloguer", g: "m", a: "el", p: "lloguers", ipa: "ʎuˈɣe" },
      it: { l: "affitto", g: "m", a: "l'", p: "affitti", ipa: "afˈfitto" },
    },
    etym: [{ langs: ["es"], src: "ar", form: "al-kirā'", native: "الكراء", gloss: "the hire", note: "Another al- word: Andalusi Arabic al-kirā' became alquiler.", conf: "high" }],
    links: [{ a: "es", b: "ar", type: "loan", note: "al-kirā' → alquiler. Your Arabic hides in here." }],
    ex: [e("neutral", "The rent includes the bills.", "Le loyer comprend les charges.", "يشمل الإيجار الفواتير.", "El [alquiler] incluye los gastos.", "El [lloguer] inclou les despeses.", "L'[affitto] include le spese.")],
    tr: { es: { score: 55, via: "ar", viaWord: "الكراء", label: "bridge" }, ca: { score: 22, label: "new" }, it: { score: 25, label: "new" } },
  },
  {
    id: "home.deposit", sub: "renting", cefr: "A2", freq: 4, emoji: "💶", gloss: "deposit (security deposit)", packs: ["first_72h"],
    note: "Spanish landlords typically ask for one month's 'fianza' by law, often plus one or two more.",
    forms: {
      en: { l: "deposit" }, fr: { l: "caution", g: "f", a: "la" },
      ar: { l: "وديعة", v: "وَدِيعَة", g: "f" },
      es: { l: "fianza", g: "f", a: "la", p: "fianzas", ipa: "ˈfjanθa" },
      ca: { l: "fiança", g: "f", a: "la", p: "fiances", ipa: "fiˈansə" },
      it: { l: "caparra", g: "f", a: "la", p: "caparre", ipa: "kaˈparra", alt: ["deposito"] },
    },
    links: [{ a: "es", b: "ca", type: "cognate" }, { a: "es", b: "it", type: "divergent", note: "Italian says caparra (deposit on a contract) or deposito cauzionale." }],
    ex: [e("formal", "How much is the deposit?", "À combien s'élève la caution ?", "كم تبلغ الوديعة؟", "¿De cuánto es la [fianza]?", "De quant és la [fiança]?", "A quanto ammonta la [caparra]?")],
    tr: { es: { score: 36, via: "fr", viaWord: "fiance", label: "new" }, ca: { score: 40, via: "es", viaWord: "fianza", label: "new" }, it: { score: 20, label: "new" } },
  },
  {
    id: "home.key", sub: "renting", cefr: "A1", freq: 5, emoji: "🔑", gloss: "key",
    forms: {
      en: { l: "key" }, fr: { l: "clé", g: "f", a: "la" },
      ar: { l: "مفتاح", v: "مِفْتَاح", g: "m" },
      es: { l: "llave", g: "f", a: "la", p: "llaves", ipa: "ˈʎaβe" },
      ca: { l: "clau", g: "f", a: "la", p: "claus", ipa: "ˈklaw" },
      it: { l: "chiave", g: "f", a: "la", p: "chiavi", ipa: "ˈkjaːve" },
    },
    links: [{ a: "ca", b: "fr", type: "cognate", note: "clau ~ clé (clavis)" }, { a: "es", b: "ca", type: "divergent", note: "es llave vs ca clau — the ll- is a palatal in Spanish." }],
    ex: [e("informal", "I forgot my keys at home.", "J'ai oublié mes clés à la maison.", "نسيت مفاتيحي في البيت.", "Me he dejado las [llaves] en casa.", "M'he deixat les [claus] a casa.", "Ho dimenticato le [chiavi] a casa.")],
    tr: { es: { score: 30, label: "new" }, ca: { score: 66, via: "fr", viaWord: "clé", label: "bridge" }, it: { score: 52, via: "fr", viaWord: "clé", label: "bridge" } },
  },
  {
    id: "home.room", sub: "renting", cefr: "A1", freq: 5, emoji: "🛏️", gloss: "room (bedroom)", packs: ["first_72h"],
    forms: {
      en: { l: "room" }, fr: { l: "chambre", g: "f", a: "la" },
      ar: { l: "غرفة", v: "غُرْفَة", g: "f" },
      es: { l: "habitación", g: "f", a: "la", p: "habitaciones", ipa: "aβitaˈθjon", alt: ["cuarto"] },
      ca: { l: "habitació", g: "f", a: "l'", p: "habitacions", ipa: "əβitəsiˈo" },
      it: { l: "camera", g: "f", a: "la", p: "camere", ipa: "ˈkaːmera", alt: ["stanza"] },
    },
    note: "Italian 'camera' is a room, not a camera (that's 'macchina fotografica').",
    links: [{ a: "it", b: "en", type: "false_friend", note: "camera = room in Italian, not a camera." }, { a: "es", b: "ca", type: "cognate" }],
    ex: [e("neutral", "Does the room have a window?", "La chambre a-t-elle une fenêtre ?", "هل في الغرفة نافذة؟", "¿La [habitación] tiene ventana?", "L'[habitació] té finestra?", "La [camera] ha una finestra?")],
    tr: { es: { score: 70, via: "en", viaWord: "habit…", rule: "tion", label: "bridge" }, ca: { score: 68, via: "fr", label: "bridge" }, it: { score: 35, label: "trap", via: "en", viaWord: "camera" } },
    ff: ["ff.it.camera"], rules: ["rule.tion"],
  },
  {
    id: "food.oil", sub: "staples", cefr: "A1", freq: 4, emoji: "🫒", gloss: "oil (cooking / olive oil)", packs: ["first_72h"],
    note: "In Spain 'aceite' almost always means olive oil (aceite de oliva). Breakfast classic: pan con tomate y aceite.",
    forms: {
      en: { l: "oil" }, fr: { l: "huile", g: "f", a: "l'" },
      ar: { l: "زيت", v: "زَيْت", g: "m" },
      es: { l: "aceite", g: "m", a: "el", p: "aceites", ipa: "aˈθejte" },
      ca: { l: "oli", g: "m", a: "l'", p: "olis", ipa: "ˈɔli" },
      it: { l: "olio", g: "m", a: "l'", p: "oli", ipa: "ˈɔːljo" },
    },
    etym: [
      { langs: ["es"], src: "ar", form: "az-zayt", native: "الزيت", gloss: "the oil", note: "Andalusi Arabic loan: the article al- fused into the word, like in azúcar, aceituna, almohada.", conf: "high" },
      { langs: ["ca", "it", "fr", "en"], src: "la", form: "oleum", gloss: "olive oil", conf: "high" },
    ],
    links: [
      { a: "es", b: "ar", type: "loan", note: "aceite = al-zayt → az-zayt. Your Arabic gives you this one for free." },
      { a: "ca", b: "it", type: "cognate" }, { a: "ca", b: "fr", type: "cognate", note: "oli ~ huile (both from oleum)" },
      { a: "es", b: "ca", type: "divergent", note: "Spanish took the Arabic word, Catalan kept the Latin one. Don't say 'aceite' in Catalan." },
    ],
    ex: [
      e("informal", "Can you pass me the oil?", "Tu peux me passer l'huile ?", "هل يمكنك أن تناولني الزيت؟", "¿Me pasas el [aceite]?", "Em passes l'[oli]?", "Mi passi l'[olio]?"),
      e("neutral", "We cook everything with olive oil.", "On cuisine tout à l'huile d'olive.", "نطبخ كل شيء بزيت الزيتون.", "Cocinamos todo con [aceite] de oliva.", "Cuinem tot amb [oli] d'oliva.", "Cuciniamo tutto con l'[olio] d'oliva."),
    ],
    tr: { es: { score: 78, via: "ar", viaWord: "زيت", label: "free" }, ca: { score: 74, via: "en", viaWord: "oil", label: "bridge" }, it: { score: 80, via: "en", viaWord: "oil", label: "free" } },
  },
  {
    id: "food.water", sub: "staples", cefr: "A1", freq: 5, emoji: "💧", gloss: "water", packs: ["first_72h"],
    forms: {
      en: { l: "water" }, fr: { l: "eau", g: "f", a: "l'" },
      ar: { l: "ماء", v: "مَاء", g: "m" },
      es: { l: "agua", g: "f", a: "el", p: "aguas", ipa: "ˈaɣwa" },
      ca: { l: "aigua", g: "f", a: "l'", p: "aigües", ipa: "ˈajɣwə" },
      it: { l: "acqua", g: "f", a: "l'", p: "acque", ipa: "ˈakkwa" },
    },
    note: "Spanish 'agua' is feminine but takes 'el' before the stressed a: el agua fría (but las aguas).",
    links: [{ a: "es", b: "it", type: "cognate", note: "All three from Latin aqua." }, { a: "es", b: "fr", type: "cognate" }],
    ex: [e("informal", "Could I have a glass of water?", "Je pourrais avoir un verre d'eau ?", "هل يمكنني الحصول على كوب ماء؟", "¿Me pones un vaso de [agua]?", "Em poses un got d'[aigua]?", "Posso avere un bicchiere d'[acqua]?")],
    tr: { es: { score: 72, via: "en", viaWord: "aqua-", label: "bridge" }, ca: { score: 66, via: "en", label: "bridge" }, it: { score: 76, via: "en", viaWord: "aqua-", label: "free" } },
  },
  {
    id: "food.bread", sub: "staples", cefr: "A1", freq: 5, emoji: "🥖", gloss: "bread", packs: ["first_72h"],
    forms: {
      en: { l: "bread" }, fr: { l: "pain", g: "m", a: "le" },
      ar: { l: "خبز", v: "خُبْز", g: "m" },
      es: { l: "pan", g: "m", a: "el", p: "panes", ipa: "ˈpan" },
      ca: { l: "pa", g: "m", a: "el", p: "pans", ipa: "ˈpa" },
      it: { l: "pane", g: "m", a: "il", p: "pani", ipa: "ˈpaːne" },
    },
    links: [{ a: "es", b: "fr", type: "cognate", note: "pan ~ pain (panis)" }, { a: "es", b: "it", type: "cognate" }],
    ex: [e("neutral", "I'd like some bread with tomato.", "Je voudrais du pain avec de la tomate.", "أريد خبزا مع الطماطم.", "Quiero [pan] con tomate.", "Vull [pa] amb tomàquet.", "Vorrei del [pane] con il pomodoro.")],
    tr: { es: { score: 88, via: "fr", viaWord: "pain", label: "free" }, ca: { score: 72, via: "fr", viaWord: "pain", label: "bridge" }, it: { score: 90, via: "fr", viaWord: "pain", label: "free" } },
  },
  {
    id: "food.sugar", sub: "staples", cefr: "A2", freq: 3, emoji: "🍬", gloss: "sugar",
    forms: {
      en: { l: "sugar" }, fr: { l: "sucre", g: "m", a: "le" },
      ar: { l: "سكر", v: "سُكَّر", g: "m" },
      es: { l: "azúcar", g: "mf", a: "el", p: "azúcares", ipa: "aˈθukar" },
      ca: { l: "sucre", g: "m", a: "el", p: "sucres", ipa: "ˈsukɾə" },
      it: { l: "zucchero", g: "m", a: "lo", p: "zuccheri", ipa: "ˈdzukkero" },
    },
    etym: [{ langs: ["es", "ca", "it", "fr", "en"], src: "ar", form: "sukkar", native: "سكر", gloss: "sugar", note: "The whole Romance world borrowed sugar from Arabic, via Persian and Sanskrit.", conf: "high" }],
    links: [{ a: "es", b: "ar", type: "loan", note: "azúcar = as-sukkar. Straight from your MSA." }, { a: "it", b: "ar", type: "loan" }, { a: "ca", b: "fr", type: "cognate" }],
    ex: [e("informal", "Do you take sugar in your coffee?", "Tu prends du sucre dans ton café ?", "هل تضع سكرا في قهوتك؟", "¿Le echas [azúcar] al café?", "Hi poses [sucre], al cafè?", "Metti lo [zucchero] nel caffè?")],
    tr: { es: { score: 82, via: "ar", viaWord: "سكر", label: "free" }, ca: { score: 90, via: "fr", viaWord: "sucre", label: "free" }, it: { score: 80, via: "ar", viaWord: "سكر", label: "free" } },
  },
  {
    id: "food.milk", sub: "dairy", cefr: "A1", freq: 5, emoji: "🥛", gloss: "milk", packs: ["first_72h"],
    note: "Gender flip: la leche (f) vs le lait (m), il latte (m), la llet (f).",
    forms: {
      en: { l: "milk" }, fr: { l: "lait", g: "m", a: "le" },
      ar: { l: "حليب", v: "حَلِيب", g: "m" },
      es: { l: "leche", g: "f", a: "la", p: "leches", ipa: "ˈletʃe" },
      ca: { l: "llet", g: "f", a: "la", p: "llets", ipa: "ˈʎet" },
      it: { l: "latte", g: "m", a: "il", p: "latti", ipa: "ˈlatte" },
    },
    links: [{ a: "es", b: "fr", type: "cognate", note: "leche ~ lait: Latin -ct- became -ch- in Spanish, -it in French, -tt- in Italian." }, { a: "es", b: "it", type: "divergent", note: "Gender flip: la leche, but il latte." }],
    ex: [e("neutral", "A coffee with milk, please.", "Un café au lait, s'il vous plaît.", "قهوة بالحليب من فضلك.", "Un café con [leche], por favor.", "Un cafè amb [llet], si us plau.", "Un caffè con [latte], per favore.")],
    tr: { es: { score: 58, via: "fr", viaWord: "lait", rule: "ct", label: "bridge" }, ca: { score: 52, via: "fr", viaWord: "lait", label: "bridge" }, it: { score: 82, via: "fr", viaWord: "lait", label: "free" } },
    rules: ["rule.ct"],
  },
  {
    id: "food.fork", sub: "dining", cefr: "A1", freq: 3, emoji: "🍴", gloss: "fork",
    forms: {
      en: { l: "fork" }, fr: { l: "fourchette", g: "f", a: "la" },
      ar: { l: "شوكة", v: "شَوْكَة", g: "f" },
      es: { l: "tenedor", g: "m", a: "el", p: "tenedores", ipa: "teneˈðoɾ" },
      ca: { l: "forquilla", g: "f", a: "la", p: "forquilles", ipa: "furˈkiʎə" },
      it: { l: "forchetta", g: "f", a: "la", p: "forchette", ipa: "forˈketta" },
    },
    links: [{ a: "ca", b: "it", type: "cognate" }, { a: "ca", b: "fr", type: "cognate" }, { a: "es", b: "ca", type: "divergent", note: "Spanish tenedor ('holder') vs Catalan forquilla (furca)." }],
    ex: [e("neutral", "I need a clean fork.", "Il me faut une fourchette propre.", "أحتاج إلى شوكة نظيفة.", "Necesito un [tenedor] limpio.", "Necessito una [forquilla] neta.", "Ho bisogno di una [forchetta] pulita.")],
    tr: { es: { score: 20, label: "new" }, ca: { score: 72, via: "fr", viaWord: "fourchette", label: "bridge" }, it: { score: 84, via: "fr", viaWord: "fourchette", label: "free" } },
  },
  {
    id: "admin.appointment", sub: "paperwork", cefr: "A2", freq: 5, emoji: "📅", gloss: "appointment", packs: ["first_72h"],
    note: "'Cita previa' (prior appointment) is the gate to nearly every Spanish bureaucratic process. Book online, early.",
    forms: {
      en: { l: "appointment" }, fr: { l: "rendez-vous", g: "m", a: "le" },
      ar: { l: "موعد", v: "مَوْعِد", g: "m" },
      es: { l: "cita", g: "f", a: "la", p: "citas", ipa: "ˈθita", alt: ["cita previa"] },
      ca: { l: "cita", g: "f", a: "la", p: "cites", ipa: "ˈsitə", alt: ["cita prèvia"] },
      it: { l: "appuntamento", g: "m", a: "l'", p: "appuntamenti", ipa: "appuntaˈmento" },
    },
    links: [{ a: "es", b: "ca", type: "cognate" }, { a: "it", b: "fr", type: "partial_cognate", note: "appuntamento ~ point (a fixed point in time)" }],
    ex: [e("formal", "I have an appointment at ten.", "J'ai rendez-vous à dix heures.", "لدي موعد في العاشرة.", "Tengo [cita] a las diez.", "Tinc [cita] a les deu.", "Ho un [appuntamento] alle dieci.")],
    tr: { es: { score: 26, label: "new" }, ca: { score: 28, label: "new" }, it: { score: 48, via: "en", viaWord: "appointment", label: "bridge" } },
  },
  {
    id: "admin.form", sub: "paperwork", cefr: "A2", freq: 4, emoji: "📝", gloss: "form (to fill in)", packs: ["first_72h"],
    forms: {
      en: { l: "form" }, fr: { l: "formulaire", g: "m", a: "le" },
      ar: { l: "استمارة", v: "اِسْتِمَارَة", g: "f" },
      es: { l: "formulario", g: "m", a: "el", p: "formularios", ipa: "formuˈlaɾjo", alt: ["impreso"] },
      ca: { l: "formulari", g: "m", a: "el", p: "formularis", ipa: "formuˈlaɾi", alt: ["imprès"] },
      it: { l: "modulo", g: "m", a: "il", p: "moduli", ipa: "ˈmɔːdulo" },
    },
    links: [{ a: "es", b: "fr", type: "cognate" }, { a: "it", b: "es", type: "divergent", note: "Italian prefers modulo; formulario is understood but rare." }],
    ex: [e("formal", "Where do I find the form?", "Où puis-je trouver le formulaire ?", "أين أجد الاستمارة؟", "¿Dónde encuentro el [formulario]?", "On trobo el [formulari]?", "Dove trovo il [modulo]?")],
    tr: { es: { score: 94, via: "fr", viaWord: "formulaire", label: "free" }, ca: { score: 92, via: "fr", viaWord: "formulaire", label: "free" }, it: { score: 45, via: "en", viaWord: "module", label: "bridge" } },
  },
  {
    id: "admin.passport", sub: "paperwork", cefr: "A1", freq: 5, emoji: "🛂", gloss: "passport", packs: ["first_72h"],
    forms: {
      en: { l: "passport" }, fr: { l: "passeport", g: "m", a: "le" },
      ar: { l: "جواز سفر", v: "جَوَاز سَفَر", g: "m" },
      es: { l: "pasaporte", g: "m", a: "el", p: "pasaportes", ipa: "pasaˈpoɾte" },
      ca: { l: "passaport", g: "m", a: "el", p: "passaports", ipa: "pasəˈpɔɾt" },
      it: { l: "passaporto", g: "m", a: "il", p: "passaporti", ipa: "passaˈpɔrto" },
    },
    links: [{ a: "es", b: "fr", type: "cognate" }, { a: "ca", b: "en", type: "cognate" }],
    ex: [e("formal", "Do I need to bring my passport?", "Dois-je apporter mon passeport ?", "هل يجب أن أحضر جواز سفري؟", "¿Tengo que traer el [pasaporte]?", "He de portar el [passaport]?", "Devo portare il [passaporto]?")],
    tr: { es: { score: 92, via: "fr", viaWord: "passeport", label: "free" }, ca: { score: 96, via: "fr", viaWord: "passeport", label: "free" }, it: { score: 90, via: "fr", viaWord: "passeport", label: "free" } },
  },
  {
    id: "admin.information", sub: "paperwork", cefr: "A2", freq: 4, emoji: "ℹ️", gloss: "information",
    forms: {
      en: { l: "information" }, fr: { l: "information", g: "f", a: "l'" },
      ar: { l: "معلومات", v: "مَعْلُومَات", g: "f" },
      es: { l: "información", g: "f", a: "la", p: "informaciones", ipa: "imfoɾmaˈθjon" },
      ca: { l: "informació", g: "f", a: "la", p: "informacions", ipa: "imfuɾməsiˈo" },
      it: { l: "informazione", g: "f", a: "l'", p: "informazioni", ipa: "informatˈtsjoːne" },
    },
    links: [{ a: "es", b: "fr", type: "cognate" }, { a: "ca", b: "it", type: "cognate" }],
    ex: [e("neutral", "I'd like some information, please.", "Je voudrais des informations, s'il vous plaît.", "أريد بعض المعلومات من فضلك.", "Quisiera [información], por favor.", "Voldria [informació], si us plau.", "Vorrei delle [informazioni], per favore.")],
    tr: { es: { score: 90, via: "fr", viaWord: "information", rule: "tion", label: "free" }, ca: { score: 92, via: "fr", viaWord: "information", rule: "tion", label: "free" }, it: { score: 88, via: "fr", viaWord: "information", rule: "tion", label: "free" } },
    rules: ["rule.tion"],
  },
  {
    id: "admin.university", sub: "campus", cefr: "A1", freq: 5, emoji: "🎓", gloss: "university", packs: ["first_72h"],
    forms: {
      en: { l: "university" }, fr: { l: "université", g: "f", a: "l'" },
      ar: { l: "جامعة", v: "جَامِعَة", g: "f" },
      es: { l: "universidad", g: "f", a: "la", p: "universidades", ipa: "uniβeɾsiˈðað" },
      ca: { l: "universitat", g: "f", a: "la", p: "universitats", ipa: "univərsiˈtat" },
      it: { l: "università", g: "f", a: "l'", p: "università", ipa: "universiˈta" },
    },
    links: [{ a: "es", b: "fr", type: "cognate" }, { a: "ca", b: "it", type: "cognate" }],
    ex: [e("neutral", "The university is ten minutes away.", "L'université est à dix minutes.", "الجامعة على بعد عشر دقائق.", "La [universidad] está a diez minutos.", "La [universitat] és a deu minuts.", "L'[università] è a dieci minuti.")],
    tr: { es: { score: 86, via: "fr", viaWord: "université", rule: "te", label: "free" }, ca: { score: 92, via: "fr", viaWord: "université", rule: "te", label: "free" }, it: { score: 88, via: "fr", viaWord: "université", rule: "te", label: "free" } },
    rules: ["rule.te"],
  },
];

export interface RuleSeed {
  id: string; title: string; from: Lang; to: Lang; cat: string; rel: string; md: string;
  ex: { s: string; t: string; g: string; x?: boolean }[]; cov: number;
}
export const RULES: RuleSeed[] = [
  { id: "rule.tion", title: "-tion → -ción / -ció / -zione", from: "fr", to: "es", cat: "suffix", rel: "very high",
    md: "French and English **-tion** words map almost one-to-one: Spanish **-ción**, Catalan **-ció**, Italian **-zione**. Once you know it, hundreds of words open up.",
    ex: [{ s: "information", t: "información", g: "information" }, { s: "nation", t: "nación", g: "nation" }, { s: "question", t: "cuestión", g: "question", x: false }], cov: 126 },
  { id: "rule.te", title: "-té → -dad / -tat / -tà", from: "fr", to: "es", cat: "suffix", rel: "very high",
    md: "French **-té** (and English **-ty**) becomes Spanish **-dad**, Catalan **-tat**, Italian **-tà**.",
    ex: [{ s: "université", t: "universidad", g: "university" }, { s: "liberté", t: "libertad", g: "liberty" }, { s: "qualité", t: "calidad", g: "quality" }], cov: 84 },
  { id: "rule.ct", title: "-ct- → -ch- / -t(t)-", from: "fr", to: "es", cat: "consonant", rel: "high",
    md: "Latin **-ct-** kept in English and softened in French **-it-**; Spanish **-ch-**, Italian **-tt-**, Catalan **-t-/-ll-**.",
    ex: [{ s: "lait", t: "leche", g: "milk" }, { s: "nuit", t: "noche", g: "night" }, { s: "huit", t: "ocho", g: "eight" }], cov: 31 },
  { id: "rule.eau", title: "-eau → -ello", from: "fr", to: "it", cat: "suffix", rel: "high",
    md: "French **-eau** comes from Latin **-ellus**, which Italian kept as **-ello**.",
    ex: [{ s: "château", t: "castello", g: "castle" }, { s: "bateau", t: "battello", g: "boat" }, { s: "eau", t: "acqua", g: "water", x: true }], cov: 14 },
  { id: "rule.e-es", title: "é- → es-", from: "fr", to: "es", cat: "prefix", rel: "high",
    md: "French words starting with **é-** usually lost an **s**: Spanish keeps **es-**.",
    ex: [{ s: "école", t: "escuela", g: "school" }, { s: "étudiant", t: "estudiante", g: "student" }, { s: "état", t: "estado", g: "state" }], cov: 58 },
];

export const FALSE_FRIENDS = [
  { id: "ff.it.camera", word: "camera", lang: "it" as Target, realMeaningEn: "room, bedroom", looksLike: "camera", looksLikeLang: "en" as Lang, looksLikeMeaningEn: "photographic camera", sayInstead: "macchina fotografica", explanationEn: "Italian 'camera' is a room. A camera is a 'macchina fotografica' or 'fotocamera'.", trapSentence: "Ho dimenticato la camera a casa.", correctSentence: "Ho dimenticato la macchina fotografica a casa.", severity: 1 as const },
  { id: "ff.es.embarazada", word: "embarazada", lang: "es" as Target, realMeaningEn: "pregnant", looksLike: "embarrassed", looksLikeLang: "en" as Lang, looksLikeMeaningEn: "ashamed", sayInstead: "avergonzada", explanationEn: "Never say 'estoy embarazada' to mean embarrassed. It means pregnant.", trapSentence: "Estoy muy embarazada por mi error.", correctSentence: "Estoy muy avergonzada por mi error.", severity: 3 as const },
  { id: "ff.es.constipado", word: "constipado", lang: "es" as Target, realMeaningEn: "having a cold", looksLike: "constipé", looksLikeLang: "fr" as Lang, looksLikeMeaningEn: "constipated", sayInstead: "estreñido", explanationEn: "Spanish 'constipado' = stuffed up with a cold; for constipation say 'estreñido'.", trapSentence: "Estoy constipado, no puedo ir al baño.", correctSentence: "Estoy constipado, tengo mocos y tos.", severity: 2 as const },
  { id: "ff.it.parenti", word: "parenti", lang: "it" as Target, realMeaningEn: "relatives", looksLike: "parents", looksLikeLang: "en" as Lang, looksLikeMeaningEn: "mother and father", sayInstead: "genitori", explanationEn: "'Parenti' are relatives; your parents are 'genitori'.", trapSentence: "I miei parenti vivono a Roma, mia madre e mio padre.", correctSentence: "I miei parenti vivono a Roma, anche zii e cugini.", severity: 2 as const },
];

export const THEMES = [
  { id: "home", order: 1, emoji: "🏠", title: { en: "Home & housing", fr: "Logement", ar: "السكن", es: "Vivienda", ca: "Habitatge", it: "Casa" }, desc: "Finding a flat, signing the lease, living with flatmates.", subs: [["renting", "Renting"]] },
  { id: "food", order: 2, emoji: "🍽️", title: { en: "Food & the bar", fr: "Manger", ar: "الطعام", es: "Comida", ca: "Menjar", it: "Cibo" }, desc: "Staples, dairy and the table: the words you use three times a day.", subs: [["staples", "Staples"], ["dairy", "Dairy"], ["dining", "At the table"]] },
  { id: "admin", order: 3, emoji: "📋", title: { en: "Paperwork & campus", fr: "Démarches", ar: "الإجراءات", es: "Trámites", ca: "Tràmits", it: "Burocrazia" }, desc: "Appointments, forms, passports and the university office.", subs: [["paperwork", "Paperwork"], ["campus", "Campus"]] },
] as const;

export const PACKS = [
  { id: "first_72h", order: 1, emoji: "🧳", titleEn: "First 72 hours", descriptionEn: "What you need between landing and your first night's sleep: keys, water, a coffee and a form.", context: "all" as const },
  { id: "bar_basics", order: 2, emoji: "☕", titleEn: "Bar basics", descriptionEn: "Order like a local at the counter.", context: "es" as const },
];
