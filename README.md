# Red pen math

**Math practice by hand, marked in red pen by Claude.** Ask Claude for a question in chat, solve it on an iPad with Apple Pencil, and tap **Correct**. Claude reads your handwriting, finds the first mistake and writes a short note next to it, the way a teacher would.

![Solving 3x − 5 = 16 by hand. Claude circles the slip and writes in red: adding 5 to 16 gives 21, not 11.](docs/mistake.gif)

*Recorded on an iPad, with the writing sped up 2×.*

[Set it up](#set-it-up) · [How it works](#how-it-works) · [What to ask for](#ask-for-questions) · [Features](#features) · [Good to know](#good-to-know) · [Watch the 40-second video](docs/promo.mp4)

## How it works

### 1. Ask for questions in chat

<img src="docs/ask.gif" width="360" alt="An illustration of a chat asking for 5 warm-up questions, and the five questions that come back">

Say what you want to practice. The questions open in the app by themselves.

### 2. Solve by hand, then tap Correct

![Factoring x² + 7x + 12 by hand. Every step gets a red tick and the answer is marked right.](docs/factoring.gif)

Write one step under another, as on paper. Right steps get a tick. This one is sped up 4× while writing.

### 3. Fix it, or try another

Fix the mistake on the page and tap **Correct** again, or tap **Another like this** for a new question of the same type.

## Try ChatGPT on iPad (experimental)

1. Download [RedPen.md](chatgpt/RedPen.md) using the raw file download button. Attach it to a ChatGPT conversation.
2. Send “Follow the attached RedPen.md guide. Give me one easy factoring question and show the notebook in an HTML preview.”
3. If **Preview** appears, open it and write on the grid. Tap **Copy page**, then paste the image into the same chat and send it. Copy before closing the preview because the notebook has no persistent storage. If clipboard access fails, attach a screenshot. If Preview is missing, send a photo of handwritten work.
4. ChatGPT checks the submitted image and can return a marked PNG when Python file tools are available. Otherwise it can explain the corrections in text.

This uses ordinary ChatGPT messages, file uploads and tools within your plan limits. No MCP server, API key or separate API calls. The preview cannot submit handwriting automatically or update the original page with corrections. [Preview availability](https://help.openai.com/en/articles/20001246-working-with-writing-blocks-and-code-blocks-in-chatgpt) varies by device and account. The native iPad workflow still needs testing.

## Set it up in Claude

You get your own private copy. There is nothing to install and no server to run.

You need a Claude account that can create artifacts. Corrections use that account's normal Claude usage.

1. Open a new chat in Claude.
2. Paste this:

   ```text
   Set up the Red pen math app for me from https://github.com/narayananxyz/red-pen-math

   Read SETUP.md in that repository and follow it step by step. Make my own private copy as an
   artifact, and don't change the app files. Save the skill it describes, so that later I can just
   ask for a question in any chat. Then send me one easy factoring question to try, and give me
   the link to open on my iPad.
   ```

3. Open the link on the iPad, signed in to the same Claude account. The first time you tap Correct, choose **Allow**.
4. On the iPad, turn off **Scribble** in Settings > Apple Pencil. With it on, the Pencil can skip strokes when you write fast.

If Claude can't reach the repository, download it with **Code > Download ZIP**, attach the ZIP to the chat, and send the same prompt.

## Ask for questions

Say what you want in chat, and the question opens in the app by itself:

- "Give me one factoring question in Red pen math."
- "Five questions on radical equations, a bit harder than last time."
- "10 mixed Algebra 2 questions as a test, correct at the end."
- "A compound interest question with a calculator."
- "A question where I read the equation of a parabola from its graph."

## Features

| One slip, circled | Several mistakes, each with a note |
| --- | --- |
| ![A complex number problem in dark mode, with one slip circled in red](docs/one-slip.png) | ![A square root problem with three mistakes, each with a handwritten red note](docs/several-mistakes.png) |

- **Finds the first mistake:** if a step is wrong but the later work follows from it, only the first one is marked as the mistake.
- **Double check:** a calculator in the page tests the final answer. If it disagrees with Claude's marking, Claude looks again. If they still disagree, the page says it could not be sure.
- **Another like this:** a new question of the same type, with its answer checked, without leaving the page.
- **Test mode:** nothing is marked until the whole test is finished, then you get a score.
- **Graphs:** a question can come with a graph or drawing when it needs one.
- **Calculator:** a scientific calculator opens from an icon, only on questions that need one.
- **Paper and pen:** graph, lined or blank paper, light or dark, four pen colors, and a timer. Scribble over writing to erase it.
- **Saved pages:** tap the save icon to keep a page. Unsaved pages are dropped when the next question comes.

## Good to know

- Claude can misread handwriting or mark something wrongly. Check anything that looks odd.
- Your questions and saved pages are stored in your own copy, under your account. Handwriting goes to Claude only when you tap Correct.
- To let someone else use the app, send them this page so they make their own copy. A shared link to your copy may open for them, but it may not save their work.
- If the Pencil stops writing while your hand rests on the iPad: this is a [WebKit bug](https://bugs.webkit.org/show_bug.cgi?id=269535), fixed by Apple in November 2026 but not in iPadOS 27.3. Until an update has it, rest the whole side of your hand on the screen, not just the little finger, or put a sheet of paper under it.
- It is made for an iPad with Apple Pencil. A mouse works too, and finger writing can be turned on in the view settings.

## What is in here

| Path | What it is |
| --- | --- |
| `site/` | The app: plain HTML, CSS and JavaScript, with no build step |
| `capabilities.json` | What the app may use: Claude, your sign-in and storage |
| `SETUP.md` | The setup steps, written for Claude |
| `skill/SKILL.md` | How Claude sends questions to the app, saved during setup |
| `docs/` | The pictures and video on this page |

The page loads [KaTeX](https://katex.org), [math.js](https://mathjs.org) and two Google fonts from the web.

## Contributing

Changes to `main` go through a pull request. If you change how questions are sent, update both the comment at the top of `site/index.html` and `skill/SKILL.md`.

## License

[MIT](LICENSE). Use it, change it and share it freely, as long as you keep the license notice.
