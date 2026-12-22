---
name: shorts-platforms
description: Правила YouTube Shorts и Instagram Reels на ноябрь 2026 для упаковки, публикации, аналитики и продвижения роликов про игру: ранжирование (viewed vs swiped, engaged views, sends per reach), лимиты названий, описаний и хэштегов (YouTube >60 игнор, Instagram ≤5), обязательные флаги API (privacyStatus, containsSyntheticMedia, hasPaidProductPlacement, is_ai_generated), публикация через YouTube Data API, Instagram API и Postiz, метрики Analytics и Insights, недельный разбор, Steam UTM, кросспостинг и сообщества. Используй при упаковке, публикации, сборе статистики и продвижении шортов.
---

# Платформы: YouTube Shorts и Instagram Reels

Полный справочник с источниками: `studio-library/content/research/platforms.md`. Перед кодом против API сверяйся с официальной документацией: правила меняются (ниже — то, что устарело в популярных советах).

## 1. Как ранжируют

- **Shorts:** стартовая аудитория → по реакции охват растёт или затухает. Главные сигналы в Studio: «viewed vs swiped away» (только в Studio, в API нет), средний процент досмотра, повторы (луп). Просмотр считается с первого кадра (с 31.03.2025): сравнивать **engaged views**. Время публикации не важно; не удалять и не перезаливать.
- **Reels:** watch time, likes per reach (подписчики), **sends per reach** (новые люди, сильнее всего). Оригинальность: без чужих водяных знаков, агрегаторы исключаются из рекомендаций.

## 2. Упаковка

| | YouTube Shorts | Instagram Reels |
|---|---|---|
| Название / подпись | ≤100 символов (ядро в ~40), без `<` `>` | ≤2200, первая строка ≤~125 |
| Хэштеги | 1–3 точных (видны 3 над названием); >60 — игнор всех | **≤5** точных (с 19.12.2025), без #reels #explore |
| Теги | ≤500 символов, роль «минимальная» | — |
| Ссылки | не кликабельны в Shorts → Related video на трейлер/девлог, ссылки канала | не кликабельны → ссылка в био, стикер в Stories |
| Поиск | название, описание, обложка | ключевые слова в подписи, на экране, в имени и био; индексация Google |
| Обложка | своя для Shorts в Studio (сначала YPP) или кадр; `thumbnails.set` с 3.11.2026 | `cover_url` или `thumb_offset`; сетка профиля 3:4 |
| Категория | `categoryId=20` (Gaming) | — |

Обязательные поля YouTube API (всегда явно): `status.privacyStatus` (без него — **public**), `publishAt` только с `private`, `status.containsSyntheticMedia`, `hasPaidProductPlacement` (с 16.11.2026), `status.selfDeclaredMadeForKids`. Instagram: `is_ai_generated` (с 22.06.2026), `share_to_feed`, `collaborators` ≤3, `trial_params` для пробных.

Проверка: `node studio-library/content/tools/check-meta.mjs <04-package.json> --profile <profile.json>`.

## 3. ИИ-раскрытие

- YouTube: реалистичный ИИ-контент (люди, места, события, клон голоса) — раскрывать; стилизованная анимация — метка только в описании; YouTube ставит метку сам при C2PA/Veo. На рекомендации не влияет.
- Meta: фотореалистичное видео и реалистичный звук — раскрывать; «AI info» ставится и автоматически.
- Сомнение — в пользу раскрытия. Steam: проверить, распространяется ли требование раскрытия ИИ на трейлеры.

## 4. Публикация

- **Windsor.ai** (коннектор, по умолчанию для проекта my-game): YouTube `upload_video`, `update_video_details`, `reply_to_comment`; Instagram `create_video_post`, `reply_to_comment`; статистика `get_data`. **vidIQ** (коннектор): аналитика канала, тренды, ключевые слова, названия; запасная публикация.
- **Postiz** (навык `postiz:postiz`, CLI `postiz`, `POSTIZ_API_KEY`): черновики и расписание обеих платформ.
- **YouTube Data API v3:** `videos.insert` resumable; загрузки — своя корзина 100 в день; остальное 10 000 единиц (`videos.update`, `thumbnails.set`, `commentThreads.insert` по 50). Флага «Short» нет: Short = 9:16 и ≤3 мин. Закрепление комментария — руками в Studio.
- **Instagram API** (профессиональный аккаунт; Instagram Login: `instagram_business_basic`, `instagram_business_content_publish`, страница Facebook не нужна): `POST /<IG_ID>/media` (`media_type=REELS`, `video_url` публичный) → опрос `status_code` раз в минуту до 5 мин → `media_publish`. Лимит публикаций читать через `content_publishing_limit` (документация противоречит: 50 или 100). Видео: MP4/MOV, faststart, H.264/HEVC, 23–60 к/с, ≤25 Мбит/с, ≤300 МБ, 3 с–15 мин.
- Публичное и отложенное — только с личного «да» владельца; без него приватная загрузка или черновик.

## 5. Метрики и недельный разбор

- **YouTube Analytics API:** фильтр `creatorContentType==SHORTS`; `engagedViews`, `averageViewPercentage`, `averageViewDuration`, `shares`, `subscribersGained`, `likes`, `comments`; удержание `audienceWatchRatio` по `elapsedVideoTimeRatio` (провал в 1–3 с; >1 — повторы); трафик `SHORTS`, `HASHTAGS`.
- **Instagram Insights (REELS):** `views`, `reach`, `shares`, `saved`, `likes`, `comments`, `total_interactions`, `ig_reels_avg_watch_time`, `reels_skip_rate`. Удалены `plays`, `impressions`. `follows` для REELS нет. Задержка до 48 ч.
- **Нормировка:** доли от engaged views / reach; сравнение с **медианой своего канала за 28 дней** (`tools/stats-report.mjs`). Официальных бенчмарков нет; эвристики креаторов: viewed vs swiped 70–90% у лучших, ниже 60% — менять хук.
- **Тесты:** Test & Compare для Shorts недоступен → последовательно разные хуки на похожем материале; в Instagram — trial reels с 2–3 вариантами хука. Одна переменная за раз.
- **Цикл:** ролики младше 72 ч не оценивать → 2 лучших и 2 худших, разбор первых 2 с → 1–2 гипотезы → сверка с Steam UTM (не раньше ~4 дней).

## 6. Продвижение игры

- Цель — вишлисты, не просмотры: 100 тыс. просмотров ≈ десятки–сотни вишлистов; реклама Shorts ≈ $3–20 на 100 тыс..
- Steam UTM (`utm_source=<площадка>&utm_campaign=<id>`), отчёт Steamworks UTM Analytics.
- Один исходник без водяных знаков на все площадки; RU — VK Клипы + Shorts + Telegram (Instagram в РФ заблокирован), мир — Shorts + Reels + TikTok.
- Ответы на комментарии в первые часы, видео-ответы, вопрос в закреплённом комментарии; collab-публикации Instagram (≤3 соавторов); Reddit и Discord по их правилам самопромо; клипы креаторам. Демо и Steam Next Fest закрепляют интерес, шорты дают всплески.
