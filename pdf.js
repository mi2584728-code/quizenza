// Quizenza web — the achievement certificate.
// The certificate is drawn on a canvas (so Arabic shapes correctly) and then
// wrapped in a small PDF file built here, without any external library.

(function () {
  const QZ = window.QZ;
  const WIDTH = 1684; // A4 landscape at 144 dpi
  const HEIGHT = 1191;
  const PAGE_W = 842; // A4 landscape in points
  const PAGE_H = 595;

  function latin1(text) {
    const bytes = new Uint8Array(text.length);
    for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i) & 0xff;
    return bytes;
  }

  // One page, one image: the JPEG fills the whole page.
  function buildPdf(jpeg, width, height) {
    const parts = [];
    const offsets = [];
    let length = 0;

    const push = (data) => {
      const bytes = typeof data === "string" ? latin1(data) : data;
      parts.push(bytes);
      length += bytes.length;
    };
    const object = (number) => {
      offsets[number] = length;
      push(number + " 0 obj\n");
    };

    push("%PDF-1.4\n");
    object(1);
    push("<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
    object(2);
    push("<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");
    object(3);
    push(
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + PAGE_W + " " + PAGE_H + "]" +
        " /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n"
    );
    object(4);
    push(
      "<< /Type /XObject /Subtype /Image /Width " + width + " /Height " + height +
        " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + jpeg.length + " >>\nstream\n"
    );
    push(jpeg);
    push("\nendstream\nendobj\n");
    const content = "q\n" + PAGE_W + " 0 0 " + PAGE_H + " 0 0 cm\n/Im0 Do\nQ\n";
    object(5);
    push("<< /Length " + content.length + " >>\nstream\n" + content + "endstream\nendobj\n");

    const start = length;
    let xref = "xref\n0 6\n0000000000 65535 f \n";
    for (let i = 1; i <= 5; i++) xref += String(offsets[i]).padStart(10, "0") + " 00000 n \n";
    push(xref);
    push("trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n" + start + "\n%%EOF\n");

    const out = new Uint8Array(length);
    let at = 0;
    for (const part of parts) {
      out.set(part, at);
      at += part.length;
    }
    return out;
  }

  function loadLogo() {
    return new Promise((resolve) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => resolve(null);
      image.src = "logo.svg";
    });
  }

  function roundRect(ctx, x, y, width, height, radius) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    ctx.lineTo(x + width, y + height - radius);
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    ctx.lineTo(x + radius, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }

  async function draw(attempt, name) {
    const arabic = QZ.lang() === "ar";
    const canvas = document.createElement("canvas");
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const ctx = canvas.getContext("2d");
    const font = 'system-ui, -apple-system, "Segoe UI", Tahoma, Arial, sans-serif';

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Soft corner washes, then a double frame.
    const wash = ctx.createRadialGradient(WIDTH * 0.85, 0, 80, WIDTH * 0.85, 0, WIDTH * 0.7);
    wash.addColorStop(0, "rgba(46,230,214,.22)");
    wash.addColorStop(1, "rgba(46,230,214,0)");
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    const wash2 = ctx.createRadialGradient(0, HEIGHT, 80, 0, HEIGHT, WIDTH * 0.6);
    wash2.addColorStop(0, "rgba(64,108,255,.18)");
    wash2.addColorStop(1, "rgba(64,108,255,0)");
    ctx.fillStyle = wash2;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    ctx.strokeStyle = "#0d1b3a";
    ctx.lineWidth = 8;
    roundRect(ctx, 46, 46, WIDTH - 92, HEIGHT - 92, 34);
    ctx.stroke();
    ctx.strokeStyle = "rgba(13,27,58,.28)";
    ctx.lineWidth = 2;
    roundRect(ctx, 66, 66, WIDTH - 132, HEIGHT - 132, 26);
    ctx.stroke();

    const logo = await loadLogo();
    if (logo) ctx.drawImage(logo, WIDTH / 2 - 70, 108, 140, 140);

    ctx.textAlign = "center";
    ctx.fillStyle = "#0d1b3a";
    ctx.font = "700 74px " + font;
    ctx.fillText(arabic ? "شهادة إتمام" : "Certificate of Completion", WIDTH / 2, 348);

    ctx.fillStyle = "#0aa79c";
    ctx.font = "600 30px " + font;
    ctx.fillText(arabic ? "Quizenza · منصة اختبارات تفاعلية" : "Quizenza · interactive quizzes", WIDTH / 2, 400);

    ctx.fillStyle = "#5a6b8c";
    ctx.font = "500 34px " + font;
    ctx.fillText(arabic ? "تُمنح هذه الشهادة إلى" : "This certificate is awarded to", WIDTH / 2, 500);

    ctx.fillStyle = "#0d1b3a";
    ctx.font = "800 86px " + font;
    const shown = (name || "").trim() || (arabic ? "الطالب" : "Student");
    ctx.fillText(shown, WIDTH / 2, 610);

    ctx.strokeStyle = "rgba(13,27,58,.25)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(WIDTH / 2 - 380, 646);
    ctx.lineTo(WIDTH / 2 + 380, 646);
    ctx.stroke();

    const subject = QZ.label(QZ.bank.subjects, attempt.subject);
    const grade = QZ.label(QZ.bank.grades, attempt.grade);
    const percent = attempt.total ? Math.round((attempt.score / attempt.total) * 100) : 0;
    ctx.fillStyle = "#0d1b3a";
    ctx.font = "500 40px " + font;
    ctx.fillText(
      arabic
        ? "لإتمام اختبار " + subject + " — " + grade
        : "for completing the " + subject + " quiz — " + grade,
      WIDTH / 2,
      726
    );
    ctx.font = "800 52px " + font;
    ctx.fillStyle = "#0aa79c";
    ctx.fillText(
      arabic
        ? "بنتيجة " + attempt.score + " من " + attempt.total + "  ·  " + percent + "%"
        : "Score " + attempt.score + " of " + attempt.total + "  ·  " + percent + "%",
      WIDTH / 2,
      800
    );

    ctx.fillStyle = "#5a6b8c";
    ctx.font = "500 30px " + font;
    const date = new Intl.DateTimeFormat(arabic ? "ar-EG" : "en-GB", { dateStyle: "long" }).format(
      new Date(attempt.at || Date.now())
    );
    ctx.fillText(date, WIDTH / 2, 900);

    ctx.strokeStyle = "rgba(13,27,58,.35)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(WIDTH / 2 - 250, 1020);
    ctx.lineTo(WIDTH / 2 + 250, 1020);
    ctx.stroke();
    ctx.fillStyle = "#0d1b3a";
    ctx.font = "600 28px " + font;
    ctx.fillText("Quizenza", WIDTH / 2, 1064);

    return canvas;
  }

  // Returns { dataUrl, pdf: Blob, filename } — the caller decides to download.
  QZ.certificate = async function (attempt, name) {
    const canvas = await draw(attempt, name);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.92);
    const base64 = dataUrl.split(",")[1];
    const binary = atob(base64);
    const jpeg = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) jpeg[i] = binary.charCodeAt(i);
    const pdf = new Blob([buildPdf(jpeg, canvas.width, canvas.height)], { type: "application/pdf" });
    return { dataUrl: dataUrl, pdf: pdf, filename: "Quizenza-certificate.pdf" };
  };

  QZ.downloadCertificate = async function (attempt, name) {
    const made = await QZ.certificate(attempt, name);
    const url = URL.createObjectURL(made.pdf);
    const link = document.createElement("a");
    link.href = url;
    link.download = made.filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    return made;
  };
})();
