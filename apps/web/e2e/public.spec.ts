import { emailedLink, expect, expectAccessible, test } from "./support";

test("wastes a visitor's time and remembers it", async ({ page, context }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /^\d+ ways to avoid your job$/ })).toBeVisible();
  await expectAccessible(page);

  const opened = context.waitForEvent("page");
  const random = page.getByRole("link", { name: "No. Waste my time" });
  await expect(random).toHaveAttribute("target", "_blank");
  await random.click();
  expect(new URL((await opened).url()).hostname).not.toBe("localhost");

  await expect(page.getByText("✓ Time wasted")).toHaveCount(1);
  await page.reload();
  await expect(page.getByText("✓ Time wasted")).toHaveCount(1);
});

test("fits the break someone has", async ({ page }) => {
  await page.goto("/");
  await page.getByText("🚽 Quick toilet break").click();
  const cards = page.locator("#links li");
  await expect(cards.filter({ hasNotText: /\b[1-5] min/ })).toHaveCount(0);
  await expect(cards).not.toHaveCount(0);

  await page.getByLabel("Category").selectOption({ label: "🎹 Music (2)" });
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

test("signs someone up for the newsletter and lets them go", async ({ page }, { project }) => {
  const email = `${project.name}@example.com`;
  await page.goto("/");
  await page.getByLabel("Your email").fill("nope");
  await page.getByRole("button", { name: "Feed me" }).click();
  await expect(page.getByLabel("Your email")).toHaveAttribute("aria-invalid", "true");
  await page.getByLabel("Your email").fill(email);
  await page.getByRole("button", { name: "Feed me" }).click();
  await expect(page.getByText("Check your inbox.")).toBeVisible();

  const link = await emailedLink(email, "/newsletter/confirm/");
  await page.goto(link);
  await expectAccessible(page);
  await page.getByRole("button", { name: "Yes, waste my time" }).click();
  await expect(page.getByRole("heading", { name: "You're in" })).toBeVisible();

  await page.goto(link.replace("confirm", "unsubscribe"));
  await page.getByRole("button", { name: "Unsubscribe" }).click();
  await expect(page.getByRole("heading", { name: "No more procrastination for you" })).toBeVisible();
});

test("takes suggestions", async ({ page }, { project }) => {
  await page.goto("/");
  await page.getByLabel("The website").fill("http://localhost/admin");
  await page.getByRole("button", { name: "Suggest it" }).click();
  await expect(page.getByText("That isn't a public web address.")).toBeVisible();

  await page.getByLabel("The website").fill(`https://example.com/${project.name}`);
  await page.getByLabel(/Why it deserves it/).fill("It is pointless.");
  await page.getByRole("button", { name: "Suggest it" }).click();
  await expect(page.getByText("Noted. We'll get to it. Eventually.")).toBeVisible();
});

test("gets lost gracefully", async ({ page }) => {
  await page.goto("/nowhere");
  await expect(page.getByRole("heading", { name: "Nothing here" })).toBeVisible();
});
