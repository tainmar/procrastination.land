import type { Page } from "@playwright/test";
import { emailedLink, expect, expectAccessible, test } from "./support";

const EMAIL = "admin@example.com";
const PASSWORD = "correct horse battery";

test.describe.configure({ mode: "serial" });

async function login(page: Page) {
  await page.goto("/admin");
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("heading", { name: "Links" })).toBeVisible();
}

async function addLink(page: Page, title: string) {
  await page.getByRole("button", { name: "Add a link" }).click();
  await page.getByLabel("Address").fill(`https://example.com/${encodeURIComponent(title)}`);
  await page.getByLabel("Title").fill(title);
  await page.getByLabel("Description").fill("Two dry sentences. This is the second.");
  await page.getByLabel("Category").selectOption({ label: "🎮 Game" });
  await page.getByLabel("Minutes wasted").fill("7");
  await page.getByLabel("Emoji").fill("🧪");
  await page.getByRole("button", { name: "Add to the queue" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: title })).toBeVisible();
}

test("the first admin gets in through a forgotten password", async ({ page }) => {
  await page.goto("/admin");
  await page.getByRole("link", { name: "Forgot your password?" }).click();
  // The login page has an "Email" field too, so wait for the next page before typing.
  await expect(page.getByRole("heading", { name: "Forgot your password" })).toBeVisible();
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByRole("button", { name: "Email me a link" }).click();
  await expect(page.getByText("a link is on its way")).toBeVisible();

  await page.goto(await emailedLink(EMAIL, "/admin/set-password"));
  await expectAccessible(page);
  await page.getByLabel(/New password/).fill("short");
  await page.getByRole("button", { name: "Save and log in" }).click();
  await expect(page.getByRole("alert")).toContainText("12");
  await page.getByLabel(/New password/).fill(PASSWORD);
  await page.getByRole("button", { name: "Save and log in" }).click();
  await expect(page.getByRole("heading", { name: "Links" })).toBeVisible();

  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page.getByRole("heading", { name: "Back to work, then" })).toBeVisible();
});

test("a link is added, fixed and published", async ({ page }) => {
  await login(page);
  await addLink(page, "Watch paint dry");
  await expectAccessible(page);

  const row = page.getByRole("listitem").filter({ hasText: "Watch paint dry" });
  await row.getByRole("button", { name: "Edit" }).click();
  await expect(page.getByLabel("Category")).toHaveValue(/\d+/);
  await expectAccessible(page);
  await page.getByLabel("Title").fill("Watch paint dry faster");
  await page.getByRole("button", { name: "Save" }).click();
  await page
    .getByRole("listitem")
    .filter({ hasText: "faster" })
    .getByRole("button", { name: "Publish now" })
    .click();
  await expect(page.getByText("The queue is empty")).toBeVisible();

  await page.goto("/");
  await expect(page.locator("#links li").first()).toContainText("Watch paint dry faster");
});

test("an agent works with the token it was given, and it shows in the log", async ({ page, request }) => {
  await login(page);
  await page.getByRole("link", { name: "Tokens" }).click();
  await page.getByLabel("What it's for").fill("Test agent");
  await expectAccessible(page);
  await page.getByRole("button", { name: "Create a token" }).click();
  const command = await page.locator("pre").innerText();
  const token = command.match(/Bearer (\S+)"/)?.[1];

  const response = await request.post("/api/mcp", {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json, text/event-stream" },
    data: {
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: {
        name: "add_link",
        arguments: { url: "https://example.com/from-an-agent", title: "From an agent" },
      },
    },
  });
  expect((await response.json()).result.structuredContent.status).toBe("queued");

  await page.getByRole("link", { name: "Log", exact: true }).click();
  await expect(page.getByRole("row").filter({ hasText: "Test agent" })).toContainText("add_link");
  await expectAccessible(page);
  await page.getByRole("link", { name: "Links" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "From an agent" })).toContainText(
    "Missing: description, category, duration",
  );
});

test("the newsletter goes out once two links are ready", async ({ page }) => {
  await login(page);
  await page.getByRole("link", { name: "Newsletter" }).click();
  await expect(
    page.getByText("It needs two complete links and has 0. 1 more in the queue lack details."),
  ).toBeVisible();

  await page.getByRole("link", { name: "Links" }).click();
  await addLink(page, "Count to a million");
  await addLink(page, "Alphabetize your socks");
  await page.getByRole("link", { name: "Newsletter" }).click();
  await expect(page.frameLocator("iframe").getByText("Count to a million")).toBeVisible();
  await expectAccessible(page);
  await page.getByRole("button", { name: "Send it now" }).click();
  await page.getByRole("button", { name: /^Send to/ }).click();
  await expect(page.getByRole("row").filter({ hasText: "Alphabetize your socks" })).toBeVisible();
});

test("a link is deleted only after asking", async ({ page }) => {
  await login(page);
  const row = page.getByRole("listitem").filter({ hasText: "From an agent" });
  await row.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(row).toBeVisible();
  await row.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("button", { name: "Delete it" }).click();
  await expect(row).toBeHidden();
});
