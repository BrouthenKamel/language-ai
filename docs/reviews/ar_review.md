# Arabic (ar) review log

Reviewer: MSA pass over all 1332 concepts in `content/concepts/**/*.json`, plus Arabic-sourced etymologies. Only `forms.ar` and the Arabic etymology entry were edited. Validator after fixes: 0 errors.

Summary: 27 vocalized corrections, 84 lemma changes (mostly removing harakat/shadda, which lemmas must not carry), 1 etymology correction.

## Vocalized and substantive lemma fixes

| id | before → after | reason |
|---|---|---|
| core.hundred | مِئَةٌ → مِائَةٌ | hamza seat: مائة spelling must match vocalized letters |
| eating_out.change | البَاقِي → بَاقِي | article ال not part of the lemma; lemma is باقي |
| food.cook_verb | يَطْبُخُ → طَبَخَ | verb lemma must be past 3sg; was present يطبخ |
| food.fry | يَقْلِي → قَلَى | verb lemma must be past 3sg; was present يقلي |
| food.boil | يَغْلِي → غَلَى | verb lemma must be past 3sg; was present يغلي |
| food.bake | يَخْبِزُ → خَبَزَ | verb lemma must be past 3sg; was present يخبز |
| food.chop | يُقَطِّعُ → قَطَعَ | verb lemma must be past 3sg; was present يقطع |
| food.stir | يُقَلِّبُ → قَلَبَ | verb lemma must be past 3sg; was present يقلب |
| food.rice | أُرْزّ → أُرْز | spurious shadda in vocalized; lemma أرز |
| home.pantry | خِزَانَة → مَخْزَن الطَّعَام | "خزانة" is wardrobe/cupboard (duplicate of home.wardrobe); pantry is مخزن الطعام |
| leisure.photography | اَلتَّصْوِير الفُوتُوغْرَافِيّ → تَصْوِير فُوتُوغْرَافِيّ | vocalized had spurious ال; lemma has none |
| leisure.gardening | اَلْبُسْتَنَة → بُسْتَنَة | vocalized had spurious ال; lemma has none |
| leisure.train | يَتَدَرَّب → تَدَرَّبَ | verb lemma must be past 3sg; was present يتدرب |
| shopping.courier | سَاعِي البَرِيد → عَامِل التَّوْصِيل | ساعي البريد is postman; courier/delivery driver is عامل التوصيل |
| shopping.return_item | أَرْجَعَ → أَعَادَ | verb lemma أرجع is 1sg; past 3sg of "return an item" is أعاد |
| social.flirt | يُغَازِلُ → غَازَلَ | verb lemma must be past 3sg; was present يغازل |
| social.i_like_you | أَعْجَبْتَنِي → أَنْتَ تُعْجِبُنِي | أعجبتني does not mean "I like you" |
| tech.save | حَفَظَ → حَفِظَ | "to save a file" is حَفِظَ (keep), not حَفَظَ (memorise) |
| tech.download | حَمَّلَ → نَزَّلَ | "حمّل" means load; download is نزّل |
| tech.recharge | يَشْحَنُ الرَّصِيد → شَحَنَ الرَّصِيدَ | verb lemma must be past 3sg; was present يشحن |
| transport.walk | يَمْشِي → مَشَى | verb lemma is past 3sg مشى; vocalized was present يَمْشِي |
| transport.drive | يَقُودُ → قَادَ | verb lemma is past 3sg قاد; vocalized was present يَقُودُ |
| transport.tram | تْرَام → تِرَام | vocalized began with unvowelled ت |
| transport.validate | يَخْتِمُ → خَتَمَ | verb lemma is past 3sg ختم; vocalized was present يَخْتِمُ |
| uni.enrol | تَسَجَّلَ → سَجَّلَ | verb lemma must be past 3sg; was تسجل |
| verbs.would_like | أَوَدُّ → وَدَّ | vocalized أَوَدُّ did not match lemma ود; past 3sg form used |
| work.teleworking | العَمَل عَنْ بُعْد → عَمَل عَنْ بُعْد | vocalized had spurious ال; lemma has none |
| food.cook_verb (lemma) | يطبخ → طبخ | verb lemma must be past 3sg; was present يطبخ |
| food.fry (lemma) | يقلي → قلى | verb lemma must be past 3sg; was present يقلي |
| food.boil (lemma) | يغلي → غلى | verb lemma must be past 3sg; was present يغلي |
| food.bake (lemma) | يخبز → خبز | verb lemma must be past 3sg; was present يخبز |
| food.chop (lemma) | يقطع → قطع | verb lemma must be past 3sg; was present يقطع |
| food.stir (lemma) | يقلب → قلب | verb lemma must be past 3sg; was present يقلب |
| home.pantry (lemma) | خزانة → مخزن الطعام | "خزانة" is wardrobe/cupboard (duplicate of home.wardrobe); pantry is مخزن الطعام |
| leisure.train (lemma) | يتدرب → تدرب | verb lemma must be past 3sg; was present يتدرب |
| shopping.courier (lemma) | ساعي البريد → عامل التوصيل | ساعي البريد is postman; courier/delivery driver is عامل التوصيل |
| shopping.return_item (lemma) | أرجع → أعاد | verb lemma أرجع is 1sg; past 3sg of "return an item" is أعاد |
| social.flirt (lemma) | يغازل → غازل | verb lemma must be past 3sg; was present يغازل |
| social.i_like_you (lemma) | أعجبتني → أنت تعجبني | أعجبتني does not mean "I like you" |
| tech.download (lemma) | حمّل → نزل | "حمّل" means load; download is نزّل |
| tech.recharge (lemma) | يشحن الرصيد → شحن الرصيد | verb lemma must be past 3sg; was present يشحن |
| uni.enrol (lemma) | تسجل → سجل | verb lemma must be past 3sg; was تسجل |

## Lemma de-vocalisation (harakat or shadda removed)

| id | before → after |
|---|---|
| admin.arrive_early | الوصول مبكرًا → الوصول مبكرا |
| admin.notary | موثّق → موثق |
| city.straight | مستقيماً → مستقيما |
| city.opposite | مُقَابِل → مقابل |
| describe.very | جدًّا → جدا |
| describe.enough | كافٍ → كاف |
| describe.a_bit | قليلًا → قليلا |
| describe.almost | تقريبًا → تقريبا |
| describe.completely | تمامًا → تماما |
| describe.expensive | غالٍ → غال |
| describe.tall | عالٍ → عال |
| describe.narrow | ضيّق → ضيق |
| describe.soon | قريبًا → قريبا |
| describe.never | أبدًا → أبدا |
| describe.always | دائمًا → دائما |
| describe.sometimes | أحيانًا → أحيانا |
| eating_out.anything_else | هل تريد شيئًا آخر؟ → هل تريد شيئا آخر؟ |
| eating_out.call_waiter | عفوًا! → عفوا! |
| eating_out.delicious | كان لذيذًا! → كان لذيذا! |
| home.clean | نظّف → نظف |
| home.tidy | رتّب → رتب |
| home.signing | وقّع → وقع |
| home.split_bills | قسّم → قسم |
| leisure.stroll | تمشّى → تمشى |
| money.save | ادّخر → ادخر |
| money.debt | دَيْن → دين |
| people.curly | مجعّد → مجعد |
| people.bored | مَلُول → ملول |
| people.disappointed | مُخَيَّب → مخيب |
| people.divorced | مطلّق → مطلق |
| people.serious | جدّي → جدي |
| people.polite | مهذّب → مهذب |
| shopping.tracking | تتبّع → تتبع |
| social.lets_grab_a_drink | هل نذهب لنشرب شيئاً؟ → هل نذهب لنشرب شيئا؟ |
| social.sounds_good | حسناً → حسنا |
| social.count_me_in | اعتمد عليّ → اعتمد علي |
| social.can_i_bring_a_friend | هل يمكنني أن أحضر صديقاً؟ → هل يمكنني أن أحضر صديقا؟ |
| social.no_way | لا يُصدَّق! → لا يصدق! |
| social.i_m_not_sure | لست متأكداً → لست متأكدا |
| social.good_thanks | بخير، شكراً → بخير، شكرا |
| social.have_a_good_one | أتمنى لك يوماً سعيداً → أتمنى لك يوما سعيدا |
| tech.plug_adapter | محوّل كهربائي → محول كهربائي |
| tech.update | حدّث → حدث |
| tech.answer_call | ردّ → رد |
| transport.on_foot | مشيًا → مشيا |
| transport.pedestrian | ماشٍ → ماش |
| transport.roundabout | دوّار → دوار |
| uni.take_exam | أدى امتحانًا → أدى امتحانا |
| uni.hand_in | سلّم → سلم |
| verbs.be_called | سمّى → سمى |
| verbs.speak | تكلّم → تكلم |
| verbs.repeat | كرّر → كرر |
| verbs.phone_call | اتّصل → اتصل |
| verbs.think | فكّر → فكر |
| verbs.prefer | فضّل → فضل |
| verbs.matter | اهتمّ → اهتم |
| verbs.get_bored | مَلّ → مل |
| verbs.learn | تعلّم → تعلم |
| verbs.teach | علّم → علم |
| verbs.remember | تذكّر → تذكر |
| verbs.stop | توقّف → توقف |
| verbs.change | غيّر → غير |
| verbs.pass | مرّ → مر |
| work.hire | وظّف → وظف |
| work.candidate | مرشّح → مرشح |
| work.thank_you | شكرًا على المقابلة → شكرا على المقابلة |
| work.internship | تَدْرِيب → تدريب |
| work.apply | تقدّم لوظيفة → تقدم لوظيفة |
| work.teleworking | عمل عن بُعد → عمل عن بعد |

## Etymology

- `home.pantry` (es, source_lang ar): form `al-khizāna` / `الخزانة` → `al-jizāna` / `الجزانة`, confidence set to medium. Spanish alacena derives from al-jizāna (storeroom), not khizāna.

## Checked and left unchanged

- `describe.bad`: lemma سيء vs vocalized سَيِّئ differ only in hamza seat; both spellings are standard.
- `admin.nie`, `admin.tie`: lemma keeps the Latin parenthetical (NIE).
- `health.emergency_number`: lemma uses Western digits, vocalized uses Arabic-Indic digits.
- Medium-confidence Arabic etymologies (food.carrot, food.couscous, food.beans, food.watermelon, tech.phone_plan, home.terrace) were not changed.
