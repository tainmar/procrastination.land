import AxeBuilder from "@axe-core/playwright";
import { test as base, expect, type Page } from "@playwright/test";
import links from "../links.json" with { type: "json" };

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

test("lists every website in links.json, in the same order", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: `${links.length} ways to avoid your job` })).toBeVisible();
  const addresses = await page
    .locator("#links li a")
    .evaluateAll((cards) => cards.map((card) => card.getAttribute("href")));
  expect(addresses).toEqual(links.map((link) => link.url));
  await expectAccessible(page);
});

test("opens a random website, and remembers it", async ({ page, context }) => {
  await page.goto("/");
  const random = page.getByRole("link", { name: "Waste my time" });
  const opened = new Set<string>();
  for (const count of [1, 2, 3]) {
    const announced = (await random.getAttribute("href")) as string;
    const popup = context.waitForEvent("page");
    await random.click();
    expect((await popup).url()).toBe(announced);
    opened.add(announced);
    await expect(page.getByText("✓ Time wasted")).toHaveCount(count);
  }
  expect(opened.size).toBe(3);
  await page.reload();
  await expect(page.getByText("✓ Time wasted")).toHaveCount(3);
});

test("runs out, and starts over", async ({ page }) => {
  await page.addInitScript(
    (urls) => localStorage.getItem("seen_links") ?? localStorage.setItem("seen_links", JSON.stringify(urls)),
    links.map((link) => link.url),
  );
  await page.goto("/");
  await expect(page.getByText("You've seen everything.")).toBeVisible();
  await page.getByRole("button", { name: "Never. Start over" }).click();
  await expect(page.getByRole("link", { name: "Waste my time" })).toBeVisible();
});

test("filters by category and time", async ({ page }) => {
  await page.goto("/");
  const cards = page.locator("#links li");
  await page.getByLabel("Category").selectOption("Game");
  await expect(cards).toHaveCount(links.filter((link) => link.category === "Game").length);
  await page.getByLabel("Time").selectOption("5");
  const quickGames = links.filter((link) => link.category === "Game" && link.minutes <= 5);
  await expect(cards).toHaveCount(quickGames.length);
  await page.getByLabel("Category").selectOption("Education");
  await expect(page.getByText("Nothing that quick in there.")).toBeVisible();
});

test("copies the prompt for someone's agent", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await page.getByRole("button", { name: "Copy the prompt" }).click();
  await expect(page.getByText("Copied. Now go and delegate.")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("links.json");
});

test("shows the prompt when the browser refuses to copy it", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error("No."));
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Copy the prompt" }).click();
  await expect(page.locator("pre")).toContainText("links.json");
  await expectAccessible(page);
});

test("gets lost gracefully", async ({ page }) => {
  await page.goto("/404.html");
  await expect(page.getByRole("heading", { name: "Nothing here" })).toBeVisible();
  await expectAccessible(page);
});
