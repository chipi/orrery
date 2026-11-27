# Mir i18n review: ar hi ja ko ru sr-Cyrl zh-CN

Reviewer: an AI review (Claude) standing in for native speakers; none of this has been read by a native speaker.
Scope: `messages/<loc>.json` `mir_*` and the Mir-related keys, `mir-modules/`, `mir-visitors/`, `missions/earth/sts-71.json`,
the `/mir` link labels in `programs/mir.json` and `programs/space-shuttle.json`, and the Mir and STS-71 rows of
`static/data/image-alt-text/<loc>.json`, each against en-US. `npm run validate-data` ends `EXIT=0` after the edits.
Alt-text hashes in `scripts/i18n-tools/maps/alt-text-sources.json` hash the English source, which is unchanged, so no hash edits.

## Finding that applies to every locale

The 16 `mir_*` UI strings for the blueprint views, the cycle/spin/list buttons and the HUD hint were machine garbage in all seven
locales, and are word-for-word the same as the existing `iss_*` and `tiangong_*` strings (for example ru `iss_blueprint_view_top` =
"ТОП · План XZ · Модуль TAP"; ar `iss_btn_modules_title` = "قائمة وحدات الاختباء"; hi `iss_hud_hint` = "A मॉड्यूल को टैप करें").
I fixed only the `mir_*` keys (scope). The `iss_*` and `tiangong_*` twins still carry the same defects in all locales and need the same
fix; the Mir values below can be copied across.

## ru (8 edits)

- messages `mir_blueprint_view_top`: "ТОП · План XZ · Модуль TAP" → "СВЕРХУ · ПЛОСКОСТЬ XZ · НАЖМИТЕ НА МОДУЛЬ" (untranslated "TAP", wrong case, did not match the front/side rows or the "СВЕРХУ" label).
- messages `mir_btn_blueprint_title`: "Цикл 3D / Верхний / Боковой / Передний" → "Переключение вида: 3D / сверху / сбоку / спереди" ("Цикл" is a calque of "Cycle").
- messages `mir_btn_spin_title`: "Пауза/резюме спин станции" → "Пауза / возобновление вращения станции" ("резюме" is a calque of "resume").
- messages `mir_hud_hint`: "Перетащите на орбиту · коснитесь модуля" → "Перетащите, чтобы вращать · коснитесь модуля" ("drag to orbit" read literally as "drag onto the orbit").
- `static/data/image-alt-text/ru.json` `/images/missions/sts-71/01` and `02` (webp and 1x1.jpg rows, 4 rows): «Атлантис» → "Space Shuttle Atlantis" (name policy: Space Shuttle and Atlantis stay Latin; "Космический шаттл «Атлантис»" and "шаттл «Атлантис»" broke it).
- Checked and left alone: «Мир», Квант-1, Кристалл, Спектр, Природа, «Союз ТМ», «Прогресс М» in the overlays and alt text; "Docking Module (стыковочный отсек)" and "Mir Core (базовый блок)" (same pattern in every locale, the name-drift gate passes); "по радиус-вектору" for R-bar (correct Russian docking term).
- For a native speaker: "(3:32 p.m. EDT)" in `sts-71.json` `description` and `events.0.note` is untranslated English in a Cyrillic sentence. Changing it to "15:32 EDT" fails `check-i18n-number-drift` (it wants the digit 3 kept), so I left it and a reviewer needs to add the pair to the number-drift reviewed list if they change it. The Shuttle is left undeclined in "Shuttle стыковался" / "Atlantis стыковался" by the name policy; a native speaker may prefer «шаттл».

## ar (9 edits, all messages)

- `mir_blueprint_view_side`: "SIDE ; XY PLANE ; TAP MODULE" (untranslated) → "جانبي · مستوى XY · انقر الوحدة".
- `mir_blueprint_view_top`: "القمة · مستوى XZ · اضغط على الوحدة" → "علوي · مستوى XZ · انقر الوحدة" ("القمة" is "the summit"; now matches `mir_blueprint_label_top` and the front/side rows).
- `mir_btn_blueprint_title`: "Cycle 3D/ Top / Side/ Front" (untranslated) → "تبديل العرض: 3D / علوي / جانبي / أمامي".
- `mir_btn_modules_title`: "قائمة وحدات الاختباء" ("list of hiding modules") → "إظهار / إخفاء قائمة الوحدات".
- `mir_btn_spin_title`: "وقف/استئناف المحطة" ("stop/resume the station", the spin was dropped) → "إيقاف دوران المحطة مؤقتًا / استئنافه".
- `mir_docked_legend`: "رسو" (mooring a ship) → "ملتحمة" (the overlays use الالتحام for docking).
- `mir_fallback_memory`: nonsense ("الطريقة المنخفضة الذكر ... استخدمي الضحك لتجربي", "use the laughing") → "وضع الذاكرة المنخفضة: عرض القائمة أولًا. استخدم المفتاح لتجربة 3D."
- `mir_fallback_perf`: same nonsense ("استخدمي الضحك") and wrong tense → "بدا وضع 3D بطيئًا على هذا الجهاز — جرى التحويل إلى القائمة. استخدم المفتاح لتجربة 3D مرة أخرى."
- `mir_hud_hint`: "تسحب إلى المدار - تلتقط وحدة" ("you drag to the orbit, you catch a module") → "اسحب لتدوير العرض · انقر على وحدة".
- Overlays, alt text and the other keys: read, no errors found. "لا جنسي" for androgynous is literal; a native speaker may prefer another term.
- For a native speaker: whether "مفتاح" (toggle) is the site's preferred word for the 3D/list switch.

## hi (9 edits: 7 messages, 2 overlay fields)

- messages `mir_blueprint_view_front` / `_side` / `_top`: "FRONT · YZ PLANE · TAP मॉड्यूल" etc. (English left in) → "सामने · YZ तल · मॉड्यूल पर टैप करें", "पार्श्व · XY तल · …", "शीर्ष · XZ तल · …" (the side and top rows had also lost their first word).
- messages `mir_btn_blueprint_title`: "चक्र 3D / शीर्ष / साइड / फ्रंट" → "दृश्य बदलें: 3D / शीर्ष / पार्श्व / सामने" ("चक्र" = a cycle/wheel; mixed Hindi and transliterated English).
- messages `mir_btn_modules_title`: "शो / छुपा मॉड्यूल सूची" → "मॉड्यूल सूची दिखाएँ / छिपाएँ".
- messages `mir_btn_spin_title`: "रोकें / फिर से शुरू स्टेशन स्पिन" → "स्टेशन का घूमना रोकें / फिर शुरू करें".
- messages `mir_hud_hint`: "A मॉड्यूल को टैप करें" (the drag half lost, stray "A") → "दृश्य घुमाने के लिए खींचें · मॉड्यूल पर टैप करें".
- `mir-modules/docking-module.json` `description`: "Kristall को आगे के पोर्ट पर हटाए बिना" ("without removing Kristall at the front port") → "... ले जाए बिना" (moved).
- `mir-modules/mir-core.json` `function_detail`: "स्टेशन का आदेश और नियंत्रण" → "स्टेशन की कमान और नियंत्रण" ("command and control" is कमान और नियंत्रण, not "order").
- Combining marks: scanned all Mir and STS-71 hi strings for stray or doubled matras, virama before space and spaces before matras: none found.
- For a native speaker: the `mir_docked_legend` "डॉक्ड", the `landing_card_mir_desc` ending "यहाँ आने वाले Soyuz, Progress और Shuttle।" (bare nouns, no "यान"), "डॉकिंग छोड़ी" for "undocked" in `sts-71.json` description (the event note uses अनडॉक).

## ja (8 edits, all messages)

- `ar_hint_place_mir`: "地表を指して" (point at the ground) → "面を指してタップし、Mir を配置" ("surface" is 面, not 地表).
- `mir_blueprint_view_front` / `_side` / `_top`: "フロント・YZ PLANE・TAPモジュール" etc. (English left in, mixed terms) → "正面 · YZ平面 · モジュールをタップ", "側面 · …", "上面 · …" (now match the `_label_*` words).
- `mir_btn_blueprint_title`: "周期 3D/上/側面/前部" ("period") → "表示切替: 3D / 上面 / 側面 / 正面".
- `mir_btn_spin_title`: "ポーズ/再開ステーションスピン" → "ステーションの回転を一時停止 / 再開".
- `mir_hud_hint`: "ドラッグして軌道にドラッグする・モジュールをタップ" (tautology) → "ドラッグして視点を回転 · モジュールをタップ".
- `mir_watch_assembly_title`: "…結合する様子を視聴" ("watch a broadcast") → "…結合する様子を見る".
- Overlays and alt text read; no errors. Note: `landing_card_mir_desc` and the sts-71 alt rows use スペースシャトル while the name policy says Space Shuttle stays Latin; the name-drift gate passes (0 for ja), so left.
- For a native speaker: "牽引機" for the Kvant-1 tug, "両性型" for androgynous (the standard may be アンドロジナス), whether "ステーション" or "宇宙ステーション" is wanted in short labels.

## ko (6 edits, all messages)

- `mir_blueprint_view_front` / `_side` / `_top`: "FRONT · YZ PLANE · TAP 모듈" (English left in) → "정면 · YZ 평면 · 모듈을 탭하세요", "측면 · …", "상면 · …".
- `mir_btn_blueprint_title`: "주기 3D/최고/측/정면" ("period / highest / side") → "보기 전환: 3D / 상면 / 측면 / 정면".
- `mir_btn_modules_title`: "표시 / 숨기기 모듈 목록" (word order) → "모듈 목록 표시 / 숨기기".
- `mir_hud_hint`: "궤도에 드래그 · 단위를 탭" ("unit" for module) → "드래그하여 회전 · 모듈을 탭".
- Overlays and alt text read; no errors found.
- For a native speaker: the transliteration of Thagard as "대거드" in `sts-71.json` and the alt rows (I would expect "서거드" or "새거드"; I have not verified), "견인선" for the Kvant-1 tug, "침실" for the core module's crew cabins.

## sr-Cyrl (7 message and overlay edits + 4 alt-text rows)

- messages `mir_blueprint_view_top`: "ОЗГО" → "ОДОЗГО" (typo; matches `mir_blueprint_label_top`).
- messages `mir_docked_legend`: "УКОТВЉЕНО" (anchored) → "СПОЈЕНО" (the overlays use спајање for docking; the `iss_docked_legend` twin says ПРИКАЧЕНО).
- messages `mir_fallback_memory`: "Режим мало меморије" → "Режим мале меморије" (case).
- messages `mir_hud_hint`: "Превуци за орбиту · додирни модул" ("drag to the orbit") → "Превуците за ротацију · додирните модул" (also matches the formal plural of `mir_canvas_aria`).
- messages `mir_timeline_title`: "Хронолошка временска линија када је сваки Mir модул + посетилац придружен станици" (ungrammatical) → "Хронолошка временска линија придруживања сваког Mir модула и посетиоца станици".
- `mir-modules/kristall.json` `description`: "биотехнолошким огледом и стакленицима" (plural "greenhouses") → "… и стакленом баштом" (one greenhouse).
- `missions/earth/sts-71.json` `description`: "док је посада Mir-19 са мале удаљености из свог Soyuz-а фотографисала" (object missing: photographed what) → "… из свог Soyuz-а их је фотографисала" (photographed the pair).
- `static/data/image-alt-text/sr-Cyrl.json` `/images/missions/sts-71/01` and `02` (webp and 1x1.jpg rows, 4 rows): "Спејс-шатл Атлантис", "станицом Мир", "трупа Мира" → "Space Shuttle Atlantis", "станицом Mir", "трупа станице Mir" (name policy: Latin).
- Left alone: the imperative-singular `ar_hint_place_mir` ("Усмери … додирни"), same as the `iss_` twin; "(3:32 p.m. EDT)" untranslated (see ru; same number-drift gate).
- For a native speaker: "оглед" for experiment and "земљина гравитација" capitalisation; "прикључак/спајање" vs "прикачено" for docking across the site.

## zh-CN (7 edits, all messages)

- `landing_card_mir_title`: "Mir 模块探索器" → "Mir 舱段探索器" ("舱段" is used for module in the other Mir strings and in `landing_card_iss_title`).
- `mir_blueprint_view_front` / `_side` / `_top`: "点击模块" → "点击舱段" (same reason).
- `mir_btn_blueprint_title`: "循环 3D / 顶部 / 侧部 / 前部" → "循环切换 3D / 顶视图 / 侧视图 / 前视图" (now matches the label words).
- `mir_btn_modules_title`: "显示/ 隐藏模块列表" (stray space, 模块) → "显示 / 隐藏舱段列表".
- `mir_hud_hint`: "拖曳到轨道 ^ 点击模块" (stray "^", "drag onto the orbit") → "拖动环绕查看 · 点按舱段" (wording of `mir_canvas_aria`).
- Overlays and alt text read; no errors found.
- For a native speaker: "3D Mir — 对接在空间站上的 Atlantis" (the `space-shuttle` link label) reads stiffly; "拖动" vs "拖曳" (the site mixes them).

## Counts

| locale | files edited | edits |
| --- | --- | --- |
| ru | messages, image-alt-text | 4 messages + 4 alt rows |
| ar | messages | 9 keys |
| hi | messages, mir-modules (2) | 7 messages + 2 overlay fields |
| ja | messages | 8 keys |
| ko | messages | 6 keys |
| sr-Cyrl | messages, kristall, sts-71, image-alt-text | 5 messages + 2 overlay fields + 4 alt rows |
| zh-CN | messages | 7 keys |
