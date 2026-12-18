# TryAIToday AutoCapCut website

Static site for TryAIToday AutoCapCut, served by GitHub Pages. Plain HTML, one stylesheet and one script, with no framework and no build step on the server.

## Pages

| Page | What it holds |
|---|---|
| `index.html` | Product page: how it works, features, pricing, download, FAQ, terms |
| `examples.html` | Example videos, each with its kit (prompts, sample edit file, rules) to download |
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

## Example videos and kits

`examples.html` is hand-written. Its files are in `assets/examples/` (a web-size MP4 and a poster JPG per example, about 1280 px wide) and `assets/kits/` (`<style>-kit.zip` and `<style>-sample-edit-file.json`). A kit zip holds one folder, `<style>-kit/`, with the kit's files. To add an example, add both files, a card in `examples.html`, and update the count on the home page.

## Local preview

Open `index.html` in a browser, or serve the folder:

```
npx serve .
```
