import { expect, test, type Page } from "@playwright/test";

async function shot(page: Page, name: string) {
  await page.evaluate(() => window.scrollTo(0, 0)); // keeps the sticky header at the top
  await page.screenshot({
    path: `screenshots/${name}-${test.info().project.name}.png`,
    fullPage: true,
    animations: "disabled",
  });
}

/** CI has no voices, so record what the page asks the browser to say. */
async function fakeVoice(page: Page) {
  await page.addInitScript(() => {
    const spoken: string[] = [];
    Object.assign(window, { spoken });
    Object.defineProperty(window, "speechSynthesis", {
      value: { speak: (u: SpeechSynthesisUtterance) => spoken.push(u.text), cancel: () => {} },
    });
  });
}

async function noSidewaysScroll(page: Page) {
  const extra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(extra).toBeLessThanOrEqual(0);
}

test.describe("demo, with no API key", () => {
  test("a made-up dictation becomes a note that can be read aloud", async ({ page }) => {
    await fakeVoice(page);
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));

    await page.goto("/");
    await expect(page.getByText("not the AI model")).toBeVisible();
    await expect(page.getByRole("button", { name: "Record" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Make the note" })).toBeDisabled();
    await noSidewaysScroll(page);
    await shot(page, "1-new-note");

    await page.getByRole("button", { name: "Sore throat" }).click();
    await page.getByRole("button", { name: "Make the note" }).click();

    const note = page.getByRole("region", { name: "SOAP note" });
    await expect(note.getByRole("heading", { name: "Strep pharyngitis" })).toBeInViewport();
    await expect(note.getByText("Start azithromycin for five days.")).toBeVisible();
    await expect(note.getByText("allergy to penicillin")).toBeVisible();
    await noSidewaysScroll(page);
    await shot(page, "2-note");

    await note.getByRole("button", { name: "Read aloud" }).click();
    await expect(note.getByRole("button", { name: "Stop" })).toBeVisible();
    const spoken = await page.evaluate(() => (window as unknown as { spoken: string[] }).spoken);
    expect(spoken).toHaveLength(5);
    expect(spoken[4]).toContain("Plan: Start azithromycin for five days.");
    expect(errors).toEqual([]);
  });

  test("notes are kept under Visits, and links to one open directly", async ({ page }) => {
    await page.goto("/");
    await page.getByLabel("Dictation", { exact: true }).fill("Patient reports a cough for a week. Lungs clear. Likely viral cough.");
    await page.getByRole("button", { name: "Make the note" }).click();
    await page.getByRole("link", { name: "Visits" }).click();
    await expect(page.getByRole("heading", { level: 2 })).toHaveText(["Likely viral cough", "Chest pain consultation"]);
    await noSidewaysScroll(page);
    await shot(page, "3-visits");

    await page.getByRole("link", { name: /Likely viral cough/ }).click();
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: "Likely viral cough" })).toBeVisible();
    await expect(page.getByText("Nothing dictated")).toBeVisible(); // no plan was dictated
    await noSidewaysScroll(page);
    await shot(page, "4-visit");
  });

  test("missing pages say so", async ({ page }) => {
    await page.goto("/visits/999");
    await expect(page.getByRole("alert")).toContainText("isn't here any more");
    await page.goto("/nope");
    await expect(page.getByRole("heading", { name: "This page doesn't exist" })).toBeVisible();
  });
});

test.describe("with the AI backend", () => {
  const NOTE = {
    id: 2,
    title: "Tension headache",
    date: "2026-12-28",
    subjective: "3-day headache.",
    objective: "BP 130/85.",
    assessment: "Likely tension headache.",
    plan: "",
    summary: "",
    fallback: false,
  };

  test.beforeEach(async ({ page }) => {
    await page.route("**/api/health", (route) => route.fulfill({ json: { status: "ok", ai: true } }));
  });

  test("a recording is transcribed, then sent to the model", async ({ page }) => {
    await page.addInitScript(() => {
      class FakeRecorder {
        state = "inactive";
        mimeType = "audio/webm";
        ondataavailable?: (e: { data: Blob }) => void;
        onstop?: () => void;
        start() {
          this.state = "recording";
        }
        stop() {
          this.state = "inactive";
          this.ondataavailable?.({ data: new Blob(["audio"]) });
          this.onstop?.();
        }
      }
      Object.assign(window, { MediaRecorder: FakeRecorder });
      Object.defineProperty(navigator, "mediaDevices", {
        value: { getUserMedia: async () => new MediaStream() },
      });
    });
    await page.route("**/api/voice/upload", (route) => route.fulfill({ json: { transcript: "3-day headache. BP 130/85." } }));
    await page.route("**/api/visits", (route) => route.fulfill({ json: NOTE }));

    await page.goto("/");
    await expect(page.getByText("not the AI model")).toHaveCount(0);
    await page.getByRole("button", { name: "Record" }).click();
    await page.getByRole("button", { name: "Stop recording" }).click();
    await expect(page.getByLabel("Dictation", { exact: true })).toHaveValue("3-day headache. BP 130/85.");
    const sent = page.waitForRequest((r) => r.method() === "POST" && r.url().endsWith("/api/visits"));
    await page.getByRole("button", { name: "Make the note" }).click();
    expect((await sent).postDataJSON()).toEqual({ transcript: "3-day headache. BP 130/85." });
    await expect(page.getByRole("heading", { name: "Tension headache" })).toBeVisible();
  });

  test("a failed request keeps the dictation", async ({ page }) => {
    await page.route("**/api/visits", (route) => route.fulfill({ status: 502, json: {} }));
    await page.goto("/");
    await page.getByLabel("Dictation", { exact: true }).fill("Something I don't want to lose.");
    await page.getByRole("button", { name: "Make the note" }).click();
    await expect(page.getByRole("alert")).toContainText("Your dictation is still here");
    await expect(page.getByLabel("Dictation", { exact: true })).toHaveValue("Something I don't want to lose.");
  });

  test("a raw-transcript fallback is labeled", async ({ page }) => {
    await page.route("**/api/visits", (route) => route.fulfill({ json: { ...NOTE, fallback: true } }));
    await page.goto("/");
    await page.getByLabel("Dictation", { exact: true }).fill("3-day headache.");
    await page.getByRole("button", { name: "Make the note" }).click();
    await expect(page.getByRole("alert")).toContainText("your dictation unchanged");
  });
});
