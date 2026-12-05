# news-knowledge-bot
Telegram news + knowledge bot (Nexio). Free RSS + Wikipedia. No secrets or state in this repo.
Env: BOT_TOKEN, BOT_SECRET, WEBHOOK_SECRET, TICK_SECRET, STATE_TOKEN, STATE_REPO, STATE_FILE.

## الأخبار
tick كل ٥ دقايق: أي خبر جديد في السكوب بيتبعت على طول، مجمّع في رسالة واحدة لكل دورة.
الحالة (seen/queue/stats) في ريبو خاص منفصل عن الكود.

## العلم والمعرفة
lib/know.js: ٤ رسائل علمية/تثقيفية في اليوم بتوقيت القاهرة — 10:00 تصميم وUI/UX، 13:30 منتج وستارت أب،
17:30 تكنولوجيا وAI، 21:30 علوم عامة. كل رسالة قصيرة وليها لينك مصدر (ويكيبيديا العربية).
العناوين المتحقق منها في TOPICS.titles، ولو خلصت بيبحث عن عناوين جديدة من TOPICS.seeds.
مفيش تكرار: كل عنوان بيتسجل في state.know_seen قبل الإرسال، وسجل آخر ٢٠٠ رسالة في state.know_log.
/know بيبعت معلومة على الطلب.
