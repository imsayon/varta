import { expect, test } from "@playwright/test";

test("landing keeps its full product journey and interactive explanations", async ({ page, request }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");

  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Send notifications from one API.");
  await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
  await expect(page.locator("#heroScene")).toHaveCSS("background-color", "rgb(43, 28, 23)");
  await expect(page.locator("#heroCanvas")).toHaveCSS("--strand-blue", "#b0cbdc");
  await expect(page.locator("#footerCanvas")).toHaveCSS("--strand-blue", "#557b93");
  await expect(page.getByRole("link", { name: /Try the terminal/ })).toHaveAttribute("href", "#integration");
  await expect(page.locator(".brand use")).toHaveAttribute("href", "/landing/varta.svg#mark");
  const crest = page.locator(".footer-crest use");
  await expect(crest).toHaveAttribute("href", "/landing/varta.svg#crest");
  await expect.poll(() => crest.evaluate((element) => (element as SVGUseElement).getBBox().width)).toBeGreaterThan(150);
  await expect(page.locator("main [data-chapter]")).toHaveCount(14);
  await expect(page.locator(".header-links a")).toHaveCount(6);
  await expect(page.locator(".pricing-grid")).toHaveCSS("display", "grid");
  await expect(page.locator(".pricing-grid article")).toHaveCount(3);
  await expect(page.getByRole("link", { name: /Choose Plus/ })).toHaveAttribute("href", /settings%2Fbilling%3Fplan%3Dplus/);
  await expect(page.locator("body")).not.toContainText(/Nocturne|dark mode/i);

  const contract = await request.get("/api/v1/openapi.json");
  expect(contract.ok()).toBeTruthy();
  const schema = (await contract.json()).paths["/workspaces/{workspaceId}/notifications/trigger"].post.requestBody.content["application/json"].schema;
  expect(schema.required).toEqual(expect.arrayContaining(["templateId", "subscriberExternalId"]));
  expect(schema.properties.payload.type).toBe("object");
  expect(schema.properties.options.properties.channels.items.enum).toEqual(["EMAIL", "IN_APP", "WEBHOOK"]);

  await page.locator("#cmdOpen").click();
  await expect(page.locator("#commandResults a:visible")).toHaveCount(14);
  await page.locator("#commandInput").fill("routing");
  await page.locator("#commandInput").press("Enter");
  await expect(page).toHaveURL(/#rulebook$/);
  await page.locator('[data-tier="trial"]').click();
  await page.locator("#muteEmail").check();
  await expect(page.locator("#routeSummary")).toContainText("opted out of email");
  await page.locator('[data-node="webhook"]').click();
  await expect(page.locator("#nodeTitle")).toHaveText("Webhook attempt");
  await page.locator('[data-trace-stage="recorded"]').click();
  await expect(page.locator("#traceStageNote")).toContainText("Customer receipt or reading may remain unknown");

  const hasOverflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
  expect(hasOverflow).toBe(false);
});

test("a landing draft waits for a recipient, then renders and sends from Studio", async ({ page }, testInfo) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const triggerRequests: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.endsWith("/notifications/trigger")) triggerRequests.push(request.method());
  });

  await page.goto("/#composer");
  await page.locator("#composerName").fill("Sam");
  await page.locator("#composerOrder").fill("310");
  await page.locator("#composerSubject").fill("Fresh from the studio");
  await page.locator("#composerBody").fill("For {{firstName}}, update {{orderId}}.");
  await expect(page.locator(".preview-letter [data-message=body]")).toHaveText("For Sam, update 310.");

  await page.locator("#composerToTerminal").click();
  await expect(page.locator("#apiPayloadInput")).toHaveValue(/"subject": "Fresh from the studio"/);
  await page.locator("#apiChannelSelect").selectOption("IN_APP");
  await expect(page.locator("#apiResponseBody")).toContainText('"orderId": "310"');
  await page.locator("#apiContinue").click();
  await expect(page).toHaveURL(/\/signup\?from=%2Fstudio$/);
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem("varta-studio-draft"))).toBe(
    JSON.stringify({ payload: { firstName: "Sam", orderId: "310", deliveryDate: "{{deliveryDate}}", subject: "Fresh from the studio", body: "For Sam, update 310." }, channel: "IN_APP" }),
  );

  await page.goto("/login?from=%2Fstudio");
  const variant = testInfo.project.name.startsWith("narrow") ? "narrow" : "desktop";
  await page.getByLabel("Email Address").fill(`e2e-owner-landing-${variant}@example.test`);
  await page.getByLabel("Password").fill("Varta-e2e-password-123!");
  await page.getByRole("button", { name: /sign in/i }).click();
  await expect(page).toHaveURL(/\/studio$/);
  await expect(page.getByText(/Your landing page draft is ready/)).toBeVisible();
  await expect(page.getByLabel("Template Variables (JSON)")).toHaveValue(/"orderId": "310"/);
  await expect(page.getByLabel("Channel override (optional)")).toHaveValue("IN_APP");
  await expect(page.getByLabel("Select Template")).toHaveValue("");
  await expect(page.getByLabel("Recipient Subscriber")).toHaveValue("");
  await expect(page.getByRole("button", { name: "Send notification" })).toBeDisabled();
  expect(triggerRequests).toEqual([]);

  await expect(page.locator("#studio-template option:not([value=''])").first()).toBeAttached();
  await page.locator("#studio-template").selectOption({ index: 1 });
  await expect(page.locator("#studio-subscriber option:not([value=''])").first()).toBeAttached();
  await page.locator("#studio-subscriber").selectOption({ index: 1 });
  await expect(page.getByRole("button", { name: "Send notification" })).toBeEnabled();
  await page.getByRole("button", { name: "Review message" }).click();
  await expect(page.getByRole("dialog", { name: "Review message" })).toContainText("For Sam, update 310.");
  await page.keyboard.press("Escape");
  expect(triggerRequests).toEqual([]);

  await page.getByRole("button", { name: "Send notification" }).click();
  await expect(page.getByText("Varta accepted your notification.")).toBeVisible();
  expect(triggerRequests).toEqual(["POST"]);
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem("varta-studio-draft"))).toBe(null);

  await page.goto("/notifications");
  await expect(page.getByRole("cell", { name: "E2E Template" })).toBeVisible();
  await page.getByRole("button", { name: "View attempts" }).click();
  await expect(page.getByRole("dialog", { name: "Notification detail" })).toContainText("IN_APP");
});
