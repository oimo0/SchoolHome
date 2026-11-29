// 学習中だけ使える手書き・キーボード式の学習メモ。
// 書いた内容はサーバーにもlocalStorageにも送らず、学習セッション終了で破棄する。
const pages = new Map();
let active = null;
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

export function clearScratchpadSession() {
  active?.close();
  pages.clear();
}
export function openScratchpad(questionId) {
  if (!questionId || active) return;
  const page = pages.get(questionId) ?? { strokes: [], redo: [], text: "" };
  pages.set(questionId, page);

  const dialog = document.createElement("dialog");
  dialog.className = "scratch-dialog";
  dialog.setAttribute("aria-label", "計算・自由メモ");
  dialog.innerHTML = `
    <div class="scratch-shell">
      <div class="scratch-heading">
        <div class="scratch-heading-title"><span class="scratch-heading-art" aria-hidden="true">✎</span><div>
          <span class="eyebrow">YOUR WORKSPACE</span><h2 id="scratch-title">計算・自由メモ</h2>
          <p>ここは自分だけの考えるスペース。</p>
        </div></div>
        <button type="button" class="scratch-icon-button scratch-close" data-pad-action="close" aria-label="メモを閉じる">×</button>
      </div>
      <div class="scratch-tabs" role="tablist" aria-label="メモの入力方法">
        <button type="button" id="scratch-tab-draw" class="scratch-tab is-active" data-pad-action="mode" data-mode="draw" role="tab" aria-controls="scratch-panel-draw" aria-selected="true">✏️ 手書き</button>
        <button type="button" id="scratch-tab-type" class="scratch-tab" data-pad-action="mode" data-mode="type" role="tab" aria-controls="scratch-panel-type" aria-selected="false">⌨️ キーボード</button>
      </div>
      <section id="scratch-panel-draw" class="scratch-panel" role="tabpanel" aria-labelledby="scratch-tab-draw">
        <div class="scratch-tools" role="toolbar" aria-label="手書きの道具">
          <button type="button" data-pad-action="tool" data-tool="pen" class="scratch-tool is-active" aria-pressed="true">✎ ペン</button>
          <button type="button" data-pad-action="tool" data-tool="eraser" class="scratch-tool" aria-pressed="false">◫ 消しゴム</button>
          <span class="scratch-separator" aria-hidden="true"></span>
          <button type="button" data-pad-action="color" data-color="#27304d" class="scratch-color is-active" aria-label="濃い紺色" aria-pressed="true" style="--swatch:#27304d"></button>
          <button type="button" data-pad-action="color" data-color="#8165e9" class="scratch-color" aria-label="むらさき色" aria-pressed="false" style="--swatch:#8165e9"></button>
          <button type="button" data-pad-action="color" data-color="#ef7e87" class="scratch-color" aria-label="赤色" aria-pressed="false" style="--swatch:#ef7e87"></button>
          <span class="scratch-separator" aria-hidden="true"></span>
          <label class="scratch-size-label" for="scratch-size">太さ</label>
          <input id="scratch-size" class="scratch-size" type="range" min="2" max="12" value="4" aria-label="ペンの太さ">
        </div>
        <div class="scratch-paper-wrap">
          <canvas id="scratch-canvas" class="scratch-canvas" aria-label="手書きキャンバス。指・マウス・ペンで書けます。キーボード操作が必要なときはキーボードタブを使ってください。"></canvas>
          <div class="scratch-paper-label" aria-hidden="true">FREE SPACE · じゆうにかいてね</div>
        </div>
        <div class="scratch-actions">
          <button type="button" class="scratch-minor-btn" data-pad-action="undo">↶ ひとつ戻す</button>
          <button type="button" class="scratch-minor-btn" data-pad-action="redo">↷ やり直し</button>
          <button type="button" class="scratch-minor-btn is-danger" data-pad-action="clear">🗑 全消し</button>
        </div>
      </section>
      <section id="scratch-panel-type" class="scratch-panel" role="tabpanel" aria-labelledby="scratch-tab-type" hidden>
        <p class="scratch-type-description">計算の途中式も、文章のメモも、自由に入力できるよ。</p>
        <div class="scratch-symbols" role="toolbar" aria-label="計算記号を入力">
          ${["＋","−","×","÷","＝","（","）","²","√","%"].map((symbol) => `<button type="button" class="scratch-symbol" data-pad-action="insert" data-symbol="${symbol}" aria-label="${symbol}を入力">${symbol}</button>`).join("")}
        </div>
        <label for="scratch-text" class="scratch-type-label">自由メモ</label>
        <textarea id="scratch-text" class="scratch-textarea" rows="11" placeholder="例）\n12 × 8 = 96\n96 ÷ 4 = 24\n\nここに自由に書けるよ。" autocapitalize="off" spellcheck="false"></textarea>
        <div class="scratch-actions"><button type="button" class="scratch-minor-btn is-danger" data-pad-action="clear">🗑 入力した内容を消す</button></div>
      </section>
      <div class="scratch-bottom">
        <p>🔒 このメモは学習中のみ保持。終了すると消えるよ。</p>
        <button type="button" class="primary-btn scratch-done" data-pad-action="close">問題にもどる <span aria-hidden="true">↗</span></button>
      </div>
      <span class="sr-only" id="scratch-status" aria-live="polite"></span>
    </div>`;
  dialog.setAttribute("aria-labelledby", "scratch-title");
  document.body.append(dialog);

  const canvas = dialog.querySelector("#scratch-canvas");
  const ctx = canvas.getContext("2d");
  const typed = dialog.querySelector("#scratch-text");
  typed.value = page.text;
  let mode = "draw", tool = "pen", color = "#27304d", width = 4, pointer = null;
  let observer = null;
  const previousFocus = document.activeElement;

  function redraw() {
    if (!ctx || mode !== "draw") return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const dpr = clamp(window.devicePixelRatio || 1, 1, 3);
    const w = Math.round(rect.width * dpr), h = Math.round(rect.height * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w; canvas.height = h;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);
    for (const stroke of page.strokes) {
      ctx.globalCompositeOperation = stroke.tool === "eraser" ? "destination-out" : "source-over";
      ctx.strokeStyle = stroke.color;
      ctx.fillStyle = stroke.color;
      ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.lineWidth = stroke.width;
      const pts = stroke.points;
      if (!pts.length) continue;
      if (pts.length === 1) {
        ctx.beginPath(); ctx.arc(pts[0].x * rect.width, pts[0].y * rect.height, stroke.width / 2, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.beginPath(); ctx.moveTo(pts[0].x * rect.width, pts[0].y * rect.height);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x * rect.width, pts[i].y * rect.height);
        ctx.stroke();
      }
    }
    ctx.globalCompositeOperation = "source-over";
  }

  function at(event) {
    const rect = canvas.getBoundingClientRect();
    return { x: clamp((event.clientX - rect.left) / Math.max(1, rect.width), 0, 1), y: clamp((event.clientY - rect.top) / Math.max(1, rect.height), 0, 1) };
  }
  function onPointerDown(event) {
    if (mode !== "draw" || pointer !== null || (event.pointerType === "mouse" && event.button !== 0)) return;
    event.preventDefault();
    pointer = event.pointerId;
    canvas.setPointerCapture(event.pointerId);
    page.strokes.push({ tool, color, width: tool === "eraser" ? 28 : width, points: [at(event)] });
    page.redo = [];
    redraw();
  }
  function onPointerMove(event) {
    if (pointer !== event.pointerId) return;
    event.preventDefault();
    const stroke = page.strokes.at(-1);
    if (!stroke) return;
    // AndroidのペンとiPhoneのタッチ入力の両方に対応する。
    const points = typeof event.getCoalescedEvents === "function" ? event.getCoalescedEvents() : [event];
    for (const p of points.length ? points : [event]) stroke.points.push(at(p));
    redraw();
  }
  function onPointerEnd(event) {
    if (pointer !== event.pointerId) return;
    pointer = null;
    if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
  }
  const status = (message) => { dialog.querySelector("#scratch-status").textContent = message; };
  function setMode(value) {
    mode = value === "type" ? "type" : "draw";
    for (const key of ["draw", "type"]) {
      dialog.querySelector("#scratch-panel-" + key).hidden = mode !== key;
      const tab = dialog.querySelector("#scratch-tab-" + key);
      tab.classList.toggle("is-active", key === mode);
      tab.setAttribute("aria-selected", String(key === mode));
      tab.tabIndex = key === mode ? 0 : -1;
    }
    if (mode === "draw") {
      requestAnimationFrame(redraw);
      dialog.querySelector("#scratch-tab-draw").focus();
    } else typed.focus();
  }
  function setTool(value) {
    tool = value === "eraser" ? "eraser" : "pen";
    canvas.classList.toggle("is-erasing", tool === "eraser");
    dialog.querySelectorAll('[data-pad-action="tool"]').forEach((button) => {
      const active = button.dataset.tool === tool;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
  }
  function close() {
    if (!dialog.isConnected) return;
    if (dialog.open) dialog.close();
    else cleanup();
  }
  function cleanup() {
    observer?.disconnect();
    document.body.classList.remove("scratch-open");
    dialog.remove();
    active = null;
    if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
  }
  dialog.addEventListener("close", cleanup, { once: true });
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    close();
  });
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) { close(); return; }
    const button = event.target.closest("[data-pad-action]");
    if (!button) return;
    const action = button.dataset.padAction;
    if (action === "close") close();
    else if (action === "mode") setMode(button.dataset.mode);
    else if (action === "tool") setTool(button.dataset.tool);
    else if (action === "color") {
      color = button.dataset.color;
      setTool("pen");
      dialog.querySelectorAll('[data-pad-action="color"]').forEach((b) => {
        const activeColor = b.dataset.color === color;
        b.classList.toggle("is-active", activeColor);
        b.setAttribute("aria-pressed", String(activeColor));
      });
    } else if (action === "undo") {
      if (page.strokes.length) { page.redo.push(page.strokes.pop()); redraw(); status("一つ戻しました"); }
    } else if (action === "redo") {
      if (page.redo.length) { page.strokes.push(page.redo.pop()); redraw(); status("やり直しました"); }
    } else if (action === "clear") {
      if (mode === "draw" && page.strokes.length && window.confirm("手書きの内容をすべて消す？")) {
        page.strokes = []; page.redo = []; redraw(); status("手書きを消しました");
      } else if (mode === "type" && page.text && window.confirm("入力したメモをすべて消す？")) {
        page.text = ""; typed.value = ""; typed.focus(); status("入力した内容を消しました");
      }
    } else if (action === "insert") {
      const from = typed.selectionStart, to = typed.selectionEnd;
      const symbol = button.dataset.symbol;
      typed.setRangeText(symbol, from, to, "end");
      page.text = typed.value;
      typed.focus();
    }
  });
  dialog.querySelector(".scratch-tabs").addEventListener("keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault(); setMode(mode === "draw" ? "type" : "draw");
  });
  typed.addEventListener("input", () => { page.text = typed.value; });
  dialog.querySelector("#scratch-size").addEventListener("input", (event) => { width = Number(event.target.value); });
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerEnd);
  canvas.addEventListener("pointercancel", onPointerEnd);
  observer = new ResizeObserver(() => redraw());
  observer.observe(canvas);

  active = { close };
  document.body.classList.add("scratch-open");
  dialog.showModal();
  dialog.querySelector("#scratch-tab-draw").focus();
  requestAnimationFrame(redraw);
}
