# Контракт `design` и реестры типов (справочник)

Источник: `ceramics-template`: `README.md` (раздел «Вариант страницы (design)»), `.studio/04-variants-spec.md`, `.studio/03-build-notes.md` (разделы 27-39), `build/variants.mjs`, `build/design.mjs`. Значения проверяет сборка; ниже то, что нужно знать при проектировании и назначении.

## Поля `design`

| Поле | Значения | Заметки |
|---|---|---|
| `hero` | `scene`, `split`, `photo`, `triptych`, `crossfade`, `strip`, `poster`, `plans`, `curtain`, `arch`, `index` | `scene` это готовая сцена Печь/День/Вечер (hero и pass в одном треке), без палитры. Остальные 10 типов H1-H10 |
| `catalog` | `tabs`, `rows`, `accordion`, `carousel`, `trio`, `photo-rows`, `menu`, `tiles` | C1-C8, одна модель карточек |
| `order` | `classic`, `formats-first`, `trust-first`, `gallery-first`, `places-first`, `orders-first` | O1-O6 |
| `density` | `airy`, `standard`, `tight` | D1-D3: `--section-y`, `--card-pad`, `--grid-gap`, радиусы; кнопки и чипы всегда пилюли |
| `headings` | `light`, `bold`, `caps`, `contrast` | T1-T4: `--weight-heading`; цены и цитаты остаются на лёгком весе |
| `font` | `onest`, `unbounded`, `lora`, `nunito`, `inter-tight` | шрифт заголовков (`--font-display`); `nunito` берёт и текст |
| `palette` | имя из `build/palettes.mjs` | светлая только с «День», тёмная с «Печь» или «Вечер» |
| `hero_images` | массив путей `assets/img/...webp` | перекрывает кадры по умолчанию, число по типу ниже |
| `catalog_pick` | три ключа карточек | для `hero: plans` и `catalog: trio` |

Совместимость стиля заголовков и шрифта: `light` любой; `bold`: onest, unbounded, inter-tight, nunito; `caps`: inter-tight, lora; `contrast`: inter-tight, lora, nunito. Несовместимое сочетание останавливает сборку.

## Типы hero

| Код | `hero` | Суть | Кадры `hero_images` | JS |
|---|---|---|---|---|
| H1 | `split` | текст слева, фото справа от шапки до низа (от 1024); на телефоне фото над текстом | 1 | нет |
| H2 | `photo` | фото на весь hero, подложка цвета темы, текст внизу слева, шапка прозрачная | 1 + необязательный портретный | нет |
| H3 | `triptych` | три панели по аудиториям (Дети, Взрослые, Для двоих), ссылка панели ведёт к вкладке аудитории | 1-3 | нет |
| H4 | `crossfade` | три кадра друг на друге, смена 5,5 с, точки и «Пауза», Ken Burns 1 -> 1,06 | ровно 3 | пауза |
| H5 | `strip` | слева текст, справа лента кадров 4:5 до края окна со стрелками | 3-8 | стрелки |
| H6 | `poster` | афиша: огромный заголовок, кадр справа 48% ширины, бегущая строка форматов, чипы цен | 1 | пауза |
| H7 | `plans` | крупное фото слева, справа заголовок, под ним три карточки `catalog_pick` | 1 + необязательный портретный | нет |
| H8 | `curtain` | сцена по прокрутке: три кадра-шторки выезжают друг на друга, счётчик, подписи форматов | ровно 3 | ядро `scene.js` |
| H9 | `arch` | фото в арочной раме, акцентный круг | 1 | нет |
| H10 | `index` | пронумерованные строки форматов с превью справа, авто-подсветка, «Пауза» | 1 | да |

Общее: после hero полоса `pass` (у `curtain` и `scene` она внутри сцены); первый кадр `fetchpriority="high"`, остальные lazy, размеры в атрибутах; hero не выше `min(100svh, 56rem)` от 1024; чипы фактов (город, часы при общем графике, адрес не повторяет город, цена «от», рейтинг от 40 оценок). Кадры берутся по `theme_default`.

## Виды каталога

| Код | `catalog` | Где подходит | Что не подходит |
|---|---|---|---|
| C1 | `tabs` | много аудиторий, есть фото и состав | один-два формата |
| C2 | `rows` | много позиций с ценами, абонементы | форматы без цен |
| C3 | `accordion` | 4-7 групп, мобильный | один формат |
| C4 | `carousel` | 5-8 равнозначных форматов | нужен обзор всех сразу; состав не показан |
| C5 | `trio` | три ясных уровня (`catalog_pick`) | больше 4 позиций |
| C6 | `photo-rows` | 3-6 форматов с описанием, редакторский ритм; на странице первые аудитории, остальные «Показать ещё N форматов» | много позиций без раскрытия (на 18 карточках 7600 px) |
| C7 | `menu` | типографичный, без фото, чайные вечера, свидания | нужны фото форматов |
| C8 | `tiles` | 4-8 направлений, раскрытие панели под рядом плиток | сложный состав каждой позиции |

Раскрытия: 280 мс, `grid-template-rows` 0fr -> 1fr и `opacity`, при reduced-motion сразу, без JS всё развёрнуто. Кнопки выбора подставляют формат в поле формы (`data-plan-select`).

## Порядки секций

| Код | `order` | Порядок после hero и pass |
|---|---|---|
| O1 | `classic` | product, benefits, formats, extras, masters, gallery, cases, reviews, b2b, visit, cta |
| O2 | `formats-first` | formats, extras, product, benefits, masters, gallery, reviews, cases, b2b, visit, cta |
| O3 | `trust-first` | product, masters, reviews, formats, extras, benefits, gallery, cases, b2b, visit, cta |
| O4 | `gallery-first` | gallery, product, formats, extras, benefits, masters, reviews, cases, b2b, visit, cta |
| O5 | `places-first` | formats, extras, visit, product, benefits, gallery, masters, reviews, cases, b2b, cta |
| O6 | `orders-first` | b2b, cases, formats, extras, gallery, product, benefits, masters, reviews, visit, cta |

`cta` всегда последний, `extras` сразу после `formats`, адреса и FAQ вместе. O3 и O4 ставят вперёд отзывы и галерею: назначай только при реальных отзывах и своих фото клиента (иначе выводят вперёд выдуманное или чужие кадры).

## Модули, реестр, сборка

- `index.html` оболочка (head, шапка, подвал), секции в `parts/` (`hero-*.html`, `pass`, `product`, `benefits`, `formats`, `extras`, `masters`, `gallery`, `cases`, `reviews`, `b2b`, `visit`, `cta`); `build/layout.mjs` складывает их по `design.order`.
- Реестр `build/variants.mjs`: для типа части, CSS, JS (с условием) и маркер разметки; печать размеров `npm run sizes`. Новый тип: запись реестра, части, CSS/JS, проверка `check-build`, негативный тест, строка README.
- Атрибуты `data-hero|catalog|density|headings|font|palette` ставятся на `<html>` только при заданном `design`.
- Подмена кадров по теме: `build/images.mjs` (словарь `SWAPS`; нет файла: группа пропускается). Модель карточек: `build/cards.data.mjs`, `build/cards.mjs`.
- Проверки: `build/check-design.mjs`, `check-hero.mjs`, `check-catalog.mjs`, `check-content.mjs`, `check-palette.mjs`, `check-favicon.mjs`; самотесты `selftest*.mjs`; `check-build.mjs --self-test*`.

## Favicon

22 знака (drop, cup, flame, tile, spiral, teapot, grain, pot, lump, jug, wheel, coil, vase, moon, bottle, arch, bowl, nest, plate, petal, jar, mug), 5 подложек (`circle`, `squircle`, `arch`, `notch`, `none`), 3 схемы (`bg`, `accent`, `text`), буква необязательна. Файлы: `build/favicon.mjs`, `tools/render-favicons.mjs`, `favicons/<slug>/`, назначение `outreach/variants/favicons-assign.json`.

## Данные

- Факты клиентов: `outreach/variants/facts.json` (поле клиента, у каждого факта источник).
- Палитры: `build/palettes.mjs` (26 токенов, тон фото `extra.tone` и `extra.toneStrength`), `outreach/variants/palettes-assign.json`, отчёт `.studio/05-palettes.md`.
- Кадры: `assets/img/new/`, назначение `outreach/variants/p3b-assign.json` (поля главного и `extra`), манифест `.studio/02c-media-manifest.md`.

## Вторая волна 2026-11-06 (этапы 20A, 20B, 20C, 21)

| Поле | Новые значения | Заметки |
|---|---|---|
| `hero` | `collage` (H11), `cover` (H12), `rail` (H13) | кадры `hero_images`: collage 4, cover 1-2, rail 5-6; `cover` считает подтверждённые форматы, меньше двух значит «01»; `rail` листается мышью с инерцией (JS) |
| `catalog` | `shop` (C9), `steps` (C10) | `catalog_pick` не нужен; `shop`: фильтр по аудиториям, липкая панель выбора, JS; `steps`: четыре ступени (Знакомство, Регулярные занятия, События, Подарок), только CSS |
| `font` | `jost`, `rubik`, `bitter`, `cormorant`, `oswald` | `cormorant` без T2; Onest допущен к T4; fontsource, OFL, лицензия едет в сборку |
| `palette` | 47 имён (28 и 19) | реестр `build/palettes.mjs`, контраст `.studio/tools/palette-contrast.mjs`, различимость `palette-distinct2.mjs` |
| `geometry` | `soft-pebble`, `sharp-grid`, `arch-gallery`, `notched`, `stacked-paper`, `dotted-ledger`, `bubble`, `tile-mosaic`, `oval-window`, `ticket-stub` | `arch-gallery` не с hero `arch`; `data-geometry` на `<html>`; без поля файлов нет |
| `photo_tone` | булево | устарело, ничего не делает (L-045) |

Необязательные поля вне `design` (этап 21): `facts.glaze` (`included`, `extra`, `none`), `facts.audience` (`kids`, `mixed`), `facts.wheel` (булево), `facts.certificate_term`, `tabs.formats_title`, `branches[].city`, `faq[]` (до 8 `{ q, a }`, вместе с шаблонными не больше 12). Проверки: `check-geometry.mjs`, `check-palette.mjs` (`overlayProblems`), `selftest-stage20a.mjs`, `selftest-stage21.mjs`, `node check-build.mjs --self-test-geometry` и `--self-test-catalog`. Порядки O3 и O4 во второй волне заменены на O1 и O2 (нет реальных отзывов и своих фото).

## Премиальные hero этапов 24-25 (2026-11-18…25)

| Тип | Название | Что на экране | Поля |
|---|---|---|---|
| `film` | H14 «Плёнка» | видео по прокрутке в canvas, текст hero, затем pass на кадре | `hero_film { dir: assets/img/film/<slug>, count: 8..240 (у нас 120), alt, focus }`, `hero_images` нельзя |
| `dive` | H15 «Пролёт» | 2-4 слоя с приближением | `hero_dive`; не использовать (владелец 2026-11-19) |
| `cinema` | H16 «Кино» | `film` + огромное слово-подложка, три главы со счётчиком 01/03, 4 карточки форматов, рейтинг | `hero_film` + `hero_cinema { word, kicker, accent, pass_kicker, pass_accent, middle { kicker, title, accent, text, chips } }`; нужны `modules.formats` и одна тема |

Трек 600svh (портрет 480svh), проверки `check-hero-film.mjs`, `check-hero-cinema.mjs`, selftest этапов 24 и 25. Конвейер сцены: `cinematic-hero.md`.
