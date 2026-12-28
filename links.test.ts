import assert from "node:assert/strict";
import { test } from "node:test";
import links from "./links.json" with { type: "json" };
import { CATEGORIES } from "./src/categories.ts";

const FIELDS = ["url", "emoji", "title", "description", "category", "minutes", "needsComputer"];

/** What two spellings of the same address have in common. */
const sameSite = (address: string) => {
  const url = URL.parse(address);
  return url && url.host.replace(/^www\./, "") + url.pathname.replace(/\/$/, "") + url.search + url.hash;
};

for (const link of links) {
  test(`links.json: ${link.title ?? link.url}`, () => {
    const unknown = Object.keys(link).filter((field) => !FIELDS.includes(field));
    assert.deepEqual(unknown, [], "These fields mean nothing here.");
    assert.match(link.url, /^https:\/\/[^/@\s]+\.[^/@\s]+/, "url starts with https://");
    assert.equal(
      links.filter((other) => sameSite(other.url) === sameSite(link.url)).length,
      1,
      "This website is in the list twice.",
    );
    assert.match(link.emoji, /\p{Extended_Pictographic}|\p{Regional_Indicator}/u, "emoji is an emoji");
    assert.equal([...new Intl.Segmenter().segment(link.emoji)].length, 1, "emoji is a single one");
    assert.ok(link.title?.trim() && link.title.length <= 60, "title has 1 to 60 characters");
    assert.ok(
      link.description?.trim() && link.description.length <= 160,
      `description has 1 to 160 characters, not ${link.description?.length}`,
    );
    assert.ok(Object.hasOwn(CATEGORIES, link.category), `category is one of: ${Object.keys(CATEGORIES)}`);
    assert.ok(
      Number.isInteger(link.minutes) && link.minutes > 0 && link.minutes < 1000,
      "minutes is a whole number, without quotes",
    );
    assert.ok([undefined, true].includes(link.needsComputer), "needsComputer is true or left out");
  });
}
