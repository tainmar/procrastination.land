import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { test as base, expect, type Page } from "@playwright/test";

/** Tests stay on our own site: nobody else's needs a visit for them. */
export const test = base.extend({
  context: async ({ context }, use) => {
    await context.route(
      (url) => url.hostname !== "localhost",
      (route) => route.fulfill({ contentType: "text/html", body: "<title>Elsewhere</title>" }),
    );
    await use(context);
  },
});

export { expect };

/** The path of the newest link to `path` that was emailed to `to`. */
export async function emailedLink(to: string, path: string): Promise<string> {
  let found: string | undefined;
  await expect
    .poll(() => {
      found = readFileSync(process.env.E2E_LOG as string, "utf8")
        .split("\n")
        .filter((line) => line.includes('"Mail logged"'))
        .map((line) => JSON.parse(line).fields as { to: string; text: string })
        .filter((mail) => mail.to.includes(to))
        .flatMap((mail) => mail.text.match(/http:\/\/localhost:4173\S+/g) ?? [])
        .filter((link) => link.includes(path))
        .at(-1);
      return found;
    })
    .toBeTruthy();
  return (found as string).replace("http://localhost:4173", "");
}

export async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => ({ id, nodes: nodes.map((node) => node.html) }))).toEqual([]);
}
