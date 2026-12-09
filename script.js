// Quizenza: the browser version of the Quizenza desktop application.
// The database lives in the browser (localStorage) with the same four tables:
// categories, questions, options and attempts.

const DB_KEY = "quizenza";
const byId = id => document.getElementById(id);
let db = JSON.parse(localStorage.getItem(DB_KEY));
const keptAttempts = db === null ? [] : db.attempts;
if (db === null || db.questions[0].question_text_ar === undefined) {
  db = createDatabase();
  db.attempts = keptAttempts;
  saveDatabase();
}

// The interface in the two languages, and the language the visitor picked last time.
const TEXT = {
  en: {
    score: "Score",
    next: "Next",
    finish: "Finish",
    pick: "Please choose an answer first.",
    done: "Round complete",
    your: "Your score: ",
    saved: "Saved to attempts: ",
    restart: "Restart",
    sub: "Ten questions on Java basics, Swing and SQL.",
    other: "العربية",
  },
  ar: {
    score: "النقاط",
    next: "التالي",
    finish: "إنهاء",
    pick: "اختر إجابة أولاً.",
    done: "انتهت الجولة",
    your: "نتيجتك: ",
    saved: "محفوظة في المحاولات: ",
    restart: "من جديد",
    sub: "عشرة أسئلة في أساسيات جافا وSwing وقواعد البيانات.",
    other: "English",
  },
};
let lang = localStorage.getItem("quizenza_lang") === "ar" ? "ar" : "en";
const t = key => TEXT[lang][key];

// Put the picked language on the page and swap every label that carries a data-t key.
function paint() {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  document.querySelectorAll("[data-t]").forEach(element => {
    element.textContent = t(element.dataset.t);
  });
  byId("lang").textContent = t("other");
}

// Build the four tables and seed them: 2 categories, 10 questions, 40 options.
function createDatabase() {
  const data = { categories: [], questions: [], options: [], attempts: [] };
  // {category in English, category in Arabic, question in English, question in Arabic, [four options], index of the correct option}
  const seed = [
    ["Java Basics", "أساسيات جافا", "Which keyword is used to create a class in Java?", "أي كلمة مفتاحية تُستخدم لإنشاء صنف في جافا؟", ["class", "new", "struct", "object"], 0],
    ["Java Basics", "أساسيات جافا", "Which method is the entry point of a Java program?", "أي دالة تُعد نقطة بداية تنفيذ برنامج جافا؟", ["start()", "main()", "run()", "init()"], 1],
    ["Java Basics", "أساسيات جافا", "Which data type stores whole numbers?", "أي نوع بيانات يخزّن الأعداد الصحيحة؟", ["String", "boolean", "int", "double"], 2],
    ["Java Basics", "أساسيات جافا", "Which keyword is used to inherit from a class?", "أي كلمة مفتاحية تُستخدم للوراثة من صنف؟", ["implements", "extends", "inherits", "super"], 1],
    ["Java Basics", "أساسيات جافا", "What is the size of an int in Java?", "ما حجم النوع int في جافا؟", ["8 bits", "16 bits", "64 bits", "32 bits"], 3],
    ["Java Basics", "أساسيات جافا", "Which loop runs at least once?", "أي حلقة تُنفَّذ مرة واحدة على الأقل؟", ["do-while", "for", "while", "foreach"], 0],
    ["Java Basics", "أساسيات جافا", "Which keyword prevents a variable from changing?", "أي كلمة مفتاحية تمنع تغيير قيمة المتغير؟", ["static", "final", "const", "private"], 1],
    ["Swing & Databases", "Swing وقواعد البيانات", "Which package contains Swing classes?", "أي حزمة تحتوي على أصناف Swing؟", ["java.awt.event", "java.sql", "javax.swing", "java.util"], 2],
    ["Swing & Databases", "Swing وقواعد البيانات", "What does JDBC stand for?", "ماذا يعني الاختصار JDBC؟", ["Java Data Base Control", "Java Database Connectivity", "Java Document Builder Class", "Joint Database Connector"], 1],
    ["Swing & Databases", "Swing وقواعد البيانات", "Which SQL keyword combines rows from two tables?", "أي كلمة مفتاحية في SQL تدمج صفوفاً من جدولين؟", ["MERGE", "UNION ALL", "JOIN", "GROUP"], 2],
  ];
  for (const [categoryEn, categoryAr, textEn, textAr, optionTexts, correct] of seed) {
    let category = data.categories.find(c => c.name === categoryEn);
    if (category === undefined) {
      category = { id: data.categories.length + 1, name: categoryEn, name_ar: categoryAr };
      data.categories.push(category);
    }
    const question = { id: data.questions.length + 1, category_id: category.id, question_text: textEn, question_text_ar: textAr };
    data.questions.push(question);
    optionTexts.forEach((optionText, i) => {
      data.options.push({ id: data.options.length + 1, question_id: question.id, option_text: optionText, is_correct: i === correct ? 1 : 0 });
    });
  }
  return data;
}

function saveDatabase() {
  localStorage.setItem(DB_KEY, JSON.stringify(db));
}

// One read that joins each question with its category and its four options.
function loadQuestions() {
  return db.questions.map(question => {
    const category = db.categories.find(c => c.id === question.category_id);
    const options = db.options.filter(o => o.question_id === question.id).sort((a, b) => a.id - b.id);
    return {
      category: category.name,
      categoryAr: category.name_ar,
      text: question.question_text,
      textAr: question.question_text_ar,
      options: options.map(o => o.option_text),
      correctIndex: options.findIndex(o => o.is_correct === 1),
    };
  });
}

// The quiz logic: current question, score, answer checking and restart.
const questions = loadQuestions();
let index = 0;
let score = 0;
let lastAttempt = null;

function showQuestion() {
  const question = questions[index];
  byId("category").textContent = lang === "ar" ? question.categoryAr : question.category;
  byId("number").textContent = index + 1;
  byId("total").textContent = questions.length;
  byId("score").textContent = score;
  byId("question-text").textContent = lang === "ar" ? question.textAr : question.text;
  byId("message").textContent = "";
  byId("bar").style.width = ((index + 1) / questions.length) * 100 + "%";
  byId("options").innerHTML = question.options.map((optionText, i) =>
    `<label><input type="radio" name="option" value="${i}">${optionText}</label>`).join("");
  byId("next").textContent = index === questions.length - 1 ? t("finish") : t("next");
}

function nextQuestion() {
  const chosen = document.querySelector('input[name="option"]:checked');
  if (chosen === null) {
    byId("message").textContent = t("pick");
    return;
  }
  if (Number(chosen.value) === questions[index].correctIndex) {
    score++;
  }
  index++;
  if (index < questions.length) {
    showQuestion();
  } else {
    finishQuiz();
  }
}

// Called once when the quiz finishes: the score is saved in the attempts table.
function finishQuiz() {
  const total = questions.length;
  const attempt = { id: db.attempts.length + 1, score: score, total: total, taken_at: new Date().toISOString() };
  db.attempts.push(attempt);
  saveDatabase();
  lastAttempt = attempt;
  byId("quiz-screen").hidden = true;
  byId("result-screen").hidden = false;
  showResult(attempt);
}

// The score line and the saved attempt line, in the language on screen.
function showResult(attempt) {
  byId("result").innerHTML = t("your") + '<span dir="ltr">' + score + " / " + questions.length + "</span>";
  byId("saved").innerHTML = t("saved") + '<span dir="ltr">' + score + " / " + questions.length + " · " + new Date(attempt.taken_at).toLocaleString(lang === "ar" ? "ar-EG" : "en-GB") + "</span>";
}

function restart() {
  index = 0;
  score = 0;
  lastAttempt = null;
  byId("result-screen").hidden = true;
  byId("quiz-screen").hidden = false;
  showQuestion();
}

// Switch language without touching the round in progress.
function setLanguage(next) {
  lang = next;
  localStorage.setItem("quizenza_lang", lang);
  paint();
  if (lastAttempt === null) {
    showQuestion();
  } else {
    showResult(lastAttempt);
  }
}

byId("next").addEventListener("click", nextQuestion);
byId("restart").addEventListener("click", restart);
byId("lang").addEventListener("click", () => setLanguage(lang === "ar" ? "en" : "ar"));
paint();
showQuestion();
