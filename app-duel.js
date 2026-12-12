// Quizenza web — the two-student duel and the printable question paper.

(function () {
  const QZ = window.QZ;
  const byId = (id) => document.getElementById(id);

  // ------------------------------------------------------------------ duel

  QZ.register("duel", { render: renderDuel });

  function renderDuel() {
    const box = byId("duel-result");
    const duel = QZ.duel;
    if (!duel || !duel.p1 || !duel.p2) {
      box.hidden = true;
      return;
    }
    const p1 = duel.p1;
    const p2 = duel.p2;
    const winner = p1.score === p2.score ? null : p1.score > p2.score ? p1 : p2;
    box.hidden = false;
    box.innerHTML =
      '<p class="eyebrow">' + QZ.esc(QZ.t("duelEyebrow")) + "</p>" +
      "<h2>" + QZ.esc(winner ? QZ.t("duelWinner", { name: winner.name }) : QZ.t("duelDraw")) + "</h2>" +
      '<ul class="stats">' +
      "<li><span>" + QZ.esc(p1.name) + "</span><b>" + p1.score + " / " + p1.total + "</b></li>" +
      "<li><span>" + QZ.esc(p2.name) + "</span><b>" + p2.score + " / " + p2.total + "</b></li>" +
      "</ul>" +
      '<div class="row"><button class="btn" id="duel-again" type="button">' +
      QZ.esc(QZ.t("duelAgain")) + "</button></div>";
    byId("duel-again").addEventListener("click", () => {
      QZ.duel = null;
      renderDuel();
    });
  }

  function startDuel() {
    const first = byId("duel-1").value.trim() || QZ.t("player1");
    const second = byId("duel-2").value.trim() || QZ.t("player2");
    const config = Object.assign({}, QZ.state.lastSetup, { mode: "duel" });
    const pool = QZ.filterQuestions(config);
    if (!pool.length) {
      QZ.toast(QZ.t("none"));
      return;
    }
    const items = QZ.shuffle(pool)
      .slice(0, Math.min(7, pool.length))
      .map((question) => ({ qid: question.id, order: QZ.shuffle([0, 1, 2, 3]), limit: 45 }));
    QZ.duel = null;
    QZ.state.session = {
      config: config,
      items: items,
      index: 0,
      answers: [],
      startedAt: Date.now(),
      left: items[0].limit * 1000,
      cheat: { blurs: 0 },
      duel: { turn: 1, p1: { name: first }, p2: { name: second } },
    };
    QZ.save();
    QZ.go("quiz");
  }

  // ------------------------------------------------------- question paper

  QZ.register("paper", { render: renderPaper });

  function renderPaper() {
    const setup = QZ.state.lastSetup;
    const pool = QZ.filterQuestions(setup);
    const count = setup.count === "all" ? pool.length : Math.min(setup.count, pool.length);
    const list = QZ.shuffle(pool).slice(0, count);
    byId("paper-title").textContent = QZ.t("paperTitle") + " — " + QZ.label(QZ.bank.subjects, setup.subject);
    byId("paper-sub").textContent =
      QZ.label(QZ.bank.grades, setup.grade) + " · " + QZ.t("paperCount", { n: list.length });
    byId("paper-list").innerHTML = list
      .map((question) => {
        const text = QZ.pick(question);
        return (
          '<li><p class="pq">' + QZ.esc(text.q) + '</p><ol class="po">' +
          text.options.map((option) => "<li>" + QZ.esc(option) + "</li>").join("") +
          "</ol></li>"
        );
      })
      .join("");
    byId("paper-foot").textContent = QZ.t("paperFoot");
  }

  document.addEventListener("DOMContentLoaded", () => {
    byId("paper-btn").addEventListener("click", () => QZ.go("paper"));
    byId("paper-back").addEventListener("click", () => QZ.go("setup"));
    byId("paper-print").addEventListener("click", () => window.print());
    byId("duel-go").addEventListener("click", startDuel);
  });
})();
