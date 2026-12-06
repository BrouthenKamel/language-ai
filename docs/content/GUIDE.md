# Pont — Content Guide (for linguist agents)

The learner is an adult who is **fluent in English, French and Modern Standard Arabic**. They are learning **Castilian Spanish (first)**, **Central Catalan (Barcelona)** and **standard Italian**. They are an international master's student, so the content should serve daily communication: housing, paperwork, university, food, health, social life. It is **not** AI or tech jargon.

The product thesis is **language transfer**. Every concept should help the learner find the shortest bridge from what they already know: a French cognate, an Arabic loan, an English Latinate word, or a sound rule. It should also warn them when there is **no** bridge or a trap: false friends, sibling divergence such as es *aceite* vs ca *oli*, or a gender flip.

## Files and the contract
- The schema is defined in `content_schema/content_schema/models.py`. Read it. The JSON must validate.
- Concepts go in `content/concepts/<theme>/<subtheme>.json`. Each file is a `ConceptFile` with `{"schema_version":1,"theme":"<theme>","concepts":[...]}`. Write **one file per subtheme**. Subthemes must be the ones declared in `content/themes.json`.
- The golden example is `docs/content/examples/concept_example.json`. Match its depth and tone.
- Run the validator after each file: `python3 content/tools/validate.py content/concepts/<theme>/<file>.json`. Fix every ERROR, and look at every WARN. Finish only when your files show **0 errors**.

## Concept rules
- `id`: `<theme>.<english_slug>` (snake_case, English, unique), e.g. `home.deposit`, `admin.appointment`.
- Choose concepts by **real communicative need for a student in Spain/Italy**, ordered by usefulness. Include multi-word chunks (`pos: "phrase"`) where they matter more than single words: "¿Me pone…?", "Vorrei…", "Em cobres?", "Tengo cita", "C'è da pagare la caparra?". A phrase concept's lemma is the phrase itself.
- `freq`: 5 = needed in week one; 4 = needed in month one; 3 = common; 2 = useful; 1 = nice to have.
- `cefr`: be honest; most items are A1–B1.
- `forms`: **all six languages**, using the most natural everyday word in each country:
  - es: Spain usage (móvil not celular, ordenador not computadora, coger is fine, vosotros exists).
  - ca: Central Catalan as spoken in Barcelona, written in standard IEC orthography (`l·l`, apostrophes, accents: però, també, què, només).
  - it: standard Italian.
  - fr: France usage. en: neutral. ar: **MSA only**, always with `vocalized` (full harakat on the lemma).
- Nouns: `gender` + `article` in all three targets and in fr. Use elision correctly: es "el/la", ca "el/la/l'" ("l'aigua", "la universitat" — feminine nouns starting with unstressed i/u keep "la"), it "il/lo/la/l'/i/gli/le" ("lo studente", "l'esame", "lo zaino").
- Give `plural` when it is irregular or useful.
- `ipa`: broad IPA for all three targets, without slashes. es distinción: aceite → aˈθejte. ca Central vowel reduction: casa → ˈkazə. it: geminates and stress: ˈkaːza, ˈpɔsta.
- `alt`: accepted variants (es "piso" with alt ["apartamento"]). The learner's typed answers are graded against `lemma` + `alt`.
- `note` (≤500 chars, English): the cultural or usage insight a smart friend would give you. Examples: "In Italy 'il bar' is where you have breakfast; coffee at the counter ('al banco') is cheaper than at the table." "In Barcelona you'll hear both; signs are in Catalan." Leave it out rather than writing filler.

## Transfer data (the heart of the app)
- `etymology`: add an entry when it teaches something. Required for Arabic loans into es/ca/it (aceite, azúcar/sucre/zucchero, almohada, ojalá, aduana/dogana, alcalde, naranja/arancia, barrio, hasta, tarea, almacén/magatzem). Set `confidence: "low"` when unsure. Low-confidence etymologies are hidden in the UI, so never invent one.
- `links`: typed links between this concept's forms. Add the ones that help:
  - `cognate` / `partial_cognate` between targets and fr/en (es "universidad" ~ fr "université").
  - `loan` (es aceite ← ar).
  - `divergent` between siblings that use different roots (es "coche" / ca "cotxe" / it "macchina"; es "trabajo" / ca "feina" / it "lavoro"). The note says what to watch for.
  - `false_friend` when a form of THIS concept looks like a known word with a different meaning. Put the trap in the note: es "constipado" means "having a cold", not fr "constipé".
- Gender flips are gold: es "la leche" / fr "le lait" / it "il latte"; es "el coche" / it "la macchina". Mention them in a link note or the concept note.

## Examples
- 1–3 examples per concept (2 for freq ≥ 3). Each is a **natural, short, useful sentence a student would say or hear** (8–14 words is typical). Use real situations, not "The cat is on the table".
- All six languages. In **es, ca and it**, wrap the concept's word or phrase in **one** pair of square brackets: `¿Dónde está la [parada] de autobús?`. Bracket the inflected form as it appears ("[pagué]").
- Translate meaning, not word for word. Each language should sound native. es uses `¿` and `¡`. Do not use `¿`/`¡` in ca/it/fr/en. French uses a space before `?` and `!`.
- Mix registers: `formal` for offices and officials (usted / vostè / Lei), `informal` with flatmates and friends.

## Catalan quality checklist (the most common LLM failure)
Do not let Spanish leak into Catalan. Use: però (not pero), també, doncs, llavors, fins (not hasta), haver de / he de (not tenir que), entrepà (not bocadillo), d'acord (not vale), lloc (not sitio), gràcies, si us plau, cap (no, ningún), res (nada), mai, encara, ja, avui, demà, ahir, aviat, ara mateix. Plurals: estudiants, ciutats, dones, mans. Weak pronouns and hyphens: "dona-m'ho", "vull comprar-lo". `l·l`: col·legi, intel·ligent.

## Arabic quality checklist
MSA, natural and modern (not Classical-poetic). The lemma has no harakat; `vocalized` has full harakat. Examples are natural MSA sentences without harakat. Use standard terms for modern things (هاتف محمول, حساب مصرفي, شقة, إيجار, موعد).

## Volume and pacing
Your brief gives the number of concepts. Spread them across your subthemes. Write in order of usefulness and validate every file as you go. Quality beats quantity, but do reach the target count.

## Authoring workflow
### Steps
- Write **one file per subtheme**: `content/concepts/<theme>/<subtheme>.json`, as a `{"schema_version":1,"theme":"<theme>","concepts":[...]}` object.
- **If files already exist in your folder** (from a previous agent), validate them, keep them, fix them if needed, and continue with the missing subthemes.
- Write in batches of about 12–15 concepts. If a subtheme needs more, write the file, validate it, then rewrite the file with additional concepts appended. Large single writes fail.
- After each write: `python3 content/tools/validate.py content/concepts/<theme>/<file>.json --quiet`. Fix every ERROR. Warnings about Castilianisms, elision or same lemma deserve a fix.
- Finish only when `python3 content/tools/validate.py content/concepts/<theme>/*.json --quiet` reports **0 errors** and you have about the target concept count.

### Must-haves for every concept
- All 6 languages in `forms`. Spain usage for es, Barcelona usage for ca, standard Italian for it.
- IPA for es/ca/it. Gender and article for nouns in es/ca/it/fr. Arabic `vocalized` with full harakat.
- At least 1 transfer `link` whenever there is a real cognate, loan, divergence or false friend. That is the point of the app.
- Arabic-origin words get an `etymology` entry (honest `confidence`).
- 2 examples for freq ≥ 3, natural and short (8–14 words), with **exactly one [bracketed] target word in each of es/ca/it**.
- es questions and exclamations use ¿ ¡. ca/it/fr/en never do.
- No Spanish words leaking into Catalan (però, també, doncs, d'acord, haver de, fins, gràcies).

### Do not
- Do not edit anything outside `content/concepts/<your theme>/`.
- Do not invent etymologies. When unsure, leave the entry out or mark it `"confidence":"low"`.

