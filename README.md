# Job Finder Beta

A truthful job application assistant for experienced people with broad skills. It runs on your own Mac.

It turns a job listing into a frank review, a tailored resume, a cover letter and form answers. Every sentence traces to a career fact you confirmed. You approve each application, then submit it yourself on the employer's site.

Read [PRODUCT.md](PRODUCT.md), [DESIGN.md](DESIGN.md) and [SECURITY.md](SECURITY.md) before changing anything.

## Set up

You need [Node.js](https://nodejs.org) 22.13 or later, FileVault turned on, and an API key from the [Claude Console](https://platform.claude.com/settings/keys). API usage is billed there, separately from a Claude subscription.

Use a folder outside iCloud Drive, because iCloud can damage the files this creates:

```sh
mkdir -p ~/Projects && cd ~/Projects
git clone https://github.com/Felipecan77/job_finder_beta.git
cd job_finder_beta
npm ci
npm run build
npm start
```

Open <http://127.0.0.1:4310> and add the key in Settings. Press Control+C in Terminal to stop the app.

To look around first with an invented person and no key, run `npm run demo` and open <http://127.0.0.1:4311>.

## Where your data is

In `~/Library/Application Support/JobFinderBeta`, never in this folder. Settings can export or delete all of it.

## Work on it

| Command | What it does |
|---|---|
| `npm run dev` | Runs the app and reloads on changes. It uses your real data |
| `npm run typecheck` | Checks types |
| `npm test` | Runs the rule tests: evidence, approval, hostile listings, files |
| `npm run build && npm run e2e` | Runs one application from start to finish in a browser |

Interface text is in `messages/en.json`. Never commit real resumes or personal data.
