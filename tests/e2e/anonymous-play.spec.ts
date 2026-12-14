import { test, expect, type BrowserContext, type Page } from "@playwright/test";
import { io } from "socket.io-client";

async function createRoom(page: Page, name: string) {
  await page.goto("/lobby");
  await page.getByLabel("Your name").fill(name);
  await page.getByRole("button", { name: "Create room", exact: true }).click();
  await expect(page).toHaveURL(/\/room\/\d{6}$/);
  await expect(page.getByRole("heading", { name: /Room \d{6}/ })).toBeVisible();
  return page.url().split("/").pop()!;
}

async function closeAll(contexts: BrowserContext[]) {
  await Promise.all(contexts.map((context) => context.close()));
}

test("name-only invites, refresh, two seats and distinct connected-player counts", async ({ browser, request }) => {
  const contexts = await Promise.all([browser.newContext(), browser.newContext(), browser.newContext()]);
  try {
    const [host, guest, outsider] = await Promise.all(contexts.map((context) => context.newPage()));
    const before = (await (await request.get("/api/stats")).json()).data;
    const code = await createRoom(host, "Pallab");
    await expect(host.getByText("Waiting for your friend…")).toBeVisible();
    await guest.goto(`/room/${code}`);
    await expect(guest.getByLabel("Your name")).toBeVisible();
    await expect(guest.locator(".game-board")).toHaveCount(0);
    await guest.getByLabel("Your name").fill("Alex");
    await guest.getByRole("button", { name: "Join game", exact: true }).click();
    await expect(host.getByText("Alex", { exact: true })).toBeVisible();
    await expect(host.getByText("2/2 players", { exact: false })).toBeVisible();
    await expect(host.getByText("Live", { exact: true })).toBeVisible();
    await expect(guest.getByText("Live", { exact: true })).toBeVisible();

    const repeat = await guest.request.post(`/api/rooms/${code}/join`);
    expect(repeat.status()).toBe(200);
    const snapshot = await repeat.json();
    expect(snapshot.data.room.players).toHaveLength(2);
    expect(JSON.stringify(snapshot)).not.toContain("email");
    expect(JSON.stringify(snapshot)).not.toContain("password");

    await outsider.goto(`/room/${code}`);
    await outsider.getByLabel("Your name").fill("Third player");
    await outsider.getByRole("button", { name: "Join game", exact: true }).click();
    await expect(outsider.getByText("This room is full. Only two players can join.", { exact: true })).toBeVisible();
    expect((await outsider.request.get(`/api/rooms/${code}`)).status()).toBe(403);
    await expect(outsider.locator(".game-board")).toHaveCount(0);

    await host.reload();
    await expect(host.getByText("Pallab", { exact: true })).toBeVisible();
    await expect(host.locator(".game-cell")).toHaveCount(9);
    await expect.poll(async () => (await (await request.get("/api/stats")).json()).data.activePlayers).toBe(3);
    const extraTab = await contexts[0].newPage();
    await extraTab.goto("/classic");
    await expect(extraTab.getByRole("heading", { name: /Small grid/ })).toBeVisible();
    await expect(extraTab.locator('[title="Named players connected right now"] strong')).toHaveText("3");
    expect((await (await request.get("/api/stats")).json()).data.roomsPlayed).toBe(before.roomsPlayed + 1);
    await extraTab.close();
    await contexts[1].close();
    await expect.poll(async () => (await (await request.get("/api/stats")).json()).data.activePlayers).toBe(2);
  } finally { await closeAll(contexts); }
});

test("simultaneous joins reserve exactly one remaining seat and reject forged sessions", async ({ playwright }) => {
  const clients = await Promise.all(Array.from({ length: 4 }, () => playwright.request.newContext({ baseURL: "http://localhost:4317" })));
  try {
    for (const [index, client] of clients.entries()) {
      expect((await client.post("/api/players", { data: { name: `Guest ${index}` } })).status()).toBe(200);
      expect((await (await client.get("/api/players")).json()).data.player).not.toBeNull();
    }
    const created = await (await clients[0].post("/api/rooms")).json();
    const code = created.data.room.roomId;
    const joins = await Promise.all(clients.slice(1).map((client) => client.post(`/api/rooms/${code}/join`)));
    expect(joins.filter((response) => response.status() === 200)).toHaveLength(1);
    expect(joins.filter((response) => response.status() === 409)).toHaveLength(2);
    const room = (await (await clients[0].get(`/api/rooms/${code}`)).json()).data.room;
    expect(room.players).toHaveLength(2);
    expect(room.players.map((seat: { symbol: string }) => seat.symbol).sort()).toEqual(["O", "X"]);
    const rejectedClient = clients[joins.findIndex((response) => response.status() === 409) + 1];
    const state = await rejectedClient.storageState();
    const socket = io("http://localhost:4317", {
      transports: ["websocket"],
      extraHeaders: { Cookie: state.cookies.map((cookie) => `${cookie.name}=${cookie.value}`).join("; ") },
    });
    try {
      const result = await socket.timeout(5000).emitWithAck("join-room", code);
      expect(result).toEqual({ ok: false });
    } finally { socket.disconnect(); }
    const forged = await playwright.request.newContext({ baseURL: "http://localhost:4317", extraHTTPHeaders: { Cookie: `ttt_guest=${room.players[0].userId}` } });
    try { expect((await forged.post("/api/rooms")).status()).toBe(401); } finally { await forged.dispose(); }

    const doubleMoves = await Promise.all([
      clients[0].post(`/api/rooms/${code}/move`, { data: { cellIndex: 0, version: room.version } }),
      clients[0].post(`/api/rooms/${code}/move`, { data: { cellIndex: 1, version: room.version } }),
    ]);
    expect(doubleMoves.map((response) => response.status()).sort()).toEqual([200, 409]);
    const after = (await (await clients[0].get(`/api/rooms/${code}`)).json()).data.room;
    expect(after.board.filter(Boolean)).toHaveLength(1);
    expect((await clients[0].post(`/api/rooms/${code}/move`, { data: { cellIndex: 9, version: after.version } })).status()).toBe(400);
    expect((await clients[0].post(`/api/rooms/${code}/move`, { data: { cellIndex: 2, version: after.version } })).status()).toBe(409);
    expect((await clients[0].post(`/api/rooms/${code}/restart`, { data: { version: after.version } })).status()).toBe(409);
  } finally { await Promise.all(clients.map((client) => client.dispose())); }
});

test("code join, live winning line and confetti, replay, draw and persistent statistics", async ({ browser, request }) => {
  const contexts = await Promise.all([browser.newContext(), browser.newContext(), browser.newContext()]);
  try {
    const [host, guest, landing] = await Promise.all(contexts.map((context) => context.newPage()));
    const before = (await (await request.get("/api/stats")).json()).data;
    const code = await createRoom(host, "Winner");
    await guest.goto("/lobby");
    await guest.getByLabel("Your name").fill("Challenger");
    await guest.getByRole("tab", { name: "Join a room" }).click();
    await guest.getByLabel("Room code", { exact: false }).fill(code);
    await guest.getByRole("button", { name: "Join with code" }).click();
    await expect(guest).toHaveURL(new RegExp(`/room/${code}$`));
    await landing.goto("/classic");
    await expect(landing.locator('[title="Rooms where two players started a game"] strong')).toHaveText(String(before.roomsPlayed + 1));

    for (const [index, cell] of [0, 3, 1, 4, 2].entries()) {
      const page = index % 2 ? guest : host;
      await expect(page.locator(".game-cell").nth(cell)).toBeEnabled();
      await page.locator(".game-cell").nth(cell).click();
      await expect(host.locator(".game-cell").nth(cell)).toHaveText(index % 2 ? "O" : "X");
      await expect(guest.locator(".game-cell").nth(cell)).toHaveText(index % 2 ? "O" : "X");
    }
    for (const page of [host, guest]) {
      await expect(page.getByText("Winner wins!", { exact: false })).toBeVisible();
      await expect(page.getByTestId("winning-line")).toBeVisible();
      await expect(page.getByTestId("win-confetti")).toBeVisible();
      await expect(page.locator(".winning-cell")).toHaveCount(3);
      await expect(page.locator(".game-cell:enabled")).toHaveCount(0);
    }
    await expect.poll(() => host.locator(".confetti-piece").evaluateAll((pieces) => pieces.some((piece) => Number(getComputedStyle(piece).opacity) > 0.1))).toBe(true);
    await expect(host.locator(".winning-line line")).toHaveCSS("stroke-dashoffset", "0px");
    await expect(landing.locator('[title="Completed wins and draws, including replays"] strong')).toHaveText(String(before.roundsPlayed + 1));
    await host.screenshot({ path: "test-results/winning-room.png", fullPage: true });
    await guest.getByRole("button", { name: "Play again" }).click();
    await expect(host.locator(".game-cell").filter({ hasText: /X|O/ })).toHaveCount(0);
    await expect(host.getByTestId("winning-line")).toHaveCount(0);
    await expect(host.getByTestId("win-confetti")).toHaveCount(0);

    for (const [index, cell] of [0, 1, 2, 4, 3, 5, 7, 6, 8].entries()) {
      const page = index % 2 ? guest : host;
      await expect(page.locator(".game-cell").nth(cell)).toBeEnabled();
      await page.locator(".game-cell").nth(cell).click();
      await expect(host.locator(".game-cell").nth(cell)).toHaveText(index % 2 ? "O" : "X");
      await expect(guest.locator(".game-cell").nth(cell)).toHaveText(index % 2 ? "O" : "X");
    }
    await expect(host.getByText("A draw! Time for a rematch?")).toBeVisible();
    await expect(host.getByTestId("winning-line")).toHaveCount(0);
    await expect(host.getByTestId("win-confetti")).toHaveCount(0);
    await expect(landing.locator('[title="Completed wins and draws, including replays"] strong')).toHaveText(String(before.roundsPlayed + 2));
    expect((await (await request.get("/api/stats")).json()).data.roomsPlayed).toBe(before.roomsPlayed + 1);
    await host.setViewportSize({ width: 375, height: 812 });
    await host.screenshot({ path: "test-results/mobile-room.png", fullPage: true });
    expect(await host.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await host.goto("/login");
    await expect(host).toHaveURL(/\/lobby$/);
    await expect(host.getByLabel("Your name")).toHaveValue("Winner");
  } finally { await closeAll(contexts); }
});

test("guest input validation and protected mutations", async ({ request }) => {
  for (const name of ["", "   ", "x".repeat(25), 123, null]) {
    expect((await request.post("/api/players", { data: { name } })).status()).toBe(400);
  }
  expect((await request.post("/api/rooms")).status()).toBe(401);
  expect((await request.post("/api/rooms/123456/join")).status()).toBe(401);
});
