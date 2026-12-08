// Quizenza: the browser version of the Quizenza desktop application.
// The database lives in the browser (localStorage) with the same four tables:
// categories, questions, options and attempts.

const DB_KEY = "quizenza";
let db = JSON.parse(localStorage.getItem(DB_KEY));
if (db === null) {
  db = createDatabase();
  saveDatabase();
}

// Build the four tables and seed them: 2 categories, 10 questions, 40 options.
function createDatabase() {
  const data = { categories: [], questions: [], options: [], attempts: [] };
  // {category, question, [four options], index of the correct option}
  const seed = [
    ["Java Basics", "Which keyword is used to create a class in Java?", ["class", "new", "struct", "object"], 0],
    ["Java Basics", "Which method is the entry point of a Java program?", ["start()", "main()", "run()", "init()"], 1],
    ["Java Basics", "Which data type stores whole numbers?", ["String", "boolean", "int", "double"], 2],
    ["Java Basics", "Which keyword is used to inherit from a class?", ["implements", "extends", "inherits", "super"], 1],
    ["Java Basics", "What is the size of an int in Java?", ["8 bits", "16 bits", "64 bits", "32 bits"], 3],
    ["Java Basics", "Which loop runs at least once?", ["do-while", "for", "while", "foreach"], 0],
    ["Java Basics", "Which keyword prevents a variable from changing?", ["static", "final", "const", "private"], 1],
    ["Swing & Databases", "Which package contains Swing classes?", ["java.awt.event", "java.sql", "javax.swing", "java.util"], 2],
    ["Swing & Databases", "What does JDBC stand for?", ["Java Data Base Control", "Java Database Connectivity", "Java Document Builder Class", "Joint Database Connector"], 1],
    ["Swing & Databases", "Which SQL keyword combines rows from two tables?", ["MERGE", "UNION ALL", "JOIN", "GROUP"], 2],
  ];
  for (const [categoryName, text, optionTexts, correct] of seed) {
    let category = data.categories.find(c => c.name === categoryName);
    if (category === undefined) {
      category = { id: data.categories.length + 1, name: categoryName };
      data.categories.push(category);
    }
    const question = { id: data.questions.length + 1, category_id: category.id, question_text: text };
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
      text: question.question_text,
      options: options.map(o => o.option_text),
      correctIndex: options.findIndex(o => o.is_correct === 1),
    };
  });
}

// The quiz logic: current question, score, answer checking and restart.
const questions = loadQuestions();
let index = 0;
let score = 0;

const byId = id => document.getElementById(id);
const quizScreen = byId("quiz-screen");
const resultScreen = byId("result-screen");

function showQuestion() {
  const question = questions[index];
  byId("category").textContent = question.category;
  byId("number").textContent = index + 1;
  byId("total").textContent = questions.length;
  byId("score").textContent = score;
  byId("question-text").textContent = question.text;
  byId("message").textContent = "";
  const optionsBox = byId("options");
  optionsBox.textContent = "";
  question.options.forEach((optionText, i) => {
    const label = document.createElement("label");
    const radio = document.createElement("input");
    radio.type = "radio";
    radio.name = "option";
    radio.value = i;
    label.appendChild(radio);
    label.appendChild(document.createTextNode(optionText));
    optionsBox.appendChild(label);
  });
  byId("next").textContent = index === questions.length - 1 ? "Finish" : "Next";
}

function nextQuestion() {
  const chosen = document.querySelector('input[name="option"]:checked');
  if (chosen === null) {
    byId("message").textContent = "Please choose an answer first.";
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
  quizScreen.hidden = true;
  resultScreen.hidden = false;
  byId("result").textContent = "Your score: " + score + " / " + total;
  byId("saved").textContent = "Saved to attempts: " + score + " / " + total + " at " + new Date(attempt.taken_at).toLocaleString();
}

function restart() {
  index = 0;
  score = 0;
  resultScreen.hidden = true;
  quizScreen.hidden = false;
  showQuestion();
}

byId("next").addEventListener("click", nextQuestion);
byId("restart").addEventListener("click", restart);
showQuestion();
