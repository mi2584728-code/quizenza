// Quizenza: the browser version of the Quizenza quiz site.
// The course bank lives in questions.json; a PDF the visitor loads replaces it for that
// visit. Answers are scored here, attempts stay in this browser, and no file is uploaded.

const ATTEMPT_KEY = "quizenza_attempts";
const PDF_LIB = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/";
const MINUTES = [5, 10, 15, 20, 30];
const byId = id => document.getElementById(id);

// The interface in the two languages, and the language the visitor picked last time.
const TEXT = {
  en: {
    tag: "Practice quizzes", eyebrow: "Quiz builder",
    title: "Test what you know, one question at a time.",
    lead: "JavaScript practice from the course sheet, on a clock you set yourself.",
    facts: ["Random order every visit", "Explanation after every answer", "Scored instantly"],
    setup: "Set up your round",
    dropTitle: "Drop a PDF here, or click to choose",
    dropHint: "PDF only. The file stays on your device.",
    timeLabel: "Time limit", start: "Start round", min: "min", nopdf: "Please choose a PDF file.",
    reading: "Reading the questions from your PDF…",
    readOk: "{n} questions read from {name}",
    readFail: "No questions could be read from that PDF. The course bank is still in use.",
    bankOk: "{n} questions from the course bank",
    bankFail: "The course bank could not be loaded. A short built-in set is in use.",
    score: "Score", next: "Next", finish: "Finish", pick: "Please choose an answer first.",
    right: "Correct.", wrong: "Not quite.", answerIs: " The answer: ",
    timeup: "Time ran out.", done: "Round complete",
    your: "Your score: ", saved: "Saved to attempts: ",
    restart: "New round", foot: "A practice site for JavaScript fundamentals.", other: "العربية",
  },
  ar: {
    tag: "اختبارات تدريبية", eyebrow: "بناء الاختبار",
    title: "اختبر معرفتك، سؤالاً بعد سؤال.",
    lead: "تدريب على جافاسكربت من ورقة المادة، على مؤقّت تحدّده أنت.",
    facts: ["ترتيب عشوائي في كل زيارة", "شرح بعد كل إجابة", "تصحيح فوري"],
    setup: "جهّز جولتك",
    dropTitle: "أفلت ملف PDF هنا أو اضغط للاختيار",
    dropHint: "ملفات PDF فقط. الملف يبقى على جهازك.",
    timeLabel: "مدة الاختبار", start: "ابدأ الجولة", min: "دقيقة", nopdf: "اختر ملف PDF من فضلك.",
    reading: "جارٍ قراءة الأسئلة من ملفك…",
    readOk: "تمت قراءة {n} سؤالاً من {name}",
    readFail: "لم نتمكّن من قراءة أسئلة هذا الملف. ما زلنا نستخدم بنك أسئلة المادة.",
    bankOk: "{n} سؤالاً من بنك أسئلة المادة",
    bankFail: "لم نتمكّن من تحميل بنك الأسئلة. نستخدم مجموعة مدمجة قصيرة.",
    score: "النقاط", next: "التالي", finish: "إنهاء", pick: "اختر إجابة أولاً.",
    right: "إجابة صحيحة.", wrong: "إجابة غير صحيحة.", answerIs: " الإجابة الصحيحة: ",
    timeup: "انتهى الوقت.", done: "انتهت الجولة",
    your: "نتيجتك: ", saved: "محفوظة في المحاولات: ",
    restart: "جولة جديدة", foot: "موقع تدريب على أساسيات جافاسكربت.", other: "English",
  },
};
let lang = localStorage.getItem("quizenza_lang") === "ar" ? "ar" : "en";
const t = key => TEXT[lang][key];
const fill = (template, values) => template.replace(/\{(\w+)\}/g, (whole, key) =>
  values[key] === undefined ? whole : values[key]);

// Used only if questions.json cannot be fetched, so the page still runs.
const BUILT_IN = [
  ["Which keyword declares a block-scoped variable?", ["var", "let", "global", "static"], 1],
  ["What does typeof \"50\" return?", ["number", "string", "object", "undefined"], 1],
  ["Which method adds an item to the end of an array?", ["push", "pop", "shift", "slice"], 0],
  ["Which operator compares value and type?", ["==", "=", "===", "!="], 2],
].map(([text, options, correct]) => ({ category: "JavaScript", categoryAr: "جافاسكربت", text, options, correct }));

// The questions this visit uses, the line that says where they came from, and the round.
let bank = BUILT_IN;
let source = { key: "bankFail", values: {} };
let questions = [];
let index = 0;
let score = 0;
let chosen = -1;
let lastAttempt = null;
let limit = 10;
let endAt = 0;
let clockId = null;

// Put the picked language on the page and swap every label that carries a data-t key.
function paint() {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  document.querySelectorAll("[data-t]").forEach(element => {
    element.textContent = t(element.dataset.t);
  });
  byId("lang").textContent = t("other");
  byId("facts").innerHTML = t("facts").map(fact => "<li>" + fact + "</li>").join("");
  paintSource();
  buildTimes();
}

// The line that says where the questions came from, so a failed upload never looks like a good one.
function paintSource() {
  byId("source").textContent = fill(t(source.key), source.values);
  const loaded = source.key === "readOk" || source.key === "bankOk";
  byId("source").className = loaded ? "source ok" : "source bad";
}

// The time chips, rebuilt whenever the language changes.
function buildTimes() {
  byId("times").innerHTML = MINUTES.map(minutes => {
    const pressed = minutes === limit ? "true" : "false";
    const open = `<button class="time" type="button" data-minutes="${minutes}" aria-pressed="${pressed}">`;
    return open + `${minutes} ${t("min")}</button>`;
  }).join("");
}

function showQuestion(keep) {
  const question = questions[index];
  chosen = keep === true ? chosen : -1;
  byId("category").textContent = lang === "ar" ? question.categoryAr : question.category;
  byId("number").textContent = index + 1;
  byId("total").textContent = questions.length;
  byId("score").textContent = score;
  byId("question-text").textContent = question.text;
  byId("message").textContent = "";
  byId("bar").style.width = ((index + 1) / questions.length) * 100 + "%";
  byId("options").innerHTML = question.options.map((optionText, i) =>
    `<label dir="auto"><input type="radio" name="option" value="${i}">${optionText}</label>`).join("");
  if (chosen >= 0) {
    byId("options").querySelectorAll("input")[chosen].checked = true;
  }
  byId("next").textContent = index === questions.length - 1 ? t("finish") : t("next");
  paintFeedback();
}

// The right and wrong marks on the options, and the explanation under them.
function paintFeedback() {
  const question = questions[index];
  const labels = byId("options").querySelectorAll("label");
  labels.forEach((label, i) => {
    label.classList.toggle("right", chosen >= 0 && i === question.correct);
    label.classList.toggle("wrong", chosen >= 0 && i === chosen && chosen !== question.correct);
  });
  byId("options").classList.toggle("locked", chosen >= 0);
  byId("reveal").hidden = chosen < 0;
  if (chosen < 0) {
    return;
  }
  const right = chosen === question.correct;
  byId("verdict").textContent = right ? t("right") : t("wrong") + t("answerIs") + question.options[question.correct];
  byId("why").textContent = question.why === undefined ? "" : question.why;
  byId("reveal").className = right ? "reveal right" : "reveal wrong";
}

// One answer per question: the score is counted here, and the explanation shows at once.
function chooseAnswer(event) {
  if (chosen >= 0 || event.target.name !== "option") {
    return;
  }
  chosen = Number(event.target.value);
  score += chosen === questions[index].correct ? 1 : 0;
  byId("score").textContent = score;
  paintFeedback();
}

function nextQuestion() {
  if (chosen < 0) {
    byId("message").textContent = t("pick");
    return;
  }
  index++;
  if (index < questions.length) {
    showQuestion();
  } else {
    finishQuiz(false);
  }
}

// The countdown: the clock on screen, and the moment the round ends by itself.
function tick() {
  const left = Math.max(0, Math.round((endAt - Date.now()) / 1000));
  byId("clock").textContent = pad(Math.floor(left / 60)) + ":" + pad(left % 60);
  byId("clock").classList.toggle("low", left <= 60);
  if (left === 0) {
    finishQuiz(true);
  }
}

function pad(number) {
  return String(number).padStart(2, "0");
}

// Setup hands over to the round: a fresh shuffle, counters at zero, the clock running.
function startRound() {
  questions = shuffle(bank).slice(0, 10);
  index = 0;
  score = 0;
  lastAttempt = null;
  endAt = Date.now() + limit * 60000;
  byId("hero").hidden = true;
  byId("setup-screen").hidden = true;
  byId("result-screen").hidden = true;
  byId("quiz-screen").hidden = false;
  showQuestion();
  tick();
  clockId = setInterval(tick, 1000);
}

// Called once when the round ends, by the last answer or by the clock.
function finishQuiz(outOfTime) {
  clearInterval(clockId);
  const attempt = { score: score, total: questions.length, taken_at: new Date().toISOString() };
  const attempts = readAttempts();
  attempts.push(attempt);
  localStorage.setItem(ATTEMPT_KEY, JSON.stringify(attempts));
  lastAttempt = attempt;
  byId("quiz-screen").hidden = true;
  byId("result-screen").hidden = false;
  byId("note").textContent = outOfTime === true ? t("timeup") : "";
  showResult(attempt);
  if (score / questions.length >= 0.7) {
    celebrate();
  }
}

function readAttempts() {
  try {
    return JSON.parse(localStorage.getItem(ATTEMPT_KEY)) || [];
  } catch (error) {
    return [];
  }
}

// The score line and the saved attempt line, in the language on screen.
function showResult(attempt) {
  byId("result").innerHTML = t("your") + '<span dir="ltr">' + attempt.score + " / " + attempt.total + "</span>";
  byId("saved").innerHTML = t("saved") + '<span dir="ltr">' + attempt.score + " / " + attempt.total + " · " +
    new Date(attempt.taken_at).toLocaleString(lang === "ar" ? "ar-EG" : "en-GB") + "</span>";
}

function restart() {
  clearInterval(clockId);
  lastAttempt = null;
  byId("result-screen").hidden = true;
  byId("quiz-screen").hidden = true;
  byId("setup-screen").hidden = false;
  byId("hero").hidden = false;
}

// Switch language without losing the question on screen or the answer already given.
function setLanguage(next) {
  lang = next;
  localStorage.setItem("quizenza_lang", lang);
  paint();
  if (lastAttempt !== null) {
    showResult(lastAttempt);
  } else if (byId("quiz-screen").hidden === false) {
    showQuestion(true);
  }
}

// A fresh question order for every round, so two visitors never see the same sequence.
function shuffle(items) {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// ---- the course bank, and a PDF the visitor brings ----
async function loadBank() {
  try {
    const data = await (await fetch("questions.json")).json();
    const items = data.mcq.map(item => ({
      category: item.topic,
      categoryAr: item.topic,
      text: item.prompt,
      options: item.options,
      correct: item.correct,
      why: item.explanation,
    }));
    if (items.length === 0) {
      throw new Error("empty bank");
    }
    bank = items;
    source = { key: "bankOk", values: { n: items.length } };
  } catch (error) {
    bank = BUILT_IN;
    source = { key: "bankFail", values: {} };
  }
  paintSource();
}

// A sheet gives every question a header (set, topic, number, type), then the question
// with its code, then numbered options with a check mark on the right one.
const HEADER = /^(?:set\s*\d{1,2}\s*)+·.*\bq\s*\d+/i;
const SKIP_TYPE = /write\s*the\s*code/i;
const FURNITURE = /^(?:eng\.|javascript practice|<\/>|>_|set\s*\d+|set\s*\d+\s*>|\d{1,2}\s*\/\s*\d{1,3}$)/i;
const ARABIC = /[\u0600-\u06ff\ufb50-\ufdff\ufe70-\ufeff]/;
const OPTION = /^(\d{1,2})(?:\s+|$)/;
const CHECK = /[✓✔✅☑√]/;
const ROW_GAP = 20;

async function readPdf(file) {
  window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDF_LIB + "pdf.worker.min.js";
  const pdf = await window.pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const rows = [];
  for (let page = 1; page <= pdf.numPages; page++) {
    const content = await (await pdf.getPage(page)).getTextContent();
    rows.push(...itemsToLines(content.items));
  }
  return rows;
}

// Runs on one line share a height whatever order they arrive in. Touching runs are
// one word, a gap between them is a space, and the lines come back top to bottom.
function itemsToLines(items) {
  const rows = [];
  for (const item of items) {
    if (typeof item.str !== "string" || item.str.trim() === "") continue;
    const y = Math.round(item.transform[5]);
    const part = { x: item.transform[4], w: item.width, text: item.str.trim() };
    const row = rows.find(other => Math.abs(other.y - y) <= 3);
    if (row === undefined) rows.push({ y: y, parts: [part] });
    else row.parts.push(part);
  }
  rows.sort((a, b) => b.y - a.y);
  return rows.map(row => {
    let text = "";
    let end = 0;
    for (const part of row.parts.sort((a, b) => a.x - b.x)) {
      text += text !== "" && part.x - end > 2 ? " " + part.text : part.text;
      end = part.x + part.w;
    }
    return { y: row.y, text: text };
  });
}

// The option number nearest to a line, or -1 when every number is too far away.
function nearest(run, y) {
  let found = -1;
  let gap = ROW_GAP;
  run.forEach((entry, index) => {
    const distance = Math.abs(entry.y - y);
    if (distance <= gap) {
      gap = distance;
      found = index;
    }
  });
  return found;
}

// The run of numbers 1, 2, 3, 4 carrying the check mark is the options; a question's
// own numbered code lines are not.
function optionRun(candidates, rows) {
  const runs = [];
  for (const candidate of candidates) {
    const last = runs[runs.length - 1];
    if (last !== undefined && candidate.n === last[last.length - 1].n + 1) last.push(candidate);
    else if (candidate.n === 1) runs.push([candidate]);
  }
  const marked = runs.filter(run => rows.some(row => CHECK.test(row.text) && nearest(run, row.y) >= 0));
  const usable = marked.length > 0 ? marked : runs.filter(run => run.length > 1);
  return usable.length > 0 ? usable[usable.length - 1] : null;
}

function parseSheet(rows) {
  const blocks = [];
  for (const row of rows) {
    const text = row.text.replace(/\s+/g, " ").trim();
    if (HEADER.test(text)) {
      blocks.push({ topic: (text.split("·")[1] || "").trim(), keep: !SKIP_TYPE.test(text), rows: [] });
    } else if (blocks.length > 0 && !FURNITURE.test(text) && !ARABIC.test(text)) {
      blocks[blocks.length - 1].rows.push({ y: row.y, text: text });
    }
  }
  return blocks.filter(block => block.keep).map(toQuestion).filter(question => question !== null);
}

function toQuestion(block) {
  const rows = block.rows;
  const candidates = rows.map((row, i) => ({ i: i, n: OPTION.test(row.text) ? Number(OPTION.exec(row.text)[1]) : 0 }))
    .filter(candidate => candidate.n > 0);
  const found = optionRun(candidates, rows);
  if (found === null) return null;
  const run = found.map(candidate => ({ i: candidate.i, y: rows[candidate.i].y }));
  const starts = run.map(entry => entry.i);
  const parts = run.map(() => []);
  const question = [];
  let correct = -1;
  rows.forEach((row, i) => {
    const near = nearest(run, row.y);
    if (near >= 0) {
      const marked = CHECK.test(row.text);
      let clean = starts.includes(i) ? row.text.replace(OPTION, "") : row.text;
      if (marked) clean = clean.replace(CHECK, " ").replace(/\bcorrect\b/i, " ");
      parts[near].push(clean);
      if (marked) correct = near;
    } else if (i < run[0].i) {
      question.push(row.text);
    }
  });
  const text = question.reduce((all, line) => all === "" ? line : all + (OPTION.test(line) ? "\n" : " ") + line, "");
  const options = parts.map(part => part.join(" ").replace(/\s+/g, " ").trim());
  if (text === "" || options.length < 2 || correct < 0 || options.some(option => option === "")) return null;
  return { category: block.topic, categoryAr: block.topic, text: text, options: options, correct: correct };
}

// The PDF picker: the name and size are shown, the file is read here, and nothing is uploaded.
async function showFile(file) {
  const isPdf = file !== undefined && (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf"));
  if (!isPdf) {
    byId("setup-message").textContent = t("nopdf");
    return;
  }
  byId("setup-message").textContent = "";
  byId("file-info").hidden = false;
  byId("file-info").innerHTML = "<b></b><span></span>";
  byId("file-info").querySelector("b").textContent = file.name;
  byId("file-info").querySelector("span").textContent = fileSize(file.size);
  source = { key: "reading", values: {} };
  paintSource();
  let found = [];
  try {
    found = parseSheet(await readPdf(file));
  } catch (error) {
    found = [];
  }
  if (found.length === 0) {
    source = { key: "readFail", values: {} };
    paintSource();
    return;
  }
  bank = found;
  source = { key: "readOk", values: { n: found.length, name: file.name } };
  paintSource();
}

function fileSize(bytes) {
  const kb = Math.max(1, Math.round(bytes / 1024));
  return bytes < 1048576 ? kb + " KB" : (bytes / 1048576).toFixed(1) + " MB";
}

// Confetti for a high score: squares falling and spinning for a few seconds.
function celebrate() {
  const canvas = document.createElement("canvas");
  canvas.className = "confetti";
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  document.body.append(canvas);
  const brush = canvas.getContext("2d");
  const colors = ["#2ee6d6", "#f5a623", "#4d7cff", "#ffffff"];
  const bits = Array.from({ length: 150 }, () => ({
    x: Math.random() * canvas.width, y: -20 - Math.random() * canvas.height * 0.6,
    size: 5 + Math.random() * 8, vy: 1.8 + Math.random() * 2.8, vx: -1 + Math.random() * 2,
    angle: Math.random() * Math.PI, spin: -0.1 + Math.random() * 0.2,
    color: colors[Math.floor(Math.random() * colors.length)],
  }));
  let frame = 0;
  function draw() {
    if (canvas.isConnected === false) {
      return;
    }
    brush.clearRect(0, 0, canvas.width, canvas.height);
    for (const bit of bits) {
      bit.x += bit.vx; bit.y += bit.vy; bit.angle += bit.spin;
      brush.save(); brush.translate(bit.x, bit.y); brush.rotate(bit.angle);
      brush.fillStyle = bit.color; brush.fillRect(-bit.size / 2, -bit.size / 2, bit.size, bit.size * 1.4);
      brush.restore();
    }
    if (++frame < 280) {
      requestAnimationFrame(draw);
    } else {
      canvas.remove();
    }
  }
  draw();
}

byId("file").addEventListener("change", event => showFile(event.target.files[0]));
byId("drop").addEventListener("dragover", event => {
  event.preventDefault();
  byId("drop").classList.add("over");
});
byId("drop").addEventListener("dragleave", () => byId("drop").classList.remove("over"));
byId("drop").addEventListener("drop", event => {
  event.preventDefault();
  byId("drop").classList.remove("over");
  showFile(event.dataTransfer.files[0]);
});
byId("options").addEventListener("change", chooseAnswer);
byId("times").addEventListener("click", event => {
  const chip = event.target.closest(".time");
  if (chip !== null) {
    limit = Number(chip.dataset.minutes);
    buildTimes();
  }
});
byId("start").addEventListener("click", startRound);
byId("next").addEventListener("click", nextQuestion);
byId("restart").addEventListener("click", restart);
byId("lang").addEventListener("click", () => setLanguage(lang === "ar" ? "en" : "ar"));
paint();
loadBank();
