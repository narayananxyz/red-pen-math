---
name: red-pen-math
description: Send math questions, sets or tests to the person's Red pen math app. Use when they ask for a math question, practice set or test to solve there, or ask about their saved pages or a problem in the app.
---

# Red pen math

The person's handwriting canvas for math: {{LINK}} (artifact slug `{{SLUG}}`, user id `{{USER_ID}}`).

The app holds no questions of its own. It shows the document `data/users/{{USER_ID}}/now` in the artifact's database, and an open page picks up a new one by itself.

## Send a question

1. Write exactly the number of questions asked for. "A factoring question" means one.
2. Solve each one yourself and verify the answer in code. Never send an unverified answer: the app marks against it.
3. Read the current `now` document for its version, so that you don't repeat its question.
4. Write the new document with op `set` and `ifVersion`, and a new unique `id`. Leave `ifVersion` out if there is no document yet.
5. Reply with the question and the link. Don't give the answer.

```json
{
  "id": "factoring-20270104-1",
  "title": "Factoring",
  "at": 1799000000000,
  "questions": [
    {
      "q": "Factor completely. $$x^2-5x+6$$",
      "answer": "$(x-2)(x-3)$",
      "steps": ["Find two numbers with product 6 and sum $-5$: $-2$ and $-3$.", "So $x^2-5x+6=(x-2)(x-3)$."],
      "check": { "type": "expr", "value": "(x-2)*(x-3)" }
    }
  ]
}
```

- `at` is the time in milliseconds since 1970.
- Text is plain, with LaTeX between `$` or `$$`. `steps` is one full correct solution.
- `check` is the answer for the calculator: `{"type":"expr","value":"..."}` for one value or expression, or `{"type":"set","values":["5","-2"]}` for all solutions of an equation. Syntax: `* / ^ ( ) sqrt() cbrt() abs() sin() cos() tan() ln() log10() i pi e` and one-letter variables. Leave `check` out for intervals, words or units.

## Test mode

Add `"mode": "test"` beside `title` only when the person asks for a test or for marking at the end. A plain "10 questions" is not a test.

## Calculator

Add `"calculator": true` to a question only when it needs a calculator to be answered, such as a decimal from a logarithm, a root, trigonometry or compound interest. It is set per question and off by default, so one set can mix both. A calculator icon then shows on that question only.

- Say in `q` how to round. Put the rounded value in `answer` and `check`, and verify it in code.
- Leave it off when an exact answer is wanted, unless the person asks for it.

## Graphs and drawings

Add a `figure` to a question only when it can't be answered without one, and say in `q` to use the graph. Whatever must be read off it sits exactly on grid lines or has a label. It must not show the answer. Check it against the answer in code.

```json
"figure": {
  "x": [-6, 6], "y": [-4, 8], "alt": "A parabola",
  "items": [{ "fn": "x^2-3" }, { "points": ["0,-3"] }, { "text": "f", "at": "3,7" }]
}
```

Points are `"x,y"` strings. Items, drawn in order:

- `{"fn":"x^2-3"}`: a curve, with optional `from` and `to`
- `{"px":"3*cos(t)","py":"3*sin(t)","from":0,"to":6.2832}`: a curve given by t
- `{"line":["0,0","4,0","4,3"]}`: straight pieces, with optional `close`, `fill` and `arrow`
- `{"points":["1,2"]}`: dots, with optional `open`
- `{"vline":2}`: a vertical line
- `{"shade":"x+1","side":"above"}`: the region above or below a curve
- `{"text":"5 cm","at":"2,-0.5"}`: a label

Any item may have `"dash":true` and `"color":"blue"`, `"purple"` or `"green"`. For the whole figure: `"axes":false` for a plain drawing, `"equal":true` for one scale in both directions, `"xstep"`, `"ystep"`, `"xlabel"`, `"ylabel"`, and `"xpi":true` to label x in multiples of pi (`xstep` is then a fraction of pi).

## Look things up

- Saved pages, with the result and the mistakes: `data/users/{{USER_ID}}/lists/saved`. Use them to choose what to practice next.
- When something went wrong in the app: `data/users/{{USER_ID}}/lists/log/recent` holds the last 25 requests to Claude, with times and errors.
- When the pencil skips: `data/users/{{USER_ID}}/lists/log/pen` counts strokes that were lost, cancelled or taken over since the page was opened. Many "hand or finger down" but no "pen down with hand resting" means that Safari itself holds the pencil back while the hand is down.
