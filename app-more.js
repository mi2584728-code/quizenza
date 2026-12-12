// Quizenza web — the extras: best-scores board, certificate dialog, WhatsApp
// share, and the theme and sound switches in the top bar.

(function () {
  const QZ = window.QZ;
  const byId = (id) => document.getElementById(id);

  const percentOf = (attempt) => (attempt.total ? Math.round((attempt.score / attempt.total) * 100) : 0);
  const examOnly = () => (QZ.state.attempts || []).filter((attempt) => (attempt.mode || "exam") !== "practice");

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
  }

  // --------------------------------------------------------- top bar tools

  function toggleTheme() {
    QZ.state.settings.theme = QZ.state.settings.theme === "light" ? "dark" : "light";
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
    byId("sound").addEventListener("click", toggleSound);
    byId("cert-btn").addEventListener("click", openCertificate);
    byId("cert-cancel").addEventListener("click", closeCertificate);
    byId("cert-go").addEventListener("click", makeCertificate);
    byId("share-btn").addEventListener("click", shareResult);
    byId("cert-sheet").addEventListener("click", (event) => {
      if (event.target === byId("cert-sheet")) closeCertificate();
    });
    byId("cert-name").addEventListener("keydown", (event) => {
      if (event.key === "Enter") makeCertificate();
      if (event.key === "Escape") closeCertificate();
    });
  });
})();
