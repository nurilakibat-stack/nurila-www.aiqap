/* AIQAP — "Қазақ тұлғалары / Казахские личности / Great Figures of the Steppe".
   Data + stylised SVG portraits. Portraits are conventional illustrations, not likenesses.
   To use a real, rights-cleared portrait, add "img":"assets/figures/<id>.jpg" to an entry. */
(function () {
  const UI = {
    kk: { eye: 'Ұлттық тұлғалар галереясы', t: 'Қазақ тұлғалары', p: 'Билерден Алаш арыстарына дейін: тұлғаны таңдап, портретін ашып, еңбегі мен ісін оқы.', deeds: 'Еңбектері мен істері', note: 'Портреттер — шартты иллюстрациялар, нақты бет-бейнеге ұқсамайды. Деректер ашық дереккөздерден жиналған; кейбір жылдар дереккөздерде әртүрлі.', prev: 'Алдыңғы тұлға', next: 'Келесі тұлға', cats: 'Топтар', list: 'Тұлғалар' },
    ru: { eye: 'Галерея национальных личностей', t: 'Казахские личности', p: 'От биев до лидеров Алаша: выберите личность, откройте портрет и прочитайте о её трудах и делах.', deeds: 'Труды и деяния', note: 'Портреты — условные иллюстрации и не передают реальной внешности. Сведения собраны из открытых источников; некоторые даты в источниках расходятся.', prev: 'Предыдущая личность', next: 'Следующая личность', cats: 'Группы', list: 'Личности' },
    en: { eye: 'Gallery of national figures', t: 'Great Figures of the Steppe', p: 'From the biys to the leaders of Alash: pick a figure, reveal the portrait and read about their works and deeds.', deeds: 'Works and deeds', note: 'Portraits are conventional illustrations, not likenesses. Facts are drawn from open sources; some dates differ between sources.', prev: 'Previous figure', next: 'Next figure', cats: 'Groups', list: 'Figures' }
  };
  const CATS = [
    { id: 'bi', c: ['#7A4B2A', '#D9B26F', '#F6EBD3'],
      kk: { n: 'Үш би', d: 'Тәуке хан тұсындағы (1680–1718) үш жүздің бас билері — әділдік пен шешендіктің символы, «Жеті жарғы» заңдар жинағын жасаушылар.' },
      ru: { n: 'Три бия', d: 'Главные бии трёх жузов при хане Тауке (1680–1718) — символ справедливости и красноречия, создатели свода законов «Жеті жарғы».' },
      en: { n: 'The Three Biys', d: 'The chief judges of the three zhuzes under Khan Tauke (1680–1718): a symbol of justice and eloquence and co-authors of the Zhety Zhargy law code.' } },
    { id: 'edu', c: ['#0B4F4C', '#4FB3AA', '#E2F3F0'],
      kk: { n: 'Үш бәйтерек', d: 'XIX ғасыр қазақ ағартушылығының үш биік тұлғасы: Шоқан — ғылымда, Ыбырай — педагогикада, Абай — әдебиет пен философияда.' },
      ru: { n: 'Три Байтерека', d: 'Три вершины казахского просвещения XIX века: Чокан — в науке, Ыбырай — в педагогике, Абай — в литературе и философии.' },
      en: { n: 'The Three Baiterek', d: 'Three towering figures of 19th-century Kazakh enlightenment: Shokan in science, Ybyrai in pedagogy and Abai in literature and philosophy.' } },
    { id: 'alash', c: ['#8C3B2C', '#F2A99A', '#FCE6E0'],
      kk: { n: 'Алаш арыстары', d: 'Ұлттық идея, тіл, білім және автономия үшін күрескен Алаш қозғалысының көшбасшылары. Басшылары — Әлихан, Ахмет, Міржақып.' },
      ru: { n: 'Лидеры Алаша', d: 'Лидеры движения «Алаш», боровшиеся за национальную идею, язык, образование и автономию. Во главе — Алихан, Ахмет, Миржакип.' },
      en: { n: 'Leaders of Alash', d: 'Leaders of the Alash movement who fought for the national idea, language, education and autonomy. Its trio of leaders: Alikhan, Akhmet and Mirzhakyp.' } },
    { id: 'khan', c: ['#5B3A78', '#D9B26F', '#EFE6F6'],
      kk: { n: 'Қазақ хандары', d: 'Қазақ хандығын құрған және нығайтқан билеушілер: Керей мен Жәнібектен Кенесарыға дейін.' },
      ru: { n: 'Казахские ханы', d: 'Правители, создавшие и укрепившие Казахское ханство: от Кирея и Жанибека до Кенесары.' },
      en: { n: 'Kazakh Khans', d: 'The rulers who founded and strengthened the Kazakh Khanate, from Kerey and Janibek to Kenesary.' } },
    { id: 'batyr', c: ['#475A63', '#C98B5E', '#E8EEF0'],
      kk: { n: 'Батырлар', d: 'Ел мен жерді қорғаған қолбасшылар мен көтеріліс жетекшілері, оның ішінде Торғай өңірінің батырлары.' },
      ru: { n: 'Батыры', d: 'Полководцы и предводители восстаний, защищавшие землю и народ, в том числе батыры Тургайского края.' },
      en: { n: 'Batyrs', d: 'Commanders and leaders of uprisings who defended their land and people, including heroes of the Torgai region.' } }
  ];
  const F = [
    /* ---- Үш би ---- */
    { id: 'tole', c: 'bi', hat: 'borik', fh: 'beard',
      kk: { n: 'Төле би Әлібекұлы', y: '1663–1756', r: 'Ұлы жүздің бас биі, шешен', b: 'Тәуке ханның ең жақын кеңесшілерінің бірі, әділ билік пен шешендіктің символы. Даулы істерді төрелікпен шешіп, үш жүздің бірлігін сақтауға еңбек сіңірді.', d: ['Тәуке хан тұсында Ұлы жүздің бас биі болды', '«Жеті жарғы» заңдар жинағын жасаушылардың бірі', 'Даулы істерді әділ төрелікпен шешіп, ел бірлігін сақтады', 'Қазақ даласында әділдік пен шешендіктің үлгісі саналады'] },
      ru: { n: 'Толе би Алибекулы', y: '1663–1756', r: 'Главный бий Старшего жуза, оратор', b: 'Один из ближайших советников хана Тауке, символ справедливого суда и красноречия. Решал споры по справедливости и берёг единство трёх жузов.', d: ['Главный бий Старшего жуза при хане Тауке', 'Один из авторов свода законов «Жеті жарғы»', 'Справедливо разрешал споры и сохранял единство народа', 'Считается образцом справедливости и красноречия'] },
      en: { n: 'Tole Biy Alibekuly', y: '1663–1756', r: 'Chief biy of the Senior Zhuz, orator', b: 'One of Khan Tauke\u2019s closest advisers and a symbol of just judgement and eloquence. He settled disputes fairly and worked to keep the three zhuzes united.', d: ['Chief biy of the Senior Zhuz under Khan Tauke', 'One of the authors of the Zhety Zhargy law code', 'Settled disputes fairly and preserved unity', 'Remembered as a model of justice and eloquence'] } },
    { id: 'qazybek', c: 'bi', hat: 'borik', fh: 'beard',
      kk: { n: 'Қазыбек би Келдібекұлы', y: '1667–1764', r: 'Орта жүздің бас биі, «Қаз дауысты»', b: 'Тәуке хан тағайындаған үш бидің бірі. Шешендігі мен әділдігімен «Қаз дауысты» атанды, жоңғар басқыншылығына қарсы елдің бірлігін ұйымдастыруға қатысты.', d: ['Тәуке хан Орта жүздің биі етіп тағайындады', 'Жоңғар хандығына елшілік сапармен үш рет барды', 'Жоңғар шапқыншылығына қарсы күресте ел бірлігін ұйымдастыруға атсалысты', 'Шешендік сөздері халық жадында сақталған'] },
      ru: { n: 'Казыбек би Келдибекулы', y: '1667–1764', r: 'Главный бий Среднего жуза, «Каз-дауысты»', b: 'Один из трёх биев, назначенных ханом Тауке. Прославился красноречием и справедливостью, участвовал в сплочении народа против джунгарского нашествия.', d: ['Назначен ханом Тауке бием Среднего жуза', 'Трижды ездил с посольствами в Джунгарское ханство', 'Участвовал в сплочении народа против джунгар', 'Его речи сохранились в народной памяти'] },
      en: { n: 'Kazybek Biy Keldibekuly', y: '1667–1764', r: 'Chief biy of the Middle Zhuz, "Kaz-dauysty"', b: 'One of the three biys appointed by Khan Tauke. Famed for eloquence and fairness, he helped rally the people against the Dzungar invasion.', d: ['Appointed biy of the Middle Zhuz by Khan Tauke', 'Went three times on embassies to the Dzungar Khanate', 'Helped unite the people against the Dzungar invasion', 'His speeches live on in popular memory'] } },
    { id: 'aiteke', c: 'bi', hat: 'borik', fh: 'beard',
      kk: { n: 'Әйтеке би Байбекұлы', y: 'шамамен 1644–1700 (дереккөздер әртүрлі)', r: 'Кіші жүздің бас биі', b: 'Тәуке ханның кеңесшісі, Кіші жүздің бас биі, «Жеті жарғыны» жасауға қатысқан шешен-заңгер. Әділдікті ел бірлігінің негізі деп білді.', d: ['Тәуке хан Кіші жүздің биі етіп тағайындады', '«Жеті жарғы» әдет-ғұрып заңдарын жүйелеуге қатысты', 'Билер кеңесінің құрамында үш жүздің мәселелерін шешті'] },
      ru: { n: 'Айтеке би Байбекулы', y: 'ок. 1644–1700 (источники расходятся)', r: 'Главный бий Младшего жуза', b: 'Советник хана Тауке, главный бий Младшего жуза, оратор и законовед, участвовавший в создании «Жеті жарғы». Справедливость считал основой единства народа.', d: ['Назначен ханом Тауке бием Младшего жуза', 'Участвовал в систематизации обычного права «Жеті жарғы»', 'В составе совета биев решал вопросы трёх жузов'] },
      en: { n: 'Aiteke Biy Baibekuly', y: 'c. 1644–1700 (sources differ)', r: 'Chief biy of the Junior Zhuz', b: 'Adviser to Khan Tauke, chief biy of the Junior Zhuz, an orator and jurist who took part in drawing up the Zhety Zhargy. He saw justice as the foundation of unity.', d: ['Appointed biy of the Junior Zhuz by Khan Tauke', 'Helped systematise customary law in the Zhety Zhargy', 'Decided matters of the three zhuzes in the council of biys'] } },
    /* ---- Үш бәйтерек ---- */
    { id: 'shokan', c: 'edu', hat: 'hair', fh: 'must',
      kk: { n: 'Шоқан Уәлиханов', y: '1835–1865', r: 'Ғалым, этнограф, шығыстанушы, саяхатшы', b: 'Қазақтың тұңғыш ғалымдарының бірі, Орыс географиялық қоғамының мүшесі. Орталық Азия халықтарының тарихы мен этнографиясын зерттеп, қазақ пен қырғыз мәдениетін әлемдік ғылымға таныстырды.', d: ['1858–1859 жылдары Қашғарияға (Алтышаһар) сапар шегіп, құнды деректер жинады', 'Қазақ және қырғыз халықтарының тарихы мен этнографиясы бойынша еңбектер жазды', '«Манас» жырының үзінділерін жазып алды', 'Қоғамды ағарту мен білімге жетелейтін идеяларды дәріптеді'] },
      ru: { n: 'Чокан Валиханов', y: '1835–1865', r: 'Учёный, этнограф, востоковед, путешественник', b: 'Один из первых казахских учёных, член Русского географического общества. Изучал историю и этнографию народов Центральной Азии и познакомил мировую науку с казахской и киргизской культурой.', d: ['В 1858–1859 годах совершил путешествие в Кашгарию (Алтышар) и собрал ценные сведения', 'Автор трудов по истории и этнографии казахов и киргизов', 'Записал фрагменты эпоса «Манас»', 'Отстаивал идеи просвещения и образования'] },
      en: { n: 'Shokan Walikhanov', y: '1835–1865', r: 'Scholar, ethnographer, orientalist, explorer', b: 'One of the first Kazakh scholars and a member of the Russian Geographical Society. He studied the history and ethnography of Central Asian peoples and introduced Kazakh and Kyrgyz culture to world scholarship.', d: ['In 1858–1859 travelled to Kashgaria (Altyshahr) and gathered valuable data', 'Wrote studies on the history and ethnography of the Kazakhs and Kyrgyz', 'Recorded fragments of the Manas epic', 'Championed enlightenment and education'] } },
    { id: 'ybyrai', c: 'edu', hat: 'hair', fh: 'must',
      kk: { n: 'Ыбырай Алтынсарин', y: '1841–1889', r: 'Педагог, жазушы, ағартушы', b: 'Қазақ даласында алғашқы мектептерді ашқан, ана тілінде оқулық жазған ұлы ұстаз. Торғай облысы мектептерінің инспекторы болды. Арқалық педагогикалық университеті оның атымен аталады.', d: ['1864 жылы Торғайда алғашқы қазақ мектебін ашты', '1879 жылы «Қазақ хрестоматиясын» шығарды', 'Қолөнер, кәсіптік мектептер мен қыздар мектебін ашты', 'Балаларға арнап өлеңдер мен әңгімелер жазды («Кел, балалар, оқылық!»)'] },
      ru: { n: 'Ыбырай Алтынсарин', y: '1841–1889', r: 'Педагог, писатель, просветитель', b: 'Великий учитель, открывший первые школы в казахской степи и написавший учебник на родном языке. Был инспектором школ Тургайской области. Аркалыкский педагогический университет носит его имя.', d: ['В 1864 году открыл в Тургае первую казахскую школу', 'В 1879 году издал «Казахскую хрестоматию»', 'Открыл ремесленные, профессиональные школы и школу для девочек', 'Писал для детей стихи и рассказы («Кел, балалар, оқылық!»)'] },
      en: { n: 'Ybyrai Altynsarin', y: '1841–1889', r: 'Educator, writer, enlightener', b: 'The great teacher who opened the first schools on the Kazakh steppe and wrote a textbook in the mother tongue. He served as inspector of schools of the Torgai region, and Arkalyk Pedagogical University bears his name.', d: ['Opened the first Kazakh school in Torgai in 1864', 'Published the Kazakh Chrestomathy in 1879', 'Founded craft and vocational schools and a school for girls', 'Wrote poems and stories for children ("Kel, balalar, oqylyq!")'] } },
    { id: 'abai', c: 'edu', hat: 'borik', fh: 'must',
      kk: { n: 'Абай Құнанбайұлы', y: '1845–1904', r: 'Ақын, ойшыл, композитор', b: 'Жазба қазақ әдебиетінің негізін қалаушы, ұлы ақын әрі ойшыл. Өлеңдері мен қара сөздерімен ұлттық сананы оятып, орыс және батыс мәдениетінен үйренуге шақырды.', d: ['Өлеңдерімен ұлттық поэзияны жаңа биікке көтерді', '45 қара сөзде ойшылдық көзқарасын жүйелі баяндады', 'Пушкин, Лермонтов, Крылов шығармаларын қазақ тіліне аударды', 'Халық арасында кең тараған әндер шығарды'] },
      ru: { n: 'Абай Кунанбайулы', y: '1845–1904', r: 'Поэт, мыслитель, композитор', b: 'Основоположник казахской письменной литературы, великий поэт и мыслитель. Стихами и «Словами назидания» пробуждал национальное самосознание и призывал учиться у русской и европейской культуры.', d: ['Поднял национальную поэзию на новую высоту', 'В 45 «Словах назидания» изложил свои философские взгляды', 'Переводил на казахский Пушкина, Лермонтова, Крылова', 'Создал песни, ставшие народными'] },
      en: { n: 'Abai Kunanbaiuly', y: '1845–1904', r: 'Poet, thinker, composer', b: 'Founder of written Kazakh literature, a great poet and thinker. Through his poems and Words of Edification he awakened national self-awareness and urged learning from Russian and European culture.', d: ['Raised national poetry to new heights', 'Set out his philosophy in 45 Words of Edification', 'Translated Pushkin, Lermontov and Krylov into Kazakh', 'Composed songs loved by the people'] } },
    /* ---- Алаш арыстары ---- */
    { id: 'alikhan', c: 'alash', hat: 'hair', fh: 'must', glasses: true,
      kk: { n: 'Әлихан Бөкейхан', y: '1866–1937', r: 'Алаш партиясы мен Алашорда үкіметінің жетекшісі', b: 'Мемлекет қайраткері, ғалым, публицист. Алаш қозғалысының көшбасшысы, Алашорда үкіметінің басшысы. 1937 жылы қуғын-сүргіннің құрбаны болды.', d: ['1906 жылы I Мемлекеттік Дума депутаты болды', '«Қазақ» газетін шығаруға белсене қатысты', '1917 жылы Алаш партиясын құрып, Алашорда үкіметін басқарды', 'Қазақ жері, тілі және білімі үшін күресті'] },
      ru: { n: 'Алихан Букейхан', y: '1866–1937', r: 'Лидер партии «Алаш» и правительства Алашорды', b: 'Государственный деятель, учёный, публицист. Лидер движения «Алаш», глава правительства Алашорды. Стал жертвой репрессий в 1937 году.', d: ['В 1906 году был депутатом I Государственной думы', 'Активно участвовал в издании газеты «Казах»', 'В 1917 году создал партию «Алаш» и возглавил правительство Алашорды', 'Боролся за казахскую землю, язык и образование'] },
      en: { n: 'Alikhan Bukeikhan', y: '1866–1937', r: 'Leader of the Alash party and the Alash Orda government', b: 'Statesman, scholar and publicist, leader of the Alash movement and head of the Alash Orda government. He became a victim of political repression in 1937.', d: ['Served as a deputy of the First State Duma in 1906', 'Took an active part in publishing the newspaper Qazaq', 'Founded the Alash party in 1917 and headed the Alash Orda government', 'Fought for Kazakh land, language and education'] } },
    { id: 'akhmet', c: 'alash', hat: 'hair', fh: 'must',
      kk: { n: 'Ахмет Байтұрсынұлы', y: '1872–1937', r: 'Ұлт ұстазы, ғалым, ақын', b: 'Торғай өңірінде туған, қазақ тіл білімінің негізін қалаған ғалым, «Қазақ» газетінің редакторы, Алаш қайраткері. Ұлттың рухани ұстазы атанды.', d: ['«Қырық мысал» (1909) жинағын шығарды', '«Маса» (1911) өлеңдер жинағын жариялады', '«Тіл құрал» (1914) — қазақ тілін оқытуға арналған алғашқы оқулықтардың бірі', 'Қазақ жазуын жаңғыртып, төте жазуды енгізді', '«Қазақ» газетін басқарды (1913–1918)'] },
      ru: { n: 'Ахмет Байтурсынулы', y: '1872–1937', r: 'Учитель нации, учёный, поэт', b: 'Родился в Тургайском крае, основоположник казахского языкознания, редактор газеты «Казах», деятель Алаша. Назван духовным учителем нации.', d: ['Издал сборник басен «Қырық мысал» (1909)', 'Выпустил сборник стихов «Маса» (1911)', '«Тіл құрал» (1914) — один из первых учебников казахского языка', 'Реформировал казахскую письменность, ввёл «төте жазу»', 'Руководил газетой «Казах» (1913–1918)'] },
      en: { n: 'Akhmet Baitursynuly', y: '1872–1937', r: 'Teacher of the nation, scholar, poet', b: 'Born in the Torgai region, he founded Kazakh linguistics, edited the newspaper Qazaq and was a leader of Alash. He is called the spiritual teacher of the nation.', d: ['Published the fable collection Qyryq mysal (1909)', 'Published the poetry collection Masa (1911)', 'Til qural (1914) was one of the first textbooks for teaching Kazakh', 'Reformed Kazakh writing and introduced the "tote zhazu" script', 'Edited the newspaper Qazaq (1913–1918)'] } },
    { id: 'mirzhakyp', c: 'alash', hat: 'hair', fh: 'must',
      kk: { n: 'Міржақып Дулатұлы', y: '1885–1935', r: 'Ақын, жазушы, Алаш қайраткері', b: 'Қостанай өңірінде туған. «Оян, қазақ!» жинағының авторы және қазақтың тұңғыш романы «Бақытсыз Жамалдың» жазушысы. 1935 жылы қуғын-сүргін құрбаны болды.', d: ['«Оян, қазақ!» (1909) жинағы ұлтты оянуға шақырды', '«Бақытсыз Жамал» (1910) — тұңғыш қазақ романы', '«Қазақ» газетін шығаруға қатысты', 'Алаш қозғалысының көшбасшыларының бірі болды'] },
      ru: { n: 'Миржакып Дулатулы', y: '1885–1935', r: 'Поэт, писатель, деятель Алаша', b: 'Родился в Костанайском крае. Автор сборника «Оян, қазақ!» и первого казахского романа «Бақытсыз Жамал». Стал жертвой репрессий в 1935 году.', d: ['Сборник «Оян, қазақ!» (1909) призывал народ к пробуждению', '«Бақытсыз Жамал» (1910) — первый казахский роман', 'Участвовал в издании газеты «Казах»', 'Один из лидеров движения «Алаш»'] },
      en: { n: 'Mirzhakyp Dulatuly', y: '1885–1935', r: 'Poet, writer, Alash figure', b: 'Born in the Kostanay region. Author of the collection Oyan, Qazaq! and of the first Kazakh novel, Baqytsyz Zhamal. He fell victim to repression in 1935.', d: ['The collection Oyan, Qazaq! (1909) called the nation to awaken', 'Baqytsyz Zhamal (1910) was the first Kazakh novel', 'Took part in publishing the newspaper Qazaq', 'One of the leaders of the Alash movement'] } },
    { id: 'magzhan', c: 'alash', hat: 'taqiya', fh: 'none',
      kk: { n: 'Мағжан Жұмабаев', y: '1893–1938', r: 'Ақын, ағартушы, Алаш зиялысы', b: 'Қазақ поэзиясына жаңа бағыт әкелген ақын. Лирикасы ұлттық сезім мен табиғат сұлулығын жоғары суреткерлікпен жеткізді. 1938 жылы қуғын-сүргін құрбаны болды.', d: ['1912 жылы «Шолпан» өлеңдер жинағы жарық көрді', '«Батыр Баян» поэмасын жазды', '«Педагогика» оқу құралын жазды', 'Қазақ мектебінің ұлттық негізде құрылуын жақтады'] },
      ru: { n: 'Магжан Жумабаев', y: '1893–1938', r: 'Поэт, просветитель, деятель Алаша', b: 'Поэт, открывший новое направление в казахской поэзии. Его лирика с большим мастерством передала национальное чувство и красоту природы. Стал жертвой репрессий в 1938 году.', d: ['В 1912 году вышел сборник стихов «Шолпан»', 'Написал поэму «Батыр Баян»', 'Автор учебного пособия «Педагогика»', 'Выступал за создание казахской школы на национальной основе'] },
      en: { n: 'Magzhan Zhumabayev', y: '1893–1938', r: 'Poet, educator, Alash intellectual', b: 'A poet who opened a new direction in Kazakh poetry; his lyrics conveyed national feeling and the beauty of nature with great artistry. He fell victim to repression in 1938.', d: ['His poetry collection Sholpan appeared in 1912', 'Wrote the poem Batyr Bayan', 'Authored the manual Pedagogy', 'Advocated building the Kazakh school on a national foundation'] } },
    { id: 'zhusipbek', c: 'alash', hat: 'hair', fh: 'must',
      kk: { n: 'Жүсіпбек Аймауытов', y: '1889–1931', r: 'Жазушы, драматург, педагог', b: 'Алаш қайраткері, қазақ прозасы мен драматургиясының негізін қалаушылардың бірі, педагог-психолог.', d: ['«Ақбілек» романы — алғашқы психологиялық романдардың бірі', '«Қартқожа» романын жазды', 'Психология мен педагогика бойынша еңбектер қалдырды', '1931 жылы қуғын-сүргін құрбаны болды'] },
      ru: { n: 'Жусипбек Аймауытов', y: '1889–1931', r: 'Писатель, драматург, педагог', b: 'Деятель Алаша, один из основоположников казахской прозы и драматургии, педагог и психолог.', d: ['Роман «Ақбілек» — один из первых психологических романов', 'Написал роман «Қартқожа»', 'Оставил труды по психологии и педагогике', 'Стал жертвой репрессий в 1931 году'] },
      en: { n: 'Zhusipbek Aimautov', y: '1889–1931', r: 'Writer, playwright, educator', b: 'An Alash figure, one of the founders of Kazakh prose and drama, and an educator and psychologist.', d: ['His novel Akbilek is among the first psychological novels', 'Wrote the novel Qartqozha', 'Left works on psychology and pedagogy', 'Fell victim to repression in 1931'] } },
    /* ---- Хандар ---- */
    { id: 'kerey', c: 'khan', hat: 'kalpak', fh: 'beard',
      kk: { n: 'Керей және Жәнібек', y: 'XV ғасыр', r: 'Қазақ хандығының негізін салушылар', b: 'Әбілқайыр хан билігінен бөлініп, Жетісу өңіріне көшкен сұлтандар. Қазақ хандығын құрып, тайпаларды ортақ мемлекетке біріктірді. Тарихи дәстүр бойынша хандық 1465 жылы құрылды.', d: ['Қазақ хандығының негізін қалады (дәстүрлі мерзімі — 1465 жыл)', 'Қазақ атымен біріккен тайпаларды ортақ мемлекетке жинады', 'Керей — тұңғыш хан, Жәнібек — екінші хан (шамамен 1473–1480)'] },
      ru: { n: 'Кирей и Жанибек', y: 'XV век', r: 'Основатели Казахского ханства', b: 'Султаны, отделившиеся от власти Абулхаир-хана и ушедшие в Жетысу. Основали Казахское ханство и объединили племена в общее государство. По традиции ханство возникло в 1465 году.', d: ['Заложили основу Казахского ханства (традиционная дата — 1465 год)', 'Объединили племена под именем «казах» в одном государстве', 'Кирей — первый хан, Жанибек — второй (ок. 1473–1480)'] },
      en: { n: 'Kerey and Janibek', y: '15th century', r: 'Founders of the Kazakh Khanate', b: 'Sultans who broke away from the rule of Abu\u2019l-Khayr Khan and moved to the Zhetysu region. They founded the Kazakh Khanate and united the tribes into one state. By tradition the khanate arose in 1465.', d: ['Founded the Kazakh Khanate (traditional date: 1465)', 'Gathered the tribes known as Kazakhs into one state', 'Kerey was the first khan and Janibek the second (c. 1473–1480)'] } },
    { id: 'qasym', c: 'khan', hat: 'kalpak', fh: 'beard',
      kk: { n: 'Қасым хан', y: 'билік жылдары: 1511–1521', r: 'Қазақ хандығының билеушісі', b: 'Қазақ хандығының беделін нығайтқан, көрнекті мемлекеттік қайраткер. Хандық заңдарының жүйеленуімен танылды.', d: ['1511–1521 жылдары Қазақ хандығын басқарды', '«Қасым ханның қасқа жолы» заңдар жинағымен танылды', 'Хандықтың ықпалы мен аумағын нығайтты'] },
      ru: { n: 'Касым-хан', y: 'годы правления: 1511–1521', r: 'Правитель Казахского ханства', b: 'Видный государственный деятель, укрепивший авторитет Казахского ханства. Известен упорядочением ханского законодательства.', d: ['Правил Казахским ханством в 1511–1521 годах', 'Известен сводом законов «Қасқа жол» («Светлый путь» Касым-хана)', 'Укрепил влияние и территорию ханства'] },
      en: { n: 'Qasym Khan', y: 'reign: 1511–1521', r: 'Ruler of the Kazakh Khanate', b: 'A prominent statesman who strengthened the standing of the Kazakh Khanate and is known for ordering its legal norms.', d: ['Ruled the Kazakh Khanate in 1511–1521', 'Known for the Qasqa Zhol code of laws', 'Strengthened the khanate\u2019s influence and territory'] } },
    { id: 'tauke', c: 'khan', hat: 'kalpak', fh: 'beard',
      kk: { n: 'Тәуке хан (Әз-Тәуке)', y: 'билік жылдары: 1680–1718', r: 'Қазақ ханы, «Жеті жарғының» иесі', b: 'Қазақ хандығының дәуірлеген кезеңінде ел басқарған хан. Үш жүзге үш би тағайындап, «Жеті жарғы» заңдар жинағын қабылдау арқылы билік жүйесін реттеді.', d: ['«Жеті жарғы» заңдар жинағын қабылдады', 'Үш жүзді үш биге билетіп, билер кеңесін құрды', 'Жоңғар қаупіне қарсы елдің бірлігін сақтауға тырысты', 'Халық жадында «Әз-Тәуке» атанды'] },
      ru: { n: 'Хан Тауке (Аз-Тауке)', y: 'годы правления: 1680–1718', r: 'Казахский хан, автор «Жеті жарғы»', b: 'Хан, правивший в период расцвета Казахского ханства. Назначил биев по трём жузам и упорядочил управление, приняв свод законов «Жеті жарғы».', d: ['Принял свод законов «Жеті жарғы»', 'Поручил управление жузами трём бием и создал совет биев', 'Стремился сохранить единство народа перед джунгарской угрозой', 'В народной памяти остался как «Аз-Тауке»'] },
      en: { n: 'Khan Tauke (Az-Tauke)', y: 'reign: 1680–1718', r: 'Kazakh khan, author of the Zhety Zhargy', b: 'A khan who ruled during the Kazakh Khanate\u2019s heyday. He appointed biys for the three zhuzes and put governance in order by adopting the Zhety Zhargy law code.', d: ['Adopted the Zhety Zhargy law code', 'Entrusted the three zhuzes to three biys and set up the council of biys', 'Worked to keep the people united against the Dzungar threat', 'Remembered in popular memory as Az-Tauke'] } },
    { id: 'abylai', c: 'khan', hat: 'kalpak', fh: 'beard',
      kk: { n: 'Абылай хан', y: '1711–1781', r: 'Үш жүздің ханы', b: 'Жоңғар басқыншылығына қарсы күресте даңқы шыққан қолбасшы, дипломат әрі Үш жүздің ханы. Қазақ мемлекеттігін нығайтуға ықпал етті.', d: ['1771 жылы Үш жүздің ханы болып жарияланды', 'Жоңғарларға қарсы күресте қазақ жасақтарының басында болды', 'Дипломатиялық қарым-қатынас арқылы көрші елдермен байланысты реттеді', 'Қабанбай, Бөгенбай секілді батырлармен бірге ел қорғады'] },
      ru: { n: 'Хан Абылай', y: '1711–1781', r: 'Хан трёх жузов', b: 'Полководец, дипломат, прославившийся в борьбе с джунгарским нашествием, хан трёх жузов. Способствовал укреплению казахской государственности.', d: ['В 1771 году провозглашён ханом трёх жузов', 'Возглавлял казахские ополчения в борьбе с джунгарами', 'Выстраивал отношения с соседними государствами дипломатическим путём', 'Вместе с батырами Кабанбаем и Богенбаем защищал страну'] },
      en: { n: 'Abylai Khan', y: '1711–1781', r: 'Khan of the three zhuzes', b: 'A commander and diplomat who won fame in the struggle against the Dzungar invasion and became khan of the three zhuzes. He helped strengthen Kazakh statehood.', d: ['Proclaimed khan of the three zhuzes in 1771', 'Led Kazakh forces in the struggle against the Dzungars', 'Managed relations with neighbouring states through diplomacy', 'Defended the country together with batyrs such as Kabanbai and Bogenbai'] } },
    { id: 'kenesary', c: 'khan', hat: 'kalpak', fh: 'must',
      kk: { n: 'Кенесары хан', y: '1802–1847', r: 'Ұлт-азаттық көтеріліс көсемі', b: 'Абылай ханның немересі, соңғы қазақ хандарының бірі. Қазақ жерін отарлаудан қорғау үшін ұзақ жылғы ұлт-азаттық көтерілісті басқарды.', d: ['1837–1847 жылдары ұлт-азаттық көтеріліске жетекшілік етті', '1841 жылы хан болып сайланды', 'Қазақ жерін отарлауға, бекіністер салуға қарсы күресті', 'Мемлекеттік басқару жүйесін құруға тырысты'] },
      ru: { n: 'Кенесары хан', y: '1802–1847', r: 'Предводитель национально-освободительного восстания', b: 'Внук хана Абылая, один из последних казахских ханов. Возглавил многолетнее национально-освободительное восстание в защиту казахских земель от колонизации.', d: ['Руководил национально-освободительным восстанием 1837–1847 годов', 'В 1841 году избран ханом', 'Боролся против колонизации земель и строительства укреплений', 'Пытался создать систему государственного управления'] },
      en: { n: 'Kenesary Khan', y: '1802–1847', r: 'Leader of the national liberation uprising', b: 'A grandson of Abylai Khan and one of the last Kazakh khans. He led a long national liberation uprising to defend Kazakh lands from colonisation.', d: ['Led the national liberation uprising of 1837–1847', 'Elected khan in 1841', 'Fought against the colonisation of Kazakh lands and the building of forts', 'Tried to build a system of state administration'] } },
    /* ---- Батырлар ---- */
    { id: 'zhanibek', c: 'batyr', hat: 'helmet', fh: 'beard',
      kk: { n: 'Жәнібек Тархан (Шақшақ Жәнібек)', y: '1693–1752', r: 'Батыр, шешен, Торғай өңірінің қолбасшысы', b: 'Қостанай өңірінде туған, Абылай заманының ірі батырларының бірі. Шоқан Уәлиханов оны көп тыңдап, аз сөйлейтін, әділ де шешен адам деп сипаттаған. Жәнібек деген үш тұлғаны шатастырмаңыз: Әз-Жәнібек хан (XV ғ.), Шақшақ Жәнібек Тархан және Ер Жәнібек (Бердәулетұлы).', d: ['Жоңғар басқыншыларына қарсы қазақ жасақтарын бастап, саны басым жауға тойтарыс берді', '«Тархан» атағына ие болған қолбасшы', 'Ерлігі «Шақшақ Жәнібек батыр» жырында жырланған', 'Торғай даласы — оның туған өңірі'] },
      ru: { n: 'Жанибек Тархан (Шакшак Жанибек)', y: '1693–1752', r: 'Батыр, оратор, полководец Тургайского края', b: 'Родился в Костанайском крае, один из крупных батыров эпохи Абылая. Чокан Валиханов описывал его как человека справедливого и красноречивого, который больше слушал, чем говорил. Не путайте трёх Жанибеков: хан Аз-Жанибек (XV в.), Шакшак Жанибек Тархан и Ер Жанибек (Бердаулетулы).', d: ['Возглавлял казахские отряды против джунгар и отражал численно превосходящего врага', 'Полководец, удостоенный звания «тархан»', 'Подвиги воспеты в жыре «Шақшақ Жәнібек батыр»', 'Тургайская степь — его родной край'] },
      en: { n: 'Janibek Tarkhan (Shakshak Janibek)', y: '1693–1752', r: 'Batyr, orator, commander of the Torgai region', b: 'Born in the Kostanay region, one of the great batyrs of Abylai\u2019s era. Shokan Walikhanov described him as a just and eloquent man who listened more than he spoke. Do not confuse three Janibeks: Khan Az-Janibek (15th c.), Shakshak Janibek Tarkhan and Er Janibek (Berdauletuly).', d: ['Led Kazakh detachments against the Dzungars and repelled a numerically superior enemy', 'A commander who held the title of tarkhan', 'His exploits are sung in the zhyr "Shakshak Janibek batyr"', 'The Torgai steppe is his native land'] } },
    { id: 'qabanbai', c: 'batyr', hat: 'helmet', fh: 'beard',
      kk: { n: 'Қабанбай батыр', y: 'шамамен 1692–1769', r: 'Қолбасшы, Абылай жасағының сардары', b: 'Жоңғар басқыншылығына қарсы күрестің ірі қолбасшыларының бірі. Халық оны ерлігі үшін «Ер Қабанбай» деп құрметтеді.', d: ['Жоңғарларға қарсы шайқастарда қазақ жасақтарын басқарды', 'Аңырақай шайқасына (1729) қатысты', 'Абылай хан жасағындағы ең беделді батырлардың бірі болды'] },
      ru: { n: 'Кабанбай батыр', y: 'ок. 1692–1769', r: 'Полководец, сардар войска Абылая', b: 'Один из крупнейших полководцев в борьбе против джунгарского нашествия. Народ чтил его как «Ер Кабанбая» за отвагу.', d: ['Командовал казахскими отрядами в сражениях с джунгарами', 'Участвовал в Аныракайской битве (1729)', 'Один из самых авторитетных батыров в войске Абылая'] },
      en: { n: 'Kabanbai Batyr', y: 'c. 1692–1769', r: 'Commander, sardar of Abylai\u2019s army', b: 'One of the major commanders in the struggle against the Dzungar invasion. The people honoured him as "Er Kabanbai" for his courage.', d: ['Commanded Kazakh forces in battles against the Dzungars', 'Took part in the Battle of Anyrakai (1729)', 'One of the most respected batyrs in Abylai\u2019s army'] } },
    { id: 'bogenbai', c: 'batyr', hat: 'helmet', fh: 'must',
      kk: { n: 'Бөгенбай батыр', y: 'XVIII ғасыр', r: 'Қанжығалы Бөгенбай, қолбасшы', b: 'Абылай хан жасақтарының беделді қолбасшыларының бірі, жоңғар басқыншыларына қарсы шайқастарға қатысқан батыр. Абылайдың жақын серігі саналады.', d: ['Жоңғар басқыншыларына қарсы шайқастарға қатысты', 'Абылай хан жасағындағы көрнекті қолбасшы болды', 'Ерлігі халық жырлары мен аңыздарында сақталған'] },
      ru: { n: 'Богенбай батыр', y: 'XVIII век', r: 'Канжыгалы Богенбай, полководец', b: 'Авторитетный военачальник войска хана Абылая, участник сражений против джунгарских захватчиков. Считается ближайшим соратником Абылая.', d: ['Участвовал в сражениях против джунгарских захватчиков', 'Выдающийся полководец в войске Абылая', 'Его подвиги сохранились в народных жырах и преданиях'] },
      en: { n: 'Bogenbai Batyr', y: '18th century', r: 'Kanzhygaly Bogenbai, commander', b: 'A respected commander in Khan Abylai\u2019s army who fought in the battles against the Dzungar invaders. He is regarded as one of Abylai\u2019s closest companions.', d: ['Fought in battles against the Dzungar invaders', 'An outstanding commander in Abylai\u2019s army', 'His exploits survive in folk epics and legends'] } },
    { id: 'syrym', c: 'batyr', hat: 'helmet', fh: 'beard',
      kk: { n: 'Сырым Датұлы', y: '1742–1802', r: 'Батыр, би, көтеріліс жетекшісі', b: 'Кіші жүздегі ұлт-азаттық көтерілістің басшысы, батыр әрі шешен би. Жер мен ел тағдыры үшін күрескен тұлға.', d: ['1783–1797 жылдардағы Кіші жүз көтерілісін басқарды', 'Батыр әрі шешен би ретінде танылды', 'Жер мен ел тағдыры үшін күресті'] },
      ru: { n: 'Сырым Датулы', y: '1742–1802', r: 'Батыр, бий, предводитель восстания', b: 'Предводитель национально-освободительного восстания в Младшем жузе, батыр и красноречивый бий, боровшийся за землю и судьбу народа.', d: ['Возглавлял восстание в Младшем жузе в 1783–1797 годах', 'Известен как батыр и оратор-бий', 'Боролся за землю и судьбу народа'] },
      en: { n: 'Syrym Datuly', y: '1742–1802', r: 'Batyr, biy, uprising leader', b: 'Leader of the national liberation uprising in the Junior Zhuz, a batyr and eloquent biy who fought for his land and the fate of his people.', d: ['Led the Junior Zhuz uprising of 1783–1797', 'Known as both batyr and orator-biy', 'Fought for the land and the fate of the people'] } },
    { id: 'amangeldy', c: 'batyr', hat: 'taqiya', fh: 'must',
      kk: { n: 'Амангелді Иманов', y: '1873–1919', r: '1916 жылғы Торғай көтерілісінің жетекшісі', b: 'Торғай өңірінде 1916 жылғы ұлт-азаттық көтерілістің басшысы. Көтерілісшілерді біріктіріп, Торғай даласындағы күрестің жетекшісі болды.', d: ['1916 жылғы көтерілістің Торғай өңіріндегі басшысы', 'Көтерілісшілерді біріктіріп, ұйымдастырды', 'Торғай жері — оның күрес өңірі', '1919 жылы қайтыс болды'] },
      ru: { n: 'Амангельды Иманов', y: '1873–1919', r: 'Предводитель Тургайского восстания 1916 года', b: 'Руководитель национально-освободительного восстания 1916 года в Тургайском крае. Объединил повстанцев и возглавил борьбу в тургайской степи.', d: ['Предводитель восстания 1916 года в Тургайском крае', 'Объединил и организовал повстанцев', 'Тургайская земля — край его борьбы', 'Умер в 1919 году'] },
      en: { n: 'Amangeldy Imanov', y: '1873–1919', r: 'Leader of the 1916 Torgai uprising', b: 'Leader of the 1916 national liberation uprising in the Torgai region. He united the insurgents and led the struggle on the Torgai steppe.', d: ['Leader of the 1916 uprising in the Torgai region', 'United and organised the insurgents', 'The Torgai land was the arena of his struggle', 'Died in 1919'] } }
  ];

  /* ---- per-figure looks: every face is built from its own parameters, so the people are told apart by face shape,
     hair, beard, moustache, brows, age lines, headwear and clothing. These are stylised illustrations, not likenesses. ---- */
  const LOOK = {
    tole:      { face: [37, 46], jaw: [.7, .5],  hc: '#E9E7E1', beard: 'long',   stache: 'walrus',  brow: [4.6, .6],  age: 3, nose: 1.15, cloth: 'chapan', hat: 'borik',  cl: '#6B4A2E', skin: '#E3BE94' },
    qazybek:   { face: [41, 47], jaw: [.88, .72], hc: '#D9D5CC', beard: 'full',   stache: 'chevron', brow: [5.2, 0],   age: 3, nose: 1.0,  cloth: 'chapan', hat: 'tymak',  cl: '#5E5A3A', skin: '#E0B98E' },
    aiteke:    { face: [34, 49], jaw: [.48, .28], hc: '#E2DFD8', beard: 'goatee', stache: 'handle',  brow: [3.4, 1.4], age: 3, nose: 1.25, cloth: 'chapan', hat: 'borik',  cl: '#4D5F6E', skin: '#E6C39B' },
    shokan:    { face: [34, 45], jaw: [.55, .35], hc: '#3A2A20', hs: 'part',  beard: 'none', stache: 'thin',    brow: [3, 1],     age: 0, nose: .95,  cloth: 'uniform', cl: '#2F4A3A', skin: '#EBCBA5', eyes: 'big' },
    ybyrai:    { face: [39, 46], jaw: [.82, .58], hc: '#41362E', hs: 'crop',  beard: 'none', stache: 'chevron', brow: [3.6, 0],   age: 1, nose: 1.0,  cloth: 'frock',  cl: '#2F3744', skin: '#E4C097' },
    abai:      { face: [37, 47], jaw: [.7, .5],  hc: '#CFCAC0', beard: 'short',  stache: 'walrus',  brow: [4, .4],    age: 2, nose: 1.1,  cloth: 'chapan', hat: 'tymak',  cl: '#5A3E2A', skin: '#E3BD92' },
    alikhan:   { face: [34, 46], jaw: [.5, .3],  hc: '#3B3029', hs: 'slick', beard: 'goatee', stache: 'chevron', brow: [3, 0],  age: 1, nose: 1.0,  cloth: 'suit',   cl: '#2B2F3A', glasses: 'pince', skin: '#EACAA3' },
    akhmet:    { face: [40, 46], jaw: [.9, .78], hc: '#3B3029', hs: 'crop',  beard: 'none', stache: 'handle',  brow: [4.6, 1],   age: 1, nose: 1.1,  cloth: 'suit',   cl: '#3A3A44', skin: '#E4C097' },
    mirzhakyp: { face: [35, 47], jaw: [.6, .4],  hc: '#2B2520', hs: 'part',  beard: 'none', stache: 'thin',    brow: [3, -.6],   age: 0, nose: 1.0,  cloth: 'suit',   cl: '#34343E', skin: '#E8C79F' },
    magzhan:   { face: [34, 44], jaw: [.55, .35], hc: '#2B2520', beard: 'none',  stache: 'none',    brow: [2.8, -1],  age: 0, nose: .9,   cloth: 'chapan', hat: 'taqiya', cl: '#8C3B2C', skin: '#EBCBA5', eyes: 'big' },
    zhusipbek: { face: [41, 45], jaw: [.86, .66], hc: '#2B2520', hs: 'slick', beard: 'none', stache: 'chevron', brow: [4, .2],   age: 1, nose: 1.05, cloth: 'suit',   cl: '#2F3A4A', skin: '#E2BC91' },
    kerey:     { face: [38, 46], jaw: [.7, .5],  hc: '#8E857A', beard: 'full',   stache: 'chevron', brow: [4, .6],    age: 2, nose: 1.05, cloth: 'fur',    hat: 'kalpak', cl: '#5B3A78', plume: '#C23B3B' },
    qasym:     { face: [40, 47], jaw: [.8, .6],  hc: '#6A6055', beard: 'full',   stache: 'walrus',  brow: [5, 1.4],   age: 2, nose: 1.15, cloth: 'fur',    hat: 'kalpak', cl: '#7A2E3B', plume: '#D9B26F' },
    tauke:     { face: [36, 48], jaw: [.62, .42], hc: '#E4E1DA', beard: 'long',  stache: 'handle',  brow: [3.6, .2],  age: 3, nose: 1.1,  cloth: 'fur',    hat: 'kalpak', cl: '#3E5C4A', plume: '#4FB3AA' },
    abylai:    { face: [39, 46], jaw: [.8, .62], hc: '#2F2A25', beard: 'goatee', stache: 'walrus',  brow: [5.4, 2.4], age: 1, nose: 1.2,  cloth: 'fur',    hat: 'kalpak', cl: '#2F2A4F', plume: '#C23B3B' },
    kenesary:  { face: [36, 45], jaw: [.6, .4],  hc: '#2B2520', beard: 'none',   stache: 'handle',  brow: [4.2, 1.8], age: 1, nose: 1.0,  cloth: 'fur',    hat: 'kalpak', cl: '#7A5A1E', plume: '#F2A99A' },
    zhanibek:  { face: [37, 47], jaw: [.7, .5],  hc: '#BDB8AE', beard: 'full',   stache: 'chevron', brow: [4.6, 1.2], age: 3, nose: 1.15, cloth: 'armor',  hat: 'helmet', cl: '#475A63', plume: '#B9503A' },
    qabanbai:  { face: [41, 46], jaw: [.9, .75], hc: '#4A413A', beard: 'full',   stache: 'walrus',  brow: [5.4, 2.2], age: 2, nose: 1.2,  cloth: 'armor',  hat: 'helmet', cl: '#4A4F5A', nasal: true, plume: '#C98B5E' },
    bogenbai:  { face: [42, 45], jaw: [.9, .8],  hc: '#2B2520', beard: 'none',   stache: 'handle',  brow: [5, 1.6],   age: 1, nose: 1.1,  cloth: 'armor',  hat: 'helmet', cl: '#5A4A3A', plume: '#3A7A5A' },
    syrym:     { face: [36, 46], jaw: [.62, .42], hc: '#3A332D', beard: 'short', stache: 'chevron', brow: [4.4, 1.8], age: 2, nose: 1.05, cloth: 'armor',  hat: 'helmet', cl: '#3E4F5A', nasal: true, plume: '#D9B26F' },
    amangeldy: { face: [38, 46], jaw: [.72, .52], hc: '#2B2520', beard: 'none',  stache: 'handle',  brow: [4, 1],     age: 1, nose: 1.05, cloth: 'chapan', hat: 'taqiya', cl: '#3E5C4A', skin: '#E3BD92' }
  };

  function rgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }

  function clothes(L, c) {
    const [robe, acc] = c, cl = L.cl || robe;
    const body = 'M14 240C20 190 56 174 100 174C144 174 180 190 186 240Z';
    let b = '', top = '';
    if (L.cloth === 'armor') {
      b += '<path d="M58 132C50 162 62 180 80 188L100 194L120 188C138 180 150 162 142 132C130 152 70 152 58 132Z" fill="#8C979C" stroke="#5E6B71" stroke-width="2"/>';
      for (let i = 0; i < 4; i++) b += '<path d="M' + (66 + i * 2) + ' ' + (146 + i * 10) + 'Q100 ' + (156 + i * 10) + ' ' + (134 - i * 2) + ' ' + (146 + i * 10) + '" fill="none" stroke="#5E6B71" stroke-width="1.3" opacity=".7"/>';
      b += '<path d="' + body + '" fill="' + cl + '"/>';
      b += '<path d="M40 214C40 196 66 188 100 188C134 188 160 196 160 214L160 240L40 240Z" fill="#AEB8BD" stroke="#5E6B71" stroke-width="2.5"/>';
      for (let r = 0; r < 3; r++) for (let k = 0; k < 6; k++) b += '<path d="M' + (50 + k * 20 + (r % 2) * 10) + ' ' + (206 + r * 11) + 'a9 7 0 0 0 18 0" fill="none" stroke="#6C7A81" stroke-width="1.5"/>';
      b += '<circle cx="34" cy="196" r="17" fill="#9BA7AD" stroke="' + acc + '" stroke-width="3"/><circle cx="166" cy="196" r="17" fill="#9BA7AD" stroke="' + acc + '" stroke-width="3"/>';
      top += '<path d="M84 176L100 196L116 176" fill="none" stroke="' + acc + '" stroke-width="4" stroke-linecap="round"/>';
    } else if (L.cloth === 'uniform') {
      b += '<path d="' + body + '" fill="' + cl + '"/><path d="M30 206L60 184L72 191L42 216Z" fill="#D9B26F"/><path d="M170 206L140 184L128 191L158 216Z" fill="#D9B26F"/>';
      b += '<path d="M34 204L58 188M40 210L62 194" stroke="#9C7B33" stroke-width="1.5"/><path d="M166 204L142 188M160 210L138 194" stroke="#9C7B33" stroke-width="1.5"/>';
      b += '<path d="M100 190V240" stroke="#14231B" stroke-width="2"/><circle cx="92" cy="206" r="2.8" fill="#D9B26F"/><circle cx="92" cy="220" r="2.8" fill="#D9B26F"/><circle cx="108" cy="206" r="2.8" fill="#D9B26F"/><circle cx="108" cy="220" r="2.8" fill="#D9B26F"/>';
      top += '<path d="M78 160V180L100 192L122 180V160Z" fill="' + cl + '" stroke="#D9B26F" stroke-width="3"/><path d="M82 166H118M82 172H118" stroke="#D9B26F" stroke-width="1.6"/>';
    } else if (L.cloth === 'suit') {
      b += '<path d="' + body + '" fill="' + cl + '"/><path d="M84 176L100 232L116 176Z" fill="#F4F1EA"/>';
      b += '<path d="M60 196L84 176L100 232L66 240Z" fill="rgba(0,0,0,.18)"/><path d="M140 196L116 176L100 232L134 240Z" fill="rgba(0,0,0,.18)"/>';
      top += '<path d="M94 180L106 180L110 190L100 232L90 190Z" fill="' + acc + '"/><path d="M92 180L100 188L108 180L106 176H94Z" fill="#fff" opacity=".9"/>';
    } else if (L.cloth === 'frock') {
      b += '<path d="' + body + '" fill="' + cl + '"/><path d="M80 176L100 234L120 176Z" fill="#E9E5DC"/><path d="M62 192L82 176L96 236L62 240Z" fill="rgba(0,0,0,.2)"/><path d="M138 192L118 176L104 236L138 240Z" fill="rgba(0,0,0,.2)"/>';
      b += '<circle cx="96" cy="212" r="2.2" fill="#D9B26F"/><circle cx="96" cy="224" r="2.2" fill="#D9B26F"/>';
      top += '<path d="M82 160V178L100 186L118 178V160Z" fill="#fff" stroke="#CFC9BC" stroke-width="1.5"/><path d="M92 180L100 192L108 180Z" fill="#14181E"/>';
    } else if (L.cloth === 'fur') {
      b += '<path d="' + body + '" fill="' + cl + '"/><path d="M20 214L60 200M180 214L140 200" stroke="' + acc + '" stroke-width="3" opacity=".8"/>';
      b += '<path d="M62 212l8-8 8 8-8 8zM122 212l8-8 8 8-8 8z" fill="' + acc + '" opacity=".85"/><path d="M70 232H130" stroke="' + acc + '" stroke-width="5" stroke-linecap="round"/>';
      top += '<path d="M60 178C68 166 82 160 100 160C118 160 132 166 140 178C136 196 122 206 100 206C78 206 64 196 60 178Z" fill="#F4EEE2" stroke="' + acc + '" stroke-width="2"/>';
      for (let i = 0; i < 9; i++) top += '<path d="M' + (66 + i * 8.5) + ' ' + (186 + Math.abs(i - 4) * 2.4) + 'l3 7" stroke="#CDBFA2" stroke-width="2" stroke-linecap="round"/>';
    } else {
      b += '<path d="' + body + '" fill="' + cl + '"/><path d="M30 212l8-8 8 8-8 8zM154 212l8-8 8 8-8 8z" fill="' + acc + '" opacity=".9"/><path d="M22 236C60 222 140 222 178 236" fill="none" stroke="' + acc + '" stroke-width="4" opacity=".7"/>';
      top += '<path d="M74 178C84 206 116 206 126 178" fill="none" stroke="' + acc + '" stroke-width="6" stroke-linecap="round"/><path d="M92 196L100 232L108 196Z" fill="' + acc + '" opacity=".85"/>';
    }
    return [b, top];
  }

  function portrait(f, c) {
    const L = Object.assign({ face: [38, 46], jaw: [.7, .5], hc: '#2B2520', beard: 'none', stache: 'none', brow: [3.4, .6], age: 0, nose: 1, cloth: 'chapan', hat: f.hat, skin: '#E6C39B' }, LOOK[f.id] || {}, f.look || {});
    const [robe, acc, pale] = c, ink = '#2B2520', skin = L.skin, w = L.face[0], h = L.face[1], j = L.jaw[0], k = L.jaw[1], hc = L.hc;
    const cx = 100, cy = 112, sk2 = 'rgba(120,70,40,.28)';
    const cb = clothes(L, c);
    let s = '<svg class="fg-svg" viewBox="0 0 200 240" role="img" aria-hidden="true">';
    s += '<circle class="fg-bg" cx="100" cy="116" r="96" fill="' + pale + '"/>';
    s += '<circle class="fg-ring" cx="100" cy="116" r="96" fill="none" stroke="' + acc + '" stroke-width="3" stroke-dasharray="6 7" pathLength="100"/>';
    s += '<g class="fg-body">' + cb[0] + '<rect x="89" y="146" width="22" height="34" rx="7" fill="#D2AC82"/><path d="M89 168Q100 176 111 168V180H89Z" fill="rgba(90,50,30,.18)"/>' + cb[1] + '</g>';
    s += '<g class="fg-head">';
    s += '<ellipse cx="' + (cx - w - 2) + '" cy="116" rx="6" ry="11" fill="#D9B48A"/><ellipse cx="' + (cx + w + 2) + '" cy="116" rx="6" ry="11" fill="#D9B48A"/>';
    s += '<path d="M' + (cx - w) + ' ' + cy + 'C' + (cx - w) + ' ' + (cy - h * .78) + ' ' + (cx - w * .56) + ' ' + (cy - h) + ' ' + cx + ' ' + (cy - h) + 'C' + (cx + w * .56) + ' ' + (cy - h) + ' ' + (cx + w) + ' ' + (cy - h * .78) + ' ' + (cx + w) + ' ' + cy +
      'C' + (cx + w) + ' ' + (cy + h * j) + ' ' + (cx + w * k) + ' ' + (cy + h) + ' ' + cx + ' ' + (cy + h) + 'C' + (cx - w * k) + ' ' + (cy + h) + ' ' + (cx - w) + ' ' + (cy + h * j) + ' ' + (cx - w) + ' ' + cy + 'Z" fill="' + skin + '"/>';
    s += '<ellipse cx="' + (cx - w * .55) + '" cy="124" rx="7" ry="4.5" fill="#E58E7A" opacity=".22"/><ellipse cx="' + (cx + w * .55) + '" cy="124" rx="7" ry="4.5" fill="#E58E7A" opacity=".22"/>';
    /* hair under open headwear */
    if (L.hat === 'hair' || !L.hat) {
      const hs = L.hs || 'crop';
      if (hs === 'part') s += '<path d="M62 108C58 68 82 54 100 54C122 54 142 68 138 108C132 92 124 84 114 82C108 76 90 78 80 86C72 92 66 98 62 108Z" fill="' + hc + '"/><path d="M90 58C98 66 110 70 122 72" fill="none" stroke="rgba(255,255,255,.25)" stroke-width="2"/>';
      else if (hs === 'slick') s += '<path d="M62 104C60 70 82 56 100 56C120 56 140 70 138 104C132 90 124 80 100 78C78 80 68 90 62 104Z" fill="' + hc + '"/><path d="M76 66Q100 54 126 68M72 76Q100 62 130 78" fill="none" stroke="rgba(255,255,255,.22)" stroke-width="2"/>';
      else s += '<path d="M60 104C56 66 80 52 100 52C122 52 144 66 140 104C136 88 126 74 100 74C76 74 66 88 60 104Z" fill="' + hc + '"/>';
    }
    /* age lines */
    if (L.age >= 1) s += '<path d="M82 85Q100 80 118 85" fill="none" stroke="' + sk2 + '" stroke-width="1.8" stroke-linecap="round"/>';
    if (L.age >= 2) s += '<path d="M84 91Q100 87 116 91M72 106l-5-2M72 110l-5 1M128 106l5-2M128 110l5 1M88 123Q84 131 86 139M112 123Q116 131 114 139" fill="none" stroke="' + sk2 + '" stroke-width="1.7" stroke-linecap="round"/>';
    if (L.age >= 3) s += '<path d="M80 116Q86 120 92 117M108 117Q114 120 120 116" fill="none" stroke="' + sk2 + '" stroke-width="1.6" stroke-linecap="round"/>';
    /* eyes + brows */
    const big = L.eyes === 'big', er = big ? 3.9 : 3.3, ey = big ? 4.2 : 3;
    s += '<ellipse class="fg-eye" cx="86" cy="108" rx="' + er + '" ry="' + ey + '" fill="' + ink + '"/><ellipse class="fg-eye" cx="114" cy="108" rx="' + er + '" ry="' + ey + '" fill="' + ink + '"/>';
    s += '<circle cx="87.4" cy="106.8" r="1.1" fill="#fff"/><circle cx="115.4" cy="106.8" r="1.1" fill="#fff"/>';
    s += '<path d="M79 107Q86 101.5 93 107M107 107Q114 101.5 121 107" fill="none" stroke="' + ink + '" stroke-width="1.8" stroke-linecap="round"/>';
    const bt = L.brow[0] * .62, tl = L.brow[1];
    s += '<path d="M75 ' + (99 - tl) + 'Q86 ' + (94.5 - tl * .3) + ' 97 ' + (99 + tl * .6) + 'M103 ' + (99 + tl * .6) + 'Q114 ' + (94.5 - tl * .3) + ' 125 ' + (99 - tl) + '" fill="none" stroke="' + (L.age >= 3 ? '#8E887E' : hc) + '" stroke-width="' + bt.toFixed(1) + '" stroke-linecap="round"/>';
    if (L.glasses === 'round') s += '<circle cx="86" cy="108" r="10" fill="none" stroke="' + ink + '" stroke-width="2"/><circle cx="114" cy="108" r="10" fill="none" stroke="' + ink + '" stroke-width="2"/><path d="M96 108H104" stroke="' + ink + '" stroke-width="2"/>';
    if (L.glasses === 'pince') s += '<ellipse cx="86" cy="108" rx="9" ry="7.4" fill="rgba(200,230,240,.25)" stroke="#2B2520" stroke-width="1.8"/><ellipse cx="114" cy="108" rx="9" ry="7.4" fill="rgba(200,230,240,.25)" stroke="#2B2520" stroke-width="1.8"/><path d="M95 106Q100 103 105 106" fill="none" stroke="#2B2520" stroke-width="1.8"/><path d="M123 112Q146 130 152 168" fill="none" stroke="#2B2520" stroke-width="1" opacity=".7"/>';
    /* nose */
    const n = L.nose;
    s += '<path d="M100 110C' + (100 - 3 * n) + ' 121 ' + (96 - 2 * n) + ' 125.5 101 126.5" fill="none" stroke="#B88E66" stroke-width="2.4" stroke-linecap="round"/><path d="M95.5 127.5Q100 130 104.5 127.5" fill="none" stroke="#B88E66" stroke-width="1.8" stroke-linecap="round"/>';
    /* beard (scaled to the face width) */
    const bs = 'transform="translate(100 0) scale(' + (w / 38).toFixed(3) + ' 1) translate(-100 0)"';
    if (L.beard === 'long') s += '<g ' + bs + '><path d="M62 118C56 160 74 198 100 210C126 198 144 160 138 118C130 136 118 142 100 142C82 142 70 136 62 118Z" fill="' + hc + '"/><path d="M80 150Q82 178 92 198M100 146V204M120 150Q118 178 108 198" fill="none" stroke="rgba(120,110,100,.28)" stroke-width="2"/></g>';
    else if (L.beard === 'full') s += '<g ' + bs + '><path d="M63 119C60 158 82 170 100 170C118 170 140 158 137 119C130 135 118 139 100 139C82 139 70 135 63 119Z" fill="' + hc + '"/><path d="M84 150Q86 160 94 164M116 150Q114 160 106 164" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="2"/></g>';
    else if (L.beard === 'short') s += '<g ' + bs + '><path d="M63 120C63 150 80 160 100 160C120 160 137 150 137 120C129 138 117 141 100 141C83 141 71 138 63 120Z" fill="' + hc + '"/></g>';
    else if (L.beard === 'goatee') s += '<g ' + bs + '><path d="M85 139C85 156 94 170 100 176C106 170 115 156 115 139C108 145 92 145 85 139Z" fill="' + hc + '"/></g>';
    if (L.beard !== 'none') s += '<path d="M88 137Q100 144 112 137" fill="none" stroke="' + skin + '" stroke-width="3" stroke-linecap="round"/>';
    else s += '<path d="M87 135Q100 142 113 135" fill="none" stroke="#9A6B55" stroke-width="2.4" stroke-linecap="round"/>';
    /* moustache */
    const sm = { chevron: 'M80 128C88 120 96 124 100 128C104 124 112 120 120 128C112 134 104 132 100 130C96 132 88 134 80 128Z',
      walrus: 'M74 130C82 120 96 123 100 129C104 123 118 120 126 130C126 142 114 141 108 134C104 132 96 132 92 134C86 141 74 142 74 130Z',
      handle: 'M70 122C76 132 92 129 100 128C108 129 124 132 130 122C128 136 112 137 100 133C88 137 72 136 70 122Z' };
    if (sm[L.stache]) s += '<path d="' + sm[L.stache] + '" fill="' + hc + '"/>';
    else if (L.stache === 'thin') s += '<path d="M81 130Q90 125 100 129Q110 125 119 130" fill="none" stroke="' + hc + '" stroke-width="2.8" stroke-linecap="round"/>';
    /* headwear */
    const hat = L.hat;
    if (hat === 'borik') s += '<path d="M56 94C54 58 76 44 100 44C124 44 146 58 144 94C136 82 120 76 100 76C80 76 64 82 56 94Z" fill="#4A3426"/><path d="M58 92C72 80 128 80 142 92" fill="none" stroke="' + acc + '" stroke-width="4"/><path d="M70 58l4 6M86 50l2 7M102 48v7M118 50l-2 7M132 58l-4 6" stroke="#7A5A42" stroke-width="2" stroke-linecap="round"/>';
    if (hat === 'tymak') s += '<path d="M50 102C46 56 74 36 100 36C126 36 154 56 150 102L150 130C148 137 140 137 138 130L136 98C124 84 112 80 100 80C88 80 76 84 64 98L62 130C60 137 52 137 50 130Z" fill="#5A4030"/><path d="M60 62l5 7M76 48l3 8M100 40v8M124 48l-3 8M140 62l-5 7M56 100l6 4M144 100l-6 4M54 118l5 3M146 118l-5 3" stroke="#8A6A50" stroke-width="2.2" stroke-linecap="round"/><path d="M62 94C80 82 120 82 138 94" fill="none" stroke="' + acc + '" stroke-width="3.5"/>';
    if (hat === 'kalpak') {
      const pl = L.plume || acc;
      s += '<path d="M60 94C58 60 74 36 100 32C126 36 142 60 140 94C130 82 118 78 100 78C82 78 70 82 60 94Z" fill="#F2EBDD" stroke="' + acc + '" stroke-width="3"/><path d="M60 92C76 82 124 82 140 92" fill="none" stroke="' + acc + '" stroke-width="6"/><path d="M72 88l5-5 5 5M90 85l5-5 5 5M108 85l5-5 5 5M126 88l5-5-5-5" fill="none" stroke="' + robe + '" stroke-width="1.8"/><circle cx="100" cy="64" r="6" fill="' + acc + '"/><circle cx="100" cy="64" r="2.4" fill="' + pl + '"/><g class="fg-plume"><path d="M100 34C94 14 108 8 112 0C112 14 118 22 100 34Z" fill="' + pl + '"/></g>';
    }
    if (hat === 'helmet') {
      const pl = L.plume || acc;
      s += '<path d="M58 98C56 56 78 38 100 36C122 38 144 56 142 98C132 84 118 78 100 78C82 78 68 84 58 98Z" fill="#9BA7AD" stroke="#5E6B71" stroke-width="3"/><path d="M62 90C84 80 116 80 138 90" fill="none" stroke="' + acc + '" stroke-width="4"/><path d="M100 36V16" stroke="#5E6B71" stroke-width="5" stroke-linecap="round"/><g class="fg-plume"><path d="M100 18C92 8 100 2 104 -2C108 6 110 12 100 18Z" fill="' + pl + '"/></g><path d="M58 98C54 120 56 140 66 150M142 98C146 120 144 140 134 150" fill="none" stroke="#7B878D" stroke-width="5" stroke-dasharray="3 4"/>';
      if (L.nasal) s += '<path d="M100 78V106" stroke="#7B878D" stroke-width="4.5" stroke-linecap="round"/>';
    }
    if (hat === 'taqiya') s += '<path d="M64 88C64 62 80 52 100 52C120 52 136 62 136 88C124 78 112 76 100 76C88 76 76 78 64 88Z" fill="' + acc + '"/><path d="M66 86C80 78 120 78 134 86" fill="none" stroke="' + robe + '" stroke-width="3"/><path d="M80 68l5 5-5 5-5-5zM100 62l5 5-5 5-5-5zM120 68l5 5-5 5-5-5z" fill="' + robe + '" opacity=".75"/>';
    s += '</g><g class="fg-spk" fill="' + acc + '"><circle cx="30" cy="40" r="3"/><circle cx="172" cy="52" r="4"/><circle cx="160" cy="200" r="3"/><circle cx="38" cy="196" r="4"/></g></svg>';
    return s;
  }

  /* ---- optional real portraits: drop assets/figures/<id>.jpg (or set "img") and the site restyles it automatically ---- */
  const photo = f => f.img || ('assets/figures/' + f.id + '.jpg');
  function filters() {
    let s = '<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>';
    CATS.forEach(c => {
      const d = rgb(c.c[0]).map(v => Math.round(v * .42)), m = rgb(c.c[0]), l = rgb(c.c[2]);
      const T = i => (d[i] / 255).toFixed(3) + ' ' + (m[i] / 255).toFixed(3) + ' ' + (l[i] / 255).toFixed(3);
      s += '<filter id="fgf-' + c.id + '" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".7"/>' +
        '<feColorMatrix type="matrix" values=".33 .33 .33 0 0 .33 .33 .33 0 0 .33 .33 .33 0 0 0 0 0 1 0"/>' +
        '<feComponentTransfer><feFuncR type="linear" slope="1.3" intercept="-.12"/><feFuncG type="linear" slope="1.3" intercept="-.12"/><feFuncB type="linear" slope="1.3" intercept="-.12"/></feComponentTransfer>' +
        '<feComponentTransfer><feFuncR type="discrete" tableValues="0 .2 .42 .66 .88 1"/><feFuncG type="discrete" tableValues="0 .2 .42 .66 .88 1"/><feFuncB type="discrete" tableValues="0 .2 .42 .66 .88 1"/></feComponentTransfer>' +
        '<feComponentTransfer><feFuncR type="table" tableValues="' + T(0) + '"/><feFuncG type="table" tableValues="' + T(1) + '"/><feFuncB type="table" tableValues="' + T(2) + '"/></feComponentTransfer></filter>';
    });
    return s + '</defs></svg>';
  }
  Object.assign(UI.kk, { auto: 'Авто слайд', stop: 'Тоқтату', go: 'Қазақ тұлғалары' });
  Object.assign(UI.ru, { auto: 'Авто-слайд', stop: 'Стоп', go: 'Казахские личности' });
  Object.assign(UI.en, { auto: 'Auto slideshow', stop: 'Stop', go: 'Great Figures' });
  window.AIQAP_FIG = { UI: UI, CATS: CATS, LIST: F, portrait: portrait, photo: photo, filters: filters };
})();
