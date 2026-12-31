# Setup steps for Claude

These steps give the person their own private copy of Red pen math. Do them in order. If a step fails, say which one and why, and do not claim that the app is ready.

## 1. Check your tools

You need tools that can create an artifact from files, declare its capabilities, and write to its database. Look for deferred tools too. If you don't have them, tell the person that this chat can't create the app and suggest a new chat in the Claude app, claude.ai or Claude Code with artifacts turned on. Do not host the page anywhere else: it only works as a Claude artifact.

## 2. Get the files

Clone or download this repository, or use the ZIP that the person attached. Read the files before you publish them. Don't change them.

## 3. Create the artifact

Create one new artifact, private to the person, titled `Red pen math`, from these seven files. Each is served at the top level, without the `site/` folder:

`site/index.html`, `site/app.css`, `site/page.js`, `site/grade.js`, `site/figure.js`, `site/calculator.js`, `site/app.js`

## 4. Declare the capabilities

Declare exactly what `capabilities.json` holds, as the whole declaration. Don't loosen the database rules: they keep each person's pages to that person. The app was last tested on runtime contract 0.2.114.

## 5. Find the person's id

Ask the artifact's database who the person is (`db_whoami`). The id is needed for every question, in the path `data/users/<id>/now`.

## 6. Save the skill

Take `skill/SKILL.md` and replace `{{LINK}}`, `{{SLUG}}` and `{{USER_ID}}` with the real values. Offer it to the person as a skill to save. If you can't make skills here, save the same text in project memory or instructions, or give it to the person as a file and say that it goes in their project instructions.

## 7. Send a first question

Follow the filled-in skill to send the question that the person asked for. If they named none, send one easy factoring question.

## 8. Tell the person

Give them the link and these points, in a few lines:

- Open the link on the iPad, signed in to the same Claude account.
- The first time they tap Correct, Claude asks for permission. Choose Allow.
- From then on, they ask for questions in chat and the page picks them up by itself.

## Updating later

Read the current files and publish them to the same artifact. That keeps the link and the saved pages. Never delete the artifact to update it, because the saved pages go with it.
