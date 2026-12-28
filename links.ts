// Reads links.txt, and says what's wrong with it when run: `node links.ts`. It needs nothing installed.
import { readFileSync } from "node:fs";
import { CATEGORIES, type Category } from "./src/categories.ts";

export type Link = {
  url: string;
  emoji: string;
  title: string;
  description: string;
  category: Category;
  minutes: number;
  needsComputer: boolean;
};

export type Problem = { line: number; message: string };

const isCategory = (name: string): name is Category => Object.hasOwn(CATEGORIES, name);

const isEmoji = (text: string) =>
  /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(text) &&
  [...new Intl.Segmenter().segment(text)].length === 1;

/** What two spellings of the same address have in common. */
const sameSite = ({ host, pathname, search, hash }: URL) =>
  host.replace(/^www\./, "") + pathname.replace(/\/$/, "") + search + hash;

export function parse(text: string): { links: Link[]; problems: Problem[] } {
  const links: Link[] = [];
  const problems: Problem[] = [];
  const known = new Map<string, number>();

  const blocks: { line: number; text: string }[][] = [[]];
  for (const [index, raw] of text.split(/\r?\n/).entries()) {
    const line = raw.trim();
    if (line === "") {
      blocks.push([]);
    } else if (!line.startsWith("#")) {
      blocks.at(-1)?.push({ line: index + 1, text: line });
    }
  }

  for (const block of blocks) {
    const [address, name, description, facts] = block;
    if (!address) {
      continue;
    }
    const start = address.line;
    if (!name || !description || !facts || block.length > 4) {
      const message = `A website takes 4 lines and this one has ${block.length}. Leave an empty line between two websites.`;
      problems.push({ line: start, message });
      continue;
    }
    const wrong = (line: number, message: string) => problems.push({ line, message });

    const url = URL.parse(address.text);
    if (url?.protocol !== "https:" || !url.hostname.includes(".") || url.username) {
      wrong(start, "The first line is the address, starting with https://");
    } else {
      const twin = known.get(sameSite(url));
      if (twin) {
        wrong(start, `This website is already on line ${twin}.`);
      }
      known.set(sameSite(url), start);
    }

    const [emoji = "", ...words] = name.text.split(/\s+/);
    const title = words.join(" ");
    if (!isEmoji(emoji) || !title) {
      wrong(name.line, "The second line is one emoji, a space, then the name.");
    } else if (title.length > 60) {
      wrong(name.line, `The name is ${title.length} characters long. 60 is plenty.`);
    }

    if (description.text.length > 160) {
      wrong(description.line, `The description is ${description.text.length} characters long. Stop at 160.`);
    }

    const [category = "", time = "", ...extra] = facts.text.split(",").map((fact) => fact.trim());
    const minutes = Number(/^(\d{1,3}) min$/.exec(time)?.[1]);
    const needsComputer = extra.length === 1 && extra[0] === "needs a computer";
    if (!isCategory(category)) {
      wrong(facts.line, `"${category}" isn't a category. Pick from: ${Object.keys(CATEGORIES).join(", ")}.`);
    } else if (!minutes) {
      wrong(facts.line, 'After the category comes the time people stay, such as ", 5 min".');
    } else if (extra.length > 0 && !needsComputer) {
      wrong(facts.line, 'Only ", needs a computer" can come after the time.');
    } else {
      links.push({
        url: address.text,
        emoji,
        title,
        description: description.text,
        category,
        minutes,
        needsComputer,
      });
    }
  }
  return { links, problems };
}

/** Every website, or an error that lists all that's wrong. */
export function readLinks(): Link[] {
  const { links, problems } = parse(readFileSync(new URL("links.txt", import.meta.url), "utf8"));
  if (problems.length > 0) {
    throw new Error(problems.map(({ line, message }) => `links.txt:${line}: ${message}`).join("\n"));
  }
  return links;
}

if (import.meta.main) {
  try {
    console.log(`${readLinks().length} websites, and nothing wrong with them.`);
  } catch (error) {
    console.error((error as Error).message);
    process.exitCode = 1;
  }
}
