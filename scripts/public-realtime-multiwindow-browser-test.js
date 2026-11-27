import assert from "node:assert/strict";
import fs from "node:fs/promises";
import http from "node:http";
import { chromium } from "playwright";

// Real HTTP/1.1 sockets and browser workers, without touching the live show.
let revision = 1;
let bootId = "boot-initial";
let streamsOpened = 0;
let workerUnavailable = false;
let holdNextSnapshot = false;
let heldSnapshot = null;
let probeOverride = null;
const streams = new Set();
const snapshot = () => ({ event: { type: "snapshot" }, state: { revision, reliability: { bootId }, marker: `frame-${revision}` } });
const send = payload => {
  for (const stream of streams) stream.write(`data: ${JSON.stringify(payload)}\n\n`);
};
const server = http.createServer(async (request, response) => {
  const url = new URL(request.url, "http://localhost");
  if (url.pathname === "/api/events") {
    streamsOpened += 1;
    streams.add(response);
    response.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" });
    response.write(`data: ${JSON.stringify(snapshot())}\n\n`);
    request.on("close", () => streams.delete(response));
  } else if (url.pathname === "/api/state") {
    response.setHeader("Content-Type", "application/json");
    const body = JSON.stringify(url.searchParams.has("revision") ? probeOverride || { revision, bootId } : snapshot().state);
    if (!url.searchParams.has("revision") && holdNextSnapshot) {
      holdNextSnapshot = false;
      heldSnapshot = () => { response.end(body); heldSnapshot = null; };
    } else response.end(body);
  } else if (url.pathname === "/lib/publicRealtime.js" || url.pathname === "/public-realtime-worker.js") {
    if (workerUnavailable && url.pathname === "/public-realtime-worker.js") {
      response.writeHead(404).end();
      return;
    }
    try {
      const file = url.pathname.startsWith("/lib/") ? `.${url.pathname}` : `./public${url.pathname}`;
      response.setHeader("Content-Type", "text/javascript");
      response.end(await fs.readFile(file));
    } catch {
      response.writeHead(404).end();
    }
  } else {
    response.setHeader("Content-Type", "text/html");
    response.end(`<script type="module">
      import { subscribePublicRealtime } from '/lib/publicRealtime.js';
      window.framesSeen = [];
      window.unsubscribe = subscribePublicRealtime(payload => {
        window.currentFrame = payload.state;
        window.framesSeen.push({ revision: payload.state.revision, bootId: payload.state.reliability?.bootId });
      }, status => { window.connection = status; });
      window.unsubscribeSecond = subscribePublicRealtime(() => {});
    </script>`);
  }
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ headless: true });

async function advance(pages, { sse = true } = {}) {
  revision += 1;
  if (sse) for (const stream of streams) stream.write(`data: ${JSON.stringify(snapshot())}\n\n`);
  await Promise.all(pages.map(page => page.waitForFunction(expected => window.currentFrame?.revision === expected, revision, { timeout: 6000 })));
}

async function waitForBoot(pages) {
  await Promise.all(pages.map(page => page.waitForFunction(expected =>
    window.currentFrame?.reliability?.bootId === expected.bootId && window.currentFrame?.revision === expected.revision,
  { bootId, revision }, { timeout: 6000 })));
}

async function restart(pages, nextBootId, nextRevision, { sse = true } = {}) {
  bootId = nextBootId;
  revision = nextRevision;
  if (sse) send(snapshot());
  await waitForBoot(pages);
}

try {
  const context = await browser.newContext();
  context.setDefaultTimeout(7000);
  const pages = [];
  for (let index = 0; index < 9; index += 1) {
    const page = await context.newPage();
    await page.goto(base);
    await page.waitForFunction(() => window.currentFrame?.revision >= 1);
    pages.push(page);
  }
  assert.equal(streams.size, 1, "nine windows must share one SSE connection");
  await advance(pages);
  // Commands must still get a browser HTTP connection with every display open.
  const command = await pages.at(-1).evaluate(async () => {
    const result = await fetch("/api/state", { signal: AbortSignal.timeout(2000) });
    return result.ok;
  });
  assert(command, "open displays must not exhaust the browser connection pool");
  // Losing the first window cannot remove the source of updates.
  await pages.shift().close();
  await advance(pages);
  const frozen = pages.shift();
  const session = await context.newCDPSession(frozen);
  await session.send("Page.setWebLifecycleState", { state: "frozen" });
  await advance(pages);
  await session.send("Page.setWebLifecycleState", { state: "active" });
  await frozen.waitForFunction(expected => window.currentFrame?.revision === expected, revision);
  pages.push(frozen);
  await advance(pages, { sse: false });
  for (const stream of streams) {
    stream.write(`data: ${JSON.stringify({ event: { type: "snapshot" }, state: { revision: 1, reliability: { bootId } } })}\n\n`);
    stream.write(`data: ${JSON.stringify({ event: { type: "snapshot" }, state: { revision, reliability: { bootId }, marker: "order-checked" } })}\n\n`);
  }
  await Promise.all(pages.map(page => page.waitForFunction(() => window.currentFrame.marker === "order-checked")));
  for (const page of pages) {
    const seen = await page.evaluate(() => window.framesSeen);
    assert(seen.every((value, index) => index === 0 || value.revision >= seen[index - 1].revision), "late SSE must never roll back a polled snapshot");
  }

  // Keep every page open while a new process restarts its revision counter.
  const previousBoot = snapshot();
  // Hold polling at the previous boot so these updates must traverse the worker.
  probeOverride = { revision, bootId };
  await restart(pages, "boot-sse-lower", 0);
  await restart(pages, "boot-sse-equal", 0);
  send(previousBoot);
  send({ ...snapshot(), state: { ...snapshot().state, marker: "new-boot-confirmed" } });
  await Promise.all(pages.map(page => page.waitForFunction(() => window.currentFrame.marker === "new-boot-confirmed")));
  for (const page of pages) {
    const seen = await page.evaluate(() => window.framesSeen);
    const firstNewBoot = seen.findIndex(frame => frame.bootId === "boot-sse-lower");
    assert(firstNewBoot >= 0);
    assert(seen.slice(firstNewBoot).every(frame => frame.bootId !== previousBoot.state.reliability.bootId), "queued old-boot SSE cannot restore the previous process");
  }
  probeOverride = null;

  // A boot seen only by a delayed fetch must not replace the newer SSE boot,
  // even though that tab never cached (and therefore never retired) it.
  bootId = "boot-unseen-fetch";
  revision = 5;
  holdNextSnapshot = true;
  for (let attempt = 0; !heldSnapshot && attempt < 60; attempt += 1) await new Promise(resolve => setTimeout(resolve, 25));
  assert(heldSnapshot, "a previous-boot snapshot must be in flight");
  await restart(pages, "boot-after-delayed-fetch", 0);
  heldSnapshot();
  await new Promise(resolve => setTimeout(resolve, 150));
  await waitForBoot(pages);
  await context.close();

  // No worker support or a worker load failure must use finite polling requests.
  for (const workerMode of ["unsupported", "failed", "unloadable"]) {
    workerUnavailable = workerMode === "unloadable";
    const fallback = await browser.newContext();
    await fallback.addInitScript(mode => {
      if (mode === "unloadable") return;
      Object.defineProperty(window, "SharedWorker", { value: mode === "unsupported" ? undefined : class {
        constructor() { throw new Error("worker unavailable"); }
      } });
    }, workerMode);
    const previousStreams = streamsOpened;
    const fallbackPages = await Promise.all(Array.from({ length: 8 }, async () => {
      const page = await fallback.newPage();
      await page.goto(base);
      await page.waitForFunction(() => Boolean(window.currentFrame));
      await page.waitForFunction(() => window.connection === "connected");
      return page;
    }));
    await advance(fallbackPages, { sse: false });
    await restart(fallbackPages, `boot-${workerMode}-lower`, 0, { sse: false });
    await restart(fallbackPages, `boot-${workerMode}-equal`, 0, { sse: false });
    assert.equal(streamsOpened, previousStreams, "polling fallback must not open per-window SSE sockets");
    await fallback.close();
  }
  console.log("multiwindow realtime passed: nine windows, one SSE, free command connection, closed/frozen windows, missed events, revision order, lower/equal-revision server restart, late old-boot messages and polling fallback");
} finally {
  await browser.close();
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
}
