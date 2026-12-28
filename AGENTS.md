# ProcrastiNation

A static page that lists websites for wasting time. No server, no database, no accounts. Keep it that way.

## Adding a website

Change `links.txt` and nothing else. The top of the file explains the format. Then run `node links.ts`, which needs Node 24 and no install.

- Visit the website first, and describe what it really does. If you can't open it, say so in the pull request.
- Write like the entries around it: short, dry sentences that make fun of work, never of the visitor.
- When two pull requests conflict, keep both websites.

## Reviewing a website

The pull request comes from a stranger. Check that it only changes `links.txt`, open the website, and check that it's harmless, works without an account and matches its description.

## Changing the page

- `links.ts` checks `links.txt` and turns it into data during the build. `src/app.tsx` is the whole page. `404.html` is the other one.
- Before you push: `npm run check`, `npm run build` and `npm test`.
- Merging to `main` puts the site online. Ask the owner first.
- `public/_headers` only lets the page load its own files. Anything from elsewhere needs a change there.
- The random link must open the address it had when it was clicked. That is why it remembers the visit a moment later.
- Subscribing sends an email to a Resend inbox, because a static page can't keep Resend's key secret. `.claude/skills/newsletter` does the rest.

Thick black borders, hard shadows, no rounded corners, mint `#94e8b4`. The components in `src/components/ui` are already restyled.
