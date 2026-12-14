import { test, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const evidence = "test-results/classic";

test("desktop/mobile design, validation recovery, keyboard tabs and reduced motion", async ({ browser, playwright }) => {
  await mkdir(evidence, { recursive: true });
  const context = await browser.newContext({
    viewport: { width: 1536, height: 1024 },
    recordVideo: { dir: `${evidence}/video`, size: { width: 1536, height: 1024 } },
  });
  const host = await playwright.request.newContext({ baseURL: "http://localhost:4317" });
  const page = await context.newPage();
  try {
    await page.goto("/classic");
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator(".stat-value").first()).toHaveText(/\d/);
    await expect(page.locator(".animate-spotlight")).toHaveCSS("opacity", "1");
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
    await page.keyboard.press("Enter");
    await page.getByRole("heading", { name: /Small grid/ }).click();
    await expect(page.getByRole("link", { name: "Skip to content" })).not.toBeInViewport();
    await page.screenshot({ path: `${evidence}/landing-desktop.png` });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

    await page.setViewportSize({ width: 375, height: 812 });
    await page.screenshot({ path: `${evidence}/landing-mobile.png`, fullPage: true });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.goto("/lobby?mode=join");
    await page.getByRole("button", { name: "Join with code" }).click();
    const name = page.getByLabel("Your name");
    await expect(name).toHaveAttribute("aria-invalid", "true");
    await expect(name).toBeFocused();
    await expect(page.locator("#entry-error")).toContainText("Enter your name");
    await page.screenshot({ path: `${evidence}/form-error-mobile.png`, fullPage: true });
    await name.fill("Alex");
    await expect(name).toHaveAttribute("aria-invalid", "false");
    await expect(page.locator("#entry-error")).toHaveCount(0);
    await page.getByRole("button", { name: "Join with code" }).click();
    const code = page.getByLabel("Room code", { exact: true });
    await expect(code).toHaveAttribute("aria-invalid", "true");
    await expect(code).toBeFocused();

    expect((await host.post("/api/players", { data: { name: "Your friendly rival" } })).status()).toBe(200);
    const created = await (await host.post("/api/rooms")).json();
    const roomCode = created.data.room.roomId;
    await code.fill(roomCode);
    await expect(code).toHaveAttribute("aria-invalid", "false");
    await expect(page.locator("#entry-error")).toHaveCount(0);
    await expect(page.locator('[data-slot="input-otp-slot"]')).toHaveCount(6);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await expect(page.getByRole("link", { name: "Skip to content" })).not.toBeInViewport();
    await page.screenshot({ path: `${evidence}/lobby-mobile.png`, fullPage: true });

    await page.setViewportSize({ width: 1536, height: 1024 });
    await page.screenshot({ path: `${evidence}/lobby-desktop.png` });
    const joinTab = page.getByRole("tab", { name: "Join a room" });
    await joinTab.focus();
    await page.keyboard.press("ArrowLeft");
    await expect(page.getByRole("tab", { name: "Create room" })).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("ArrowRight");
    await expect(joinTab).toHaveAttribute("aria-selected", "true");
    await expect(code).toHaveValue(roomCode);
    await page.getByRole("button", { name: "Join with code" }).click();
    await expect(page).toHaveURL(new RegExp(`/room/${roomCode}$`));
    await expect(page.getByText("Live", { exact: true })).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `${evidence}/room-desktop.png` });

    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.getByRole("button", { name: "Copy invite link" }).click();
    await expect(page.getByRole("button", { name: "Link copied!" })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`http://localhost:4317/room/${roomCode}`);
    await page.setViewportSize({ width: 375, height: 812 });
    await page.screenshot({ path: `${evidence}/room-mobile.png`, fullPage: true });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.setViewportSize({ width: 812, height: 375 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: `${evidence}/room-landscape.png`, fullPage: true });

    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/classic");
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator(".animate-spotlight")).toHaveCSS("animation-duration", "1e-05s");
    await page.screenshot({ path: `${evidence}/reduced-motion-mobile.png`, fullPage: true });
    const colors = await page.evaluate(() => {
      const body = getComputedStyle(document.body);
      const paragraph = getComputedStyle(document.querySelector(".hero-secondary")!);
      const sample = document.createElement("span");
      document.body.append(sample);
      sample.style.color = "var(--text)";
      const foreground = body.color === getComputedStyle(sample).color;
      const muted = document.createElement("span");
      muted.style.color = "var(--text-muted)";
      document.body.append(muted);
      const secondary = paragraph.color === getComputedStyle(muted).color;
      muted.remove();
      sample.remove();
      return { foreground, background: body.backgroundColor, secondary };
    });
    expect(colors).toEqual({ foreground:true, background:"rgb(13, 6, 15)", secondary:true });
    await page.getByRole("link", { name: "Join a room", exact: true }).first().click();
    await expect(page).toHaveURL(/\/lobby\?mode=join$/);
    await expect(page.getByLabel("Your name")).toHaveValue("Alex");
  } finally {
    await host.dispose();
    await context.close();
  }
});
