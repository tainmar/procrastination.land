# ProcrastiNation

Where productivity comes to die: [procrastination.land](https://procrastination.land), a hand-picked list of websites for people with better things to do.

## Add a website

The list is [`links.txt`](links.txt). Give this to your AI agent:

```text
Add a website to ProcrastiNation, a list of websites for wasting time.

Website: [paste its address here]
Repository: https://github.com/tainmar/procrastination.land

1. Visit the website, so that you describe what it really does.
2. Fork the repository and add the website at the end of links.txt. The top of that file explains the format.
3. Run "node links.ts" and fix what it complains about.
4. Open a pull request that changes nothing but links.txt.
```

Or [edit the file on GitHub](https://github.com/tainmar/procrastination.land/edit/main/links.txt) yourself, like in the old days.

## Run it

With Node 24:

```bash
npm install
npm run dev
```

`npm run check` checks the list and the code. `npm test` runs the tests, in a browser too.

## Send the newsletter

People subscribe by sending an email, which lands in a [Resend](https://resend.com) inbox. To send a newsletter, open this repository in Claude Code with the Resend connector, and ask:

```text
Send the newsletter
```

It adds the new subscribers, writes the email from what's new in `links.txt`, and shows it to you before anything goes out.

## Put it online

Merging to `main` does, once the checks pass. The site is on GitHub Pages. In the repository's Pages settings, the source is GitHub Actions and the custom domain is `procrastination.land`.
