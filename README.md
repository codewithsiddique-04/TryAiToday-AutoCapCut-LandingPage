# TryAIToday AutoCapCut website

Static site for TryAIToday AutoCapCut, served by GitHub Pages. Plain HTML, one stylesheet and one script, with no framework and no build step on the server.

## Pages

| Page | What it holds |
|---|---|
| `index.html` | Product page: how it works, features, pricing, download, FAQ, terms |
| `guide.html` | Full user guide |
| `edit-file.html` | Edit file how-to, an example, and the full chatbot rules (copy or download) |
| `sounds.html` | The 23 built-in sound effects: play, copy the name, download one or all |
| `transitions.html` | The 14 drawn transitions with animated previews |
| `overlays.html` | The 14 overlays with previews |
| `styles.html` | The 6 documentary styles with previews |
| `privacy.html`, `refund.html` | Policies |

## Updating the generated content

Sounds, previews, the rules text, the counts and the shared header and footer come from the AutoCapCut source, so they always match the app. With `capcut-autoeditor` next to this folder:

```
node scripts/build.mjs
```

The script writes `assets/sounds/`, `assets/previews/`, `assets/edit-file-rules.txt` and `assets/icon.png`, and fills every block between `<!-- @name -->` and `<!-- /@name -->` in the pages. Text outside those blocks is hand-written and kept as is. Run it after any change to AutoCapCut's sounds, transitions, overlays, styles or edit file rules, then commit the result.

## Local preview

Open `index.html` in a browser, or serve the folder:

```
npx serve .
```
