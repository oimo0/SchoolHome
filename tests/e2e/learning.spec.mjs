import { test, expect } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("今日の「できた！」を、")).toBeVisible();
});
test("学年を切り替えると、該当する教科だけが表示される", async ({ page }) => {
  await expect(page.locator(".subject-card")).toHaveCount(8);
  await page.locator('[data-grade="e3"]').click();
  await expect(page.locator(".subject-card")).toHaveCount(11);
  await expect(page.locator('[data-subject="理科"]')).toHaveCount(1);
  await expect(page.locator('[data-subject="生活"]')).toHaveCount(0);
  await page.locator('[data-grade="j3"]').click();
  await expect(page.locator(".subject-card")).toHaveCount(12);
  await expect(page.locator('[data-subject="数学"]')).toHaveCount(1);
});
test("選択問題に答えると、解説と次の問題への導線が出る", async ({ page }) => {
  await page.locator('[data-action="start"][data-subject="算数"]').click();
  await expect(page.locator(".question-prompt")).toBeVisible();
  await expect(page.locator(".choice")).toHaveCount(3);
  await page.locator('.choice[data-choice="0"]').click();
  await expect(page.locator(".feedback")).toBeVisible();
  await expect(page.locator(".next-btn")).toBeEnabled();
  const record = await page.evaluate(() => localStorage.getItem("schoolhome.progress.v1"));
  expect(record).toContain('"xp"');
  await page.locator(".next-btn").click();
  await expect(page.locator(".question-prompt")).toBeVisible();
});
test("答えが1つでない課題は採点せず、考える形で学べる", async ({ page }) => {
  await page.locator('[data-action="start"][data-subject="道徳"]').click();
  await expect(page.locator(".reflection-box")).toBeVisible();
  await page.locator("#reflection").fill("相手の話を聞いてから考えたい");
  await page.locator(".reflect-button").click();
  await expect(page.getByText("考えることができたね！")).toBeVisible();
  const saved = await page.evaluate(() => localStorage.getItem("schoolhome.progress.v1"));
  expect(saved).not.toContain("相手の話を聞いてから考えたい");
});
test("記録は更新後も保持され、本人の操作で消去できる", async ({ page }) => {
  await page.locator('[data-action="start"][data-subject="算数"]').click();
  await page.locator('.choice[data-choice="1"]').click();
  await page.reload();
  const record = await page.evaluate(() => JSON.parse(localStorage.getItem("schoolhome.progress.v1")));
  expect(record.xp).toBeGreaterThan(0);
  await page.locator('[data-action="nav"][data-view="insights"]').first().click();
  page.once("dialog", async (dialog) => dialog.accept());
  await page.locator('[data-action="reset-request"]').click();
  expect(await page.evaluate(() => localStorage.getItem("schoolhome.progress.v1"))).toBeNull();
});
test("画面の横はみ出しがない・主要ボタンが押せる", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator(".hero-button")).toBeVisible();
  const size = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, width: window.innerWidth }));
  expect(size.scroll).toBeLessThanOrEqual(size.width + 1);
  await page.screenshot({ path: "test-results/schoolhome-mobile.png", fullPage: true });
  await page.locator(".hero-button").click();
  await expect(page.locator(".question-card")).toBeVisible();
});
test("オフラインになってもホームが起動できる", async ({ page, context }) => {
  await page.evaluate(async () => {
    if (!("serviceWorker" in navigator)) throw new Error("SW unsupported");
    await navigator.serviceWorker.ready;
  });
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator(".brand-word")).toContainText("School");
  await context.setOffline(false);
});
