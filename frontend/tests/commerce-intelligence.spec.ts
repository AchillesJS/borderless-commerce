import {
  chromium,
  expect,
  test,
  type BrowserContext,
  type Page,
} from "@playwright/test";
import { randomUUID } from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

async function designCapture(page: Page, name: string) {
  mkdirSync('../artifacts/task010a/screenshots', {recursive:true});
  const size=page.viewportSize()!;
  for(const viewport of [{width:1440,height:1000},{width:390,height:844}]) {
    await page.setViewportSize(viewport);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await page.evaluate(()=>{ if(document.activeElement instanceof HTMLElement)document.activeElement.blur(); window.scrollTo(0,0); });
    const live = name==='viewer-live' || name==='studio-copilot';
    await page.screenshot({path:`../artifacts/task010a/screenshots/${name}-${viewport.width===390?'mobile':'desktop'}.png`,fullPage:!live});
    if(name==='studio-copilot') {await page.getByTestId('copilot-result').scrollIntoViewIfNeeded();await page.screenshot({path:`../artifacts/task010a/screenshots/studio-response-${viewport.width===390?'mobile':'desktop'}.png`});}
  }
  await page.setViewportSize(size);
}
async function observe(context: BrowserContext, viewer = false) {
  await context.addInitScript(
    ({ viewer }) => {
      const w = window as any;
      w.__pcs = [];
      w.__streams = [];
      w.__gum = 0;
      w.__speech = [];
      w.__statuses = [];
      const PC = window.RTCPeerConnection;
      window.RTCPeerConnection = class extends PC {
        constructor(c?: RTCConfiguration) {
          super(c);
          w.__pcs.push(this);
        }
      };
      const gum = navigator.mediaDevices.getUserMedia.bind(
        navigator.mediaDevices,
      );
      navigator.mediaDevices.getUserMedia = async (c) => {
        w.__gum++;
        if (viewer) throw Error("Viewer capture forbidden");
        const s = await gum(c);
        w.__streams.push(s);
        return s;
      };
      const WS = window.WebSocket;
      window.WebSocket = class extends WS {
        constructor(url: string | URL, p?: string | string[]) {
          super(url, p);
          this.addEventListener("message", ({ data }) => {
            try {
              const e = JSON.parse(data);
              if (e.type === "speech" && e.speech_event.status)
                w.__statuses.push(e.speech_event.status);
            } catch {}
          });
        }
      };
      const pending: any[] = [];
      const match = () => {
        const text = document.querySelector(
          '[data-testid="subtitles"]',
        )?.textContent;
        for (let i = pending.length - 1; i >= 0; i--)
          if (text === pending[i].translated_text) {
            w.__speech.push({ ...pending[i], displayed_at: Date.now() });
            pending.splice(i, 1);
          }
      };
      new MutationObserver(match).observe(document, {
        subtree: true,
        characterData: true,
        childList: true,
      });
      window.addEventListener("borderless-subtitle", (e: any) => {
        pending.push(e.detail);
        queueMicrotask(match);
      });
    },
    { viewer },
  );
}
async function native(page: Page) {
  return page.evaluate(async () => {
    const pcs: RTCPeerConnection[] = (window as any).__pcs,
      pc = pcs.find((p) => p.connectionState === "connected"),
      stats = pc ? [...(await pc.getStats()).values()] : [],
      v = stats.find((s) => s.type === "inbound-rtp" && s.kind === "video"),
      a = stats.find((s) => s.type === "inbound-rtp" && s.kind === "audio");
    return {
      pcs: pcs.length,
      frames: v?.framesDecoded || 0,
      audio: a?.bytesReceived || 0,
      fps: v?.framesPerSecond,
      width: v?.frameWidth,
      height: v?.frameHeight,
      tracks: pc?.getReceivers().map((r) => r.track.id),
      gum: (window as any).__gum,
    };
  });
}
async function launch() {
  return chromium.launch({
    channel: process.env.PLAYWRIGHT_CHANNEL || "chrome",
    headless: true,
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
      `--use-file-for-fake-audio-capture=${process.env.SPEECH_FIXTURE || "/private/tmp/borderless-test-speech.wav"}`,
      "--autoplay-policy=no-user-gesture-required",
      "--disable-background-networking",
    ],
  });
}

test("genuine commerce intelligence: Chinese reviews, private bilingual chat and seller-reviewed Copilot with live media", async ({
  request,
}, info) => {
  test.skip(
    process.env.COMMERCE_REAL !== "1" || process.env.COMMERCE_FAILURE === "1",
    "Opt-in genuine local commerce inference",
  );
  test.setTimeout(180000);
  const data = JSON.parse(
    readFileSync("../backend/tests/fixtures/synthetic-commerce.json", "utf8"),
  );
  const product = { ...data.product, id: randomUUID() };
  const evidence = {
    ...data.evidence[0],
    id: randomUUID(),
    product_id: product.id,
  };
  const reviews = data.reviews.map((r: any) => ({
    ...r,
    id: randomUUID(),
    product_id: product.id,
  }));
  expect(
    (await request.post("/api/products", { data: product })).status(),
  ).toBe(201);
  expect(
    (
      await request.post("/api/imports/evidence", { data: [evidence] })
    ).status(),
  ).toBe(201);
  const columns = [
    "id",
    "product_id",
    "text",
    "language",
    "source",
    "publication_date",
    "rating",
    "synthetic",
  ];
  const csv = [
    columns.join(","),
    ...reviews.map((r: any) =>
      columns
        .map((k) =>
          r[k] === null ? "" : `"${String(r[k]).replaceAll('"', '""')}"`,
        )
        .join(","),
    ),
  ].join("\n");
  expect(
    (
      await request.post("/api/imports/reviews", {
        data: csv,
        headers: { "Content-Type": "text/csv" },
      })
    ).status(),
  ).toBe(201);
  expect(
    (
      await request.post("/api/imports/exchange-rates", {
        data: JSON.parse(
          readFileSync(
            "../backend/tests/fixtures/synthetic-rates.json",
            "utf8",
          ),
        ),
      })
    ).status(),
  ).toBe(200);
  const browser = await launch();
  try {
    const prep = await browser.newPage();
    await prep.goto((process.env.BC_TEST_FRONTEND_ORIGIN || 'http://127.0.0.1:5173') + '/intelligence');
    await prep
      .getByLabel("Intelligence product", { exact: true })
      .selectOption(product.id);
    const analysisStarted = Date.now();
    await prep.getByRole("button", { name: /Analyze reviews/ }).click();
    await expect(prep.getByTestId("analysis-status")).toContainText(
      "complete",
      { timeout: 90000 },
    );
    await expect(prep.getByTestId("sample-size")).toHaveText("4");
    await expect(prep.getByTestId("analysis-report")).toContainText(
      "SYNTHETIC TEST REVIEWS",
    );
    await designCapture(prep, "intelligence-results");
    const analysis = (
      await (
        await request.get(`/api/intelligence/products/${product.id}/analysis`)
      ).json()
    ).report;
    expect(analysis.provider).toContain("Qwen");
    expect(analysis.insights.length).toBeGreaterThan(0);
    expect(
      Object.values(analysis.distribution).reduce((a: any, b: any) => a + b, 0),
    ).toBe(4);
    for (const insight of analysis.insights) {
      expect(insight.supporting_count).toBe(new Set(insight.review_ids).size);
      for (const excerpt of insight.excerpts)
        expect(
          reviews.find((r: any) => r.id === excerpt.review_id).text,
        ).toContain(excerpt.text);
    }
    await prep
      .getByRole("heading", { name: /Analyzed sample/ })
      .scrollIntoViewIfNeeded();
    await prep.screenshot({
      path: info.outputPath("intelligence-genuine-analysis.png"),
      fullPage: true,
    });
    const analysisMs = Date.now() - analysisStarted;
    const sellerContext = await browser.newContext();
    await observe(sellerContext);
    const seller = await sellerContext.newPage();
    await seller.goto((process.env.BC_TEST_FRONTEND_ORIGIN || 'http://127.0.0.1:5173') + '/studio');
    await seller.getByRole("button", { name: /Enable camera & mic/ }).click();
    await expect(
      seller.getByRole("button", { name: /Start stream/ }),
    ).toBeEnabled();
    await seller
      .getByLabel("Select product", { exact: true })
      .selectOption(product.id);
    await seller.getByRole("button", { name: /Start stream/ }).click();
    await expect(seller.getByTestId("session-status")).toHaveText("live");
    const url = (await seller.getByTestId("join-link").getAttribute("href"))!;
    const viewers: Page[] = [];
    for (let i = 0; i < 2; i++) {
      const c = await browser.newContext();
      await observe(c, true);
      const p = await c.newPage();
      await p.goto(url);
      await p.getByRole("button", { name: /Join stream/ }).click();
      viewers.push(p);
    }
    await viewers[0]
      .getByLabel("Subtitle language", { exact: true })
      .selectOption("zh-CN");
    await viewers[0]
      .getByLabel("Display currency", { exact: true })
      .selectOption("USD");
    await expect(viewers[0].getByTestId("converted-price")).toHaveText(
      "USD 1.23",
    );
    for (const p of viewers)
      await expect
        .poll(async () => (await native(p)).frames)
        .toBeGreaterThan(5);
    await seller.getByRole("button", { name: /Enable AI translation/ }).click();
    await expect
      .poll(() => viewers[0].evaluate(() => (window as any).__speech.length), {
        timeout: 30000,
      })
      .toBeGreaterThan(0);
    const before = await Promise.all(viewers.map(native));
    const speechBefore = await viewers[0].evaluate(
      () => (window as any).__speech.length,
    );
    await viewers[0]
      .getByLabel("Chat language", { exact: true })
      .selectOption("zh-CN");
    await viewers[0]
      .getByLabel("Chat message", { exact: true })
      .fill("这款咖啡适合手冲吗？");
    const chatStarted = Date.now();
    await viewers[0].getByRole("button", { name: /Send message/ }).click();
    await expect(seller.getByTestId("chat-history")).toContainText(
      /pour.over/i,
      { timeout: 30000 },
    );
    const questionTranslationMs = Date.now() - chatStarted;
    await expect(viewers[1].getByTestId("chat-history")).toHaveText(
      "No messages",
    );
    await expect(
      seller.getByLabel("Copilot question", { exact: true }),
    ).toHaveValue("这款咖啡适合手冲吗？");
    const suggestionResponse = seller.waitForResponse(
      (r) =>
        r.url().endsWith("/api/copilot/suggest") &&
        r.request().method() === "POST",
    );
    const suggestStarted = Date.now();
    await seller.getByRole("button", { name: /Get suggestion/ }).click();
    await expect(seller.getByTestId("copilot-result")).toContainText(
      evidence.id,
      { timeout: 30000 },
    );
    const copilotMs = Date.now() - suggestStarted;
    await designCapture(seller, "studio-copilot");
    await designCapture(viewers[0], "viewer-live");
    await expect(seller.getByTestId("suggested-reply")).toContainText(
      evidence.factual_statement,
    );
    const suggestion = await (await suggestionResponse).json();
    expect(suggestion.analysis_fingerprint).toBe(analysis.dataset_fingerprint);
    expect(suggestion.review_insights.length).toBeGreaterThan(0);
    for (const insight of suggestion.review_insights)
      for (const id of insight.review_ids)
        expect(reviews.some((r: any) => r.id === id)).toBe(true);
    // Generating/copying a suggestion must never send a seller message by itself.
    await expect(viewers[0].getByTestId("chat-history")).not.toContainText(
      "Suitable for pour-over brewing with a paper filter.",
    );
    await seller
      .getByRole("button", { name: /Copy draft, do not send/ })
      .click();
    await expect(
      seller.getByLabel("Chat message", { exact: true }),
    ).toHaveValue(new RegExp("Suitable for pour-over"));
    await expect(viewers[0].getByTestId("chat-history")).not.toContainText(
      "The verified source states:",
    );
    await seller.getByRole("button", { name: /Send message/ }).click();
    await expect(viewers[0].getByTestId("chat-history")).toContainText(
      "The verified source states:",
    );
    await expect(viewers[0].getByTestId("chat-history")).toContainText(
      /纸|滤/,
      { timeout: 30000 },
    );
    await expect(viewers[1].getByTestId("chat-history")).toHaveText(
      "No messages",
    );
    await expect(seller.getByTestId("live-question-insights")).toContainText(
      "usage: 1",
      { timeout: 20000 },
    );
    // Infer another analysis during live audio/video/speech; product and simulation stay usable.
    await request.post(`/api/intelligence/products/${product.id}/analysis`);
    const healthStart = Date.now();
    expect((await request.get("/api/health")).status()).toBe(200);
    const healthMs = Date.now() - healthStart;
    await viewers[0]
      .getByLabel("Display currency", { exact: true })
      .selectOption("RUB");
    await expect(viewers[0].getByTestId("converted-price")).toHaveText(
      "RUB 123.40",
    );
    await viewers[0].getByRole("button", { name: /Simulate purchase|发起模拟购买/ }).click();
    await expect(seller.getByTestId("seller-purchases")).toContainText(
      "SIMULATION",
    );
    await expect
      .poll(
        async () =>
          (
            await (
              await request.get(
                `/api/intelligence/products/${product.id}/analysis`,
              )
            ).json()
          ).state,
        { timeout: 90000 },
      )
      .toBe("complete");
    await expect
      .poll(() => viewers[0].evaluate(() => (window as any).__speech.length), {
        timeout: 30000,
      })
      .toBeGreaterThan(speechBefore);
    await expect(viewers[1].getByTestId("subtitles")).toContainText(
      /cotton|price|store/i,
    );
    const after = await Promise.all(viewers.map(native));
    for (let i = 0; i < 2; i++) {
      expect(after[i].pcs).toBe(before[i].pcs);
      expect(after[i].tracks).toEqual(before[i].tracks);
      expect(after[i].frames).toBeGreaterThan(before[i].frames);
      expect(after[i].audio).toBeGreaterThan(before[i].audio);
      expect(after[i].gum).toBe(0);
    }
    await seller.screenshot({
      path: info.outputPath("studio-copilot-reviewed-reply.png"),
      fullPage: true,
    });
    await viewers[0].screenshot({
      path: info.outputPath("viewer-bilingual-chat-subtitles-price.png"),
      fullPage: true,
    });
    // Preparation route shares grounding and explicit unknown behavior.
    await prep.goto((process.env.BC_TEST_FRONTEND_ORIGIN || 'http://127.0.0.1:5173') + '/copilot');
    await prep
      .getByLabel("Intelligence product", { exact: true })
      .selectOption(product.id);
    await prep
      .getByLabel("Copilot question", { exact: true })
      .fill("Does this coffee cure diabetes?");
    await prep.getByRole("button", { name: /Get suggestion/ }).click();
    await expect(prep.getByTestId("copilot-result")).toContainText(
      "insufficient_information",
      { timeout: 30000 },
    );
    await prep.screenshot({
      path: info.outputPath("copilot-insufficient-evidence.png"),
      fullPage: true,
    });
    await designCapture(prep, "copilot-unknown");
    const speech = await Promise.all(
      viewers.map((p) => p.evaluate(() => (window as any).__speech)),
    );
    const statuses = await seller.evaluate(() => (window as any).__statuses);
    const metrics = {
      syntheticTestInputs: true,
      genuineInference: true,
      analysisMs,
      questionTranslationMs,
      copilotMs,
      healthMs,
      before,
      after,
      speech,
      statuses,
      analysis,
    };
    writeFileSync(
      info.outputPath("commerce-integration-metrics.json"),
      JSON.stringify(metrics, null, 2),
    );
    console.log(
      "COMMERCE_METRICS",
      JSON.stringify({
        ...metrics,
        analysis: undefined,
        speech: undefined,
        statuses: undefined,
      }),
    );
    expect(await seller.evaluate(() => (window as any).__gum)).toBe(1);
    await seller.getByRole("button", { name: /End & release/ }).click();
    for (const p of viewers) {
      await expect(p.getByTestId("session-status")).toHaveText("ended");
      await expect(p.getByTestId("chat-history")).toHaveText(
        "No messages",
      );
    }
  } finally {
    await browser.close();
  }
});

test("unavailable commerce provider preserves original chat, media and speech", async ({}, info) => {
  test.skip(
    process.env.COMMERCE_REAL !== "1" || process.env.COMMERCE_FAILURE !== "1",
    "Separate actual missing-model configuration",
  );
  test.setTimeout(70000);
  const browser = await launch();
  try {
    const sc = await browser.newContext();
    await observe(sc);
    const s = await sc.newPage();
    await s.goto((process.env.BC_TEST_FRONTEND_ORIGIN || 'http://127.0.0.1:5173') + '/studio');
    await s.getByRole("button", { name: /Enable camera & mic/ }).click();
    await expect(s.getByRole("button", { name: /Start stream/ })).toBeEnabled();
    await s.getByRole("button", { name: /Start stream/ }).click();
    const url = (await s.getByTestId("join-link").getAttribute("href"))!;
    const vc = await browser.newContext();
    await observe(vc, true);
    const v = await vc.newPage();
    await v.goto(url);
    await v.getByRole("button", { name: /Join stream/ }).click();
    await expect.poll(async () => (await native(v)).frames).toBeGreaterThan(5);
    await s.getByRole("button", { name: /Enable AI translation/ }).click();
    await expect
      .poll(() => v.evaluate(() => (window as any).__speech.length), {
        timeout: 30000,
      })
      .toBeGreaterThan(0);
    const before = await native(v);
    await v
      .getByLabel("Chat message", { exact: true })
      .fill("这款咖啡适合手冲吗？");
    await v.getByRole("button", { name: /Send message/ }).click();
    await expect(s.getByTestId("chat-history")).toContainText(
      "original retained",
      { timeout: 15000 },
    );
    await expect(s.getByTestId("chat-history")).toContainText(
      "这款咖啡适合手冲吗？",
    );
    await v.waitForTimeout(1500);
    const after = await native(v);
    expect(after.frames).toBeGreaterThan(before.frames);
    expect(after.audio).toBeGreaterThan(before.audio);
    expect(after.pcs).toBe(before.pcs);
    await expect(v.getByTestId("session-status")).toHaveText("live");
    await s.screenshot({
      path: info.outputPath("missing-commerce-original-retained.png"),
      fullPage: true,
    });
    await s.getByRole("button", { name: /End & release/ }).click();
  } finally {
    await browser.close();
  }
});
