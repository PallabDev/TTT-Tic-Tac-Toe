import { test, expect } from "@playwright/test";
import { io, type Socket } from "socket.io-client";
import { randomBytes } from "node:crypto";

test("full card room stays in view and a guest cannot start it", async ({
  page,
  baseURL,
}) => {
  await page.goto("/uno");
  await page.getByText("Create room").click();
  const id = await page.getByLabel("Copy room code").innerText();
  const sockets: Socket[] = [];
  try {
    for (let n = 1; n < 10; n++) {
      const s = io(baseURL + "/arcade", {
        transports: ["websocket"],
        forceNew: true,
      });
      sockets.push(s);
      const joined = new Promise<void>((resolve) =>
        s.once("state", () => resolve()),
      );
      s.emit("enter", {
        id,
        key: randomBytes(24).toString("hex"),
        name: "Guest player " + n,
      });
      await joined;
    }
    const problem = new Promise<string>((resolve) =>
      sockets[0].once("problem", resolve),
    );
    sockets[0].emit("begin", true);
    expect(await problem).toMatch(/Only the host/);
    await page.getByText("Start game").click();
    await expect(page.locator(".hand button")).toHaveCount(7);
    for (const [width, height] of [
      [320, 568],
      [640, 320],
      [1280, 720],
    ]) {
      await page.setViewportSize({ width, height });
      const outside = await page
        .locator(".match button,.roster li,.hand-label,.pile,.stage")
        .evaluateAll((nodes) =>
          nodes
            .filter((el) => {
              const box = el.getBoundingClientRect();
              return (
                box.top < -1 ||
                box.bottom > innerHeight + 1 ||
                box.left < -1 ||
                box.right > innerWidth + 1
              );
            })
            .map((el) => el.className),
        );
      expect(outside).toEqual([]);
      await page.screenshot({ path: "test-results/ten-" + width + ".png" });
    }
  } finally {
    sockets.forEach((s) => s.disconnect());
  }
});

test("invite links, host only start, and both Ludo perspectives", async ({
  page,
  browser,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/lodo");
  await page.getByLabel("Nickname").fill("Pallab");
  await page.getByText("Create room").click();
  await page.getByText("Copy invite link").click();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link).toMatch(/\/lodo\?room=[A-Z0-9]{7}$/);
  const guest = await browser.newPage({
    viewport: { width: 390, height: 844 },
  });
  try {
    await guest.goto(link);
    const dialog = guest.getByRole("dialog");
    await dialog.getByLabel("Nickname").fill("Test");
    await dialog.getByRole("button", { name: "Join room" }).click();
    await expect(guest.getByText("Only the host can start")).toBeVisible();
    await expect(guest.getByRole("button", { name: "Start game" })).toHaveCount(
      0,
    );
    await page.screenshot({ path: "test-results/waiting.png" });
    await page.getByText("Start game").click();
    await expect(page.locator(".ludo-seat-3.current")).toContainText("Pallab");
    await expect(guest.locator(".ludo-seat-1.current")).toContainText("Pallab");
    await expect(guest.locator(".ludo-seat-3")).toContainText("Test");
    for (const [p, color] of [
      [page, "Red"],
      [guest, "Yellow"],
    ] as const) {
      const board = await p.locator(".race").boundingBox();
      const piece = await p.getByLabel(color + " pawn 1").boundingBox();
      expect(piece!.x).toBeLessThan(board!.x + board!.width / 2);
      expect(piece!.y).toBeGreaterThan(board!.y + board!.height / 2);
    }
    await page.screenshot({ path: "test-results/ludo-wide.png" });
    const animations = await page.evaluate(() => {
      return Array.from({ length: 6 }, (_, index) => {
        const value = index + 1;
        const animated = document.createElement("div");
        const resting = document.createElement("div");
        animated.className = `cube rolling target-${value}`;
        resting.className = `cube side-${value}`;
        document.body.append(animated, resting);
        const name = getComputedStyle(animated).animationName;
        const animation = animated.getAnimations()[0];
        animation?.finish();
        const actual = new DOMMatrix(getComputedStyle(animated).transform).toFloat64Array();
        const restTransform = getComputedStyle(resting).transform;
        const expected = new DOMMatrix(restTransform === "none" ? undefined : restTransform).toFloat64Array();
        const matches = actual.every((entry, i) => Math.abs(entry - expected[i]) < 0.001);
        animated.remove();
        resting.remove();
        return { name, matches };
      });
    });
    expect(animations).toEqual(Array.from({ length: 6 }, (_, i) => ({ name: `roll-to-${i + 1}`, matches: true })));
    const beforeRoll = await page.locator(".die-box").boundingBox();
    await expect(page.getByRole("button", { name: "Roll dice" })).toBeEnabled();
    await expect(guest.getByRole("button", { name: "Roll dice" })).toBeDisabled();
    await page.getByRole("button", { name: "Roll dice" }).click();
    await expect(page.locator(".cube.rolling")).toBeVisible();
    await expect(page.locator(".cube.rolling")).toHaveCSS("animation-duration", "2s");
    await expect(page.locator(".die-box")).toHaveCSS("box-shadow", "none");
    await expect(page.locator(".die-face").first()).toHaveCSS("box-shadow", "none");
    const duringRoll = await page.locator(".die-box").boundingBox();
    expect(Math.abs(beforeRoll!.x - duringRoll!.x)).toBeLessThan(1);
    await expect(guest.locator(".cube.rolling")).toBeVisible();
    const target = await guest.locator(".cube.rolling").getAttribute("class");
    await expect(guest.getByRole("status")).toContainText(/rolled [1-6]/);
    await expect(guest.locator(".cube")).toHaveClass(new RegExp(`side-${target?.match(/target-([1-6])/i)?.[1]}\\b`));
    await guest.screenshot({ path: "test-results/ludo-yellow.png" });
  } finally {
    await guest.close();
  }
});

test("chess positions players beside the board and highlights the active turn", async ({ page }) => {
  await page.goto("/chess");
  await page.getByLabel("Nickname").fill("Player");
  await page.getByText("Create room").click();
  await page.getByText("Fill with bots & play").click();
  await expect(page.locator(".chess-self.current")).toContainText("Player");
  await expect(page.locator(".chess-opponent")).toContainText("Bot 2");
  const board = (await page.locator(".checkers").boundingBox())!;
  const self = (await page.locator(".chess-self").boundingBox())!;
  const opponent = (await page.locator(".chess-opponent").boundingBox())!;
  expect(Math.abs(board.x + board.width / 2 - (page.viewportSize()!.width / 2))).toBeLessThan(2);
  expect(self.x + self.width).toBeLessThanOrEqual(board.x);
  expect(opponent.x).toBeGreaterThanOrEqual(board.x + board.width);
  await page.getByRole("button", { name: "e2 wp" }).click();
  await page.getByRole("button", { name: "e4", exact: true }).click();
  await expect(page.locator(".chess-opponent.current")).toBeVisible();
});

test("chat displays sent messages and the close button dismisses it", async ({ page }) => {
  await page.goto("/lodo");
  await page.getByText("Create room").click();
  await page.getByLabel("Room chat").click();
  await page.getByLabel("Message", { exact: true }).fill("Hello!");
  await page.getByLabel("Send").click();
  await expect(page.locator(".chat-message.own")).toContainText("Hello!");
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

for (const count of [3, 4])
  test(`Ludo bottom left orientation for ${count} players`, async ({
    browser,
  }) => {
    const pages = await Promise.all(
      Array.from({ length: count }, () =>
        browser.newPage({ viewport: { width: 375, height: 740 } }),
      ),
    );
    try {
      const host = pages[0];
      await host.goto("/ludo");
      await host.getByText("Create room").click();
      await host.getByLabel("Copy room code").waitFor();
      for (const guest of pages.slice(1)) {
        await guest.goto(host.url());
        await guest
          .getByRole("dialog")
          .getByRole("button", { name: "Join room" })
          .click();
        await expect(guest.getByText("Only the host can start")).toBeVisible();
      }
      await host.getByText("Start game").click();
      for (const [i, p] of pages.entries()) {
        const board = await p.locator(".race").boundingBox();
        const pawn = await p
          .getByLabel(["Red", "Blue", "Yellow", "Green"][i] + " pawn 1")
          .boundingBox();
        expect(pawn!.x).toBeLessThan(board!.x + board!.width / 2);
        expect(pawn!.y).toBeGreaterThan(board!.y + board!.height / 2);
        const rows = await p
          .locator(".race")
          .evaluate((el) =>
            getComputedStyle(el).gridTemplateRows.split(" ").map(parseFloat),
          );
        expect(Math.max(...rows) - Math.min(...rows)).toBeLessThan(1);
      }
    } finally {
      await Promise.all(pages.map((p) => p.close()));
    }
  });

test("private guest room, hidden chat, refresh and a live win", async ({
  page,
  browser,
}) => {
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: "test-results/arcade.png" });
  await page.getByRole("link", { name: "Play Tic Tac Toe" }).click();
  await expect(page).toHaveURL(/\/tic-tac-toe$/);
  await page.getByText("Create room").click();
  const code = await page.getByLabel("Copy room code").innerText();
  const guest = await browser.newPage({
    viewport: { width: 375, height: 812 },
  });
  try {
    await guest.goto("/");
    await guest.screenshot({ path: "test-results/phone.png" });
    await guest.getByText("Join room").click();
    await guest.getByLabel("Room code").fill(code);
    await guest
      .getByRole("dialog")
      .getByText("Join room", { exact: true })
      .last()
      .click();
    await page.getByText("Start game").click();
    await expect(guest).toHaveURL(/\/tic-tac-toe\?room=/);
    await expect(page.locator("header")).toHaveCount(0);
    await guest.getByLabel("Room chat").click();
    await guest.getByLabel("Message", { exact: true }).fill("Ready!");
    await guest.getByLabel("Send").click();
    await guest.getByLabel("Close", { exact: true }).click();
    await expect(page.getByText("Ready!")).toHaveCount(0);
    await page.getByLabel("Room chat").click();
    await expect(page.getByText("Ready!")).toBeVisible();
    await page.keyboard.press("Escape");
    await page.reload();
    for (const [i, pos] of [1, 4, 2, 5, 3].entries())
      await (i % 2 ? guest : page).getByLabel("Square " + pos).click();
    await expect(page.getByText("You won!")).toBeVisible();
    await page.getByText("Play again").click();
    await expect(guest.getByLabel("Square 1")).toHaveText("");
  } finally {
    await guest.close();
  }
});
for (const [name, selector] of [
  ["UNO", ".hand button"],
  ["Chess", ".checkers button"],
  ["Ludo", ".race"],
]) {
  test(name + " mobile", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await page.goto("/");
    await page.getByRole("link", { name: "Play " + name }).click();
    await page.getByText("Create room").click();
    await page.getByText("Fill with bots & play").click();
    await expect(page.locator(selector).first()).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({ path: "test-results/" + name + ".png" });
    for (const [width, height] of [
      [320, 568],
      [640, 320],
      [1366, 768],
      [768, 1024],
      [360, 780],
    ]) {
      await page.setViewportSize({ width, height });
      const visible = await page
        .locator(
          ".stage, .match-info .tool, .match-info h2, .roster li, .dice-row, .hand button, .pile button, .checkers,.race",
        )
        .evaluateAll((nodes) =>
          nodes.every((el) => {
            const b = el.getBoundingClientRect();
            return (
              b.top >= -1 &&
              b.bottom <= innerHeight + 1 &&
              b.left >= -1 &&
              b.right <= innerWidth + 1 &&
              b.width > 0
            );
          }),
        );
      expect(visible, name + " " + width + "x" + height).toBeTruthy();
    }
    if (name === "Chess") {
      await page.getByLabel("e2 wp").click();
      await page.getByLabel("e4").click();
      await expect(page.getByLabel("e4 wp")).toBeVisible();
    }
    if (name === "Ludo") {
      await page.getByRole("button", { name: "Roll dice" }).click();
      await expect(page.locator(".cube.rolling")).toBeVisible();
      await expect(page.getByRole("status")).toContainText(/rolled [1-6]/);
    }
    if (name === "UNO") {
      await expect(page.locator(".hand button").first()).toHaveCSS("opacity", "1");
      await expect(page.locator(".deck-logo")).toHaveText("UNO");
      await page.getByText("Draw", { exact: true }).click();
      await expect(page.locator(".uno-flying-card")).toBeVisible();
    }
    await page.getByLabel("Leave room").click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Leave room" })
      .click();
    await expect(page.getByText("Choose your game")).toBeVisible();
  });
}
