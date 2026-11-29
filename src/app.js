import { GRADES, SUBJECTS, CURRICULUM, SOURCES, gradeFor } from "./content.js";
import { openScratchpad, clearScratchpadSession } from "./scratchpad.js";
import {
  todayKey, loadState, saveState, validateQuestionBank, makeSession, recordAnswer,
  statsFor, progressFor, practicePool, topicsFor, curriculumCatalogFor
} from "./engine.js";

const root = document.getElementById("app");
const errors = validateQuestionBank();
if (errors.length) {
  root.textContent = "問題データに検証エラーがあります。学習を停止しました。";
  throw new Error(errors.join("\n"));
}
let state = loadState();
let view = "home";
let subject = null;
let browseSubject = null;
let topic = null;
let unitId = null;
let unitFilter = "all";
let session = [];
let index = 0;
let answered = false;
let feedback = null;
let hintOpen = false;
let saved = true;
let toast = "";
let mode = "normal";
let sessionResults = [];
const prefersReducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[char]));
}
function icon(subjectName) { return SUBJECTS[subjectName]?.icon ?? "📚"; }
function shortGrade() { return gradeFor(state.grade).short; }
function currentQuestion() { return session[index]; }
function persist() { saved = saveState(state); }
function todayDone() {
  return Object.values(state.history).filter((h) => h?.lastSeen === todayKey()).length;
}
function visibleStreak() {
  const now = new Date();
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  return [todayKey(now), todayKey(yesterday)].includes(state.lastStudyDate) ? state.streak : 0;
}
function level() { return Math.floor(state.xp / 100) + 1; }
function subjectProgress(name) { return progressFor(state, state.grade, name); }

function renderNav() {
  const items = [
    ["home", "house", "ホーム", "⌂"],
    ["review", "notebook", "復習ノート", "↻"],
    ["insights", "chart", "学習の記録", "▥"]
  ];
  return `<nav class="nav-tabs" aria-label="メインメニュー">${items.map(([key, cls, label, mark]) =>
    `<button type="button" class="nav-tab ${(view === key || (view === "topics" && key === "home")) ? "is-active" : ""}" data-action="nav" data-view="${key}" ${view === key ? 'aria-current="page"' : ""}>
      <span class="nav-symbol ${cls}" aria-hidden="true">${mark}</span><span>${label}</span>
    </button>`).join("")}</nav>`;
}

function renderHeader() {
  return `<header class="topbar">
    <a href="#home" class="brand" data-action="nav" data-view="home" aria-label="SchoolHome ホームへ">
      <span class="brand-mark" aria-hidden="true"><span>▤</span></span>
      <span class="brand-word">School<span>Home</span><small>powered by ASRO</small></span>
    </a>
    <div class="header-right">
      <span class="header-grade">${esc(shortGrade())}</span>
      <button type="button" class="icon-btn sound-btn" data-action="sound" aria-label="${state.sound ? "読み上げをオフ" : "読み上げをオン"}" title="読み上げの設定">${state.sound ? "🔊" : "🔇"}</button>
    </div>
  </header>`;
}
function renderGrades() {
  return `<section class="grade-section" aria-label="学年を選ぶ">
    <div class="section-head mini"><h2>学年をえらぼう</h2><span>いつでも変更できるよ</span></div>
    <div class="grade-scroll" role="group" aria-label="学年の選択">
      ${GRADES.map((grade) => `<button type="button" data-action="grade" data-grade="${grade.id}" class="grade-pill ${state.grade === grade.id ? "is-active" : ""}" aria-pressed="${state.grade === grade.id}">${esc(grade.short)}</button>`).join("")}
    </div>
  </section>`;
}

function renderHome() {
  const currentGrade = gradeFor(state.grade);
  const subjects = CURRICULUM[state.grade];
  return `<div class="page page-home">
    <div class="welcome-eyebrow">学習ホーム <span aria-hidden="true">/</span> ${esc(currentGrade.label)}</div>
    <section class="hero" aria-label="今日の学習">
      <div class="hero-copy">
        <span class="hero-label">SCHOOLHOME · LEARNING SPACE</span>
        <h1>今日の「できた！」を、<br><em>ひとつずつ。</em></h1>
        <p>自分のペースで、少しずつ。<br>好きな教科と単元から始めよう。</p>
        <button class="primary-btn hero-button" type="button" data-action="start" data-mode="normal">今日のチャレンジ <span aria-hidden="true">→</span></button>
      </div>
      <div class="hero-quiet-mark" aria-hidden="true"><span>▤</span></div>
    </section>
    <section class="summary-grid" aria-label="学習の状況">
      <article class="stat-card"><span class="stat-icon blue" aria-hidden="true">◎</span><div><span class="stat-label">今日の学習</span><strong>${todayDone()} <small>問</small></strong></div></article>
      <article class="stat-card"><span class="stat-icon blue" aria-hidden="true">↗</span><div><span class="stat-label">続けた日数</span><strong>${visibleStreak()} <small>日</small></strong></div></article>
      <article class="stat-card"><span class="stat-icon blue" aria-hidden="true">✦</span><div><span class="stat-label">学習ポイント</span><strong>${state.xp.toLocaleString("ja-JP")} <small>XP</small></strong></div></article>
    </section>
    ${renderGrades()}
    <section class="subjects-section">
      <div class="section-head"><div><h2>教科を選ぶ</h2><p>教科を開くと、単元を選んで勉強できるよ。</p></div><span class="section-count">${subjects.length} 教科</span></div>
      <div class="subjects-grid">
        ${subjects.map((name, i) => {
          const info = SUBJECTS[name], p = subjectProgress(name);
          const units = curriculumCatalogFor(state, state.grade, name);
          return `<button class="subject-card color-${info.color}" type="button" data-action="browse" data-subject="${esc(name)}" style="--card-order:${i}">
            <span class="subject-card-top"><span class="subject-icon" aria-hidden="true">${info.icon}</span><span class="subject-arrow" aria-hidden="true">→</span></span>
            <strong>${esc(name)}</strong><span class="subject-description">${esc(info.description)}</span>
            <span class="subject-units">${units.majorCount}大単元・${units.smallCount}小単元 <small>／ ${p.total}問収録</small></span>
            <span class="subject-progress"><span class="track"><span class="fill" style="width:${p.percent}%"></span></span><span>${p.percent}%</span></span>
          </button>`;
        }).join("")}
      </div>
    </section>
    <section class="bottom-banner">
      <span class="banner-emoji" aria-hidden="true">↻</span>
      <div><h2>まちがえた問題を、もう一度。</h2><p>前に取り組んだ問題を復習ノートで振り返れるよ。</p></div>
      <button class="outline-btn" data-action="nav" data-view="review" type="button">復習する →</button>
    </section>
    <p class="privacy-note">学習記録はこの端末に保存されるよ。ログイン・広告・追跡はありません。</p>
  </div>`;
}

function renderTopics() {
  if (!browseSubject || !CURRICULUM[state.grade]?.includes(browseSubject)) return renderEmpty();
  const info = SUBJECTS[browseSubject];
  const catalog = curriculumCatalogFor(state, state.grade, browseSubject);
  const progress = subjectProgress(browseSubject);
  const counts = catalog.stats;
  return `<div class="page topic-page">
    <div class="topic-breadcrumb"><button type="button" data-action="nav" data-view="home">ホーム</button><span aria-hidden="true">/</span><strong>${esc(browseSubject)}</strong></div>
    <section class="topic-hero color-${info.color}">
      <div class="topic-hero-copy">
        <span class="topic-eyebrow">${esc(shortGrade())} の学習マップ</span>
        <h1><span aria-hidden="true">${info.icon}</span> ${esc(browseSubject)}</h1>
        <p>大単元から、学びたい小単元を選べるよ。問題の準備状況も確認できる。</p>
        <div class="curriculum-summary" aria-label="カリキュラムの規模">
          <div><strong>${counts.plannedMajorCount}</strong><span>大単元</span></div>
          <div><strong>${counts.plannedSmallCount}</strong><span>小単元</span></div>
          <div><strong>${counts.practicedSmallCount}</strong><span>問題あり</span></div>
          <div><strong>${counts.notReadySmallCount}</strong><span>準備中</span></div>
        </div>
        <div class="topic-hero-metrics"><span>収録済み ${progress.attempted} / ${progress.total}問に挑戦</span></div>
        <button class="primary-btn topic-start-all" type="button" data-action="start" data-subject="${esc(browseSubject)}">問題がある単元からまとめて練習 →</button>
      </div>
    </section>
    <section class="unit-section" aria-label="学習の大単元・小単元一覧">
      <div class="section-head topic-heading"><div><h2>大単元と小単元</h2><p>学習内容の一覧だよ。問題が足りない単元も表示しているよ。</p></div><span class="section-count">${counts.totalListedSmallCount}項目</span></div>
      <div class="unit-controls">
        <label class="unit-search-label" for="unit-search">学習内容を検索</label>
        <div class="unit-search-wrap"><span aria-hidden="true">⌕</span><input id="unit-search" class="unit-search" type="search" placeholder="例：分数、グラフ、文章題…" autocomplete="off" aria-controls="unit-list"></div>
        <span class="unit-search-count" id="unit-search-count" role="status" aria-live="polite">${counts.totalListedSmallCount}件表示中</span>
      </div>
      <div class="curriculum-filters" role="group" aria-label="問題の準備状況で絞り込む">
        <button type="button" class="curriculum-filter ${unitFilter==="all"?"is-active":""}" data-action="unit-filter" data-filter="all" aria-pressed="${unitFilter==="all"}">すべて</button>
        <button type="button" class="curriculum-filter ${unitFilter==="ready"?"is-active":""}" data-action="unit-filter" data-filter="ready" aria-pressed="${unitFilter==="ready"}">問題あり</button>
        <button type="button" class="curriculum-filter ${unitFilter==="planned"?"is-active":""}" data-action="unit-filter" data-filter="planned" aria-pressed="${unitFilter==="planned"}">準備中</button>
      </div>
      <div class="curriculum-tree" id="unit-list">
        ${catalog.sections.map((major, i) => `<details class="curriculum-major ${major.kind==="supplement"?"is-supplement":""}" data-major-name="${esc(major.title)}" ${i===0?"open":""}>
          <summary class="curriculum-major-head">
            <span class="curriculum-major-number" aria-hidden="true">${major.kind==="supplement"?"＋":String(i+1).padStart(2,"0")}</span>
            <span class="curriculum-major-title"><strong>${esc(major.title)}</strong><small>${major.kind==="supplement"?"分類待ちの既存問題":major.subunits.length+"小単元"}</small></span>
            <span class="curriculum-major-count">${major.subunits.filter(u=>u.count>0).length}項目で問題あり</span>
            <span class="curriculum-chevron" aria-hidden="true">⌄</span>
          </summary>
          <div class="curriculum-major-body"><div class="topic-list">
            ${major.subunits.map((unit, j) => `<button type="button"
              class="topic-row ${unit.count===0?"is-planned":unit.count<5?"is-limited":"is-practice"}"
              data-unit-name="${esc(unit.title)}" data-unit-id="${esc(unit.id)}" data-unit-available="${unit.count>0}"
              data-subject="${esc(browseSubject)}"
              ${unit.count>0?`data-action="start" data-unit="${esc(unit.id)}"`:'disabled aria-disabled="true"'}
              aria-label="${esc(unit.title)}、${unit.count===0?"問題準備中":unit.count+"問収録"}">
              <span class="topic-step" aria-hidden="true">${String(j+1).padStart(2,"0")}</span>
              <span class="topic-details"><strong>${esc(unit.title)}</strong><small>${unit.count===0?"問題を制作中":unit.count+"問収録"+(unit.count<5?"・問題を追加予定":"")}</small>
                <span class="topic-meter"><span style="width:${unit.percent}%"></span></span></span>
              <span class="topic-status ${unit.count===0?"is-pending":unit.percent===100?"is-done":""}">${unit.count===0?"準備中":unit.percent===100?"学習済み":unit.count<5?"問題少なめ":unit.percent+"%"}</span>
              <span class="topic-row-arrow" aria-hidden="true">${unit.count===0?"—":"→"}</span>
            </button>`).join("")}
          </div></div>
        </details>`).join("")}
      </div>
      <p class="unit-no-results" id="unit-no-results" hidden>条件に合う単元がないよ。検索やフィルターを変えてみてね。</p>
    </section>
    <p class="topic-coverage-note">大単元・小単元の名称はSchoolHomeが整理した学習項目で、出版社別の正式な目次ではないよ。「準備中」は問題がまだない項目。既存の問題で分類が確認できないものは下部の「分類待ち」に分けてあるよ。</p>
    <div class="curriculum-sources"><strong>参照資料</strong>
      <a href="${esc(catalog.source.standard)}" target="_blank" rel="noopener noreferrer">文部科学省 学習指導要領</a>
      <a href="${esc(catalog.source.textbookPlans)}" target="_blank" rel="noopener noreferrer">出版社の年間指導計画</a>
      <span>学習指導要領コードの個別対応は検証中</span>
    </div>
  </div>`;
}

function applyUnitFilters() {
  if (view !== "topics") return;
  const input = root.querySelector("#unit-search");
  const q = String(input?.value??"").trim().normalize("NFKC").toLocaleLowerCase("ja-JP");
  let count=0;
  for (const section of root.querySelectorAll(".curriculum-major")) {
    const majorName=String(section.dataset.majorName).normalize("NFKC").toLocaleLowerCase("ja-JP");
    let visible=0;
    for (const row of section.querySelectorAll(".topic-row[data-unit-name]")) {
      const title=String(row.dataset.unitName).normalize("NFKC").toLocaleLowerCase("ja-JP");
      const textMatch=!q||title.includes(q)||majorName.includes(q);
      const available=row.dataset.unitAvailable==="true";
      const statusMatch=unitFilter==="all"||(unitFilter==="ready"?available:!available);
      const matched=textMatch&&statusMatch;
      row.hidden=!matched;
      if(matched){count++;visible++;}
    }
    section.hidden=visible===0;
    if(q&&visible) section.open=true;
  }
  const status=root.querySelector("#unit-search-count");
  if(status) status.textContent=count+"件表示中";
  const empty=root.querySelector("#unit-no-results");
  if(empty) empty.hidden=count>0;
  root.querySelectorAll(".curriculum-filter").forEach((b)=>{
    const active=b.dataset.filter===unitFilter;
    b.classList.toggle("is-active",active);
    b.setAttribute("aria-pressed",String(active));
  });
}

function renderQuestion() {
  const q = currentQuestion();
  if (!q) return renderEmpty();
  const count = session.length;
  const percent = Math.round(index / count * 100);
  const correct = feedback?.correct;
  return `<div class="page practice-page">
    <div class="practice-top"><button class="back-button" type="button" data-action="exit">← <span>学習を終了</span></button><span class="practice-chips">${esc(shortGrade())} <span>·</span> ${icon(q.subject)} ${esc(q.subject)} <span>·</span> ${esc(q.topic)}</span></div>
    <div class="practice-progress-head"><span>STEP ${String(index + 1).padStart(2, "0")} / ${String(count).padStart(2, "0")}</span><span>${percent}% 完了</span></div>
    <div class="practice-progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="${count}" aria-valuenow="${index}" aria-label="問題の進み具合"><span style="width:${percent}%"></span></div>
    <section class="question-card" aria-label="学習問題">
      <div class="question-card-head"><span class="topic-chip">📚 ${esc(q.topic)}</span><button type="button" class="read-button" data-action="read" aria-label="問題を読み上げる" title="問題を読み上げる">🔊 読み上げ</button></div>
      <div class="question-number">QUESTION ${index + 1}</div>
      <h1 class="question-prompt">${esc(q.prompt)}</h1>
      <button type="button" class="scratch-launch" data-action="scratchpad" aria-haspopup="dialog">
        <span class="scratch-launch-icon" aria-hidden="true">✍️</span>
        <span class="scratch-launch-copy"><strong>計算・自由メモをひらく</strong><small>指やペンで手書き / キーボード入力もOK</small></span>
        <span class="scratch-launch-arrow" aria-hidden="true">↗</span>
      </button>
      ${q.type === "choice" ? `
      <p class="answer-instruction">正しいと思う答えを1つ選んでね</p>
      <div class="choice-list">
        ${q.choices.map((choice, i) => {
          let cls = "";
          if (answered && i === q.answer) cls = " correct";
          else if (answered && i === feedback?.selected && correct === false) cls = " incorrect";
          return `<button type="button" class="choice${cls}" data-action="answer" data-choice="${i}" ${answered ? "disabled" : ""}>
              <span class="choice-letter">${["A","B","C"][i]}</span><span class="choice-value">${esc(choice)}</span>
              <span class="choice-tail" aria-hidden="true">${answered && i === q.answer ? "✓" : answered && i === feedback?.selected ? "×" : "→"}</span>
            </button>`;
        }).join("")}
      </div>` : `
      <div class="reflection-box"><span class="reflection-icon">💭</span><div><strong>考えてみよう</strong><p>この問題に、決まった正解はないよ。自分の考えを大切にしよう。</p></div></div>
      <label class="reflection-label" for="reflection">考えをメモしよう（保存されません）</label>
      <textarea id="reflection" rows="4" placeholder="こんなことができそう！ と思ったことを書いてみよう。" ${answered ? "disabled" : ""}></textarea>
      ${!answered ? '<button class="primary-btn reflect-button" type="button" data-action="reflect">考えた！ <span aria-hidden="true">✓</span></button>' : ""}
      `}
      ${!answered ? `<button class="hint-button" type="button" data-action="hint" aria-expanded="${hintOpen}">💡 ${hintOpen ? "ヒントを閉じる" : "ヒントを見る"} ${hintOpen ? "−" : "+"}</button>
        ${hintOpen ? '<p class="hint-panel">落ち着いて問題文を読み直そう。授業やノートで習ったこと、具体的な場面を思い出してみてね。</p>' : ""}` : ""}
      ${answered ? `
      <div class="feedback ${correct === false ? "is-wrong" : "is-right"}" role="status" aria-live="polite">
        <span class="feedback-emoji" aria-hidden="true">${correct === true ? "🎉" : correct === false ? "🌱" : "💫"}</span>${correct === true ? '<span class="feedback-sparkle" aria-hidden="true">✧ ✦ ✧</span>' : ""}
        <div><strong>${correct === true ? "正解！ すばらしい！" : correct === false ? "おしい！ 一緒に確認しよう" : "考えることができたね！"}</strong>
          <p>${esc(q.explanation)}</p>${correct === false ? `<p class="answer-reveal">正解：${esc(q.choices[q.answer])}</p>` : ""}</div>
      </div>
      <button class="primary-btn next-btn" type="button" data-action="next">${index + 1 === count ? "結果を見る" : "つぎの問題へ"} <span aria-hidden="true">→</span></button>` : ""}
    </section>
    <div class="practice-footer-note">✦ 間違えても大丈夫。考えた分だけ、力になるよ。</div>
  </div>`;
}

function renderComplete() {
  const stat = statsFor(state);
  const right = sessionResults.filter((result) => result === true).length;
  return `<div class="page result-page">
    <div class="result-shapes" aria-hidden="true">✦ <span>✧</span> ⭐ <span>✳</span></div>
    <div class="result-medal">🏅</div>
    <span class="eyebrow">SESSION COMPLETE!</span>
    <h1>今日のチャレンジ、<br><em>クリア！</em></h1>
    <p>最後までチャレンジできたことが、いちばんの成果だよ。</p>
    <div class="result-stats"><div><strong>${session.length}</strong><span>取り組んだ問題</span></div><div><strong>${right}</strong><span>正解した問題</span></div><div><strong>${state.xp}</strong><span>合計 XP</span></div></div>
    <div class="result-actions"><button class="primary-btn" type="button" data-action="exit">${browseSubject ? "単元の一覧にもどる" : "ホームに戻る"} →</button><button class="outline-btn" type="button" data-action="repeat">もう一度チャレンジ</button></div>
  </div>`;
}

function renderReview() {
  const available = practicePool(state, null);
  const mistakes = available.filter((q) => (state.history[q.id]?.wrong ?? 0) > 0);
  const weak = mistakes.filter((q) => state.history[q.id]?.lastCorrect === false);
  return `<div class="page secondary-page"><span class="eyebrow">YOUR REVIEW NOTEBOOK</span><h1>まちがいノート <span>✍️</span></h1><p class="page-subtitle">間違えた問題も、分かるようになった問題も。ここから成長の記録を見直せるよ。</p>
    <div class="review-overview"><span class="review-art">🧠</span><div><strong>${weak.length} 問</strong><p>もう一度チャレンジしたい問題</p></div><button class="primary-btn" type="button" data-action="start" data-mode="mistakes" ${!mistakes.length ? "disabled" : ""}>復習をはじめる ↗</button></div>
    <div class="section-head review-head"><h2>${esc(shortGrade())} の復習リスト</h2><span>${mistakes.length} 問</span></div>
    ${mistakes.length ? `<div class="review-list">${mistakes.map((q) => {
      const h = state.history[q.id];
      return `<article class="review-item"><span class="review-icon">${icon(q.subject)}</span><div><span class="review-topic">${esc(q.subject)} ・ ${esc(q.topic)}</span><strong>${esc(q.prompt)}</strong><span class="review-status ${h?.lastCorrect ? "recovered" : ""}">${h?.lastCorrect ? "✓ 前回は正解" : "↻ 要復習"}</span></div></article>`;
    }).join("")}</div>` : `<div class="empty-card"><div>🌼</div><h3>まだ復習する問題はないよ</h3><p>問題に挑戦すると、間違えた問題がここに集まるよ。</p><button class="outline-btn" data-action="nav" data-view="home">教科を選ぶ →</button></div>`}
    <p class="small-explainer">復習の優先順位は、正誤・学習した日・前回の間隔を使って調整しています。AIへの送信はありません。</p>
  </div>`;
}

function renderInsights() {
  const s = statsFor(state);
  const names = CURRICULUM[state.grade];
  return `<div class="page secondary-page"><span class="eyebrow">YOUR LEARNING STORY</span><h1>学習の記録 <span>📊</span></h1><p class="page-subtitle">比べるのは、昨日の自分。自分だけのペースで進もう。</p>
    <div class="summary-grid insights-cards">
      <article class="stat-card"><div class="stat-icon purple">⚡</div><div><span class="stat-label">累計 XP</span><strong>${state.xp}</strong></div></article>
      <article class="stat-card"><div class="stat-icon blue">◎</div><div><span class="stat-label">解いた回数</span><strong>${s.answered} <small>回</small></strong></div></article>
      <article class="stat-card"><div class="stat-icon peach">🌿</div><div><span class="stat-label">正解率（選択問題）</span><strong>${s.accuracy}<small>%</small></strong></div></article>
    </div>
    <section class="insights-list"><div class="section-head"><h2>${esc(shortGrade())} の教科別進みぐあい</h2></div>
      ${names.map((name) => {
        const p = subjectProgress(name);
        return `<div class="insight-row"><span class="insight-emoji">${icon(name)}</span><span class="insight-name">${esc(name)}</span><div class="insight-track"><span style="width:${p.percent}%"></span></div><span class="insight-percent">${p.percent}%</span></div>`;
      }).join("")}
    </section>
    <div class="insights-notice"><strong>💡 数字は成績表ではないよ</strong><p>この進みぐあいは、いま登録されている問題を基準にした学習記録だよ。学年のすべての内容を習得したことを示すものではありません。</p></div>
    <button class="outline-btn" data-action="reset-request" type="button">この端末の学習記録を削除</button>
  </div>`;
}

function renderEmpty() {
  return '<div class="page secondary-page empty-card"><h2>まだ問題がありません</h2><p>別の教科を選んでみよう。</p><button class="primary-btn" data-action="exit">ホームへ戻る</button></div>';
}

function renderFooter() {
  return `<footer class="site-footer"><div><strong>✦ SchoolHome</strong><p>学びを、もっと自由に。</p></div><div class="footer-links">
    <a href="${SOURCES.elementary}" target="_blank" rel="noopener noreferrer">小学校 学習指導要領 ↗</a>
    <a href="${SOURCES.junior}" target="_blank" rel="noopener noreferrer">中学校 学習指導要領 ↗</a>
  </div><p class="copyright">独自制作の問題を掲載。文部科学省・教科書会社による監修・認定はありません。</p></footer>`;
}

function render() {
  document.documentElement.dataset.motion = state.reduceMotion || prefersReducedMotion ? "reduced" : "normal";
  document.title = "SchoolHome | 今日の「できた！」を、ひとつずつ。";
  const isPractice = ["practice", "complete"].includes(view);
  root.innerHTML = `<div class="app-shell">${renderHeader()}<div class="app-layout">
    ${renderNav()}
    <main id="main-content" class="main-content">
      ${view === "home" ? renderHome() : view === "topics" ? renderTopics() : view === "practice" ? renderQuestion() : view === "complete" ? renderComplete() : view === "review" ? renderReview() : renderInsights()}
    </main></div>${renderFooter()}
    ${!saved ? '<div class="save-warning" role="status">このブラウザーでは学習記録を保存できません。プライベートモードなどを確認してね。</div>' : ""}
    ${toast ? `<div class="toast" role="status">${esc(toast)}</div>` : ""}
  </div>`;
  if (view === "practice") {
    const prompt = root.querySelector(".question-prompt");
    if (prompt) prompt.setAttribute("tabindex", "-1");
  }
}

function startSession(nextSubject = null, nextMode = "normal", nextTopic = null, nextUnitId = null) {
  if (!nextSubject) browseSubject = null;
  clearScratchpadSession();
  subject = nextSubject;
  topic = nextTopic;
  unitId = nextUnitId;
  mode = nextMode;
  session = makeSession(state, subject, { mistakesOnly: nextMode === "mistakes", topic, unitId });
  index = 0; sessionResults = []; answered = false; feedback = null; hintOpen = false;
  if (!session.length) {
    toast = unitId ? "この小単元の問題は準備中だよ。ほかの単元を選んでね！" : "復習する問題がまだないよ。ほかの教科に挑戦してみよう！";
    view = unitId && browseSubject ? "topics" : "review";
  } else {
    toast = ""; view = "practice";
  }
  render();
  window.scrollTo({ top: 0, behavior: "instant" });
}
function exitSession() {
  clearScratchpadSession();
  view = browseSubject ? "topics" : "home"; session = []; index = 0; answered = false; feedback = null; toast = "";
  render(); window.scrollTo({ top: 0, behavior: "instant" });
}
function speak(text) {
  if (!state.sound) { toast = "読み上げがオフになっているよ。右上のボタンからオンにできるよ。"; render(); return; }
  if (!("speechSynthesis" in window)) { toast = "このブラウザーは読み上げに対応していないよ"; render(); return; }
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "ja-JP"; utterance.rate = 0.92;
  window.speechSynthesis.speak(utterance);
}
function chooseAnswer(choice) {
  const q = currentQuestion();
  if (!q || answered || q.type !== "choice" || !Number.isInteger(choice) || choice < 0 || choice >= q.choices.length) return;
  const result = recordAnswer(state, q, choice);
  state = result.state; persist();
  answered = true; sessionResults.push(result.correct); feedback = { correct: result.correct, selected: choice };
  render(); root.querySelector(".next-btn")?.focus();
}
function markReflection() {
  const q = currentQuestion();
  if (!q || answered || q.type !== "reflection") return;
  const result = recordAnswer(state, q, null);
  state = result.state; persist(); answered = true; sessionResults.push(null); feedback = { correct: null, selected: null };
  render(); root.querySelector(".next-btn")?.focus();
}
function nextQuestion() {
  if (!answered) return;
  if (index < session.length - 1) {
    index++; answered = false; feedback = null; hintOpen = false; view = "practice";
  } else {
    view = "complete"; state.completedSessions++; persist();
  }
  render();
  if (view === "practice") root.querySelector(".question-prompt")?.focus({ preventScroll: true });
  window.scrollTo({ top: 0, behavior: "instant" });
}
function navigate(to) {
  if (!["home", "review", "insights"].includes(to)) return;
  clearScratchpadSession();
  if (to === "home") browseSubject = null;
  view = to; toast = ""; render(); window.scrollTo({ top: 0, behavior: "instant" });
}
function browse(name) {
  if (!CURRICULUM[state.grade]?.includes(name)) return;
  browseSubject = name;
  unitFilter = "all";
  view = "topics"; toast = "";
  render(); window.scrollTo({ top: 0, behavior: "instant" });
}
root.addEventListener("input", (event) => {
  if (event.target?.id === "unit-search" && view === "topics") applyUnitFilters();
});
root.addEventListener("click", (event) => {
  const button = event.target.closest("[data-action]");
  if (!button || !root.contains(button)) return;
  const action = button.dataset.action;
  if (action === "nav") { event.preventDefault(); navigate(button.dataset.view); }
  else if (action === "grade") {
    state.grade = button.dataset.grade; browseSubject = null; clearScratchpadSession(); persist(); view = "home"; render();
  } else if (action === "browse") browse(button.dataset.subject);
  else if (action === "unit-filter") { unitFilter = ["all","ready","planned"].includes(button.dataset.filter) ? button.dataset.filter : "all"; applyUnitFilters(); }
  else if (action === "start") startSession(button.dataset.subject ?? null, button.dataset.mode ?? "normal", button.dataset.topic ?? null, button.dataset.unit ?? null);
  else if (action === "scratchpad") openScratchpad(currentQuestion()?.id);
  else if (action === "answer") chooseAnswer(Number(button.dataset.choice));
  else if (action === "reflect") markReflection();
  else if (action === "next") nextQuestion();
  else if (action === "exit") exitSession();
  else if (action === "repeat") startSession(subject, mode, topic, unitId);
  else if (action === "hint") { hintOpen = !hintOpen; render(); }
  else if (action === "read") speak(currentQuestion()?.prompt ?? "");
  else if (action === "sound") { state.sound = !state.sound; persist(); if (!state.sound && "speechSynthesis" in window) window.speechSynthesis.cancel(); render(); }
  else if (action === "reset-request") {
    if (window.confirm("この端末に保存したすべての学習記録を削除する？ この操作は取り消せないよ。")) {
      try { localStorage.removeItem("schoolhome.progress.v1"); } catch {}
      state = loadState(); view = "home"; render();
    }
  }
});
document.addEventListener("keydown", (event) => {
  if (view !== "practice" || document.querySelector(".scratch-dialog[open]") || event.altKey || event.ctrlKey || event.metaKey) return;
  if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) return;
  if (answered && event.key === "Enter") { event.preventDefault(); nextQuestion(); }
  else if (!answered && /^[123]$/.test(event.key) && currentQuestion()?.type === "choice") {
    event.preventDefault(); chooseAnswer(Number(event.key) - 1);
  }
});
render();

if ("serviceWorker" in navigator && (location.protocol === "https:" || ["localhost", "127.0.0.1"].includes(location.hostname))) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
}
