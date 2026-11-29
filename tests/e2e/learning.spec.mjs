import { test, expect } from "@playwright/test";

async function pickReadyUnit(page) {
  const section=page.locator(".curriculum-major").filter({
    has:page.locator('.topic-row[data-unit-available="true"]')
  }).first();
  if(!(await section.evaluate((node)=>node.open))) await section.locator("summary").click();
  const row=section.locator('.topic-row[data-unit-available="true"]').first();
  const unitId=await row.getAttribute("data-unit-id");
  await row.click();
  return unitId;
}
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
  await page.locator('[data-action="browse"][data-subject="算数"]').click();
  await page.locator(".topic-start-all").click();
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
  await page.locator('[data-action="browse"][data-subject="道徳"]').click();
  await pickReadyUnit(page);
  await expect(page.locator(".reflection-box")).toBeVisible();
  await page.locator("#reflection").fill("相手の話を聞いてから考えたい");
  await page.locator(".reflect-button").click();
  await expect(page.getByText("考えることができたね！")).toBeVisible();
  const saved = await page.evaluate(() => localStorage.getItem("schoolhome.progress.v1"));
  expect(saved).not.toContain("相手の話を聞いてから考えたい");
});
test("記録は更新後も保持され、本人の操作で消去できる", async ({ page }) => {
  await page.locator('[data-action="browse"][data-subject="算数"]').click();
  await page.locator(".topic-start-all").click();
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

test("教科から単元の一覧へ入り、選んだ単元だけを出題する", async ({ page }) => {
  await page.locator('[data-action="browse"][data-subject="算数"]').click();
  await expect(page.locator(".topic-page h1")).toContainText("算数");
  expect(await page.locator(".topic-row").count()).toBeGreaterThanOrEqual(8);
  const chosenUnit=await pickReadyUnit(page);
  expect(chosenUnit).toMatch(/^(unit-|supp:)/);
  await expect(page.locator(".question-prompt")).toBeVisible();
  await page.locator(".back-button").click();
  expect(await page.locator(".topic-row").count()).toBeGreaterThanOrEqual(8);
});
test("計算スペースの手書き・消しゴム・取り消し・やり直しが操作できる", async ({ page }) => {
  await page.locator(".hero-button").click();
  await page.locator(".scratch-launch").click();
  const dialog = page.locator(".scratch-dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("tab", { name: /手書き/ })).toHaveAttribute("aria-selected", "true");
  const canvas = dialog.locator("canvas");
  // モーダルのレイアウト調整でキャンバスのDPR寸法が変わる場合がある。
  // PNGバイト列ではなく描画ピクセルを調べ、消去と再描画の実際の挙動を検証する。
  const inkPixels = () => canvas.evaluate((node) => {
    const data = node.getContext("2d").getImageData(0, 0, node.width, node.height).data;
    let count = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i] > 0) count++;
    return count;
  });
  const before = await inkPixels();
  const box = await canvas.boundingBox();
  expect(box).not.toBeNull();
  await page.mouse.move(box.x + 30, box.y + 45);
  await page.mouse.down();
  await page.mouse.move(box.x + 120, box.y + 96, { steps: 12 });
  await page.mouse.up();
  const after = await inkPixels();
  expect(after).toBeGreaterThan(before);
  await dialog.locator('[data-pad-action="undo"]').click();
  const undone = await inkPixels();
  expect(undone).toBe(0);
  await dialog.locator('[data-pad-action="redo"]').click();
  const redone = await inkPixels();
  expect(redone).toBeGreaterThan(0);
  await dialog.locator('[data-pad-action="tool"][data-tool="eraser"]').click();
  await expect(dialog.locator(".scratch-canvas")).toHaveClass(/is-erasing/);
  await dialog.locator('[data-pad-action="close"]').first().click();
  await expect(dialog).not.toBeVisible();
});
test("キーボードの数式メモは切り替えても残り、学習終了時に破棄される", async ({ page }) => {
  await page.locator(".hero-button").click();
  await page.locator(".scratch-launch").click();
  const dialog = page.locator(".scratch-dialog");
  await dialog.getByRole("tab", { name: /キーボード/ }).click();
  await dialog.locator("#scratch-text").fill("23 + 19 = 42");
  await dialog.locator('[data-symbol="²"]').click();
  await expect(dialog.locator("#scratch-text")).toHaveValue("23 + 19 = 42²");
  await dialog.getByRole("tab", { name: /手書き/ }).click();
  await dialog.getByRole("tab", { name: /キーボード/ }).click();
  await expect(dialog.locator("#scratch-text")).toHaveValue("23 + 19 = 42²");
  await dialog.locator(".scratch-done").click();
  await page.locator(".scratch-launch").click();
  await dialog.getByRole("tab", { name: /キーボード/ }).click();
  await expect(dialog.locator("#scratch-text")).toHaveValue("23 + 19 = 42²");
  const stored = await page.evaluate(() => JSON.stringify(localStorage));
  expect(stored).not.toContain("23 + 19");
  await dialog.locator(".scratch-done").click();
  await page.locator(".back-button").click();
  await page.locator(".hero-button").click();
  await page.locator(".scratch-launch").click();
  await dialog.getByRole("tab", { name: /キーボード/ }).click();
  await expect(dialog.locator("#scratch-text")).toHaveValue("");
});
test("スマホで単元画面・計算スペースが横にはみ出さない", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.locator('[data-action="browse"][data-subject="算数"]').click();
  await expect(page.locator(".topic-row")).not.toHaveCount(0);
  let overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  await page.screenshot({ path: "test-results/schoolhome-topic-mobile.png", fullPage: true });
  await pickReadyUnit(page);
  await page.locator(".scratch-launch").click();
  await expect(page.locator(".scratch-dialog")).toBeVisible();
  const d = await page.locator(".scratch-dialog").boundingBox();
  expect(d.x).toBeGreaterThanOrEqual(-1);
  expect(d.x + d.width).toBeLessThanOrEqual(361);
  await page.screenshot({ path: "test-results/schoolhome-scratchpad-mobile.png" });
});
test("動きを減らす設定があればアニメーションを止める", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-motion", "reduced");
  await page.locator('[data-action="browse"][data-subject="算数"]').click();
  const animation = await page.locator(".topic-row").first().evaluate((node) => getComputedStyle(node).animationName);
  expect(animation).toBe("none");
});

test("単元が増えても検索で目的の単元を探せる", async ({ page }) => {
  await page.locator('[data-action="browse"][data-subject="算数"]').click();
  await expect(page.locator("#unit-search")).toBeVisible();
  const total = await page.locator(".topic-row").count();
  expect(total).toBeGreaterThan(8);
  await page.locator("#unit-search").fill("くり上がり");
  await expect(page.locator(".topic-row:visible")).toHaveCount(1);
  await expect(page.locator("#unit-search-count")).toContainText("1件");
  await page.locator("#unit-search").fill("存在しない単元");
  await expect(page.locator(".topic-row:visible")).toHaveCount(0);
  await expect(page.locator("#unit-no-results")).toBeVisible();
  await page.locator("#unit-search").fill("");
  await expect(page.locator(".topic-row:not([hidden])")).toHaveCount(total);
});
test("単元検索はキーボード入力中にフォーカスを失わない", async ({ page }) => {
  await page.locator('[data-action="browse"][data-subject="算数"]').click();
  await page.locator("#unit-search").click();
  await page.keyboard.type("たし算");
  await expect(page.locator("#unit-search")).toBeFocused();
  await expect(page.locator(".topic-row:visible")).not.toHaveCount(0);
});
test("SchoolLink風のシンプルUIを360pxでも横スクロールなく表示", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await expect(page.locator(".hero-quiet-mark")).toBeHidden();
  await expect(page.locator(".hero-button")).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  await page.screenshot({ path: "test-results/schoolhome-calm-mobile.png", fullPage: true });
});

test("大単元と小単元を区別し、未完成の単元を準備中と表示する",async({page})=>{
  await page.locator('[data-action="browse"][data-subject="算数"]').click();
  await expect(page.locator(".curriculum-major")).not.toHaveCount(0);
  await expect(page.locator(".curriculum-major-head").first()).toContainText("かずと数字");
  await expect(page.locator(".curriculum-summary")).toContainText("小単元");
  const planned=page.locator('.topic-row[data-unit-available="false"]');
  expect(await planned.count()).toBeGreaterThan(0);
  await expect(planned.first()).toBeDisabled();
  await expect(planned.first()).toContainText("準備中");
  const total=await page.locator(".topic-row").count();
  await page.locator('[data-action="unit-filter"][data-filter="planned"]').click();
  await expect(page.locator(".topic-row:not([hidden])[data-unit-available='true']")).toHaveCount(0);
  const pendingCount=await page.locator(".topic-row:not([hidden])").count();
  expect(pendingCount).toBeGreaterThan(0);
  expect(pendingCount).toBeLessThan(total);
  await page.locator('[data-action="unit-filter"][data-filter="ready"]').click();
  await expect(page.locator(".topic-row:not([hidden])[data-unit-available='false']")).toHaveCount(0);
  const readyCount=await page.locator(".topic-row:not([hidden])").count();
  expect(readyCount).toBeGreaterThan(0);
  expect(readyCount+pendingCount).toBe(total);
});
test("中学校でも大単元・小単元と補充演習を表示し、該当する問題だけが出題される",async({page})=>{
  await page.locator('[data-grade="j3"]').click();
  await page.locator('[data-action="browse"][data-subject="数学"]').click();
  await expect(page.locator(".curriculum-major-head").first()).toContainText("式の展開と因数分解");
  await expect(page.locator(".curriculum-major")).not.toHaveCount(0);
  await expect(page.locator(".curriculum-sources")).toContainText("学習指導要領コードの個別対応は検証中");
  const unitId=await pickReadyUnit(page);
  await expect(page.locator(".question-prompt")).toBeVisible();
  const questionInfo=await page.locator(".topic-chip").innerText();
  expect(questionInfo.length).toBeGreaterThan(1);
  await page.locator(".back-button").click();
  await expect(page.locator('[data-unit-id="'+unitId+'"]')).toHaveCount(1);
});
test("スマホ画面でも大単元アコーディオンを展開・検索し、横にはみ出さない",async({page})=>{
  await page.setViewportSize({width:360,height:800});
  await page.locator('[data-action="browse"][data-subject="算数"]').click();
  const groups=page.locator(".curriculum-major:not([hidden])");
  expect(await groups.count()).toBeGreaterThan(3);
  const next=groups.nth(1);
  await next.locator("summary").click();
  await expect(next).toHaveAttribute("open","");
  await page.locator("#unit-search").fill("分度器");
  await expect(page.locator("#unit-no-results")).toBeVisible(); // 小1には分度器はない
  await page.locator("#unit-search").fill("たし算");
  await expect(page.locator("#unit-no-results")).toBeHidden();
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  await page.screenshot({path:"test-results/schoolhome-curriculum-map-mobile.png",fullPage:true});
});
