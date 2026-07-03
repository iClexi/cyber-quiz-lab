# Cyber Quiz Lab

Static GitHub Pages exam app for using a private local JSON export.

## How to Use

1. Open `index.html` or the GitHub Pages URL.
2. Click **Cargar JSON**.
3. Select your private `pluralsight_full_question_report.json` from this computer.
4. Click **Iniciar 2h** to start the timed exam.
5. Answer the questions and use **Entregar** when done.
6. Review the final score and the list of missed, partial, and open questions.

## Privacy

The real question bank is not included in this folder. The page reads the JSON in your browser. Do not commit the private JSON file to a public repository.

For local-only use, an ignored `questions.private.js` file can preload a private bank automatically. That file must stay out of GitHub.

## GitHub Pages

Publish these files from the repository root or from `/docs`:

- `index.html`
- `styles.css`
- `app.js`
- `sample-questions.json`

Then enable GitHub Pages from the repository settings.
