# Website checks

GitHub runs these on every pull request and every change to `main` (`.github/workflows/ci.yml`):

1. **HTML check** (`html-validate`): catches broken markup such as unclosed tags, duplicate ids or images without alt text.
2. **Browser smoke test** (`smoke.mjs`): opens every `.html` page at the repo root in Chrome, on a desktop and a phone screen, and fails if
   - a script error or missing file shows up,
   - an image doesn't load,
   - a link to a section (`#work`) points at nothing,
   - the page has no title, description or main heading,
   - the page is wider than a phone screen, or the phone menu doesn't open.
3. **Image size**: fails if an image is over 3 MB.

`main` is locked: a change only goes live after these checks pass. To upload files in the GitHub website, choose "Create a new branch and start a pull request", then merge it once the check is green.

Run locally:
```
cd tests
npm install
npx playwright install chromium
npm test
```

This folder is not deployed (`.vercelignore`).
