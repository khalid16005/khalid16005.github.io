# Kestrel V43

V43 fixes probability questions about colours. Statements about some of the objects ("exactly three balls are the same color") were read as statements about all of them, and "every color appears" ignored missing colours. `tests/v42-math.mjs` compares 1792 wordings with an independent count.

Kestrel is an AI app that runs in the browser: https://khalid16005.github.io

He makes games, pictures and 3D models by himself. This works on the device, with no internet and no downloads.

## What he can do

| Say this | What happens |
| --- | --- |
| "сделай всё сам" / "surprise me" | He invents a hero, a game and a poster |
| "сделай игру: коты против зомби" / "make a tower defense" | A 3D game in one of 19 genres. Say "add 10 enemies" or draw the map to change it |
| "нарисуй красного дракона над замком" / "draw a whale at sunset" | A picture in one of 13 styles. Say "make it night" to change it |
| "сделай 3D-модель робота-дельфина" / "make a 3D model of a knight" | A 3D model you can spin, export or put in a game |
| "проверь меня по столицам", "правило тся и ться", "15% от 240" | School help: rules, quizzes, exact math |
| "x⁶ − 7x⁴ + 7x² − 1 = 0", "интеграл x² от 0 до 3" | Steps, an exact answer and a check |

The keyboard button next to the message box opens a table keyboard: the camera lays it flat on a table, your hands stay in front of it, and Enter sends the message. Keep the phone on a stand. The video never leaves the device.

If the built-in brain does not know an answer, it says so and offers a web search. Nothing is sent without a tap, unless "Always search" is on.

Bigger language models can be started in **AI models**. They need a device with WebGPU.

## What is original and what is not

| Part | Origin |
| --- | --- |
| Math engine, answer checks, topic isolation, built-in brain, picture maker, 3D models, game engine and genres | Original Kestrel code. No neural network |
| Ultra 5.9, Ultra 5.9 Plus and the other local models | Third-party weights (Qwen, Llama, Gemma and others) run by WebLLM. Kestrel adds tools, context selection and answer checks. It did not train them |
| Hand tracking, OCR, 3D library, formulas | MediaPipe, Tesseract, three.js, KaTeX |

The math engine handles arithmetic, equations, systems, inequalities, probability, geometry, logarithms, trigonometry, calculus and common word problems. When it does not understand a question completely, it declines and passes it on. It does not solve every possible problem.

Pictures are drawn by code, not by an image network. Known subjects, places and styles come out well. Photorealism and unusual subjects do not.

**Lab** in the side menu measures the math engine and the loaded model on your own device, with new random questions every time. These are the only benchmark numbers Kestrel shows.

## Files

| Path | What it is |
| --- | --- |
| `index.html` | The app |
| `v37/brain.js`, `v37/knowledge.js` | Built-in brain: answers, quizzes, game designer |
| `v37/art.js` | Picture maker |
| `v37/models.js`, `model-maker.js` | 3D models |
| `v37/genres.js`, `game-engine.js` | Games |
| `v42/math/` | Exact math: rationals, roots, polynomials, calculus, word problems |
| `v42/mind.mjs` | Topic isolation and answer checks around the language model |
| `v42/device.mjs` | Device check, crash memory |
| `v42/lab.mjs` | Measurements for the Lab |
| `v42/games.js`, `v42/edit-game.mjs` | New genres, shared game systems, editing by words, maps |
| `v42/models.js`, `v42/art.js` | Sculpted and R6-style models with animation, more picture styles |
| `v42/ui.css` | Look, last layer |
| `hand/ar.js`, `hand/steady.js` | Table keyboard: camera, tracking, tap filter |
| `v37/store.js` | Chat storage (IndexedDB) |
| `v37/ui.css`, `v37/ru.js` | Look and Russian texts |
| `sw.js` | Offline mode |
| `api/` | Optional server for web search and online models |

## Run and test

```sh
python3 -m http.server 8200        # open http://localhost:8200
node --test tests/*.mjs            # quick tests
node tests/v42-browser.mjs         # needs Playwright, Chrome (CHROMIUM=path) and the server above
node tests/browser.js
node tests/ar-browser.js
cd api && npm ci && npm test
```

For a new version, change `APP_VERSION` in `index.html`, `VERSION` in `sw.js` and `?v=` in `manifest.webmanifest` together.

Fonts: Onest and Unbounded, SIL Open Font License (see `v37/fonts/`).
