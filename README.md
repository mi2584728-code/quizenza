# Quizenza — quiz app for students

**Live (web):** https://mi2584728-code.github.io/quizenza/
**Desktop build:** `releases/download/v1.0/quizenza.jar` in this repository (Java 11+, double-click or `java -jar quizenza.jar`).

Quizenza started as a Java course project and grew into a web app too. Same idea, two codebases: a desktop quiz app in Java Swing on SQLite, and a browser version in plain JavaScript with no framework.

## The web app

- Pick the grade and the subject, then choose a timed exam or practice with no clock.
- Every question is followed by an explanation; the wrong answers are collected into a review at the end that shows what you picked, the right answer and why.
- A result you can share to WhatsApp, and a PDF certificate from 60% up.
- A history of every attempt, a best-scores board and a weekly one, favourites, and revision cards you can flip.
- 80 questions across six subjects (Java, databases, maths, science, Arabic, English), each with Arabic and English text, four options and an explanation.
- Arabic and English interface with one toggle, dark mode, subtle Web Audio sounds.
- Installable and offline: a service worker keeps the app, the question bank and the assets, and fetches the network first so a new deploy reaches returning visitors.
- Progress is saved after every answer, so a round that was closed can be resumed.

## The desktop app

The original course project: a Java Swing window on a SQLite database, four tables, ten seeded questions, and every attempt saved. Five files, 291 lines — deliberately small, because the brief was a project that could be explained line by line in a defence rather than one that showed off.

It runs from the jar above, or in NetBeans as a Java with Ant project with `sqlite-jdbc` added under Libraries and `Quizenza` as the main class. `quiz.db` is created next to the jar on first run.

## Running the web version

Open `index.html` in a browser, or serve the folder from GitHub Pages. No build step, no dependencies.

## What it is not

No accounts and no server: the web version keeps everything in the browser's localStorage, so scores and history are per device. Nothing is uploaded anywhere.

---

## بالعربي

تطبيق اختبارات للطلبة: تختار الصف والمادة، وتدخل اختبار بوقت أو تدريب من غير وقت. بعد كل سؤال شرح، والأسئلة الغلط بتتجمع في مراجعة في الآخر بتوريك اختيارك والإجابة الصح والسبب. النتيجة تشاركها على واتساب، ومن ٦٠٪ تقدر تطلع شهادة PDF. وفيه سجل كل محاولة، ولوحة أفضل النتائج وأسبوعية، ومفضلة، وكروت مراجعة. ٨٠ سؤال في ٦ مواد (جافا، قواعد بيانات، رياضيات، علوم، عربي، إنجليزي)، كل سؤال بعربي وإنجليزي وأربع اختيارات وشرح. والواجهة عربي وإنجليزي بزرار، ووضع ليلي، وبيتثبت على الموبايل ويفتح من غير نت.

ونسخة الديسكتوب هي مشروع الكورس الأصلي: Java Swing على قاعدة SQLite، أربع جداول، ١٠ أسئلة، وكل محاولة بتتسجل — خمس ملفات و٢٩١ سطر. النسخة الويب بتحفظ كل حاجة في المتصفح، فمفيش حسابات ومفيش سيرفر.
