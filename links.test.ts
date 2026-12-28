import assert from "node:assert/strict";
import { test } from "node:test";
import { parse, readLinks } from "./links.ts";

const GOOD = "https://example.com/\n🦥 Example\nIt does nothing.\nGame, 5 min";
const complaints = (text: string) => parse(text).problems.map(({ line, message }) => `${line}: ${message}`);

test("links.txt is fine", () => {
  assert.ok(readLinks().length > 0);
});

test("reads a website", () => {
  assert.deepEqual(parse(`# A comment\n\n${GOOD}, needs a computer\r\n`), {
    links: [
      {
        url: "https://example.com/",
        emoji: "🦥",
        title: "Example",
        description: "It does nothing.",
        category: "Game",
        minutes: 5,
        needsComputer: true,
      },
    ],
    problems: [],
  });
});

test("says which line is wrong, and lists everything at once", () => {
  assert.deepEqual(
    complaints("javascript:alert(1)\nNo emoji\nFine.\nGaming, 5 min").map((text) => text.slice(0, 24)),
    ["1: The first line is the", "2: The second line is one", '4: "Gaming" isn\'t a categ'].map((text) =>
      text.slice(0, 24),
    ),
  );
  assert.match(complaints(GOOD.replace("5 min", "ages"))[0] ?? "", /^4: After the category/);
  assert.match(complaints(`${GOOD}, on Tuesdays`)[0] ?? "", /^4: Only/);
  assert.match(complaints("https://example.com/\n🦥 Example")[0] ?? "", /this one has 2/);
});

test("refuses the same website twice, however it's spelled", () => {
  assert.match(
    complaints(`${GOOD}\n\n${GOOD.replace("example.com/", "www.example.com")}`)[0] ?? "",
    /^6: This website is already on line 1/,
  );
});
