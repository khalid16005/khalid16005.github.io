# Kestrel V41

V41 fixes single-line algebra prompts with ordinary trailing explanation instructions, so these requests reach the exact solver rather than the language model. Additional equation/domain restrictions are not silently discarded.

V40 adds an offline exact polynomial algebra layer before model generation. It uses bounded rational arithmetic, exact polynomial division and quadratic radicals; unsupported expressions are not labeled solved. The older numerical search is not proof of completeness. Run `node --test tests/exact-math.mjs`.

## Ultra 5.9 (Safari-first)

Ultra 5.9 is a new orchestration profile using the existing Qwen3 0.6B quantized WebLLM weights, not a separately trained neural network. It uses bounded context, adaptive effort, exact tools, relevance-ranked memory and optional local consistency review. No API key or paid server is required. Internet is required for the initial weights download; WebGPU and runtime support are required. If the model cannot launch, the user can explicitly switch to the built-in CPU-only Kestrel Core. Safari's available RAM cannot be detected or guaranteed. V39 adds a lightweight responsive UI and keeps existing creative tools and chats.

Run `node --test tests/ultra59.mjs` for policy and context checks.

Kestrel is an AI app that runs in the browser: https://khalid16005.github.io

He makes games, pictures and 3D models by himself. This works on the device, with no internet and no downloads.

## What he can do

| Say this | What happens |
| --- | --- |
| "сделай всё сам" / "surprise me" | He invents a hero, a game and a poster |
| "сделай игру: коты против зомби" / "make a tower defense" | A 3D game in one of 14 genres |
| "нарисуй красного дракона над замком" / "draw a whale at sunset" | A picture in one of 8 styles |
| "сделай 3D-модель робота-дельфина" / "make a 3D model of a knight" | A 3D model you can spin, export or put in a game |
| "проверь меня по столицам", "правило тся и ться", "15% от 240" | School help: rules, quizzes, exact math |

The keyboard button next to the message box opens a table keyboard: the camera lays it flat on a table, your hands stay in front of it, and Enter sends the message. Keep the phone on a stand. The video never leaves the device.

If the built-in brain does not know an answer, it says so and offers a web search. Nothing is sent without a tap, unless "Always search" is on.

Bigger language models can be started in **AI models**. They need a device with WebGPU.

## Files

| Path | What it is |
| --- | --- |
| `index.html` | The app |
| `v37/brain.js`, `v37/knowledge.js` | Built-in brain: answers, quizzes, game designer |
| `v37/art.js` | Picture maker |
| `v37/models.js`, `model-maker.js` | 3D models |
| `v37/genres.js`, `game-engine.js` | Games |
| `v37/store.js` | Chat storage (IndexedDB) |
| `v37/ui.css`, `v37/ru.js` | Look and Russian texts |
| `sw.js` | Offline mode |
| `api/` | Optional server for web search and online models |

## Run and test

```sh
python3 -m http.server 8200        # open http://localhost:8200
node --test tests/*.mjs            # quick tests
node tests/browser.js              # needs Playwright and the server above
cd api && npm ci && npm test
```

For a new version, change `APP_VERSION` in `index.html`, `VERSION` in `sw.js` and `?v=` in `manifest.webmanifest` together.

Fonts: Onest and Unbounded, SIL Open Font License (see `v37/fonts/`).
