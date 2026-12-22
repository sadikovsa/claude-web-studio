# YouTube Shorts и Instagram Reels: правила, API, метрики (ноябрь 2026)

Справочник для `content-packager`, `content-publisher`, `content-analyst`, `content-promoter`. Собран исследованием 2026-11-26. Пометки: **[офиц.]** документация платформы, **[втор.]** вторичный источник, **[слабо]** мнение или маркетинговая статистика.

## Что устарело в популярных советах (важно)

- YouTube `videos.insert` больше не стоит 1600 единиц: с 1.06.2026 у загрузок своя корзина, 100 загрузок в день, остальные методы делят 10 000 единиц. **[офиц.]**
- Принудительный private для непроверенных проектов YouTube API отменён 2.11.2026: без `status.privacyStatus` видео станет **public**. Всегда задавать явно. **[офиц.]**
- Порог хэштегов YouTube: больше **60** игнорируются все (не 15). **[офиц.]**
- Instagram с 19.12.2025: в подписи не больше **5 хэштегов** (API ещё пишет 30). **[втор.]**
- Метрики Instagram API `plays` и `impressions` удалены 21.04.2025, вместо них `views`. **[офиц.]**

## A. YouTube Shorts

**Ранжирование.** Ролик показывают стартовой аудитории, по её реакции охват растёт или затухает (Тодд Шерман, 2023) **[втор.]** https://techcrunch.com/2023/08/25/youtube-demystifies-the-shorts-algorithm-views-and-answers-other-creator-questions/. Время публикации не оптимизировать (кроме новостей), качество важнее количества, не удалять и не перезаливать ролик (риск спама). Метрики Studio: «Shown in feed», «Viewed vs. swiped away» https://support.google.com/youtube/answer/12220281, «How viewers engaged» **[офиц.]**. Порогов YouTube не публикует.

**Просмотры.** С 31.03.2025 просмотр Shorts считается с первого кадра, прежнее определение называется **engaged views** (Analytics, Advanced) **[офиц.]** https://support.google.com/youtube/answer/2991785. Доход YPP по engaged views. **Сравнивать ролики только по engaged views.**

**Длина.** Вертикаль или квадрат до 3 минут = Short (с 15.10.2024) **[офиц.]** https://support.google.com/youtube/answer/15424877. Short длиннее минуты с активным Content ID claim блокируется по всему миру. Музыка библиотеки Shorts обычно до 90 с (у части 60 или 30). **В роликах длиннее минуты только своя музыка.**

**Название, описание, хэштеги, теги.**
- Над названием показываются до 3 хэштегов; больше 60 игнорируются все **[офиц.]** https://support.google.com/youtube/answer/6390658. Тег #Shorts не обязателен.
- Поле «теги» играет «минимальную роль»; важнее название, обложка, описание **[офиц.]** https://support.google.com/youtube/answer/146402.
- Категория Gaming: `categoryId=20`.
- Лимиты полей: название до 100 символов, описание до 5000 байт, теги суммарно до 500 символов.

**Обложки.** Свои обложки Shorts в Studio с 24.07.2026 (сначала YPP), иначе выбор из трёх кадров **[офиц.]**. `thumbnails.set` поддерживает Shorts с 3.11.2026. Test & Compare для Shorts **недоступен** **[офиц.]** https://support.google.com/youtube/answer/13861714.

**Связь с длинными видео.** «Related video» в Studio: ссылка на своё видео под ником в плеере Shorts **[офиц.]** https://support.google.com/youtube/answer/14075157. Ссылки в описаниях и комментариях Shorts не кликабельны. Ссылку на Steam давать через Related video на трейлер или девлог (там ссылка в описании кликабельна) и через ссылки канала.

## B. Instagram Reels

**Сигналы (Моссери, 2025)** **[втор.]**: watch time, likes per reach (вес для подписчиков), **sends per reach** (вес для новых людей, сильнее всего коррелирует с охватом). Доли важнее абсолютных чисел. https://buffer.com/resources/instagram-algorithms/

**Длина.** API: 3 с – 15 мин, до 300 МБ **[офиц.]**. Практика: до 3 минут, оптимально 15–60 с **[слабо]**.

**Хэштеги и SEO.** Не больше 5 точных тематических хэштегов (не #reels, #explore), они работают на поиск **[втор.]** https://www.socialmediatoday.com/news/instagrams-implementing-new-limits-on-hashtag-use/808309/. С 10.07.2025 публичные Reels профессиональных аккаунтов индексируются Google и Bing **[втор.]**: ключевые слова в подписи, тексте на экране, имени и био (название игры, жанр).

**Оригинальность.** Для рекомендаций контент оригинальный и без видимых водяных знаков **[офиц.]** https://creators.instagram.com/recommendations-and-originality. Экспорт только чистых исходников (без вотермарок TikTok и CapCut).

**Trial reels.** Показ только неподписчикам, затем публикация для всех вручную или автоматически **[офиц.]** https://creators.instagram.com/blog/instagram-trial-reels; доступ по вторичным данным от 1000 подписчиков. API с 3.12.2025: `trial_params.graduation_strategy = MANUAL | SS_PERFORMANCE`.

**Collabs.** До 3 соавторов через API (`collaborators`) **[офиц.]**.

**Сетка и безопасные зоны.** Сетка профиля 3:4 с января 2025: обложку 1080x1920 строить так, чтобы смысл был в центральных 1080x1440. Безопасные зоны 9:16 по гайдам Meta Ads: ~14% сверху, ~35% снизу, ~6% по бокам (≈270, 670, 65 px) **[втор.]**.

## C. API для автоматизации

**YouTube Data API v3.**
- `videos.insert`: 1 единица в корзине Video Uploads, 100 загрузок в день, сброс в полночь по Тихоокеанскому времени **[офиц.]** https://developers.google.com/youtube/v3/docs/videos/insert, https://developers.google.com/youtube/v3/determine_quota_cost
- Остальные делят 10 000 единиц: `videos.update`, `thumbnails.set`, `commentThreads.insert`, `playlistItems.insert` по 50, `captions.insert` 400; `search.list` своя корзина 100 вызовов; `videos.batchGetStats` 1 единица (с 3.06.2026).
- Обязательно явно: `status.privacyStatus`, `hasPaidProductPlacement` (с 16.11.2026), `status.containsSyntheticMedia` при ИИ, `status.selfDeclaredMadeForKids=false`, `notifySubscribers`.
- Флага «это Short» нет: Short определяется форматом и длиной.

**YouTube Analytics API** https://developers.google.com/youtube/analytics/metrics
- Фильтр `creatorContentType==SHORTS`; источники `insightTrafficSourceType`: `SHORTS`, `HASHTAGS`, `SOUND_PAGE`, `VIDEO_REMIXES`.
- Метрики: `engagedViews`, `views`, `averageViewDuration`, `averageViewPercentage`, `likes`, `shares`, `comments`, `subscribersGained`; удержание `audienceWatchRatio`, `relativeRetentionPerformance` по `elapsedVideoTimeRatio`.
- «Viewed vs swiped» в API нет, только в Studio: агент просит владельца переписать цифру или выгрузку CSV из Studio.

**Instagram API** https://developers.facebook.com/docs/instagram-platform/content-publishing/
- Профессиональный аккаунт. «Instagram API with Instagram Login» (`graph.instagram.com`, права `instagram_business_basic`, `instagram_business_content_publish`, страница Facebook не нужна) или Facebook Login (Page + `instagram_content_publish`).
- Порядок: `POST /<IG_ID>/media` с `media_type=REELS` и `video_url` (публичный URL) → опрос `GET /<container>?fields=status_code` раз в минуту до 5 минут (`FINISHED`) → `POST /<IG_ID>/media_publish` с `creation_id`.
- Параметры: `caption`, `cover_url`, `thumb_offset`, `share_to_feed`, `collaborators` (до 3), `trial_params`, `is_ai_generated` (с 22.06.2026).
- Видео: MP4/MOV, moov в начале (faststart), H.264/HEVC, 23–60 к/с, ширина до 1920, до 25 Мбит/с, AAC до 48 кГц.
- Лимит публикаций: документация противоречит (50 или 100 за 24 ч) — читать `GET /<IG_ID>/content_publishing_limit`.
- Insights REELS https://developers.facebook.com/docs/instagram-platform/reference/instagram-media/insights/: `views`, `reach`, `likes`, `comments`, `shares`, `saved`, `reposts`, `total_interactions`, `ig_reels_avg_watch_time`, `ig_reels_video_view_total_time`, `reels_skip_rate` (пропуск в первые 3 с). `follows`, `profile_visits` для REELS недоступны. Задержка до 48 ч.

**Планировщики.** Postiz (open source AGPL, CLI `postiz`, ключ `POSTIZ_API_KEY`, MCP с OAuth, навык `postiz:postiz` есть в окружении) https://github.com/gitroomhq/postiz-agent; Buffer (API, MCP `mcp.buffer.com/mcp`, CLI); Metricool (MCP, в основном чтение).

## D. KPI, тесты, еженедельный разбор

- **Shorts:** viewed vs swiped (Studio), `averageViewPercentage` и кривая `audienceWatchRatio` (провал в 1–3 с, значения выше 1 означают повторы), shares/engagedViews, subscribersGained/engagedViews, доля трафика SHORTS.
- **Reels:** `ig_reels_avg_watch_time` к длине ролика, `reels_skip_rate`, shares/reach, likes/reach, saved/reach.
- Официальных бенчмарков нет: сравнивать с **медианой своего канала за 28 дней**. Ориентиры креаторов (Paddy Galloway, 5400 Shorts): viewed vs swiped ниже 60% редко работает, у лучших 70–90% **[втор.]**.
- A/B: Test & Compare для Shorts недоступен (тест трёх монтажных версий анонсирован на 2027). Тестировать последовательно разными хуками на похожем материале; не перезаливать тот же ролик. В Instagram 2–3 варианта хука через trial reels.
- Цикл: ролики младше 48–72 ч не оценивать; сортировка по swiped/skip rate и shares per reach; 2 лучших и 2 худших, разбор первых 2 с, текста на экране, длины; 1–2 гипотезы на неделю; сверка с UTM Steam.

## E. Время и частота (доказательства слабые)

YouTube: время публикации неважно. Instagram: исследования противоречат (Buffer: чт 9:00, ср 12:00 и 18:00; Later: ~5:00). Практика: устойчивые 3–5 роликов в неделю на платформу, время по «когда зрители на YouTube» в Studio и аудитории в Insights.

## F. Продвижение инди-игры

- Один исходник без водяных знаков на все платформы; подписи и хэштеги адаптировать (IG до 5, YouTube 1–3).
- Steam UTM: `utm_source`/`utm_campaign`, отчёт показывает визиты и добавления в вишлист (только залогиненные), кнопка «Test a UTM Link» **[офиц.]** https://partner.steamgames.com/doc/marketing/utm_analytics. Отдельная метка на платформу.
- Размещение: YouTube ссылки канала и Related video на трейлер; Instagram ссылка в био и стикер в Stories; везде призыв на экране и в закреплённом комментарии.
- Конверсия неравномерна: 715 тыс. просмотров дали ~13 тыс. вишлистов, 4,5 млн дали ~10 тыс. **[втор.]** https://howtomarketagame.com/?p=1889. Решения по UTM, не по просмотрам.
- Комментарии: ответы в первые часы, видео-ответы на комментарии в Shorts, вопросы зрителю.
- Collab-публикации в Instagram (художники, композиторы, стримеры), ремиксы и Shorts-авторы ниши на YouTube; Reddit (r/IndieDev, r/indiegames, свои правила самопромо), Discord, Steam-события **[слабо]**.

## Что не зашивать в код

Лимит публикаций IG (читать `content_publishing_limit`), квоты YouTube (Cloud Console), список метрик IG (changelog), хэштеги IG ≤5, privacy status и `hasPaidProductPlacement` всегда явно.
