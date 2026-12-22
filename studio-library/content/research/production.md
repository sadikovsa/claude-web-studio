# Производство вертикальных шортов: исследование (ноябрь 2026)

Справочник для `content-producer` и `content-qa`. Собран исследованием в интернете 2026-11-26. Цены ориентировочные, до расчёта бюджета сверять с прайсом вендора. Пункты с пометкой «не подтверждено» проверять тестом.

## 0. Рекомендуемый стек

1. Захват: OBS (канвас 1080x1920 или плагин Aitum Vertical), Replay Buffer, раздельные аудиодорожки. В самой игре debug-«режим контента»: выключение HUD, свободная камера, timescale, запись ввода для повторов.
2. Транскрипция: faster-whisper или whisper.cpp локально, таймкоды по словам, JSON.
3. Монтаж: Remotion (React). Субтитры по словам `@remotion/captions`, зум-панчи и SFX через `interpolate`/`spring`, рендер `npx remotion render`. В окружении есть навыки `remotion:*`.
4. Пост-обработка FFmpeg: громкость −14 LUFS, экспорт H.264 с faststart, проверка `check-short.mjs`.
5. ИИ-вставки только для коротких гэгов 2–5 с: Veo 3.1 Fast/Lite, Kling 3.0 Omni, Seedance 2.x с референсами персонажа. Голос и SFX: ElevenLabs.
6. Публикация: Postiz (CLI/MCP, навык `postiz:postiz`) или прямые API YouTube и Instagram.

## 1. Захват геймплея

**OBS.**
- Сразу 9:16: Settings → Video → Base и Output 1080x1920, 60 fps; или плагин Aitum Vertical (второй вертикальный канвас, горизонталь и вертикаль одновременно; https://github.com/Aitum/obs-vertical-canvas/releases).
- Кроп из 16:9: из 1080p получается 607x1080, после апскейла мыло. Если кропать, писать в 1440p или 4K (из 4K выходит 1215x2160).
- Лучшее качество: игра в портретном окне 1080x1920, UI под вертикаль.
- Запись (практика, не официальный документ): NVENC H.264/HEVC, CQ 16–20, Hybrid MP4 (OBS 30.2+) или MKV с remux, CFR 60 fps, игра, микрофон и музыка на отдельных дорожках.
- **Replay Buffer** с хоткеем «сохранить последние 30–60 с»: главный инструмент комедии, баги и фейлы ловятся задним числом.

**Внутриигровые камеры (преимущество разработчика).** Debug-сборка: переключатель HUD, free-cam, `Time.timeScale` для слоумо и стоп-кадра, запись ввода и детерминированный повтор, чтобы переснять удачный момент с другого ракурса.

**Unity.** Cinemachine 3 Spline Dolly + Timeline + Unity Recorder (Recorder Track включает запись на отрезке). Портрет 1080x1920 задаётся кастомным соотношением, проверить тестом (не подтверждено). Recorder работает только в редакторе. Документация: https://docs.unity3d.com/Packages/com.unity.recorder@5.1/manual/RecordingVideo.html. Управление редактором: навык `unity:unity-cli`.

**Godot.** `godot --path proj --write-movie out.avi --fixed-fps 60 --resolution 1080x1920` (MJPEG AVI или PNG+WAV). Камера через Path3D/PathFollow3D и AnimationPlayer. Не прерывать Ctrl+C (битый AVI). Mix rate должен делиться на FPS. https://docs.godotengine.org/en/stable/tutorials/animation/creating_movies.html

**Web-игра.** Черновик: Playwright `viewport 1080x1920` + `recordVideo` (webm, слабое качество). Чистовик: виртуальное время в игровом цикле и покадровый захват canvas в FFmpeg (image2pipe).

## 2. Программный монтаж

**Remotion.**
- Ролик это React-компонент, рендер `npx remotion render <Comp> out.mp4`.
- Субтитры: `@remotion/install-whisper-cpp` → `transcribe()` с token-level timestamps → `toCaptions()` → `Caption[]`; `createTikTokStyleCaptions()` из `@remotion/captions` режет на «страницы» с таймингом слов (подсветка текущего слова). whisper.cpp принимает WAV 16 кГц 16 бит. Пример: https://github.com/remotion-dev/template-tiktok, API: https://www.remotion.dev/docs/captions/api
- Лицензия: бесплатно для частных лиц и компаний до 3 человек, с 4 человек Company License (https://www.remotion.dev/docs/license/faq).

**Whisper локально.**
- faster-whisper: `WhisperModel("large-v3")`, `transcribe(path, language="ru", word_timestamps=True, vad_filter=True)`. Если тайминги слов плывут: WhisperX (forced alignment).
- whisper.cpp: `-ml 1 -sow -osrt` даёт сегменты по слову (флаги сверить с `-h`).
- Названия из игры передавать в `initial_prompt` / `--prompt`, иначе Whisper их исказит.

**Рецепты FFmpeg** (Windows: путь в `subtitles=` экранируется `'C\:/proj/caps.ass'`).
- Центральный кроп в 9:16: `-vf "crop=ih*9/16:ih,scale=1080:1920:flags=lanczos"`
- Вертикаль с размытым фоном: `-filter_complex "[0:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=20[bg];[0:v]scale=1080:-2[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2"`
- Вшить ASS (стиль в .ass: Fontsize 80+, Outline 4, Alignment 2, MarginV ~500): `-vf "subtitles=caps.ass"`
- Громкость −14 LUFS в два прохода: измерение `-af loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json -f null -`, затем `loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=..:measured_TP=..:measured_LRA=..:measured_thresh=..:offset=..:linear=true`
- Склейка: `-f concat -safe 0 -i list.txt -c copy` (только при одинаковых кодеке, разрешении и fps, иначе фильтр `concat`).
- Зум-панч на 15% между 2.0 и 2.3 с: `scale=w='1080*(1+0.15*between(t,2,2.3))':h='1920*(1+0.15*between(t,2,2.3))':eval=frame,crop=1080:1920` (в Remotion плавнее через `spring()`).
- Финальный экспорт: `-c:v libx264 -preset slow -crf 18 -profile:v high -pix_fmt yuv420p -r 30 -g 15 -bf 2 -c:a aac -b:a 192k -ar 48000 -movflags +faststart`

**MoviePy** годится для простых склеек; 2.x несовместим с API 1.x.

## 3. ИИ-генерация

| Модель | Состояние | Цена (ориентир) | Референсы персонажа |
|---|---|---|---|
| Veo 3.1 (Google, со звуком) | Std / Fast / Lite в Gemini API | Fast ~$0.10–0.12/с, Lite ~$0.05–0.08/с, Std ~$0.40/с (сторонние источники) | image-to-video, reference images |
| Gemini Omni Flash (май 2026) | диалоговая генерация и правка, клипы до 10 с, SynthID | ~$0.07/с 720p, ~$0.10/с 1080p (https://aistudio.google.com/docs/pricing); бесплатно в YouTube Shorts / Create | text, image, audio, video |
| Kling 3.0 / 3.0 Omni | multi-shot, Element Library | 1080p ~$0.112/с без звука, ~$0.168/с со звуком (https://kling.ai/document-api/pricing/base/video.md) | до 3 элементов, внешность и голос из видеоэлемента |
| Seedance 2.0 / 2.5 (ByteDance) | сильный image-to-video | токены, у ресейлеров расходится | до 9 изображений, 3 видео, 3 аудио; multi-shot до 15 с |
| Runway Gen-4 / 4.5 | API, 2–10 с | ~12 кредитов/с, около $0.12/с (https://docs.dev.runwayml.com/guides/pricing/) | References, Act-Two (перенос игры актёра) |
| MiniMax Hailuo 2.3 / H3 | H3 omni, до 15 с, звук | Hailuo 768p $0.28 за 6 с | omni-reference (не подтверждено) |
| Sora 2 | **закрыта** (приложение 26.04.2026, API 24.09.2026) | — | не рассчитывать |
| Higgsfield | агрегатор моделей + Soul ID | планы ~$15–49/мес (противоречиво) | Soul ID под реальных людей, для маскота может не подойти. MCP в этом окружении только просматривает генерации и баланс |

**Правило для персонажей игры.**
- «Лист персонажа»: 3–6 рендеров из движка в разных ракурсах.
- Только image-to-video от первого кадра из реального скриншота игры; text-to-video не использовать.
- Свой тест устойчивости: одни и те же референсы через Kling 3.0 Omni, Seedance и Veo 3.1 Fast.
- ИИ для вставок 2–5 с, основа ролика настоящий геймплей: дешевле и честнее перед зрителем.

**Голос и SFX: ElevenLabs** (https://elevenlabs.io/docs/overview/models, цены https://elevenlabs.io/pricing/api).
- Eleven v4: 90+ языков, русский есть. Eleven v3: 70+ языков, аудиотеги `[laughs]`, `[whispers]`, `[sighs]` (на русском не подтверждено, проверить).
- TTS v3/v4: $0.08 за 1k символов; Flash/Turbo $0.04; Sound Effects $0.12/мин; Music $0.15/мин.
- Оплата из РФ: отдельная проблема (https://vc.ru/services/3012451-elevenlabs-kak-polzovatsya-v-rossii).

**Музыка и права.**
- Самое безопасное: музыка из своей игры.
- YouTube Audio Library: без Content ID claim; у части треков нужна атрибуция.
- Шорт длиннее минуты с активным Content ID claim YouTube блокирует (https://support.google.com/youtube/answer/13486873).
- Pixabay: часть треков в Content ID (значок щита), сохранять сертификат лицензии.
- Epidemic Sound: монетизация только своих каналов, новые ролики только при активной подписке.
- Reels: у бизнес-аккаунтов урезана музыкальная библиотека; через API музыку из библиотеки Instagram не добавить, вшивать свою.

## 4. Раскрытие ИИ-контента

- **YouTube.** Отметка «Altered or synthetic content» для реалистичного контента (https://support.google.com/youtube/answer/14328491). С мая 2026 у фотореалистичного ИИ метка поверх Shorts, у анимированного только в описании; YouTube сам ставит метку при нераскрытом ИИ; на рекомендации метка не влияет. Через API: `status.containsSyntheticMedia` в `videos.insert`/`videos.update`. Стилизованные игровые ИИ-вставки скорее «нереалистичные»; клон голоса реального человека или реалистичные сцены требуют раскрытия.
- **Meta.** Раскрытие для фотореалистичного видео и реалистичного звука; «AI info» ставится и автоматически по C2PA/IPTC. Утверждение, что с апреля 2026 метка обязательна для всех Reels: не подтверждено.
- **C2PA.** Перекодирование FFmpeg обычно уничтожает манифест (SynthID остаётся). Опираться на ручное раскрытие. Проверка: `c2patool file.mp4 --info`.

## 5. Готовые скиллы, агенты и MCP

- Видео: `remotion-dev/skills` (в окружении `remotion:*`); `digitalsamba/claude-code-video-toolkit` (Remotion, ElevenLabs, FFmpeg, Playwright); FFmpeg MCP `mcp-video`, `ffmpeg-mcp-server` (не проверены).
- Публикация: Postiz (CLI, MCP, SKILL.md; https://github.com/gitroomhq/postiz-agent); YouTube MCP `anwerj/youtube-uploader-mcp`, `vamsi-kodimela/maagpi-youtube-mcp`; Instagram MCP `adelaidasofia/instagram-mcp`, `drashrafsaiyed-cyber/instagram-mcp`. Нужен Business/Creator аккаунт и `instagram_content_publish`.
- Агенты: `wshobson/agents` (плагины content-marketing, social-publishing); `VoltAgent/awesome-claude-code-subagents` (общий content-marketer).
- Любой сторонний MCP получает OAuth к каналу: перед подключением читать код.

## 6. Чек-лист готового шорта

- Формат: 1080x1920, H.264 High, yuv420p, BT.709, CFR 30/60 fps. Битрейт YouTube для 1080p: 8 Мбит/с при 24–30 fps, 12 при 48–60 (https://support.google.com/youtube/answer/1722171); Instagram API до 25 Мбит/с. `+faststart`.
- Звук: AAC-LC 48 кГц; −14 LUFS, true peak ≤ −1.5 dBTP; голос на 6–10 дБ громче музыки.
- Instagram API (Reels): MP4/MOV, H.264/HEVC, 23–60 fps, до 300 МБ, 3 с – 15 мин (https://developers.facebook.com/docs/instagram-platform/instagram-graph-api/reference/ig-user/media).
- Безопасные зоны (сторонние гайды, платформы пикселей не публикуют): важное в центральных ~900x1400; YouTube снизу ~300 px и справа ~96–120 px; Reels сверху ~210 px, снизу ~310–400 px. Субтитры на 55–70% высоты кадра.
- Субтитры: 64–90 px при ширине 1080, жирный шрифт, обводка 3–5 px или плашка, до 2 строк по 3–5 слов, подсветка слова, шрифт с кириллицей.
- Комедия: хук в первые 1–2 с, без чёрного кадра и логотипа в начале; 15–45 с; панч ближе к концу; финал в петлю; первый кадр годится как превью.
- Право: лицензия на музыку, раскрытие ИИ там, где реалистично, нет чужих брендов и реальных людей без согласия.
- Автоматика: `node studio-library/content/tools/check-short.mjs <файл>` + маска безопасных зон `safe-zones.mjs` и 3–5 стоп-кадров глазами.
