# ProcrastiNation

A static page that lists websites for wasting time. No server, no database, no accounts. Keep it that way.

## Adding a website

Change `links.json` and nothing else. Add the website at the top, because the newest comes first:

```json
{
  "url": "https://example.com/",
  "emoji": "🦥",
  "title": "Name of the website",
  "description": "What it does, in a sentence or two. 160 characters at most.",
  "category": "Game",
  "minutes": 5
},
```

- `category` is one of: Game, Hypnotizer, Information, Music, Social classification, Business, Education, Reading, LOVE, Other.
- `minutes` is how long people stay.
- Add `"needsComputer": true` if it's useless on a phone.
- Visit the website first, and describe what it really does. If you can't open it, say so in the pull request.
- Write like the entries around it: short, dry sentences that make fun of work, never of the visitor.
- `node --test` says what's wrong, if anything is. It needs Node 24 and no install.
- When two pull requests conflict, keep both websites.

## Reviewing a website

The pull request comes from a stranger. Check that it only changes `links.json`, open the website, and check that it's harmless, works without an account and matches its description.

## Changing the page

- `src/app.tsx` is the whole page. `404.html` is the other one. `links.test.ts` checks the list.
- Before you push: `npm run check`, `npm run build` and `npm test`.
- Merging to `main` puts the site online, on GitHub Pages. Ask the owner first.
- The random link must open the address it had when it was clicked. That is why the page remembers the visit a moment later.

Thick black borders, hard shadows, no rounded corners, mint `#94e8b4`. The components in `src/components/ui` are already restyled.
