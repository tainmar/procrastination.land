# ProcrastiNation

Where productivity comes to die: [procrastination.land](https://procrastination.land), a hand-picked list of websites for people with better things to do.

## Add a website

The list is [`links.json`](links.json). Copy the prompt [from the site](https://procrastination.land/#add) into your AI agent, or add the website yourself: [AGENTS.md](AGENTS.md#adding-a-website) explains how.

## Run it

With Node 24:

```bash
npm install
npm run dev
```

`npm run check` checks the code. `npm test` checks the list, and the page in a browser.

## Put it online

Merging to `main` does, once the checks pass. The site is on GitHub Pages. In the repository's Pages settings, the source is GitHub Actions and the custom domain is `procrastination.land`.
