# Linguist agent brief (shared)

You are a linguist on the Pont team. Pont is a language-transfer learning app. The learner is an adult who is fluent in English, French and MSA Arabic, and is learning Castilian Spanish (first), Central Catalan (Barcelona) and standard Italian. Project root: `/home/brouthen/ai/side/language-ai`.

## Read first
1. `docs/CONTENT_GUIDE.md`: the standards. Read the Catalan and Arabic checklists carefully.
2. `docs/CONTENT_ASSIGNMENTS.md`: theme boundaries. Stay inside your theme.
3. `docs/examples/concept_example.json`: the golden example. Match its depth.
4. `content/themes.json`: your theme's subthemes and the pack ids.
5. `content_schema/content_schema/models.py`: the strict schema. The JSON key is `"register"`.

## Workflow
- Write **one file per subtheme**: `content/concepts/<theme>/<subtheme>.json`, as a `{"schema_version":1,"theme":"<theme>","concepts":[...]}` object.
- **If files already exist in your folder** (from a previous agent), validate them, keep them, fix them if needed, and continue with the missing subthemes.
- Write in batches of about 12–15 concepts. If a subtheme needs more, write the file, validate it, then rewrite the file with additional concepts appended. Large single writes fail.
- After each write: `python3 content/tools/validate.py content/concepts/<theme>/<file>.json --quiet`. Fix every ERROR. Warnings about Castilianisms, elision or same lemma deserve a fix.
- Finish only when `python3 content/tools/validate.py content/concepts/<theme>/*.json --quiet` reports **0 errors** and you have about the target concept count.

## Must-haves for every concept
- All 6 languages in `forms`. Spain usage for es, Barcelona usage for ca, standard Italian for it.
- IPA for es/ca/it. Gender and article for nouns in es/ca/it/fr. Arabic `vocalized` with full harakat.
- At least 1 transfer `link` whenever there is a real cognate, loan, divergence or false friend. That is the point of the app.
- Arabic-origin words get an `etymology` entry (honest `confidence`).
- 2 examples for freq ≥ 3, natural and short (8–14 words), with **exactly one [bracketed] target word in each of es/ca/it**.
- es questions and exclamations use ¿ ¡. ca/it/fr/en never do.
- No Spanish words leaking into Catalan (però, també, doncs, d'acord, haver de, fins, gràcies).

## Do not
- Do not edit anything outside `content/concepts/<your theme>/`.
- Do not invent etymologies. When unsure, leave the entry out or mark it `"confidence":"low"`.

## Final report
Keep it short: files written, count per file, validator result, any doubts.
