// Quizenza web — the teacher dashboard: class sessions with a join code,
// results on the board, CSV export, the teacher's own questions and a weekly
// report. Everything stays on the device that runs it.

(function () {
  const QZ = window.QZ;
  const byId = (id) => document.getElementById(id);
  const CODE_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

  const sessions = () => {
    if (!QZ.state.sessions || typeof QZ.state.sessions !== "object") QZ.state.sessions = {};
    return QZ.state.sessions;
  };

  const percentOf = (result) => (result.total ? Math.round((result.score / result.total) * 100) : 0);

  function makeCode() {
    let code = "";
    do {
      code = "";
      for (let i = 0; i < 5; i++) code += CODE_LETTERS.charAt(Math.floor(Math.random() * CODE_LETTERS.length));
    } while (sessions()[code]);
    return code;
  }

  function setupLine() {
    const setup = QZ.state.lastSetup;
    return QZ.t("setupLine", {
      grade: QZ.label(QZ.bank.grades, setup.grade),
      subject: QZ.label(QZ.bank.subjects, setup.subject),
      level: setup.level === "all" ? QZ.t("allLevels") : QZ.label(QZ.bank.levels, setup.level),
      count: setup.count === "all" ? QZ.t("all") : setup.count,
    });
  }

  // ------------------------------------------------------------- the view

  QZ.register("teacher", { render: renderTeacher });

  function renderTeacher() {
    byId("teacher-setup").textContent = setupLine();
    const made = byId("session-made");
    if (QZ.madeCode) {
      made.hidden = false;
      made.textContent = QZ.t("sessionMade", { code: QZ.madeCode });
    } else {
      made.hidden = true;
    }
    renderSessions();
    renderCustom();
    renderReport();
    fillSelects();
  }

  function renderSessions() {
    const box = byId("session-list");
    const list = Object.values(sessions()).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    if (!list.length) {
      box.innerHTML = '<p class="hint">' + QZ.esc(QZ.t("noSessions")) + "</p>";
      return;
    }
    box.innerHTML = list
      .map((session) => {
        const results = (session.results || []).slice().sort((a, b) => percentOf(b) - percentOf(a));
        const rows = results.length
          ? results
              .map((result, index) => {
                return (
                  '<li class="board-row">' +
                  '<span class="rank' + (index < 3 ? " top" : "") + '">' + (index + 1) + "</span>" +
                  '<span class="board-main"><b>' + QZ.esc(result.name) + "</b><i>" + QZ.esc(QZ.fmtDate(result.at)) + "</i></span>" +
                  '<span class="board-score"><b>' + percentOf(result) + "%</b><i>" +
                  QZ.esc(QZ.t("scoreOf", { a: result.score, b: result.total })) + "</i></span>" +
                  "</li>"
                );
              })
              .join("")
          : '<li class="empty">' + QZ.esc(QZ.t("noResults")) + "</li>";
        return (
          '<div class="session">' +
          '<div class="session-head"><span class="code-chip">' + QZ.esc(session.code) + "</span>" +
          "<span>" + QZ.esc(QZ.label(QZ.bank.subjects, session.subject)) + " · " +
          QZ.esc(QZ.t("resultsCount", { n: results.length })) + "</span></div>" +
          '<ol class="board">' + rows + "</ol>" +
          '<div class="row">' +
          '<button class="btn small" data-board="' + QZ.esc(session.code) + '" type="button">' + QZ.esc(QZ.t("boardBtn")) + "</button>" +
          '<button class="btn ghost small" data-csv="' + QZ.esc(session.code) + '" type="button">' + QZ.esc(QZ.t("csvBtn")) + "</button>" +
          '<button class="btn ghost small" data-drop="' + QZ.esc(session.code) + '" type="button">' + QZ.esc(QZ.t("deleteSession")) + "</button>" +
          "</div></div>"
        );
      })
      .join("");

    box.querySelectorAll("[data-board]").forEach((button) => {
      button.addEventListener("click", () => {
        QZ.boardCode = button.dataset.board;
        QZ.go("board");
      });
    });
    box.querySelectorAll("[data-csv]").forEach((button) => {
      button.addEventListener("click", () => downloadCsv(button.dataset.csv));
    });
    box.querySelectorAll("[data-drop]").forEach((button) => {
      button.addEventListener("click", () => {
        delete sessions()[button.dataset.drop];
        QZ.save();
        renderSessions();
      });
    });
  }

  // -------------------------------------------------------------- the board

  QZ.register("board", { render: renderBoard });

  function renderBoard() {
    const session = sessions()[QZ.boardCode];
    if (!session) {
      QZ.go("teacher");
      return;
    }
    byId("board-title").textContent = QZ.t("sessionBoard", { code: session.code });
    paintBoard(session);
    clearInterval(QZ.boardTimer);
    QZ.boardTimer = setInterval(() => {
      const fresh = sessions()[QZ.boardCode];
      if (!fresh || QZ.current() !== "board") {
        clearInterval(QZ.boardTimer);
        return;
      }
      paintBoard(fresh);
    }, 3000);
  }

  function paintBoard(session) {
    const results = (session.results || []).slice().sort((a, b) => percentOf(b) - percentOf(a));
    const list = byId("board-list");
    if (!results.length) {
      list.innerHTML = '<li class="empty">' + QZ.esc(QZ.t("noResults")) + "</li>";
      return;
    }
    list.innerHTML = results
      .map((result, index) => {
        return (
          '<li class="board-row big">' +
          '<span class="rank' + (index < 3 ? " top" : "") + '">' + (index + 1) + "</span>" +
          '<span class="board-main"><b>' + QZ.esc(result.name) + "</b><i>" + QZ.esc(QZ.fmtDate(result.at)) + "</i></span>" +
          '<span class="board-score"><b>' + percentOf(result) + "%</b><i>" +
          QZ.esc(QZ.t("scoreOf", { a: result.score, b: result.total })) + "</i></span>" +
          "</li>"
        );
      })
      .join("");
  }

  // ----------------------------------------------------------------- CSV

  function downloadCsv(code) {
    const session = sessions()[code];
    if (!session) return;
    const rows = [["code", "name", "score", "total", "percent", "seconds", "taken_at", "subject", "grade"]];
    (session.results || []).forEach((result) => {
      rows.push([
        session.code,
        result.name,
        result.score,
        result.total,
        percentOf(result),
        result.seconds,
        result.at,
        session.subject,
        session.grade,
      ]);
    });
    const csv = "\uFEFF" + rows
      .map((row) => row.map((cell) => '"' + String(cell === undefined ? "" : cell).replace(/"/g, '""') + '"').join(","))
      .join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "quizenza-" + session.code + ".csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  // ------------------------------------------------------- my own questions

  function fillSelects() {
    const grade = byId("q-grade");
    const subject = byId("q-subject");
    const level = byId("q-level");
    if (grade.options.length) return;
    grade.innerHTML = QZ.bank.grades.map((item) => '<option value="' + item.id + '">' + QZ.esc(QZ.pick(item)) + "</option>").join("");
    subject.innerHTML = QZ.bank.subjects.map((item) => '<option value="' + item.id + '">' + QZ.esc(QZ.pick(item)) + "</option>").join("");
    level.innerHTML = QZ.bank.levels.map((item) => '<option value="' + item.id + '">' + QZ.esc(QZ.pick(item)) + "</option>").join("");
    grade.value = QZ.state.lastSetup.grade;
    subject.value = QZ.state.lastSetup.subject;
  }

  function renderCustom() {
    const box = byId("custom-list");
    const mine = QZ.state.custom || [];
    if (!mine.length) {
      box.innerHTML = '<p class="hint">' + QZ.esc(QZ.t("noCustom")) + "</p>";
      return;
    }
    box.innerHTML = mine
      .map((question) => {
        return (
          '<div class="rev">' +
          '<p class="rev-sub">' + QZ.esc(QZ.label(QZ.bank.subjects, question.subject)) + " · " +
          QZ.esc(QZ.label(QZ.bank.levels, question.level)) + "</p>" +
          '<p class="rev-q">' + QZ.esc(QZ.pick(question).q) + "</p>" +
          '<p class="answer good"><span>' + QZ.esc(QZ.t("correctAnswer")) + ":</span> " +
          QZ.esc(QZ.pick(question).options[question.correct]) + "</p>" +
          '<div class="row"><button class="btn ghost small" data-remove="' + QZ.esc(question.id) + '" type="button">' +
          QZ.esc(QZ.t("deleteSession")) + "</button></div>" +
          "</div>"
        );
      })
      .join("");
    box.querySelectorAll("[data-remove]").forEach((button) => {
      button.addEventListener("click", () => {
        QZ.state.custom = (QZ.state.custom || []).filter((question) => question.id !== button.dataset.remove);
        QZ.save();
        renderCustom();
      });
    });
  }

  function addQuestion() {
    const text = byId("q-ar").value.trim();
    const options = [0, 1, 2, 3].map((i) => byId("o-ar-" + i).value.trim());
    if (!text || options.some((option) => !option)) {
      QZ.toast(QZ.t("needQuestion"));
      return;
    }
    const why = byId("why-ar").value.trim();
    const enText = byId("q-en").value.trim();
    const enOptions = byId("o-en").value.split(",").map((item) => item.trim()).filter(Boolean);
    const question = {
      id: "c" + Date.now(),
      subject: byId("q-subject").value,
      level: byId("q-level").value,
      grades: [byId("q-grade").value],
      correct: Number(byId("q-correct").value),
      ar: { q: text, options: options, why: why },
      en: {
        q: enText || text,
        options: enOptions.length === 4 ? enOptions : options,
        why: why,
      },
      custom: true,
    };
    QZ.state.custom.push(question);
    QZ.save();
    ["q-ar", "q-en", "o-ar-0", "o-ar-1", "o-ar-2", "o-ar-3", "o-en", "why-ar"].forEach((id) => {
      byId(id).value = "";
    });
    renderCustom();
    QZ.toast(QZ.t("savedQuestion"));
  }

  // -------------------------------------------------------- weekly report

  function renderReport() {
    const box = byId("report-box");
    const weekAgo = Date.now() - 7 * 86400000;
    const all = Object.values(sessions());
    const madeThisWeek = all.filter((session) => new Date(session.createdAt).getTime() >= weekAgo);
    const results = [];
    all.forEach((session) => {
      (session.results || []).forEach((result) => {
        if (new Date(result.at).getTime() >= weekAgo) results.push(result);
      });
    });
    if (!madeThisWeek.length && !results.length) {
      box.innerHTML = '<p class="hint">' + QZ.esc(QZ.t("reportEmpty")) + "</p>";
      return;
    }
    const average = results.length
      ? Math.round(results.reduce((sum, result) => sum + percentOf(result), 0) / results.length)
      : 0;
    const best = results.length ? Math.max.apply(null, results.map(percentOf)) : 0;
    box.innerHTML =
      '<ul class="stats">' +
      "<li><span>" + QZ.esc(QZ.t("reportSessions")) + "</span><b>" + madeThisWeek.length + "</b></li>" +
      "<li><span>" + QZ.esc(QZ.t("reportAttempts")) + "</span><b>" + results.length + "</b></li>" +
      "<li><span>" + QZ.esc(QZ.t("reportAvg")) + "</span><b>" + average + "%</b></li>" +
      "<li><span>" + QZ.esc(QZ.t("reportBest")) + "</span><b>" + best + "%</b></li>" +
      "</ul>";
  }

  // ------------------------------------------------------------- wiring

  document.addEventListener("DOMContentLoaded", () => {
    byId("new-session").addEventListener("click", () => {
      const setup = QZ.state.lastSetup;
      const code = makeCode();
      sessions()[code] = {
        code: code,
        grade: setup.grade,
        subject: setup.subject,
        level: setup.level,
        count: setup.count,
        createdAt: new Date().toISOString(),
        results: [],
      };
      QZ.madeCode = code;
      QZ.save();
      renderTeacher();
    });

    byId("change-setup").addEventListener("click", () => QZ.go("setup"));

    byId("join-go").addEventListener("click", () => {
      const code = byId("join-code").value.trim().toUpperCase();
      const name = byId("join-name").value.trim();
      const session = sessions()[code];
      if (!session) {
        QZ.toast(QZ.t("joinBad"));
        return;
      }
      if (!name) {
        QZ.toast(QZ.t("joinNameNeeded"));
        return;
      }
      QZ.state.lastSetup = {
        grade: session.grade,
        subject: session.subject,
        level: session.level,
        count: session.count,
        mode: "exam",
      };
      QZ.pendingJoin = { code: code, name: name };
      QZ.save();
      QZ.startSetup();
    });

    byId("add-question").addEventListener("click", addQuestion);
    byId("board-close").addEventListener("click", () => {
      clearInterval(QZ.boardTimer);
      QZ.go("teacher");
    });
  });

  // A finished round joins the session the student entered.
  QZ.finished.push((attempt) => {
    const pending = QZ.pendingJoin;
    QZ.pendingJoin = null;
    if (!pending) return;
    const session = sessions()[pending.code];
    if (!session) return;
    session.results.push({
      name: pending.name,
      at: attempt.at,
      score: attempt.score,
      total: attempt.total,
      seconds: attempt.seconds,
      subject: attempt.subject,
      grade: attempt.grade,
    });
    QZ.save();
  });
})();
