/* AIQAP — frequently asked questions for the Ai-Dos assistant (kk / ru / en).
   - Each item: q (question shown as a button), a (ready answer, works without the AI server),
     go (the page it points to) and kw (a regular expression that recognises the question when it is typed in free form).
   - The AI itself gets the same facts from SITE_KB in engine.js: when something changes on the site, change both places. */
window.AIQAP_FAQ = [
  {
    id: 'start', go: 'material',
    kw: 'баста|қалай пайдал|start|begin|get started|с чего|начать|как польз',
    q: { kk: 'Сайтты қалай бастаймын?', ru: 'С чего начать?', en: 'How do I get started?' },
    a: {
      kk: '1. «Материал» бетінде тақырып таңда (3 дайын тақырып бар) немесе өз файлыңды жүкте.\n2. «Режимдер» бетінде жаттығу түрін таңда. Бастау үшін «Диагностика» жақсы.\n3. «Прогресс» бетінде серияңды, дәрежеңді және рейтингті көр.',
      ru: '1. На странице «Материал» выбери тему (есть 3 готовые) или загрузи свой файл.\n2. На странице «Режимы» выбери вид тренировки. Для начала хороша «Диагностика».\n3. На странице «Прогресс» смотри серию, ранг и рейтинг.',
      en: '1. On the “Material” page pick a topic (3 are ready) or upload your own file.\n2. On the “Modes” page choose a way to practise. “Diagnostics” is a good first step.\n3. On the “Progress” page see your streak, rank and the leaderboard.'
    }
  },
  {
    id: 'upload', go: 'material',
    kw: 'файл|жүкте|word|pdf|pptx|docx|фото|сурет|скан|upload|file|photo|image|загруз|документ|презентац',
    q: { kk: 'Файлды қалай жүктеймін?', ru: 'Как загрузить файл?', en: 'How do I upload a file?' },
    a: {
      kk: '«Материал» → «Өз материалым» қойындысы. Файлды жиекке сүйреп апар немесе жиекті бас.\n• Форматтар: Word, PowerPoint, PDF, TXT және фото (JPG, PNG, WebP).\n• Бірден 8 файлға дейін, әрқайсысы ≤ 30 МБ. Керек емесін × арқылы алып тастайсың.\n• Соңында «Осы материалды қолдану» бас.\nФото мен сканерленген PDF-ті (алғашқы 12 бет) ЖИ оқиды, ол ЖИ сервері қосулы болғанда ғана жұмыс істейді.',
      ru: '«Материал» → вкладка «Мой материал». Перетащи файл в рамку или нажми на неё.\n• Форматы: Word, PowerPoint, PDF, TXT и фото (JPG, PNG, WebP).\n• До 8 файлов сразу, каждый ≤ 30 МБ. Лишний убирается крестиком ×.\n• В конце нажми «Использовать этот материал».\nФото и сканы PDF (первые 12 страниц) читает ИИ, это работает только при включённом ИИ-сервере.',
      en: '“Material” → the “My material” tab. Drag a file into the frame or click it.\n• Formats: Word, PowerPoint, PDF, TXT and photos (JPG, PNG, WebP).\n• Up to 8 files at once, each ≤ 30 MB. Remove one with ×.\n• Finally press “Use this material”.\nPhotos and scanned PDFs (first 12 pages) are read by the AI, which works only while the AI server is on.'
    }
  },
  {
    id: 'counts', go: 'quiz',
    kw: 'сан[ыы]|көп сұрақ|неше сұрақ|\\b(5|10|15|20)\\b|how many|number of|count|сколько|количеств|вопросов',
    q: { kk: 'Сұрақ санын қалай таңдаймын?', ru: 'Как выбрать число вопросов?', en: 'How do I choose the number of questions?' },
    a: {
      kk: 'Квиз, Диагностика және Флэш-карточкада бастамас бұрын 5, 10, 15 немесе 20 таңдайсың. ★ белгісі Ai-Dos ұсынған санды көрсетеді (бұрынғы нәтижеңе байланысты).\nЖИ сервері өшіп тұрса, дайын тақырыпта қолжетімді көлем шектеулі: квиз 9, карточка 6 дейін.',
      ru: 'В Квизе, Диагностике и Флэш-карточках перед стартом выбери 5, 10, 15 или 20. Звёздочка ★ показывает число, которое советует Ai-Dos (зависит от твоих прошлых результатов).\nПри выключенном ИИ-сервере на готовых темах объём ограничен: квиз до 9, карточки до 6.',
      en: 'In Quiz, Diagnostics and Flashcards you pick 5, 10, 15 or 20 before you start. The star ★ marks the number Ai-Dos recommends (it depends on your earlier results).\nWhile the AI server is off, ready topics are limited: quiz up to 9, flashcards up to 6.'
    }
  },
  {
    id: 'modes', go: 'modes',
    kw: 'режим|диагностик|сократ|кейс|peer|фейнман|recall|айырмашылық|mode|differen|отлич|разниц',
    q: { kk: 'Режимдердің айырмашылығы неде?', ru: 'Чем отличаются режимы?', en: 'What is the difference between the modes?' },
    a: {
      kk: '• Диагностика: келесі сұрақ жауабыңа қарай күрделенеді/жеңілдейді, соңында деңгей картасы.\n• Сократ диалогы: ЖИ бір сұрақ қойып, жауапқа жетелейді.\n• Кейс: мұғалім ретінде мектеп жағдаятын шешесің.\n• Peer Instruction: жауап → пікір-қарсы дәлел → соңғы жауап.\n• Флэш-карточка: 3D карточкалар, қайталау аралығы бар.\n• Квиз: тақырыптар бойынша шкала.\n• Recall / Фейнман: өз сөзіңмен түсіндіресің (микрофонмен де болады).',
      ru: '• Диагностика: следующий вопрос сложнее или легче в зависимости от ответа, в конце карта уровня.\n• Диалог Сократа: ИИ задаёт по одному вопросу и ведёт к ответу.\n• Кейс: ты решаешь школьную ситуацию как учитель.\n• Peer Instruction: ответ → контраргумент → итоговый ответ.\n• Флэш-карточки: 3D-карточки с интервальным повторением.\n• Квиз: шкала по подтемам.\n• Recall / Фейнман: объясняешь своими словами (можно голосом).',
      en: '• Diagnostics: the next question gets harder or easier with your answers, with a level card at the end.\n• Socratic dialogue: the AI asks one question at a time and leads you to the answer.\n• Case: you solve a school situation as the teacher.\n• Peer Instruction: answer → counterargument → final answer.\n• Flashcards: 3D cards with spaced repetition.\n• Quiz: a score scale by subtopic.\n• Recall / Feynman: explain in your own words (you can dictate).'
    }
  },
  {
    id: 'points', go: 'progress',
    kw: 'ұпай|балл|очк|point|score|xp|жина|заработ|earn',
    q: { kk: 'Ұпай қалай есептеледі?', ru: 'Как считаются очки?', en: 'How are points calculated?' },
    a: {
      kk: 'Әр сессиядан кейін ұпайды сервер санайды: дұрыс жауап көп береді; сол материалды қайта-қайта өтсең азаяды; қатарынан 2+ күн жаттықсаң серия бонусы қосылады; материалдағы алғашқы диагностика +15; күніне ең көбі 800 ұпай.\nҰпай жинау үшін аккаунтқа кіру керек. Кірмесең, тек басқалармен салыстыруды көресің.',
      ru: 'После каждой сессии очки считает сервер: правильные ответы дают больше; повтор одного и того же материала приносит меньше; серия 2+ дня даёт бонус; первая диагностика по материалу +15; максимум 800 очков в день.\nЧтобы копить очки, нужно войти в аккаунт. Без входа ты видишь только сравнение с другими.',
      en: 'After each session the server calculates the points: correct answers earn the most; repeating the same material earns less; a streak of 2+ days adds a bonus; the first diagnostic on a material gives +15; the daily maximum is 800.\nYou need to be signed in to earn points. As a guest you only see the comparison.'
    }
  },
  {
    id: 'ranks', go: 'progress',
    kw: 'дәреже|жиек|рамка|ободок|профиль|шәкірт|ұстаз|шаңырақ|қошқар|rank|level|frame|border|уровн|ранг|ученик|устаз',
    q: { kk: 'Дәрежелер мен профиль жиегі', ru: 'Ранги и рамка профиля', en: 'Ranks and the profile frame' },
    a: {
      kk: '«Шәкірттен Ұстазға дейін»: Шәкірт 0 → Ізденуші 200 → Білімпаз 600 → Шешен 1500 → Дана 3000 → Ұстаз 6000 ұпай.\nӘр дәрежеде аватарға қазақ оюлы жиек ашылады: киіз жиек, қошқар мүйіз, түйе табан, күміс, алтын және шаңырақ тәжі.',
      ru: '«От Шәкірта до Устаза»: Шәкірт 0 → Ізденуші 200 → Білімпаз 600 → Шешен 1500 → Дана 3000 → Ұстаз 6000 очков.\nС каждым рангом у аватара открывается рамка с казахским орнаментом: войлочный кант, бараний рог (қошқар мүйіз), верблюжий след (түйе табан), серебро, золото и корона шаңырақа.',
      en: '“From Shakirt to Ustaz”: Shakirt 0 → Izdenushi 200 → Bilimpaz 600 → Sheshen 1500 → Dana 3000 → Ustaz 6000 points.\nEach rank unlocks a Kazakh-ornament frame on your avatar: felt border, ram’s horn (qoshqar muiz), camel track (tuye taban), silver, gold and the shanyrak crown.'
    }
  },
  {
    id: 'rating', go: 'rating',
    kw: 'рейтинг|лидер|кесте|бот|серіктес|companion|спутник|аноним|жасыр|leaderboard|rating|bot|anonym|hide|скрыть|таблиц|топ',
    q: { kk: 'Рейтинг қалай жұмыс істейді?', ru: 'Как работает рейтинг?', en: 'How does the leaderboard work?' },
    a: {
      kk: '«Прогресс» бетінде екі кесте бар: Апталық (әр дүйсенбі 00:00-де, UTC+5, жаңарады) және Барлық уақыт. Кестеде қатысушылармен қатар Ai-Dos-тың 12 виртуалды серіктесі жарысады, олар кестені бос қалдырмайды.\nАтың «Нұрилә Қ.» түрінде көрінеді. «Рейтингте атымды жасыру» белгісін қойсаң, «Аноним» боласың. Рейтингке түсу үшін аккаунтқа кіру керек.',
      ru: 'На странице «Прогресс» две таблицы: Недельная (обновляется каждый понедельник в 00:00, UTC+5) и За всё время. В таблице вместе с участниками соревнуются 12 виртуальных спутников Ai-Dos, чтобы таблица не пустовала.\nИмя показывается как «Нұрилә Қ.». Если включить «Скрыть моё имя в рейтинге», будешь «Аноним». Чтобы попасть в рейтинг, нужно войти в аккаунт.',
      en: 'The “Progress” page has two tables: Weekly (resets every Monday 00:00, UTC+5) and All time. Alongside the participants, 12 virtual Ai-Dos companions compete, so the board is never empty.\nYour name appears as “Nurila K.”. Tick “Hide my name on the leaderboard” to appear as “Anonymous”. You need to be signed in to get on the board.'
    }
  },
  {
    id: 'top', go: 'rating',
    kw: 'жоғары орын|бірінші орын|көтеріл|шығамын|жетемін|топқа|1-орын|top spot|first place|climb|rank higher|move up|get higher|reach the top|выше в рейтинг|первое место|подняться|в топ|занять',
    q: { kk: 'Рейтингте жоғары орынға қалай шығамын?', ru: 'Как подняться выше в рейтинге?', en: 'How do I climb higher on the leaderboard?' },
    a: {
      kk: '1) Күн сайын кемінде бір жаттығу жаса: серия бонусы әр қатарлас күн +5% (ең көбі +50%).\n2) Диагностикадан баста: ×1,2 ұпай; жаңа тақырыпта +15, деңгей көтерілсе +25.\n3) Сұрақ санын 15–20 етіп таңда: ұпай дұрыс жауап санына қарай есептеледі.\n4) Бір материалды бір режимде қайта-қайта қайталама: 2-ші рет 60%, 3-ші 30%, 4-ші 10% ғана ұпай береді.\n5) Қателер журналын карточкаға айналдыр.\nКүніне ең көбі 800 ұпай есептеледі, сондықтан жаттығуды күндерге бөл. Өзіңе арналған нақты қадамдар «Прогресс → Рейтинг» бетінде.',
      ru: '1) Занимайся каждый день хотя бы раз: бонус серии +5% за каждый день подряд (максимум +50%).\n2) Начинай с диагностики: ×1,2 очков; в новой теме +15, при росте уровня +25.\n3) Выбирай 15–20 вопросов: очки считаются по числу верных ответов.\n4) Не повторяй один режим на одном материале: второй раз даёт 60%, третий 30%, четвёртый всего 10%.\n5) Превращай журнал ошибок в карточки.\nВ день засчитывается не больше 800 очков, поэтому распределяй тренировки по дням. Персональные шаги смотри на странице «Прогресс → Рейтинг».',
      en: '1) Practise at least once every day: the streak bonus adds +5% per day in a row (up to +50%).\n2) Start with a diagnostic: ×1.2 points; +15 in a new topic, +25 when your level rises.\n3) Pick 15–20 questions: points follow the number of correct answers.\n4) Don’t repeat the same mode on the same material: the 2nd time earns 60%, the 3rd 30%, the 4th only 10%.\n5) Turn your mistake log into flashcards.\nNo more than 800 points count per day, so spread your practice over several days. Your personal steps are on the “Progress → Leaderboard” page.'
    }
  },
  {
    id: 'check', go: null,
    kw: 'тексеріс|тексеріл|дұрыс па|сенімді|verify|double.?check|reliable|проверк|достовер',
    q: { kk: 'Қос тексеріс деген не?', ru: 'Что такое двойная проверка?', en: 'What is the double check?' },
    a: {
      kk: 'ЖИ алдымен жауап жазады, содан кейін екінші өтуде әр тұжырымды дереккөзбен салыстырады. Расталмағаны өшіріледі немесе ⚠ белгісін алады.\nБелгілер: «✓ тексерілген» — расталған; «тексерілмеген» — тексеру өтпеді; «демо» — ЖИ өшіп тұрғанда көрсетілетін дайын үлгі. Жауап астында дәл орын тұрады, мысалы [3-слайд, 2-абзац].',
      ru: 'ИИ сначала пишет ответ, затем вторым проходом сверяет каждое утверждение с источниками. Неподтверждённое удаляется или помечается ⚠.\nМетки: «✓ проверено» — подтверждено; «не проверено» — проверка не прошла; «демо» — готовый пример, когда ИИ выключен. Под ответом указано точное место, например [слайд 3, абзац 2].',
      en: 'The AI first drafts an answer, then a second pass compares every statement with the sources. Unsupported statements are removed or marked ⚠.\nTags: “✓ verified” — confirmed; “unverified” — the check did not pass; “demo” — a ready example shown when the AI is off. Under the answer you see the exact place, e.g. [slide 3, paragraph 2].'
    }
  },
  {
    id: 'account', go: null,
    kw: 'тіркел|кіру|аккаунт|құпиясөз|пароль|логин|log ?in|sign ?(in|up)|register|account|password|вход|регистр',
    q: { kk: 'Тіркелу керек пе?', ru: 'Нужна ли регистрация?', en: 'Do I need an account?' },
    a: {
      kk: 'Міндетті емес, сайт тіркелмей де жұмыс істейді. Бірақ аккаунтпен прогресс, серия, қателер және таңдалған материал басқа құрылғыда да сақталады, ал ұпай мен рейтинг тек аккаунтпен жұмыс істейді.\nЖоғарғы оң жақтағы «Кіру» батырмасы арқылы email мен құпиясөз енгізесің. Құпиясөзді қалпына келтіру әзірге жоқ.',
      ru: 'Не обязательно, сайт работает и без регистрации. Но с аккаунтом прогресс, серия, ошибки и выбранный материал сохраняются на всех устройствах, а очки и рейтинг работают только с аккаунтом.\nКнопка «Войти» вверху справа: email и пароль. Сброса пароля пока нет.',
      en: 'Not required, the site works without one. With an account your progress, streak, mistakes and chosen material sync across devices, and points and the leaderboard work only with an account.\nUse the “Log in” button at the top right (email and password). Password reset is not available yet.'
    }
  },
  {
    id: 'streak', go: 'progress',
    kw: 'серия|streak|🔥|жалын|күнтізбе|календар|рекорд|огонь|пламя|flame',
    q: { kk: 'Серия (🔥) деген не?', ru: 'Что такое серия (🔥)?', en: 'What is the streak (🔥)?' },
    a: {
      kk: 'Күніне кемінде бір жаттығуды аяқтасаң, серия жалғасады, ал бір күн өткізсең үзіледі. Шапкадағы 🔥 санын көресің. «Прогресс» бетінде күнтізбе мен рекордың бар, серия қаупі төнгенде ескерту шығады.',
      ru: 'Если каждый день завершаешь хотя бы одну тренировку, серия продолжается; пропустишь день — прервётся. Число рядом с 🔥 в шапке. На странице «Прогресс» есть календарь и рекорд, а когда серии грозит обрыв, появляется предупреждение.',
      en: 'Finish at least one practice a day and the streak goes on; skip a day and it breaks. The number next to 🔥 is in the header. The “Progress” page has a calendar and your record, with a warning when the streak is at risk.'
    }
  },
  {
    id: 'mistakes', go: 'progress',
    kw: 'қате|ошибк|mistake|wrong|қайтала|карточк|flash|repeat|review|повтор',
    q: { kk: 'Қателермен қалай жұмыс істеймін?', ru: 'Как работать с ошибками?', en: 'How do I work with my mistakes?' },
    a: {
      kk: '«Прогресс» → «Қателер журналы»: барлық қате жауабың сақталады. «Карточкаға айналдыру» батырмасы оны флэш-карточка етеді. Карточкада бағалайсың: Қиын — 1 минуттан кейін, Орташа — 1 күннен кейін, Оңай — 4 күннен кейін қайта шығады.',
      ru: '«Прогресс» → «Журнал ошибок»: все неправильные ответы сохраняются. Кнопка «Превратить в карточку» делает из ошибки флэш-карточку. В карточке оцениваешь: Трудно — вернётся через 1 минуту, Средне — через 1 день, Легко — через 4 дня.',
      en: '“Progress” → “Mistake log”: every wrong answer is saved. The “Turn into a card” button makes it a flashcard. Rate the card: Hard — it returns in 1 minute, Medium — in 1 day, Easy — in 4 days.'
    }
  },
  {
    id: 'demo', go: null,
    kw: 'жауап бермеді|жұмыс істемейді|қате шықты|істемей|демо|не работает|не отвечает|error|not working|doesn.?t work|broken|demo',
    q: { kk: 'ЖИ жауап бермесе не істеймін?', ru: 'Что делать, если ИИ не отвечает?', en: 'What if the AI does not answer?' },
    a: {
      kk: '«Демо» белгісі ЖИ сервері өшіп тұрғанын немесе бос емес екенін білдіреді, сонда дайын үлгі көрсетіледі. Бір минут күтіп, қайта көр. ЖИ сұраулары пайдаланушыға және күніне шектелген.\nМәселе қайталанса, Telegram арнасына («Нұсқаулық») жаз.',
      ru: 'Метка «демо» значит, что ИИ-сервер выключен или занят, и показывается готовый пример. Подожди минуту и попробуй снова. Запросы к ИИ ограничены на пользователя и на день.\nЕсли проблема повторяется, напиши в Telegram-канал («Гид»).',
      en: 'The “demo” tag means the AI server is off or busy and a ready example is shown. Wait a minute and try again. AI requests are limited per user and per day.\nIf it keeps happening, write to the Telegram channel (“Guide”).'
    }
  }
];
