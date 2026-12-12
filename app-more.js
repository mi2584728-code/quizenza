// Quizenza web — the extras: best-scores board, certificate dialog, WhatsApp
// share, and the theme and sound switches in the top bar.

(function () {
  const QZ = window.QZ;
  const byId = (id) => document.getElementById(id);

  const percentOf = (attempt) => (attempt.total ? Math.round((attempt.score / attempt.total) * 100) : 0);
  const examOnly = () => (QZ.state.attempts || []).filter((attempt) => (attempt.mode || "exam") !== "practice");


  // ---------------------------------------------------------- your profile
  // Points, streak and badges are worked out from the saved attempts, so they
  // can never drift or count the same round twice.

  const dayKey = (value) => {
    const date = new Date(value);
    if (isNaN(date.getTime())) return "";
    return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
  };

  function pointsOf() {
    return (QZ.state.attempts || []).reduce((sum, attempt) => {
      const practice = (attempt.mode || "exam") === "practice";
      const base = (practice ? 5 : 10) * (attempt.score || 0);
      const bonus = !practice && attempt.total >= 5 && attempt.score === attempt.total ? 25 : 0;
      return sum + base + bonus;
    }, 0);
  }

  function streakOf() {
    const days = [...new Set((QZ.state.attempts || []).map((attempt) => dayKey(attempt.at)).filter(Boolean))].sort().reverse();
    if (!days.length) return 0;
    const today = dayKey(Date.now());
    const yesterday = dayKey(Date.now() - 86400000);
    if (days[0] !== today && days[0] !== yesterday) return 0;
    let count = 1;
    for (let i = 1; i < days.length; i++) {
      const previous = new Date(days[i - 1] + "T12:00:00");
      const expected = dayKey(previous.getTime() - 86400000);
      if (days[i] !== expected) break;
      count++;
    }
    return count;
  }

  function todayDone() {
    const today = dayKey(Date.now());
    return (QZ.state.attempts || [])
      .filter((attempt) => dayKey(attempt.at) === today)
      .reduce((sum, attempt) => sum + (attempt.answers ? attempt.answers.length : 0), 0);
  }

  function badgesOf() {
    const attempts = QZ.state.attempts || [];
    const exam = examOnly();
    const perfect = attempts.some((attempt) => attempt.total >= 5 && attempt.score === attempt.total);
    const certificate = attempts.some((attempt) => percentOf(attempt) >= 60);
    return [
      { id: "bFirst", on: attempts.length > 0 },
      { id: "bPerfect", on: perfect },
      { id: "bFive", on: exam.length >= 5 },
      { id: "bStreak", on: streakOf() >= 3 },
      { id: "bCert", on: certificate },
    ];
  }

  function renderProfile() {
    const box = byId("profile-card");
    if (!box) return;
    const goal = (QZ.state.profile.goal && QZ.state.profile.goal.perDay) || 10;
    const done = todayDone();
    const width = Math.min(100, Math.round((done / goal) * 100));
    box.innerHTML =
      '<p class="eyebrow">' + QZ.esc(QZ.t("profileTitle")) + "</p>" +
      '<div class="profile-grid">' +
      '<div class="pstat"><span>' + QZ.esc(QZ.t("points")) + "</span><b>" + pointsOf() + "</b></div>" +
      '<div class="pstat"><span>' + QZ.esc(QZ.t("streak")) + "</span><b>" + streakOf() + "</b></div>" +
      '<div class="pstat wide"><span>' + QZ.esc(QZ.t("todayGoal")) + "</span><b>" +
      QZ.esc(QZ.t("goalDone", { done: done, goal: goal })) + '</b><i class="mini"><i style="width:' + width + '%"></i></i></div>' +
      "</div>" +
      '<p class="badges-title">' + QZ.esc(QZ.t("badges")) + "</p>" +
      '<div class="badges">' +
      badgesOf()
        .map((badge) => {
          return (
            '<span class="badge' + (badge.on ? " on" : "") + '" title="' + QZ.esc(QZ.t(badge.on ? badge.id : "locked")) + '">' +
            (badge.on ? "★ " : "☆ ") + QZ.esc(QZ.t(badge.id)) + "</span>"
          );
        })
        .join("") +
      "</div>";
  }

  // --------------------------------------------------------------- history

  QZ.register("history", { render: renderHistory });

  function renderHistory() {
    const list = byId("history-list");
    const rows = (QZ.state.attempts || []).slice().reverse().slice(0, 60);
    if (!rows.length) {
      list.innerHTML = '<li class="empty">' + QZ.esc(QZ.t("noHistory")) + "</li>";
      return;
    }
    list.innerHTML = rows
      .map((attempt, index) => {
        const practice = (attempt.mode || "exam") === "practice";
        return (
          '<li class="board-row" data-attempt="' + QZ.esc(attempt.id) + '">' +
          '<span class="rank">' + (index + 1) + "</span>" +
          '<span class="board-main"><b>' + QZ.esc(QZ.label(QZ.bank.subjects, attempt.subject)) +
          (practice ? " · " + QZ.esc(QZ.t("modePractice")) : "") + "</b>" +
          "<i>" + QZ.esc(QZ.label(QZ.bank.grades, attempt.grade)) + " · " + QZ.esc(QZ.fmtDate(attempt.at)) + "</i></span>" +
          '<span class="board-score"><b>' + percentOf(attempt) + "%</b><i>" +
          QZ.esc(QZ.t("scoreOf", { a: attempt.score, b: attempt.total })) + "</i></span>" +
          "</li>"
        );
      })
      .join("");
    list.querySelectorAll("[data-attempt]").forEach((row) => {
      row.addEventListener("click", () => {
        const attempt = (QZ.state.attempts || []).find((item) => item.id === row.dataset.attempt);
        if (!attempt) return;
        QZ.lastResult = attempt;
        QZ.go("review");
      });
    });
  }

  // The home page shows the profile under the hero.
  const heroRender = QZ.views.home.render;
  QZ.register("home", {
    render() {
      heroRender();
      renderProfile();
    },
  });


  // ------------------------------------------------------------ favourites

  QZ.register("favourites", { render: renderFavourites });

  function renderFavourites() {
    const list = byId("fav-list");
    const ids = (QZ.state.favourites || []).filter((id) => QZ.questionById(id));
    byId("fav-quiz").disabled = ids.length === 0;
    if (!ids.length) {
      list.innerHTML = '<p class="hint">' + QZ.esc(QZ.t("noFavs")) + "</p>";
      return;
    }
    list.innerHTML = ids
      .map((id) => {
        const question = QZ.questionById(id);
        const text = QZ.pick(question);
        return (
          '<div class="rev">' +
          '<p class="rev-sub">' + QZ.esc(QZ.label(QZ.bank.subjects, question.subject)) + " · " +
          QZ.esc(QZ.label(QZ.bank.levels, question.level)) + "</p>" +
          '<p class="rev-q">' + QZ.esc(text.q) + "</p>" +
          '<p class="answer good"><span>' + QZ.esc(QZ.t("correctAnswer")) + ":</span> " +
          QZ.esc(text.options[question.correct]) + "</p>" +
          '<p class="why"><span>' + QZ.esc(QZ.t("explain")) + ":</span> " + QZ.esc(text.why) + "</p>" +
          "</div>"
        );
      })
      .join("");
  }

  // ------------------------------------------------------------ flashcards

  let cards = [];
  let cardAt = 0;

  QZ.register("cards", { render: renderCards });

  function buildCards() {
    const pool = QZ.filterQuestions(QZ.state.lastSetup || {});
    const source = pool.length ? pool : QZ.allQuestions();
    cards = QZ.shuffle(source).slice(0, 30);
    cardAt = 0;
  }

  function renderCards() {
    if (!cards.length) buildCards();
    const card = cards[cardAt];
    if (!card) return;
    const text = QZ.pick(card);
    byId("cards-count").textContent = cardAt + 1 + " / " + cards.length;
    byId("fc-tag").textContent =
      QZ.label(QZ.bank.subjects, card.subject) + " · " + QZ.label(QZ.bank.levels, card.level);
    byId("fc-q").textContent = text.q;
    byId("fc-a").textContent = text.options[card.correct] + " — " + text.why;
    byId("fc-a").hidden = true;
    byId("flashcard").classList.remove("flipped");
  }

  function moveCard(step) {
    if (!cards.length) return;
    cardAt = (cardAt + step + cards.length) % cards.length;
    renderCards();
  }

  // ------------------------------------------------------- weekly board row

  function weeklyRows() {
    const limit = Date.now() - 7 * 86400000;
    return examOnly()
      .filter((attempt) => new Date(attempt.at).getTime() >= limit)
      .sort((a, b) => percentOf(b) - percentOf(a) || a.seconds - b.seconds)
      .slice(0, 10);
  }

  function renderWeekly() {
    const list = byId("weekly-list");
    if (!list) return;
    const rows = weeklyRows();
    if (!rows.length) {
      list.innerHTML = '<li class="empty">' + QZ.esc(QZ.t("noWeekly")) + "</li>";
      return;
    }
    list.innerHTML = rows
      .map((attempt, index) => {
        return (
          '<li class="board-row">' +
          '<span class="rank' + (index < 3 ? " top" : "") + '">' + (index + 1) + "</span>" +
          '<span class="board-main"><b>' + QZ.esc(QZ.label(QZ.bank.subjects, attempt.subject)) + "</b>" +
          "<i>" + QZ.esc(QZ.fmtDate(attempt.at)) + "</i></span>" +
          '<span class="board-score"><b>' + percentOf(attempt) + "%</b><i>" +
          QZ.esc(QZ.t("scoreOf", { a: attempt.score, b: attempt.total })) + "</i></span>" +
          "</li>"
        );
      })
      .join("");
  }

  // --------------------------------------------------------- share the quiz

  function shareQuiz() {
    const link = location.origin + location.pathname;
    const text = QZ.t("heroTitle") + " — Quizenza";
    if (navigator.share) {
      navigator.share({ title: "Quizenza", text: text, url: link }).catch(() => {});
      return;
    }
    window.open("https://wa.me/?text=" + encodeURIComponent(text + " " + link), "_blank");
  }

  // ------------------------------------------------------------ scores view

  QZ.register("scores", { render: renderScores });

  function renderScores() {
    const list = byId("scores-list");
    const rows = examOnly()
      .slice()
      .sort((a, b) => percentOf(b) - percentOf(a) || a.seconds - b.seconds)
      .slice(0, 10);
    if (!rows.length) {
      list.innerHTML = '<li class="empty">' + QZ.esc(QZ.t("noScores")) + "</li>";
      return;
    }
    list.innerHTML = rows
      .map((attempt, index) => {
        return (
          '<li class="board-row">' +
          '<span class="rank' + (index < 3 ? " top" : "") + '">' + (index + 1) + "</span>" +
          '<span class="board-main"><b>' + QZ.esc(QZ.label(QZ.bank.subjects, attempt.subject)) + "</b>" +
          "<i>" + QZ.esc(QZ.label(QZ.bank.grades, attempt.grade)) + " · " + QZ.esc(QZ.fmtDate(attempt.at)) + "</i></span>" +
          '<span class="board-score"><b>' + percentOf(attempt) + "%</b><i>" +
          QZ.esc(QZ.t("scoreOf", { a: attempt.score, b: attempt.total })) + "</i></span>" +
          "</li>"
        );
      })
      .join("");
    renderWeekly();
  }

  // --------------------------------------------------------- top bar tools

  function toggleTheme() {
    QZ.state.settings.theme = QZ.state.settings.theme === "light" ? "dark" : "light";
    QZ.save();
    QZ.applyLook();
    QZ.sound.tap();
  }

  function toggleBig() {
    QZ.state.settings.bigText = !QZ.state.settings.bigText;
    QZ.save();
    QZ.applyLook();
    QZ.sound.tap();
  }

  function toggleSound() {
    QZ.state.settings.sound = !QZ.state.settings.sound;
    QZ.save();
    QZ.applyLook();
    if (QZ.state.settings.sound) QZ.sound.tap();
  }

  // ------------------------------------------------------------- certificate

  function canHaveCertificate() {
    const attempt = QZ.lastResult;
    return !!attempt && percentOf(attempt) >= 60;
  }

  function openCertificate() {
    if (!canHaveCertificate()) {
      QZ.toast(QZ.t("certNeed"));
      return;
    }
    byId("cert-sheet").hidden = false;
    const field = byId("cert-name");
    field.value = QZ.state.profile.name || "";
    field.focus();
    field.select();
  }

  function closeCertificate() {
    byId("cert-sheet").hidden = true;
  }

  async function makeCertificate() {
    const attempt = QZ.lastResult;
    if (!attempt) return;
    const name = byId("cert-name").value.trim();
    QZ.state.profile.name = name;
    QZ.save();
    closeCertificate();
    try {
      await QZ.downloadCertificate(attempt, name);
      QZ.toast(QZ.t("certReady"));
    } catch (error) {
      QZ.toast(QZ.t("storageFull"));
    }
  }

  // ----------------------------------------------------------------- share

  function shareResult() {
    const attempt = QZ.lastResult;
    if (!attempt) return;
    const text = QZ.t("shareText", {
      score: attempt.score,
      total: attempt.total,
      pct: percentOf(attempt),
      subject: QZ.label(QZ.bank.subjects, attempt.subject),
    });
    const link = location.origin + location.pathname;
    window.open("https://wa.me/?text=" + encodeURIComponent(text + " " + link), "_blank");
  }

  document.addEventListener("DOMContentLoaded", () => {
    byId("theme").addEventListener("click", toggleTheme);
    byId("big").addEventListener("click", toggleBig);
    byId("cta-teacher").addEventListener("click", () => QZ.go("teacher"));
    byId("cta-duel").addEventListener("click", () => QZ.go("duel"));
    byId("about-start").addEventListener("click", () => QZ.go("setup"));
    byId("sound").addEventListener("click", toggleSound);
    byId("cert-btn").addEventListener("click", openCertificate);
    byId("cert-cancel").addEventListener("click", closeCertificate);
    byId("cert-go").addEventListener("click", makeCertificate);
    byId("share-btn").addEventListener("click", shareResult);
    byId("install-btn").addEventListener("click", () => QZ.install());
    byId("share-quiz").addEventListener("click", shareQuiz);
    byId("flashcard").addEventListener("click", () => {
      const answer = byId("fc-a");
      answer.hidden = !answer.hidden;
      byId("flashcard").classList.toggle("flipped", !answer.hidden);
      QZ.sound.tap();
    });
    byId("fc-next").addEventListener("click", () => moveCard(1));
    byId("fc-prev").addEventListener("click", () => moveCard(-1));
    byId("fav-quiz").addEventListener("click", () => {
      const ids = QZ.state.favourites || [];
      if (!ids.length) return;
      QZ.startFrom(ids);
    });
    byId("cert-sheet").addEventListener("click", (event) => {
      if (event.target === byId("cert-sheet")) closeCertificate();
    });
    byId("cert-name").addEventListener("keydown", (event) => {
      if (event.key === "Enter") makeCertificate();
      if (event.key === "Escape") closeCertificate();
    });
  });
})();
