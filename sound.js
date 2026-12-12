// Quizenza web — short sounds for right, wrong, tap and finish.
// Built with the Web Audio API so there is nothing to download.

(function () {
  const QZ = window.QZ;
  let context = null;

  function audio() {
    if (context) return context;
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    try {
      context = new Ctor();
    } catch (error) {
      context = null;
    }
    return context;
  }

  // A single soft note: frequency in hertz, length in seconds.
  function note(frequency, length, type, level) {
    if (!QZ.state.settings.sound) return;
    const box = audio();
    if (!box) return;
    if (box.state === "suspended" && box.resume) box.resume();
    const oscillator = box.createOscillator();
    const gain = box.createGain();
    oscillator.type = type || "sine";
    oscillator.frequency.value = frequency;
    const now = box.currentTime;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(level || 0.06, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + length);
    oscillator.connect(gain);
    gain.connect(box.destination);
    oscillator.start(now);
    oscillator.stop(now + length + 0.02);
  }

  function after(delay, run) {
    window.setTimeout(run, delay);
  }

  QZ.sound = {
    tap() {
      note(520, 0.05, "sine", 0.035);
    },
    correct() {
      note(660, 0.09, "sine", 0.06);
      after(85, () => note(990, 0.12, "sine", 0.05));
    },
    wrong() {
      note(230, 0.16, "triangle", 0.06);
      after(60, () => note(170, 0.18, "triangle", 0.05));
    },
    finish() {
      [523, 659, 784, 1046].forEach((frequency, index) => {
        after(index * 105, () => note(frequency, 0.18, "sine", 0.055));
      });
    },
  };
})();
