// Quizenza web — the quiz: pick a grade and subject, answer with a timer,
// resume an unfinished round, read the explanation, and review mistakes.

(function () {
  const QZ = window.QZ;
  const byId = (id) => document.getElementById(id);

  // Other parts of the app can listen for a finished round.
  QZ.finished = QZ.finished || [];

  // Seconds a question gets, by level.
  const LIMIT = { easy: 40, medium: 55, hard: 70 };

  let timer = null;

  // ------------------------------------------------------------- home view

  QZ.register("home", { render: renderHome });

  function renderHome() {
    const slot = byId("resume-slot");
    const session = QZ.state.session;
    if (!session || !session.items || session.index >= session.items.length) {
      slot.innerHTML = "";
      return;
    }
    const config = session.config;
    const text = QZ.t("resumeText", {
      subject: QZ.label(QZ.bank.subjects, config.subject),
      at: session.index + 1,
      total: session.items.length,
    });
    slot.innerHTML =
      '<div class="card resume">' +
      '<div class="resume-text"><b>' + QZ.esc(QZ.t("resumeTitle")) + "</b><span>" + QZ.esc(text) + "</span></div>" +
      '<div class="row">' +
      '<button class="btn small" id="resume-go" type="button">' + QZ.esc(QZ.t("resume")) + "</button>" +
      '<button class="btn ghost small" id="resume-drop" type="button">' + QZ.esc(QZ.t("discard")) + "</button>" +
      "</div></div>";
    byId("resume-go").addEventListener("click", () => QZ.go("quiz"));
    byId("resume-drop").addEventListener("click", () => {
      QZ.state.session = null;
      QZ.save();
      renderHome();
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    const start = byId("start-cta");
    if (start) start.addEventListener("click", () => QZ.go("setup"));
  });

  // ------------------------------------------------------------ setup view

  QZ.register("setup", { render: renderSetup });

  function chips(container, items, selected, onPick) {
    container.innerHTML = items
      .map((item) => {
        const on = item.id === selected;
        const badge = item.count === undefined ? "" : '<i class="num">' + item.count + "</i>";
        return (
          '<button class="chip-btn' + (on ? " on" : "") + (item.disabled ? " off" : "") +
          '" type="button" data-id="' + QZ.esc(item.id) + '"' + (item.disabled ? " disabled" : "") + ">" +
          QZ.esc(item.label) + badge + "</button>"
        );
      })
      .join("");
    container.querySelectorAll(".chip-btn").forEach((button) => {
      button.addEventListener("click", () => onPick(button.dataset.id));
    });
  }

  function renderSetup() {
    const setup = QZ.state.lastSetup;
    const bank = QZ.bank;

    chips(
      byId("grade-chips"),
      bank.grades.map((grade) => ({ id: grade.id, label: QZ.pick(grade) })),
      setup.grade,
      (id) => {
        setup.grade = id;
        QZ.save();
        renderSetup();
      }
    );

    // A subject shows how many questions this grade and level can offer.
    const pool = QZ.allQuestions().filter((question) => (question.grades || []).indexOf(setup.grade) !== -1);
    chips(
      byId("subject-chips"),
      bank.subjects.map((subject) => {
        const count = pool.filter((question) => {
          if (question.subject !== subject.id) return false;
          return setup.level === "all" || question.level === setup.level;
        }).length;
        return { id: subject.id, label: QZ.pick(subject), count: count, disabled: count === 0 };
      }),
      setup.subject,
      (id) => {
        setup.subject = id;
        QZ.save();
        renderSetup();
      }
    );

    const levels = [{ id: "all", label: QZ.t("allLevels") }].concat(
      bank.levels.map((level) => ({ id: level.id, label: QZ.pick(level) }))
    );
    chips(byId("level-chips"), levels, setup.level, (id) => {
      setup.level = id;
      QZ.save();
      renderSetup();
    });

    chips(
      byId("mode-chips"),
      [
        { id: "exam", label: QZ.t("modeExam") },
        { id: "practice", label: QZ.t("modePractice") },
      ],
      setup.mode || "exam",
      (id) => {
        setup.mode = id;
        QZ.save();
        renderSetup();
      }
    );

    const available = QZ.filterQuestions(setup).length;
    const counts = [5, 10, 15].filter((value) => value <= available).map((value) => ({ id: String(value), label: String(value) }));
    counts.push({ id: "all", label: QZ.t("all") + " (" + available + ")" });
    if (!counts.some((item) => item.id === String(setup.count))) setup.count = available >= 10 ? 10 : available;
    chips(byId("count-chips"), counts, String(setup.count), (id) => {
      setup.count = id === "all" ? "all" : Number(id);
      QZ.save();
      renderSetup();
    });

    byId("avail").textContent = available ? QZ.t("available", { n: available }) : QZ.t("none");
    byId("begin").disabled = available === 0;
  }

  document.addEventListener("DOMContentLoaded", () => {
    const begin = byId("begin");
    if (begin) begin.addEventListener("click", () => startRun());
  });

  // --------------------------------------------------------- the round

  function startRun(chosen) {
    const config = Object.assign({}, chosen || QZ.state.lastSetup);
    beginRound(config, QZ.filterQuestions(config));
  }

  // A round built from a fixed set of questions, such as the favourites.
  QZ.startFrom = function (ids) {
    const config = Object.assign({}, QZ.state.lastSetup, { count: "all" });
    const pool = (ids || []).map((id) => QZ.questionById(id)).filter(Boolean);
    beginRound(config, pool);
  };

  // Start a round from the saved setup (used by the teacher join code).
  QZ.startSetup = function () {
    startRun();
  };

  function beginRound(config, pool) {
    if (!pool.length) return;
    const count = config.count === "all" ? pool.length : Math.min(config.count, pool.length);
    const items = QZ.shuffle(pool)
      .slice(0, count)
      .map((question) => ({
        qid: question.id,
        order: QZ.shuffle([0, 1, 2, 3]),
        limit: LIMIT[question.level] || 45,
      }));
    QZ.state.session = {
      config: config,
      items: items,
      index: 0,
      answers: [],
      startedAt: Date.now(),
      left: items[0].limit * 1000,
      cheat: { blurs: 0 },
    };
    QZ.save();
    QZ.go("quiz");
  }

  QZ.register("quiz", { render: renderQuiz });

  function session() {
    return QZ.state.session;
  }

  function renderQuiz() {
    const round = session();
    if (!round || !round.items || !round.items.length) {
      QZ.go("setup");
      return;
    }
    if (round.index >= round.items.length) {
      finishRun();
      return;
    }
    drawQuestion();
  }

  function drawQuestion() {
    const round = session();
    const item = round.items[round.index];
    const question = QZ.questionById(item.qid);
    if (!question) {
      round.index++;
      QZ.save();
      renderQuiz();
      return;
    }
    const text = QZ.pick(question);

    byId("q-subject").textContent =
      QZ.label(QZ.bank.subjects, question.subject) + " · " + QZ.label(QZ.bank.levels, question.level);
    byId("number").textContent = round.index + 1;
    byId("total").textContent = round.items.length;
    byId("score").textContent = scoreOf(round);
    byId("bar").style.width = (round.index / round.items.length) * 100 + "%";
    document.body.classList.add("locked");
    byId("question-text").textContent = text.q;

    const star = byId("fav");
    const saved = (QZ.state.favourites || []).indexOf(item.qid) !== -1;
    star.dataset.qid = item.qid;
    star.textContent = saved ? "★" : "☆";
    star.classList.toggle("on", saved);

    byId("options").innerHTML = item.order
      .map((optionIndex, position) => {
        return (
          '<button class="opt" type="button" data-pos="' + position + '">' +
          '<i class="key">' + "ABCD".charAt(position) + "</i>" +
          '<span class="txt">' + QZ.esc(text.options[optionIndex]) + "</span>" +
          "</button>"
        );
      })
      .join("");

    byId("options").querySelectorAll(".opt").forEach((button) => {
      button.addEventListener("click", () => answer(Number(button.dataset.pos)));
    });

    byId("explain").hidden = true;
    byId("explain").innerHTML = "";
    const next = byId("next");
    next.disabled = true;
    next.textContent = round.index === round.items.length - 1 ? QZ.t("last") : QZ.t("next");

    clearInterval(timer);
    if ((round.config.mode || "exam") === "practice") {
      byId("timer").hidden = true;
    } else {
      byId("timer").hidden = false;
      startTimer(item);
    }
  }

  function scoreOf(round) {
    return round.answers.filter((answer) => answer.chosen !== null && answer.chosen === answer.correctPos).length;
  }

  function startTimer(item) {
    clearInterval(timer);
    const box = byId("timer");
    const value = byId("timer-val");
    box.hidden = false;
    const paintTimer = () => {
      const left = Math.max(0, session().left);
      value.textContent = QZ.fmtDuration(Math.ceil(left / 1000));
      box.classList.toggle("low", left <= 10000);
    };
    paintTimer();
    const startedAt = Date.now();
    let last = session().left;
    timer = setInterval(() => {
      const round = session();
      if (!round || round.index >= round.items.length) {
        clearInterval(timer);
        return;
      }
      round.left = last - (Date.now() - startedAt);
      paintTimer();
      if (round.left <= 0) {
        clearInterval(timer);
        answer(null);
      }
    }, 200);
  }

  function answer(position) {
    const round = session();
    if (!round) return;
    const item = round.items[round.index];
    if (round.answers.length > round.index) return; // already answered
    const question = QZ.questionById(item.qid);
    const correctPos = item.order.indexOf(question.correct);
    const chosen = position === null ? null : position;
    const timedOut = position === null;

    round.answers.push({
      qid: item.qid,
      order: item.order,
      chosen: chosen,
      correctPos: correctPos,
      timedOut: timedOut,
      ms: item.limit * 1000 - Math.max(0, round.left),
    });
    QZ.save();
    clearInterval(timer);

    if (chosen === correctPos) QZ.sound.correct();
    else QZ.sound.wrong();

    byId("options").querySelectorAll(".opt").forEach((button) => {
      const pos = Number(button.dataset.pos);
      button.disabled = true;
      if (pos === correctPos) button.classList.add("right");
      if (pos === chosen && chosen !== correctPos) button.classList.add("bad");
    });

    const text = QZ.pick(question);
    const good = chosen === correctPos;
    byId("explain").hidden = false;
    byId("explain").innerHTML =
      '<p class="verdict ' + (good ? "good" : "bad") + '">' +
      QZ.esc(good ? QZ.t("correct") : timedOut ? QZ.t("timedOut") : QZ.t("wrong")) + "</p>" +
      (good ? "" : '<p class="answer"><span>' + QZ.esc(QZ.t("correctAnswer")) + ":</span> " +
        QZ.esc(text.options[item.order[correctPos]]) + "</p>") +
      '<p class="why"><span>' + QZ.esc(QZ.t("explain")) + ":</span> " + QZ.esc(text.why) + "</p>";

    byId("score").textContent = scoreOf(round);
    byId("bar").style.width = ((round.index + 1) / round.items.length) * 100 + "%";
    byId("next").disabled = false;
    byId("next").focus({ preventScroll: true });
  }

  document.addEventListener("visibilitychange", () => {
    const round = QZ.state.session;
    if (!document.hidden || !round || QZ.current() !== "quiz") return;
    round.cheat = round.cheat || { blurs: 0 };
    round.cheat.blurs++;
    QZ.save();
  });

  document.addEventListener("copy", (event) => {
    if (QZ.current() === "quiz") event.preventDefault();
  });

  document.addEventListener("DOMContentLoaded", () => {
    const next = byId("next");
    if (next) {
      next.addEventListener("click", () => {
        const round = session();
        if (!round) return;
        round.index++;
        round.left = round.items[Math.min(round.index, round.items.length - 1)].limit * 1000;
        QZ.save();
        if (round.index >= round.items.length) finishRun();
        else drawQuestion();
      });
    }
    const star = byId("fav");
    if (star) {
      star.addEventListener("click", () => {
        const id = star.dataset.qid;
        if (!id) return;
        if (!Array.isArray(QZ.state.favourites)) QZ.state.favourites = [];
        const list = QZ.state.favourites;
        const at = list.indexOf(id);
        if (at === -1) list.push(id);
        else list.splice(at, 1);
        QZ.save();
        star.textContent = at === -1 ? "★" : "☆";
        star.classList.toggle("on", at === -1);
        QZ.sound.tap();
      });
    }
    const quit = byId("quit");
    if (quit) {
      quit.addEventListener("click", () => {
        clearInterval(timer);
        document.body.classList.remove("locked");
        QZ.go("home");
      });
    }
    const again = byId("again");
    if (again) {
      again.addEventListener("click", () => {
        const attempt = lastAttempt();
        const config = attempt
          ? { grade: attempt.grade, subject: attempt.subject, level: attempt.level, count: attempt.total, mode: attempt.mode }
          : null;
        startRun(config);
      });
    }
    const change = byId("change");
    if (change) change.addEventListener("click", () => QZ.go("setup"));
    const review = byId("review-btn");
    if (review) review.addEventListener("click", () => QZ.go("review"));
    const back = byId("back-result");
    if (back) back.addEventListener("click", () => QZ.go("result"));
  });

  // ------------------------------------------------------------- result

  function finishRun() {
    clearInterval(timer);
    document.body.classList.remove("locked");
    const round = session();
    if (!round) {
      QZ.go("result");
      return;
    }

    // A duel is played twice on the same questions, one player after the other.
    if ((round.config.mode || "exam") === "duel" && round.duel) {
      const duel = round.duel;
      if (duel.turn === 1) {
        duel.p1.score = scoreOf(round);
        duel.p1.total = round.items.length;
        duel.turn = 2;
        round.index = 0;
        round.answers = [];
        round.startedAt = Date.now();
        round.cheat = { blurs: 0 };
        round.items = round.items.map((item) => ({ qid: item.qid, order: QZ.shuffle([0, 1, 2, 3]), limit: item.limit }));
        round.left = round.items[0].limit * 1000;
        QZ.save();
        QZ.go("quiz");
        QZ.toast(QZ.t("duelTurn", { name: duel.p2.name }));
        return;
      }
      duel.p2.score = scoreOf(round);
      duel.p2.total = round.items.length;
      QZ.duel = duel;
      QZ.state.session = null;
      QZ.save();
      QZ.go("duel");
      return;
    }
    const attempt = {
      id: "a" + Date.now(),
      at: new Date().toISOString(),
      grade: round.config.grade,
      subject: round.config.subject,
      level: round.config.level,
      mode: round.config.mode || "exam",
      score: scoreOf(round),
      total: round.items.length,
      seconds: Math.round((Date.now() - round.startedAt) / 1000),
      cheat: (round.cheat && round.cheat.blurs) || 0,
      answers: round.answers,
    };
    QZ.state.attempts.push(attempt);
    if (QZ.state.attempts.length > 200) QZ.state.attempts = QZ.state.attempts.slice(-200);
    QZ.state.session = null;
    QZ.lastResult = attempt;
    QZ.save();
    QZ.finished.forEach((fn) => {
      try {
        fn(attempt);
      } catch (error) {
        // a listener must never break the result screen
      }
    });
    QZ.sound.finish();
    QZ.go("result");
  }

  QZ.register("result", { render: renderResult });

  function lastAttempt() {
    if (QZ.lastResult) return QZ.lastResult;
    const attempts = QZ.state.attempts;
    return attempts.length ? attempts[attempts.length - 1] : null;
  }

  function renderResult() {
    document.body.classList.remove("locked");
    const attempt = lastAttempt();
    if (!attempt) {
      QZ.go("home");
      return;
    }
    QZ.lastResult = attempt;
    const percent = attempt.total ? Math.round((attempt.score / attempt.total) * 100) : 0;
    byId("pct").textContent = percent + "%";
    byId("ring").style.setProperty("--value", percent * 3.6 + "deg");
    byId("result-line").textContent = QZ.t("scoreOf", { a: attempt.score, b: attempt.total });
    byId("result-msg").textContent =
      percent === 100 ? QZ.t("perfect") : percent >= 80 ? QZ.t("great") : percent >= 50 ? QZ.t("good") : QZ.t("low");

    const wrong = wrongAnswers(attempt);
    const avg = attempt.answers.length ? attempt.seconds / attempt.answers.length : 0;
    byId("stats").innerHTML = [
      [QZ.t("statCorrect"), attempt.score],
      [QZ.t("statWrong"), attempt.total - attempt.score],
      [QZ.t("statTime"), QZ.fmtDuration(attempt.seconds)],
      [QZ.t("statAvg"), QZ.fmtDuration(avg)],
    ]
      .map((pair) => "<li><span>" + QZ.esc(pair[0]) + "</span><b>" + QZ.esc(pair[1]) + "</b></li>")
      .join("");

    const notes = [];
    if ((attempt.mode || "exam") === "practice") notes.push(QZ.t("practiceNote"));
    if (attempt.cheat) notes.push(QZ.t("cheatNote", { n: attempt.cheat }));
    const note = byId("result-note");
    note.hidden = notes.length === 0;
    note.textContent = notes.join(" ");

    byId("cert-btn").hidden = percent < 60;
    byId("share-btn").textContent = QZ.t("shareBtn");
    byId("cert-btn").textContent = QZ.t("certBtn");

    const review = byId("review-btn");
    review.hidden = wrong.length === 0;
    review.textContent = QZ.t("reviewCount", { n: wrong.length });
    const again = byId("again");
    again.textContent = QZ.t("again");
  }

  function wrongAnswers(attempt) {
    return (attempt.answers || []).filter((answer) => answer.chosen === null || answer.chosen !== answer.correctPos);
  }

  // ------------------------------------------------------------- review

  QZ.register("review", { render: renderReview });

  function renderReview() {
    const attempt = lastAttempt();
    const list = byId("review-list");
    if (!attempt) {
      list.innerHTML = "";
      return;
    }
    const wrong = wrongAnswers(attempt);
    if (!wrong.length) {
      list.innerHTML = '<p class="hint">' + QZ.esc(QZ.t("nothingWrong")) + "</p>";
      return;
    }
    list.innerHTML = wrong
      .map((answer) => {
        const question = QZ.questionById(answer.qid);
        if (!question) return "";
        const text = QZ.pick(question);
        const order = answer.order;
        const chosenText = order && answer.chosen !== null ? text.options[order[answer.chosen]] : null;
        return (
          '<div class="rev">' +
          '<p class="rev-sub">' + QZ.esc(QZ.label(QZ.bank.subjects, question.subject)) + "</p>" +
          '<p class="rev-q">' + QZ.esc(text.q) + "</p>" +
          '<p class="answer"><span>' + QZ.esc(QZ.t("yourAnswer")) + ":</span> " +
          QZ.esc(chosenText === null ? QZ.t("noAnswer") : chosenText) + "</p>" +
          '<p class="answer good"><span>' + QZ.esc(QZ.t("correctAnswer")) + ":</span> " +
          QZ.esc(text.options[question.correct]) + "</p>" +
          '<p class="why"><span>' + QZ.esc(QZ.t("explain")) + ":</span> " + QZ.esc(text.why) + "</p>" +
          "</div>"
        );
      })
      .join("");
  }
})();
