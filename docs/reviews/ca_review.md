# Catalan (ca) review log

Scope: `ca` fields of all 1332 concepts in `content/concepts/**/*.json` (lemma, article, IPA), and the `ca` example sentences of concepts with freq >= 4 (1528 sentences). Only `ca` fields were changed. `python3 content/tools/validate.py --quiet` reports 0 errors after the changes. Every Catalan example still has exactly one bracketed span.

## Lemma, article and IPA fixes (42)

| id | field | before | after | reason |
|---|---|---|---|---|
| admin.file_number | ipa | ˈnumərɔ dəkspəˈðjen | ˈnuməru dəkspəˈðjen | unstressed o final -> u (Central) |
| city.seafront | ipa | pəˈseɪʃ məˈɾitim | pəˈʃɛtʃ məˈɾitim | passeig: ʃ onset, final -ig -> tʃ; no diphthong |
| city.church | ipa | əɡˈlɛzjə | əzˈɣlɛzjə | església: stress and s/g realisation |
| city.bins | ipa | kɔntənidɔ | kuntəniˈdɔ | unstressed o -> u; stress marked |
| core.how_are_you | ipa | ˈkɔm ˈba | kum ˈba | unstressed com -> kum |
| core.enjoy_your_meal | ipa | bon pɾuˈfit | bun pɾuˈfit | unstressed o -> u |
| core.how | ipa | kom | kum | unstressed o -> u |
| core.how_do_you_say | ipa | kom əz ˈdiw | kum əz ˈdiw | unstressed o -> u |
| describe.green | ipa | bˈeɾt | ˈbɛɾt | verd: initial b is not a sound of verd |
| describe.almost | ipa | ɡɜjɾəˈbe | ɡəjɾəˈβe | gairebé: invalid vowel; b -> β |
| describe.only | ipa | nˈomɛs | nuˈmɛs | només: unstressed o -> u |
| describe.completely | ipa | kompletəmˈen | kumpletəˈmen | unstressed o -> u; stress on -ment |
| describe.outside | ipa | fˈoɾə | ˈfɔɾə | fora: stressed o is open ɔ |
| describe.down | lemma | avall | a baix | "avall" for downstairs is a Castilianism pattern; "a baix" is the Barcelona form (per guide) |
| describe.down | ipa | əβˈaʎ | ə ˈbaʃ | matches new lemma |
| eating_out.breakfast | ipa | əzmorˈdza | əzmuɾˈdza | esmorzar: unstressed o -> u |
| eating_out.dessert | lemma | postres | postre | singular with article "el" (el postre); plural was wrong |
| eating_out.paella | ipa | paˈeʎə | pəˈeʎə | unstressed initial a -> ə |
| eating_out.soup | ipa | ˈsopə | ˈsɔpə | sopa: stressed o is open ɔ |
| eating_out.salad | ipa | əmaˈniðə | əmənˈiðə | amanida: unstressed a -> ə, e -> ə |
| eating_out.tap_water | ipa | ˈɐjɣwə ðə ləˈʃɛtə | ˈajɣwə ðə ləˈʃɛtə | aigua: ɐ is not a Catalan vowel; [aj] |
| eating_out.still_water | ipa | ˈɐjɣwə ˈsɛnsə ɡas | ˈajɣwə ˈsɛnsə ɡas | same (aigua) |
| eating_out.sparkling_water | ipa | ˈɐjɣwə əm ɡas | ˈajɣwə əm ɡas | same (aigua) |
| eating_out.i_would_like | ipa | βolˈdɾiə | bulˈdɾiə | voldria: v -> b, unstressed o -> u |
| eating_out.vegetarian | ipa | bəʒətəˈɾjà | bəʒətəˈɾja | à is not a vowel in IPA; stress is on -ri |
| food.beans | ipa | mʊnˈʒɛtəs | munˈʒɛtəs | mongetes: ʊ -> u, unstressed o -> u |
| food.offer | ipa | ofəɾtə | ufəɾtə | oferta: initial unstressed o -> u |
| health.health_card | ipa | təɾˈɣɛtə sənitˈaɾiə | təɾˈʒɛtə sənitˈaɾiə | targeta: ɣ -> ʒ |
| health.nausea | ipa | ˈnawzəa | ˈnawzə | stray extra vowel |
| home.recycling | ipa | rəsiˈklɐdʒə | rəsiˈkladʒə | ɐ -> a |
| home.guarantor | ipa | əβəlɐˈðo | əβəlaˈðo | ɐ -> a |
| home.agency | article | l' | la | immobiliària starts with unstressed i; feminine keeps "la" |
| shopping.shoe_size | ipa | ˈnumərə | ˈnuməru | número: unstressed o -> u |
| shopping.can_i_help | ipa | li puk əʒuˈðaʁ | li puk əʒuˈðaɾ | ʁ is not a Catalan r; final r |
| social.boyfriend | lemma | Nòvio | Nuvi | "nòvio" is Spanish-style; Catalan is "el nuvi" |
| social.boyfriend | ipa | ˈnɔβiu | ˈnuvi | matches new lemma |
| tech.computer | ipa | oɾðinəˈðaɾ | uɾðinəˈðaɾ | ordinador: unstressed o -> u |
| time.easter | lemma | Setmana Santa | Pasqua | Setmana Santa is Holy Week; Easter is Pasqua |
| time.easter | ipa | səˈmanə ˈsantə | pəsˈkwa | matches new lemma |
| uni.resit | ipa | ɾəkuːpəɾəˈsio | ɾəkupəɾəˈsiu | no length mark in Catalan; -ció ends in -siu |
| travel.opening_hours | ipa | uˈɾaɾi dobəɾˈtuɾə | uˈɾaɾi dubəɾˈtuɾə | d'obertura: unstressed o -> u |
| work.job_offer | ipa | uˈfɛɾtə ðə ˈfɛjnə | ufɛɾtə ðə ˈfɛjnə | oferta: unstressed initial o -> u; stray stress mark |

## Example sentence fixes (26, ca only)

| id (example index) | before | after | reason |
|---|---|---|---|
| admin.tax_code (0) | ...el [NIE] per obrir el compte. | ...el [NIF]... | sentence is about the tax code (NIF), not NIE |
| city.next_to (1) | ...és [al costat de] el cinema. | ...és [al costat del] cinema. | "de el" -> "del"; bracket covers the contracted form |
| describe.blue (1) | M'hi passes la bossa [blava]... | Em passes la bossa [blava]... | "M'hi passes" is wrong; "Em passes" |
| describe.down (0) | Els lavabos són [avall]... | Els lavabos són [a baix]... | matches lemma change to "a baix" |
| describe.down (1) | Baixa [avall], que t'espero al carrer! | Espera'm [a baix], que ja baixo! | matches lemma "a baix"; natural phrasing |
| eating_out.dessert (1) | ...al [postres]... | ...al [postre]... | article "al" + singular noun |
| food.ham (1) | ...formatge al entrepà? | ...formatge a l'entrepà? | "a l'" before vowel; "entrepà" is masc. with elision |
| home.clean (1) | Jo [neteja] la cuina... | Jo [netejo] la cuina... | first person "netejo" |
| home.inventory (1) | Fes fotos ara, és per a la [fiança]... | ...per a l'[inventari]... | bracket must mark the concept (inventory), not deposit |
| home.repair (1) | Pots [reparar] el aixeta? | Pots [reparar] l'aixeta? | "l'" before a (feminine) vowel |
| home.broken (1) | La pany està [trencat]... | El pany està [trencat]... | pany is masculine |
| home.living_room (1) | Mirem pel·lis... | Mirem pel·lícules... | Catalan word, not "pelis" |
| home.community_fees (1) | ...són tan alts els [despeses de comunitat]? | ...són tan altes les [despeses de comunitat]? | article and adjective agree with feminine plural noun |
| people.hair (1) | ...la setmana queve? | ...la setmana que ve? | typo |
| shopping.bigger_size (1) | ...en una [talla més petita]? | ...en una [talla més gran]? | bracket must mark "bigger size" |
| shopping.parcel (1) | ...massa gran per al bústia. | ...per a la bústia. | bústia is feminine |
| social.boyfriend (0) | ...el meu [nòvio], en Jordi. | ...el meu [nuvi], en Jordi. | Spanish form; Catalan is "nuvi" |
| social.boyfriend (1) | ...És el teu [nòvio]? | ...És el teu [nuvi]? | same |
| social.cool (1) | El concert va ser [mola]. | El concert [mola] molt. | "mola" is a verb form; "va ser mola" is ungrammatical |
| social.have_a_good_one (1) | La forner va somriure... | El forner va somriure... | forner is masculine |
| tech.mobile_data (1) | ...tres giga de [dades mòbils]... | ...tres gigues de [dades mòbils]... | Catalan unit noun ("gigues") |
| travel.ticket (1) | La [entrada] està inclosa... | L'[entrada] està inclosa... | elision before a vowel |
| transport.card (0) | Passa la [targeta] pel torn. | Passa la [targeta] pel lector. | "pel torn" makes no sense; the card is passed through the reader |
| uni.hand_in (0) | El [lliuro] demà al matí. | Ho [lliuro] demà al matí. | the bracket must be the verb "lliurar" (1sg), not a noun |
| uni.revise (1) | ...no tot la nit abans. | ...no tota la nit abans. | nit is feminine |
| verbs.explain (1) | Me'n [explicar] una altra vegada? | Pots [explicar-m'ho] una altra vegada? | infinitive is ungrammatical in this frame |

Not changed (judgement calls): social.nice_to_meet_you example "Molt de gust de conèixer-te" reads a little awkwardly; core.good_morning and other greetings were checked and left as is.
