import AxeBuilder from "@axe-core/playwright";
import { test as base, expect, type Page } from "@playwright/test";
import { readLinks } from "../links.ts";

/** Tests stay on our own site: nobody else's needs a visit for them. */
const test = base.extend({
  context: async ({ context }, use) => {
    await context.route(
      (url) => url.hostname !== "localhost",
      (route) => route.fulfill({ contentType: "text/html", body: "<title>Elsewhere</title>" }),
    );
    await use(context);
  },
});

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => ({ id, nodes: nodes.map((node) => node.html) }))).toEqual([]);
}

test("lists every website in links.txt, the newest first", async ({ page }) => {
  await page.goto("/");
  const links = readLinks();
  await expect(page.getByRole("heading", { name: `${links.length} ways to avoid your job` })).toBeVisible();
  await expect(page.locator("#links li")).toHaveCount(links.length);
  await expect(page.locator("#links li a").first()).toHaveAttribute("href", links.at(-1)?.url as string);
  await expectAccessible(page);
});

test("opens the website it says it opens, and remembers it", async ({ page, context }) => {
  await page.goto("/");
  const random = page.getByRole("link", { name: /Waste (my time|more)/ });
  for (const count of [1, 2, 3]) {
    const announced = await random.getAttribute("href");
    const opened = context.waitForEvent("page");
    await random.click();
    expect((await opened).url()).toBe(announced);
    await expect(page.getByText("✓ Time wasted")).toHaveCount(count);
    await expect(page.getByRole("status").first().getByRole("link")).toHaveAttribute(
      "href",
      announced as string,
    );
  }
  await page.reload();
  await expect(page.getByText("✓ Time wasted")).toHaveCount(3);
});

test("runs out, and starts over", async ({ page }) => {
  await page.addInitScript(
    (urls) => localStorage.getItem("seen_links") ?? localStorage.setItem("seen_links", JSON.stringify(urls)),
    readLinks().map((link) => link.url),
  );
  await page.goto("/");
  await expect(page.getByText("You've seen everything.")).toBeVisible();
  await page.getByRole("button", { name: "Never. Start over" }).click();
  await expect(page.getByRole("link", { name: "No. Waste my time" })).toBeVisible();
});

test("fits the break someone has", async ({ page }) => {
  await page.goto("/");
  await page.getByText("🚽 Quick toilet break").click();
  const cards = page.locator("#links li");
  await expect(cards.filter({ hasNotText: /\b[1-5] min/ })).toHaveCount(0);
  await expect(cards).not.toHaveCount(0);

  await page.getByLabel("Category").selectOption("Education");
  await expect(page.getByText("Nothing that quick in there.")).toBeVisible();
  await page.getByRole("button", { name: "Look everywhere" }).click();
  await expect(cards.first()).toBeVisible();
});

test("turns away people who like working", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Yes, I love it" }).click();
  await expect(page.getByRole("heading", { name: "Access denied" })).toBeVisible();
  await page.getByRole("button", { name: "Fine, I lied" }).click();
  await expect(page.getByRole("heading", { name: "Do you like working?" })).toBeVisible();
});

test("writes the instructions for someone's agent", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await page.getByLabel("The website").fill("https://example.com/pointless");
  await page.getByRole("button", { name: "Copy for my agent" }).click();
  await expect(page.getByText("Copied. Now go and delegate.")).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain("Website: https://example.com/pointless\n");
  expect(copied).toContain("links.txt");
});

test("lets people subscribe by email", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Feed me" })).toHaveAttribute("href", /^mailto:[^?]+@[^?]+\?/);
});

test("gets lost gracefully", async ({ page }) => {
  await page.goto("/404.html");
  await expect(page.getByRole("heading", { name: "Nothing here" })).toBeVisible();
  await expectAccessible(page);
});
