// Quizenza web — core: storage, language, routing and small helpers.
// Everything lives in the browser: one localStorage record holds the data
// (the same idea as the four tables in the desktop version) plus settings.

(function () {
  const QZ = (window.QZ = window.QZ || {});
  const KEY = "quizenza";

  // ---------------------------------------------------------------- storage

  const defaults = () => ({
    version: 2,
    settings: { lang: "ar", theme: "dark", bigText: false, sound: true },
    lastSetup: { grade: "s3", subject: "java", level: "all", count: 10, mode: "exam" },
    attempts: [],
    favourites: [],
    custom: [],
    sessions: {},
    profile: {
      points: 0,
      badges: [],
      streak: { last: null, days: 0 },
      goal: { perDay: 10, date: null, done: 0 },
    },
    session: null,
  });

  // Fill a saved record with anything a newer build added. A value that is
  // null in the defaults (an empty session) is replaced as a whole.
  function merge(base, saved) {
    if (!base || typeof base !== "object" || Array.isArray(base)) {
      return saved === undefined || saved === null ? base : saved;
    }
    const out = base;
    for (const key of Object.keys(base)) {
      const value = saved ? saved[key] : undefined;
      if (value === undefined || value === null) continue;
      if (Array.isArray(base[key])) out[key] = Array.isArray(value) ? value : base[key];
      else if (base[key] && typeof base[key] === "object") out[key] = merge(base[key], value);
      else out[key] = value;
    }
    return out;
  }

  // The first release stored {categories, questions, options, attempts}; keep
  // its attempts so the history is not lost when the app is updated.
  function migrate(old, base) {
    const fresh = base;
    if (Array.isArray(old.attempts)) {
      fresh.attempts = old.attempts.map((a, i) => ({
        id: "legacy-" + i,
        at: a.taken_at || new Date().toISOString(),
        grade: "uni",
        subject: "java",
        level: "all",
        mode: "exam",
        score: a.score || 0,
        total: a.total || 10,
        seconds: 0,
        answers: [],
      }));
    }
    if (old.lang === "ar" || old.lang === "en") fresh.settings.lang = old.lang;
    return fresh;
  }

  // A damaged or half-written record must never blank the page: fall back to
  // the defaults and let the next save rewrite it.
  function read() {
    const base = defaults();
    let saved = null;
    try {
      saved = JSON.parse(localStorage.getItem(KEY));
      if (!saved || typeof saved !== "object") return base;
      if (saved.version !== 2) return migrate(saved, base);
      return merge(base, saved);
    } catch (error) {
      return base;
    }
  }

  QZ.state = read();

  QZ.save = function () {
    try {
      localStorage.setItem(KEY, JSON.stringify(QZ.state));
    } catch (error) {
      QZ.toast(QZ.t("storageFull"));
    }
  };

  // ------------------------------------------------------------------- text

  const TEXT = {
    ar: {
      tagline: "اختبارات تفاعلية",
      navHome: "الرئيسية",
      navStart: "اختبار جديد",
      heroEyebrow: "منصة الاختبارات",
      heroTitle: "اختبر نفسك في دقائق",
      heroLead: "اختر صفك ومادتك، أجب عن الأسئلة، واعرف نتيجتك وشرح كل سؤال فوراً. لا حاجة لتسجيل حساب.",
      heroHint: "كل شيء يعمل في المتصفح ويُحفظ على جهازك.",
      start: "ابدأ الاختبار",
      setupEyebrow: "اختبار جديد",
      setupTitle: "اختر صفك ومادتك",
      setupLead: "الخطوات بسيطة: الصف، ثم المادة، ثم المستوى وعدد الأسئلة.",
      grade: "الصف الدراسي",
      subject: "المادة",
      level: "المستوى",
      count: "عدد الأسئلة",
      allLevels: "كل المستويات",
      all: "كل الأسئلة",
      available: "متاح {n} سؤالاً بهذا الاختيار",
      none: "لا توجد أسئلة بهذا الاختيار، جرّب مادة أو مستوى آخر.",
      begin: "ابدأ الآن",
      time: "الوقت",
      score: "النقاط",
      quit: "إنهاء",
      next: "التالي",
      last: "النتيجة",
      done: "انتهى الاختبار",
      again: "أعد نفس الاختبار",
      change: "اختبار آخر",
      reviewEyebrow: "مراجعة",
      reviewTitle: "الأسئلة التي أخطأت فيها",
      back: "رجوع",
      footNote: "نسخة الويب من مشروع Quizenza",
      resumeTitle: "لديك اختبار لم يكتمل",
      resumeText: "{subject} · سؤال {at} من {total}",
      resume: "متابعة الاختبار",
      discard: "ابدأ من جديد",
      correct: "إجابة صحيحة",
      wrong: "إجابة خاطئة",
      timedOut: "انتهى وقت السؤال",
      correctAnswer: "الإجابة الصحيحة",
      yourAnswer: "إجابتك",
      noAnswer: "لم تختر إجابة",
      explain: "الشرح",
      statCorrect: "صحيحة",
      statWrong: "خاطئة",
      statTime: "الوقت الكلي",
      statAvg: "متوسط السؤال",
      perfect: "علامة كاملة، أحسنت!",
      great: "نتيجة ممتازة، اقتربت من الكمال.",
      good: "نتيجة جيدة، راجع الأخطاء وستتحسن سريعاً.",
      low: "تحتاج مراجعة، اقرأ الشرح ثم أعد الاختبار.",
      scoreOf: "{a} من {b}",
      seconds: "ث",
      reviewCount: "مراجعة الأخطاء ({n})",
      nothingWrong: "لا أخطاء للمراجعة.",
      storageFull: "تعذر الحفظ على هذا الجهاز.",
      language: "اللغة",
      theme: "الوضع",
      loading: "جارٍ التحميل…",
      navScores: "أفضل النتائج",
      mode: "طريقة الاختبار",
      modeExam: "اختبار موقوت",
      modePractice: "تدريب بدون وقت",
      practiceNote: "وضع التدريب: بدون مؤقت، والنتيجة لا تدخل لوحة أفضل النتائج.",
      scoresEyebrow: "لوحة النتائج",
      scoresTitle: "أفضل نتائجك",
      scoresLead: "ترتيب أفضل عشر محاولات في وضع الاختبار على هذا الجهاز.",
      noScores: "لا توجد نتائج بعد، ابدأ اختباراً وسيظهر هنا.",
      rank: "الترتيب",
      soundOn: "الصوت مفتوح",
      soundOff: "الصوت مغلق",
      themeLight: "الوضع الفاتح",
      themeDark: "الوضع الداكن",
      certBtn: "شهادة PDF",
      certEyebrow: "شهادة",
      certTitle: "شهادة إتمام",
      certName: "اكتب اسمك كما تريده على الشهادة",
      certGet: "حمّل الشهادة",
      certCancel: "إلغاء",
      certReady: "الشهادة جاهزة، ابحث عنها في التنزيلات.",
      certNeed: "الشهادة تُتاح عند النجاح بنسبة ٦٠٪ أو أكثر.",
      navHistory: "السجل",
      profileTitle: "ملفك",
      points: "النقاط",
      streak: "أيام متتالية",
      todayGoal: "هدف اليوم",
      goalDone: "{done} من {goal} سؤال",
      badges: "الأوسمة",
      bFirst: "أول اختبار",
      bPerfect: "علامة كاملة",
      bFive: "خمسة اختبارات",
      bStreak: "ثلاثة أيام",
      bCert: "شهادة",
      locked: "مقفل",
      historyEyebrow: "السجل",
      historyTitle: "كل محاولاتك",
      historyLead: "اضغط أي محاولة لمراجعة أسئلتها.",
      noHistory: "لا محاولات بعد.",
      install: "ثبّت التطبيق",
      offlineReady: "التطبيق يعمل بدون إنترنت بعد أول زيارة.",
      shareQuiz: "شارك الاختبار",
      navFavourites: "المفضلة",
      navCards: "كروت المراجعة",
      favEyebrow: "المفضلة",
      favTitle: "أسئلتك المحفوظة",
      favLead: "اضغط النجمة بجانب أي سؤال في الاختبار لتحفظه هنا.",
      favQuiz: "اختبر المفضلة",
      noFavs: "لا أسئلة محفوظة بعد.",
      cardsEyebrow: "مراجعة سريعة",
      cardsTitle: "كروت المراجعة",
      cardFlip: "اضغط الكرت لرؤية الإجابة",
      prev: "السابق",
      nextCard: "التالي",
      weeklyTitle: "هذا الأسبوع",
      noWeekly: "لا نتائج هذا الأسبوع.",
      favourite: "حفظ السؤال",
      unfavourite: "إزالة من المفضلة",
      linkCopied: "تم نسخ الرابط.",
      navTeacher: "المدرس",
      teacherEyebrow: "المدرس",
      teacherTitle: "لوحة المدرس",
      teacherLead: "أنشئ جلسة، أعطِ الطلاب الكود، وتابع نتائجهم على هذا الجهاز.",
      newSession: "أنشئ جلسة جديدة",
      sessionMade: "كود الجلسة: {code} — أعطِه للطلاب",
      joinTitle: "الانضمام إلى جلسة",
      joinLead: "اكتب كود الجلسة واسمك ثم ابدأ الاختبار.",
      joinName: "اسمك",
      joinGo: "ابدأ الجلسة",
      sessionsTitle: "الجلسات",
      noSessions: "لا جلسات بعد.",
      resultsCount: "{n} نتيجة",
      boardBtn: "اعرض على الشاشة",
      csvBtn: "تنزيل CSV",
      deleteSession: "حذف",
      myQuestions: "أسئلتي",
      addQuestion: "أضف سؤالاً جديداً",
      save: "حفظ",
      noCustom: "لم تضف أسئلة بعد.",
      qTextAr: "نص السؤال بالعربية",
      qTextEn: "نص السؤال بالإنجليزية (اختياري)",
      qOptionsEn: "الخيارات بالإنجليزية (اختياري، مفصولة بفاصلة)",
      opt1: "الخيار 1",
      opt2: "الخيار 2",
      opt3: "الخيار 3",
      opt4: "الخيار 4",
      weeklyReport: "تقرير الأسبوع",
      reportEmpty: "لا بيانات هذا الأسبوع.",
      reportSessions: "جلسات هذا الأسبوع",
      reportAttempts: "محاولات",
      reportAvg: "متوسط النتيجة",
      reportBest: "أفضل نتيجة",
      joinBad: "الكود غير صحيح.",
      joinNameNeeded: "اكتب اسمك أولاً.",
      sessionBoard: "لوحة نتائج الجلسة {code}",
      close: "إغلاق",
      student: "الطالب",
      scoreCol: "النتيجة",
      timeCol: "الوقت",
      savedQuestion: "تم حفظ السؤال.",
      needQuestion: "اكتب نص السؤال والخيارات الأربعة.",
      noResults: "لا نتائج بعد.",
      setupLine: "إعداد الجلسة: {grade} · {subject} · {level} · {count} سؤالاً",
      navDuel: "تحدي",
      qrTitle: "افتح الاختبار على هاتفك",
      qrLead: "امسح الكود بكاميرا الهاتف ليُفتح نفس الموقع.",
      paperBtn: "ورقة أسئلة للطباعة",
      print: "طباعة أو PDF",
      paperTitle: "ورقة أسئلة",
      paperFoot: "من إعداد Quizenza · كل الأسئلة من بنك الأسئلة الخاص بالمادة.",
      paperCount: "{n} سؤالاً",
      duelEyebrow: "تحدي",
      duelTitle: "تحدي بين طالبين",
      duelLead: "لاعبان على نفس الجهاز، نفس الأسئلة، وكل واحد يجيب في دوره.",
      player1: "اسم اللاعب الأول",
      player2: "اسم اللاعب الثاني",
      duelStart: "ابدأ التحدي",
      duelTurn: "دور {name} الآن",
      duelWinner: "الفائز: {name}",
      duelDraw: "تعادل",
      duelAgain: "تحدٍّ جديد",
      needNames: "اكتب اسمي اللاعبين.",
      cheatNote: "غادرت الشاشة {n} مرة أثناء الاختبار.",
      navAbout: "عن التطبيق",
      feat1T: "بنك أسئلة متعدد المواد",
      feat1D: "٨٠ سؤالاً في جافا وقواعد البيانات والرياضيات والعلوم والعربية والإنجليزية، بثلاثة مستويات.",
      feat2T: "نتيجة وشرح فوري",
      feat2D: "كل سؤال يُصحح فوراً مع شرح، وفي النهاية مراجعة للأخطاء فقط.",
      feat3T: "يعمل بدون إنترنت",
      feat3D: "ثبّت التطبيق على الهاتف وافتحه بدون شبكة، ونتائجك محفوظة على جهازك.",
      howTitle: "كيف يعمل؟",
      how1T: "اختر",
      how1D: "الصف والمادة والمستوى وعدد الأسئلة.",
      how2T: "أجب",
      how2D: "مؤقت لكل سؤال، وشرح بعد كل إجابة.",
      how3T: "راجع",
      how3D: "نتيجتك وأخطاءك وسجلك وشهادتك.",
      ctaTeacherT: "للمدرس: جلسة صف بكود واحد",
      ctaTeacherD: "أنشئ جلسة، أعطِ الطلاب الكود، وتابع النتائج على الشاشة أو صدّرها CSV.",
      aboutEyebrow: "عن التطبيق",
      aboutTitle: "عن Quizenza",
      aboutLead: "تطبيق اختبارات تفاعلي يعمل في المتصفح، وهو النسخة الويب من مشروع Quizenza، ويصلح لأي مادة دراسية.",
      aboutWhatT: "ما هو؟",
      aboutWhatD: "منصة أسئلة اختيار من متعدد: يختار الطالب الصف والمادة والمستوى، ويجيب مع مؤقت وشرح لكل سؤال، ثم يرى نتيجته وأخطاءه. وللمدرس جلسة صف بكود ولوحة نتائج وتصدير CSV.",
      aboutHowT: "كيف يعمل؟",
      aboutHowD: "كل شيء يجري داخل المتصفح: الأسئلة تُقرأ من ملف bank.json، والنتائج تُحفظ في localStorage على الجهاز. لا يوجد خادم ولا تسجيل حساب، ويمكن تثبيت التطبيق والعمل به بدون إنترنت.",
      aboutDataT: "البيانات",
      aboutDataD: "نفس فكرة الجداول الأربعة في النسخة المكتبية: المواد، والأسئلة، والخيارات، والمحاولات، لكنها مخزنة في المتصفح بدل SQLite.",
      aboutTechT: "البناء",
      aboutTechD: "HTML وCSS وJavaScript بدون أي مكتبات خارجية. الشهادة تُرسم على canvas وتُحوَّل إلى ملف PDF، وكود QR ملف ثابت داخل المشروع، وورقة الأسئلة تعتمد ورقة أنماط خاصة بالطباعة.",
      aboutDefenceT: "ثلاث نقاط للمناقشة",
      aboutDefence1: "الأسئلة تُفلتر من bank.json حسب الصف والمستوى ثم تُخلط قبل كل محاولة.",
      aboutDefence2: "كل محاولة تُسجَّل في localStorage بنتيجة كل سؤال وزمنه، ومنها تُحسب النقاط والأوسمة.",
      aboutDefence3: "المدرس ينشئ جلسة بكود، والنتائج تظهر مباشرة على الشاشة وتُصدَّر CSV.",
      bigText: "تكبير الخط",
      shareBtn: "شارك النتيجة على واتساب",
      shareText: "حصلت على {score} من {total} ({pct}%) في اختبار {subject} على Quizenza",
      pass: "ناجح",
      fail: "لم تصل بعد",
      settings: "إعدادات",
      close: "إغلاق",
    },
    en: {
      tagline: "Interactive quizzes",
      navHome: "Home",
      navStart: "New quiz",
      heroEyebrow: "Quiz platform",
      heroTitle: "Test yourself in minutes",
      heroLead: "Pick your grade and subject, answer the questions, and see your score with an explanation for every question. No account needed.",
      heroHint: "Everything runs in the browser and is saved on your device.",
      start: "Start quiz",
      setupEyebrow: "New quiz",
      setupTitle: "Pick your grade and subject",
      setupLead: "Grade, then subject, then level and number of questions.",
      grade: "Grade",
      subject: "Subject",
      level: "Level",
      count: "Questions",
      allLevels: "All levels",
      all: "All",
      available: "{n} questions available",
      none: "No questions for this choice, try another subject or level.",
      begin: "Start now",
      time: "Time",
      score: "Score",
      quit: "End",
      next: "Next",
      last: "Result",
      done: "Round complete",
      again: "Same quiz again",
      change: "Another quiz",
      reviewEyebrow: "Review",
      reviewTitle: "Questions you got wrong",
      back: "Back",
      footNote: "the web edition of the Quizenza project",
      resumeTitle: "You have an unfinished quiz",
      resumeText: "{subject} · question {at} of {total}",
      resume: "Resume quiz",
      discard: "Start over",
      correct: "Correct",
      wrong: "Wrong",
      timedOut: "Time is up for this question",
      correctAnswer: "Correct answer",
      yourAnswer: "Your answer",
      noAnswer: "No answer chosen",
      explain: "Why",
      statCorrect: "Correct",
      statWrong: "Wrong",
      statTime: "Total time",
      statAvg: "Per question",
      perfect: "Full marks, well done!",
      great: "Great score, almost perfect.",
      good: "Good score. Review the mistakes and it will improve fast.",
      low: "Needs review. Read the explanation, then try again.",
      scoreOf: "{a} of {b}",
      seconds: "s",
      reviewCount: "Review mistakes ({n})",
      nothingWrong: "Nothing to review.",
      storageFull: "Could not save on this device.",
      language: "Language",
      theme: "Theme",
      loading: "Loading…",
      navScores: "Best scores",
      mode: "Quiz mode",
      modeExam: "Timed exam",
      modePractice: "Practice, no timer",
      practiceNote: "Practice mode: no timer, and the result stays out of the best-scores board.",
      scoresEyebrow: "Scores",
      scoresTitle: "Your best results",
      scoresLead: "The ten best exam attempts on this device.",
      noScores: "No results yet. Start a quiz and it will show here.",
      rank: "Rank",
      soundOn: "Sound on",
      soundOff: "Sound off",
      themeLight: "Light mode",
      themeDark: "Dark mode",
      certBtn: "Certificate PDF",
      certEyebrow: "Certificate",
      certTitle: "Certificate of completion",
      certName: "Type the name you want on the certificate",
      certGet: "Download certificate",
      certCancel: "Cancel",
      certReady: "Certificate ready, look in your downloads.",
      certNeed: "The certificate unlocks at 60% or more.",
      navHistory: "History",
      profileTitle: "Your profile",
      points: "Points",
      streak: "Day streak",
      todayGoal: "Today's goal",
      goalDone: "{done} of {goal} questions",
      badges: "Badges",
      bFirst: "First quiz",
      bPerfect: "Full marks",
      bFive: "Five quizzes",
      bStreak: "Three days",
      bCert: "Certificate",
      locked: "Locked",
      historyEyebrow: "History",
      historyTitle: "All your attempts",
      historyLead: "Tap an attempt to review its questions.",
      noHistory: "No attempts yet.",
      install: "Install app",
      offlineReady: "The app works offline after the first visit.",
      shareQuiz: "Share the quiz",
      navFavourites: "Favourites",
      navCards: "Flashcards",
      favEyebrow: "Favourites",
      favTitle: "Your saved questions",
      favLead: "Tap the star beside any question during a quiz to save it here.",
      favQuiz: "Quiz my favourites",
      noFavs: "No saved questions yet.",
      cardsEyebrow: "Quick revision",
      cardsTitle: "Flashcards",
      cardFlip: "Tap the card to see the answer",
      prev: "Previous",
      nextCard: "Next",
      weeklyTitle: "This week",
      noWeekly: "No results this week.",
      favourite: "Save question",
      unfavourite: "Remove from favourites",
      linkCopied: "Link copied.",
      navTeacher: "Teacher",
      teacherEyebrow: "Teacher",
      teacherTitle: "Teacher dashboard",
      teacherLead: "Create a session, give the class the code, and follow their results on this device.",
      newSession: "Create a session",
      sessionMade: "Session code: {code} — give it to the class",
      joinTitle: "Join a session",
      joinLead: "Enter the session code and your name, then start.",
      joinName: "Your name",
      joinGo: "Start the session",
      sessionsTitle: "Sessions",
      noSessions: "No sessions yet.",
      resultsCount: "{n} results",
      boardBtn: "Show on the board",
      csvBtn: "Download CSV",
      deleteSession: "Delete",
      myQuestions: "My questions",
      addQuestion: "Add a new question",
      save: "Save",
      noCustom: "No added questions yet.",
      qTextAr: "Question in Arabic",
      qTextEn: "Question in English (optional)",
      qOptionsEn: "Options in English (optional, comma separated)",
      opt1: "Option 1",
      opt2: "Option 2",
      opt3: "Option 3",
      opt4: "Option 4",
      weeklyReport: "This week's report",
      reportEmpty: "No data this week.",
      reportSessions: "Sessions this week",
      reportAttempts: "Attempts",
      reportAvg: "Average score",
      reportBest: "Best score",
      joinBad: "That code is not right.",
      joinNameNeeded: "Type your name first.",
      sessionBoard: "Session results {code}",
      close: "Close",
      student: "Student",
      scoreCol: "Score",
      timeCol: "Time",
      savedQuestion: "Question saved.",
      needQuestion: "Type the question and its four options.",
      noResults: "No results yet.",
      setupLine: "Session setup: {grade} · {subject} · {level} · {count} questions",
      navDuel: "Duel",
      qrTitle: "Open the quiz on your phone",
      qrLead: "Scan the code with the phone camera to open this site.",
      paperBtn: "Printable question paper",
      print: "Print or save PDF",
      paperTitle: "Question paper",
      paperFoot: "Made with Quizenza · every question comes from the subject bank.",
      paperCount: "{n} questions",
      duelEyebrow: "Duel",
      duelTitle: "Two-student challenge",
      duelLead: "Two players on one device, the same questions, each answering in turn.",
      player1: "First player's name",
      player2: "Second player's name",
      duelStart: "Start the duel",
      duelTurn: "Now playing: {name}",
      duelWinner: "Winner: {name}",
      duelDraw: "A draw",
      duelAgain: "New duel",
      needNames: "Type both players' names.",
      cheatNote: "You left the screen {n} times during the quiz.",
      navAbout: "About",
      feat1T: "A bank for every subject",
      feat1D: "80 questions in Java, databases, math, science, Arabic and English, at three levels.",
      feat2T: "Instant score and explanation",
      feat2D: "Every question is marked at once with an explanation, then a review of the mistakes only.",
      feat3T: "Works offline",
      feat3D: "Install it on a phone and open it with no connection; your results stay on the device.",
      howTitle: "How it works",
      how1T: "Choose",
      how1D: "Grade, subject, level and how many questions.",
      how2T: "Answer",
      how2D: "A timer per question and an explanation after each answer.",
      how3T: "Review",
      how3D: "Your score, your mistakes, your history and your certificate.",
      ctaTeacherT: "For teachers: a class session with one code",
      ctaTeacherD: "Create a session, give the class the code, follow the results on the board or export them as CSV.",
      aboutEyebrow: "About",
      aboutTitle: "About Quizenza",
      aboutLead: "An interactive quiz app that runs in the browser: the web edition of the Quizenza project, usable for any school subject.",
      aboutWhatT: "What it is",
      aboutWhatD: "A multiple-choice platform: the student picks a grade, subject and level, answers with a timer and an explanation for every question, then sees the score and the mistakes. Teachers get a class session with a code, a results board and CSV export.",
      aboutHowT: "How it works",
      aboutHowD: "Everything happens in the browser: questions are read from bank.json and results are kept in localStorage on the device. No server, no account, and the app can be installed and used offline.",
      aboutDataT: "The data",
      aboutDataD: "The same idea as the four tables in the desktop version - subjects, questions, options and attempts - stored in the browser instead of SQLite.",
      aboutTechT: "Built with",
      aboutTechD: "HTML, CSS and JavaScript with no external libraries. The certificate is drawn on a canvas and wrapped into a PDF, the QR code is a file in the project, and the question paper uses a print stylesheet.",
      aboutDefenceT: "Three points for the defence",
      aboutDefence1: "Questions are filtered from bank.json by grade and level, then shuffled before every attempt.",
      aboutDefence2: "Each attempt is stored in localStorage with the result and time of every question, and points and badges are derived from it.",
      aboutDefence3: "The teacher creates a session with a code; results appear on the board and export to CSV.",
      bigText: "Bigger text",
      shareBtn: "Share on WhatsApp",
      shareText: "I scored {score} of {total} ({pct}%) in the {subject} quiz on Quizenza",
      pass: "Passed",
      fail: "Not yet",
      settings: "Settings",
      close: "Close",
    },
  };

  QZ.lang = function () {
    return QZ.state.settings.lang === "en" ? "en" : "ar";
  };

  QZ.t = function (key, vars) {
    const table = TEXT[QZ.lang()] || TEXT.ar;
    let out = table[key] !== undefined ? table[key] : TEXT.ar[key];
    if (out === undefined) out = key;
    if (vars) {
      for (const name of Object.keys(vars)) out = out.split("{" + name + "}").join(vars[name]);
    }
    return out;
  };

  // Text in the visitor's language with a fallback to the other one.
  QZ.pick = function (pair) {
    if (!pair) return "";
    const first = QZ.lang();
    const second = first === "ar" ? "en" : "ar";
    return pair[first] || pair[second] || "";
  };

  QZ.setLang = function (lang) {
    QZ.state.settings.lang = lang === "en" ? "en" : "ar";
    QZ.save();
    paint();
    QZ.refresh();
  };

  // Put the chosen language on the page and swap every label carrying data-t.
  function paint() {
    const lang = QZ.lang();
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    document.title = lang === "ar" ? "Quizenza — اختبارات تفاعلية" : "Quizenza — interactive quizzes";
    document.querySelectorAll("[data-t]").forEach((element) => {
      element.textContent = QZ.t(element.dataset.t);
    });
    document.querySelectorAll("[data-t-ph]").forEach((element) => {
      element.setAttribute("placeholder", QZ.t(element.dataset.tPh));
    });
    const langButton = document.getElementById("lang");
    if (langButton) langButton.textContent = lang === "ar" ? "EN" : "ع";
    applyLook();
    buildNav();
  }

  // Theme and text size live on the root element so the stylesheet can switch.
  function applyLook() {
    const settings = QZ.state.settings;
    document.documentElement.dataset.theme = settings.theme === "light" ? "light" : "dark";
    document.documentElement.dataset.big = settings.bigText ? "1" : "0";
    const theme = document.getElementById("theme");
    if (theme) theme.setAttribute("aria-label", QZ.t(settings.theme === "light" ? "themeDark" : "themeLight"));
    const big = document.getElementById("big");
    if (big) {
      big.setAttribute("aria-label", QZ.t("bigText"));
      big.classList.toggle("on", !!settings.bigText);
    }
    const sound = document.getElementById("sound");
    if (sound) {
      sound.setAttribute("aria-label", QZ.t(settings.sound ? "soundOff" : "soundOn"));
      sound.classList.toggle("off", !settings.sound);
    }
  }
  QZ.applyLook = applyLook;

  // The top bar links, rebuilt whenever the language changes.
  function buildNav() {
    const nav = document.getElementById("nav");
    if (!nav) return;
    nav.innerHTML =
      '<a href="#/home" data-nav="home">' + QZ.t("navHome") + "</a>" +
      '<a href="#/setup" data-nav="setup">' + QZ.t("navStart") + "</a>" +
      '<a href="#/scores" data-nav="scores">' + QZ.t("navScores") + "</a>" +
      '<a href="#/history" data-nav="history">' + QZ.t("navHistory") + "</a>" +
      '<a href="#/favourites" data-nav="favourites">' + QZ.t("navFavourites") + "</a>" +
      '<a href="#/cards" data-nav="cards">' + QZ.t("navCards") + "</a>" +
      '<a href="#/duel" data-nav="duel">' + QZ.t("navDuel") + "</a>" +
      '<a href="#/about" data-nav="about">' + QZ.t("navAbout") + "</a>" +
      '<a href="#/teacher" data-nav="teacher">' + QZ.t("navTeacher") + "</a>";
  }
  QZ.paint = paint;

  // ---------------------------------------------------------------- helpers

  QZ.esc = function (value) {
    return String(value === undefined || value === null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  };

  QZ.shuffle = function (list) {
    const copy = list.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const swap = copy[i];
      copy[i] = copy[j];
      copy[j] = swap;
    }
    return copy;
  };

  QZ.fmtDate = function (iso) {
    const date = new Date(iso);
    if (isNaN(date.getTime())) return "";
    return new Intl.DateTimeFormat(QZ.lang() === "ar" ? "ar-EG" : "en-GB", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(date);
  };

  QZ.fmtDuration = function (seconds) {
    const total = Math.max(0, Math.round(seconds || 0));
    const minutes = Math.floor(total / 60);
    const rest = total % 60;
    const restText = rest < 10 ? "0" + rest : String(rest);
    return minutes + ":" + restText;
  };

  QZ.toast = function (message) {
    let box = document.getElementById("toast");
    if (!box) {
      box = document.createElement("div");
      box.id = "toast";
      box.className = "toast";
      document.body.appendChild(box);
    }
    box.textContent = message;
    box.classList.add("on");
    clearTimeout(box.timer);
    box.timer = setTimeout(() => box.classList.remove("on"), 2600);
  };

  // ------------------------------------------------------------------- bank

  QZ.bank = null;

  QZ.loadBank = async function () {
    let bank = null;
    try {
      const response = await fetch("bank.json", { cache: "no-store" });
      if (response.ok) bank = await response.json();
    } catch (error) {
      bank = null;
    }
    if (!bank || !Array.isArray(bank.questions)) bank = window.QZ_BANK;
    QZ.bank = bank;
  };

  // The questions of the bank plus anything a teacher added on this device.
  QZ.allQuestions = function () {
    const base = QZ.bank ? QZ.bank.questions : [];
    return base.concat(QZ.state.custom || []);
  };

  QZ.questionById = function (id) {
    return QZ.allQuestions().find((question) => question.id === id) || null;
  };

  QZ.label = function (list, id) {
    const item = (list || []).find((entry) => entry.id === id);
    if (!item) return id || "";
    return QZ.lang() === "ar" ? item.ar || item.en : item.en || item.ar;
  };

  QZ.filterQuestions = function (setup) {
    return QZ.allQuestions().filter((question) => {
      const grades = question.grades || [];
      if (grades.length && grades.indexOf(setup.grade) === -1) return false;
      if (setup.subject && question.subject !== setup.subject) return false;
      if (setup.level && setup.level !== "all" && question.level !== setup.level) return false;
      return true;
    });
  };

  // ----------------------------------------------------------------- router

  const views = {};
  QZ.views = views;
  let current = null;

  QZ.register = function (name, options) {
    views[name] = options || {};
  };

  QZ.go = function (name) {
    if (location.hash === "#/" + name) {
      show(name);
      return;
    }
    location.hash = "#/" + name;
  };

  function show(name) {
    // A page with no script of its own (the about page) is still a page.
    const exists = !!views[name] || !!document.querySelector('[data-view="' + name + '"]');
    const view = exists ? name : "home";
    document.querySelectorAll("[data-view]").forEach((section) => {
      section.hidden = section.dataset.view !== view;
    });
    current = view;
    const options = views[view] || {};
    if (typeof options.render === "function") options.render();
    document.querySelectorAll("[data-nav]").forEach((link) => {
      link.classList.toggle("on", link.dataset.nav === view);
    });
    window.scrollTo({ top: 0, behavior: "instant" in document.documentElement.style ? "instant" : "auto" });
  }

  QZ.show = show;
  QZ.current = function () {
    return current;
  };

  // Re-render the view on screen, for a language change or new data.
  QZ.refresh = function () {
    if (current) show(current);
  };

  function route() {
    const name = (location.hash || "").replace(/^#\/?/, "") || "home";
    show(name);
  }

  // ------------------------------------------------------------------- init

  QZ.init = async function () {
    await QZ.loadBank();
    paint();
    window.addEventListener("hashchange", route);
    const langButton = document.getElementById("lang");
    if (langButton) {
      langButton.addEventListener("click", () => {
        QZ.setLang(QZ.lang() === "ar" ? "en" : "ar");
        route();
      });
    }
    route();
    watchInstall();
    registerWorker();
  };

  // Installing from the browser: keep the event so the home button can use it.
  let installEvent = null;

  function watchInstall() {
    window.addEventListener("beforeinstallprompt", (event) => {
      event.preventDefault();
      installEvent = event;
      const button = document.getElementById("install-btn");
      if (button) button.hidden = false;
    });
  }

  QZ.install = async function () {
    if (!installEvent) return false;
    installEvent.prompt();
    try {
      await installEvent.userChoice;
    } catch (error) {
      // the visitor closed the prompt, nothing to do
    }
    installEvent = null;
    const button = document.getElementById("install-btn");
    if (button) button.hidden = true;
    return true;
  };

  // Keep the app and the question bank on the device for offline use.
  function registerWorker() {
    if (!("serviceWorker" in navigator)) return;
    if (location.protocol !== "https:" && location.hostname !== "localhost") return;
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }

  document.addEventListener("DOMContentLoaded", QZ.init);
})();
