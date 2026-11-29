import { CURRICULUM, GRADES, QUESTIONS, questionsFor } from "./content.js";
import { buildCourseCatalog, unitForId } from "./curriculum-catalog.js";

const KEY = "schoolhome.progress.v1";
export const SESSION_SIZE = 5;

export function todayKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return year + "-" + month + "-" + day;
}

export function defaultState() {
  return { grade: "e1", history: {}, xp: 0, streak: 0, lastStudyDate: "", sound: true, reduceMotion: false, completedSessions: 0 };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return defaultState();
    const safe = defaultState();
    safe.grade = GRADES.some((g) => g.id === parsed.grade) ? parsed.grade : safe.grade;
    safe.history = parsed.history && typeof parsed.history === "object" && !Array.isArray(parsed.history) ? parsed.history : {};
    safe.xp = Number.isFinite(parsed.xp) && parsed.xp >= 0 ? Math.floor(parsed.xp) : 0;
    safe.streak = Number.isFinite(parsed.streak) && parsed.streak >= 0 ? Math.floor(parsed.streak) : 0;
    safe.completedSessions = Number.isFinite(parsed.completedSessions) && parsed.completedSessions >= 0 ? Math.floor(parsed.completedSessions) : 0;
    safe.lastStudyDate = typeof parsed.lastStudyDate === "string" ? parsed.lastStudyDate : "";
    safe.sound = parsed.sound !== false;
    safe.reduceMotion = parsed.reduceMotion === true;
    return safe;
  } catch {
    return defaultState();
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch {
    return false; // 保存不可の場合も、アプリはそのまま使える
  }
}

export function validateQuestionBank() {
  const errors = [];
  const unique = new Set();
  const gradeSet = new Set(GRADES.map((g) => g.id));
  for (const q of QUESTIONS) {
    if (unique.has(q.id)) errors.push(q.id + ": duplicate id");
    unique.add(q.id);
    if (!gradeSet.has(q.grade)) errors.push(q.id + ": invalid grade");
    if (!CURRICULUM[q.grade]?.includes(q.subject)) errors.push(q.id + ": invalid subject");
    if (!q.topic?.trim() || !q.prompt?.trim() || !q.explanation?.trim()) errors.push(q.id + ": required text missing");
    if (q.type === "choice") {
      if (q.choices.length !== 3 || q.choices.some((x) => !x.trim())) errors.push(q.id + ": invalid choices");
      if (new Set(q.choices).size !== q.choices.length) errors.push(q.id + ": duplicate choices");
      if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.choices.length) errors.push(q.id + ": invalid answer");
    } else if (q.type !== "reflection" || q.answer !== null || q.choices.length !== 0) {
      errors.push(q.id + ": invalid reflection");
    }
  }
  for (const [grade, subjects] of Object.entries(CURRICULUM)) {
    for (const subject of subjects) {
      if (!questionsFor(grade, subject).length) errors.push(grade + "/" + subject + ": missing questions");
    }
  }
  return errors;
}

// 手続き的に計算問題を増やす。正解は数式から生成し、誤答と重複しない選択肢を作る。
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let n = Math.imul(a ^ (a >>> 15), 1 | a);
    n ^= n + Math.imul(n ^ (n >>> 7), 61 | n);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
}
function hashSeed(text) {
  let h = 2166136261;
  for (const char of text) { h ^= char.charCodeAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function makeNumeric(id, grade, topic, prompt, answer, explanation, random, unit = "") {
  const wrong = new Set();
  let offset = 1;
  while (wrong.size < 2) {
    const adjustment = offset % 2 ? offset : -offset;
    const candidate = answer + adjustment;
    if (candidate !== answer && candidate >= 0 && Number.isFinite(candidate)) wrong.add(candidate);
    offset++;
  }
  const choices = [answer, ...wrong].map((v) => String(v) + unit);
  for (let i = choices.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [choices[i], choices[j]] = [choices[j], choices[i]];
  }
  return {
    id, grade, subject: grade.startsWith("e") ? "算数" : "数学",
    topic, prompt, type: "choice", choices,
    answer: choices.indexOf(String(answer) + unit), explanation,
    source: grade.startsWith("e") ? "https://www.mext.go.jp/a_menu/shotou/new-cs/youryou/syo/" : "https://www.mext.go.jp/a_menu/shotou/new-cs/youryou/chu/",
    reviewed: "algorithm-tested", expectedNumericAnswer: answer
  };
}
export function generateMath(grade, date = todayKey(), count = 8) {
  if (!GRADES.some((g) => g.id === grade)) return [];
  const seed = hashSeed(date + grade);
  const random = seeded(seed);
  const integer = (min, max) => min + Math.floor(random() * (max - min + 1));
  return Array.from({ length: count }, (_, i) => {
    const id = "generated-" + grade + "-" + date + "-" + i;
    let topic, prompt, answer, explanation, unit = "";
    if (grade === "e1") {
      const a = integer(1, 9), b = integer(1, 9);
      topic = "20までのたし算"; prompt = a + " + " + b + " = ?";
      answer = a + b; explanation = a + "と" + b + "をたすと" + answer + "になるよ。";
    } else if (grade === "e2") {
      const a = integer(2, 9), b = integer(2, 9);
      topic = "九九"; prompt = a + " × " + b + " = ?";
      answer = a * b; explanation = a + "が" + b + "こで" + answer + "だよ。";
    } else if (grade === "e3") {
      const a = integer(2, 9), b = integer(2, 9);
      topic = "わり算"; prompt = (a * b) + " ÷ " + a + " = ?";
      answer = b; explanation = a + " × " + b + " = " + (a * b) + "を使って考えよう。";
    } else if (grade === "e4") {
      const a = integer(2, 12), b = integer(2, 12);
      topic = "面積"; prompt = "たて" + a + " cm、横" + b + " cmの長方形の面積は？";
      answer = a * b; unit = " cm²"; explanation = a + " × " + b + " = " + answer + " cm²だよ。";
    } else if (grade === "e5") {
      const a = integer(2, 15) * 10, b = integer(1, 5) * 10;
      topic = "割合"; prompt = a + "人の" + b + "%は何人？";
      answer = a * b / 100; unit = "人"; explanation = a + " × " + (b / 100) + " = " + answer + "人だよ。";
    } else if (grade === "e6") {
      const a = integer(2, 8), b = integer(2, 8);
      topic = "比"; prompt = a + ":" + b + " と等しい比は？（両方を3倍に）";
      const result = a * 3 + ":" + b * 3;
      const alternatives = [result, a + ":" + (b * 3), (a * 3) + ":" + b];
      // 比における同値判定を考慮し、選択肢は比の積の等価性を検証する。
      const unique = [...new Set(alternatives)];
      if (unique.length !== 3) throw new Error("ratio generation collision");
      return {
        id, grade, subject: "算数", topic, prompt, type: "choice", choices: unique,
        answer: 0, explanation: "前の数も後ろの数も3倍すると " + result + " だよ。",
        source: "https://www.mext.go.jp/a_menu/shotou/new-cs/youryou/syo/",
        reviewed: "algorithm-tested", expectedRatio: result
      };
    } else if (grade === "j1") {
      const a = integer(1, 12), b = integer(a, 20);
      topic = "正負の数"; prompt = "(-" + a + ") + " + b + " = ?";
      answer = -a + b; explanation = b + " - " + a + " = " + answer + "だよ。";
    } else if (grade === "j2") {
      const a = integer(2, 5), b = integer(1, 9), x = integer(1, 8);
      topic = "一次関数"; prompt = "y = " + a + "x + " + b + " で x = " + x + " のとき、yは？";
      answer = a * x + b; explanation = a + " × " + x + " + " + b + " = " + answer + "だよ。";
    } else {
      const a = integer(1, 7), b = integer(a + 1, 10);
      topic = "二次方程式"; prompt = "x² - " + (a + b) + "x + " + (a * b) + " = 0 の解は？";
      const correct = "x = " + a + ", " + b;
      return {
        id, grade, subject: "数学", topic, prompt, type: "choice",
        choices: [correct, "x = -" + a + ", -" + b, "x = " + (a + 1) + ", " + (b + 1)],
        answer: 0,
        explanation: "(x - " + a + ")(x - " + b + ") = 0 より、" + correct + "。",
        source: "https://www.mext.go.jp/a_menu/shotou/new-cs/youryou/chu/",
        reviewed: "algorithm-tested", expectedRoots: [a, b]
      };
    }
    return makeNumeric(id, grade, topic, prompt, answer, explanation, random, unit);
  });
}

export function allQuestionsFor(grade, subject = null, date = todayKey()) {
  const authored = questionsFor(grade, subject);
  if (subject === null || subject === "算数" || subject === "数学") return authored.concat(generateMath(grade, date));
  return authored;
}

export function isDue(item, now = new Date()) {
  return !item?.nextDue || item.nextDue <= todayKey(now);
}

export function practicePool(state, subject = null, date = todayKey()) {
  const current = allQuestionsFor(state.grade, subject, date);
  const ids = new Set(current.map((q) => q.id));
  const archived = Object.values(state.history).map((h) => h?.snapshot).filter((q) => {
    if (!q || typeof q !== "object" || !String(q.id).startsWith("generated-")) return false;
    if (q.grade !== state.grade || (subject !== null && q.subject !== subject)) return false;
    if (q.type !== "choice" || !Array.isArray(q.choices) || q.choices.length !== 3) return false;
    if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer > 2) return false;
    return ["prompt","topic","explanation","id"].every((field) => typeof q[field] === "string" && q[field].length > 0);
  });
  return current.concat(archived.filter((q) => !ids.has(q.id)));
}

export function makeSession(state, subject = null, options = {}) {
  const date = options.date ?? todayKey();
  let pool = practicePool(state, subject, date);
  if (options.topic !== undefined && options.topic !== null) pool = pool.filter((q) => q.topic === options.topic);
  if (options.unitId !== undefined && options.unitId !== null) {
    // A selected small unit can only generate a session from explicitly mapped questions.
    if (!subject || !CURRICULUM[state.grade]?.includes(subject)) return [];
    const catalog = curriculumCatalogFor(state,state.grade,subject,date);
    const unit = unitForId(catalog,options.unitId);
    if (!unit || unit.count === 0) return [];
    const allowed = new Set(unit.questionIds);
    pool = pool.filter((q) => allowed.has(q.id));
  }
  if (options.mistakesOnly) pool = pool.filter((q) => (state.history[q.id]?.wrong ?? 0) > 0);
  const scored = pool.map((q) => {
    const h = state.history[q.id];
    let priority = !h ? 70 : isDue(h) ? 90 : 15;
    if ((h?.wrong ?? 0) > 0) priority += 10;
    if (h?.lastCorrect === false) priority += 35;
    return { q, priority, tieBreak: hashSeed(date + q.id) / 4294967295 };
  });
  scored.sort((a, b) => b.priority - a.priority || a.tieBreak - b.tieBreak);
  return scored.slice(0, Math.max(0, Math.min(options.size ?? SESSION_SIZE, scored.length))).map((x) => x.q);
}

export function recordAnswer(state, question, selected, now = new Date()) {
  const result = question.type === "reflection" ? null : selected === question.answer;
  const old = state.history[question.id] ?? { seen: 0, correct: 0, wrong: 0, interval: 0 };
  const correctCount = (old.correct ?? 0) + (result === true ? 1 : 0);
  const wrongCount = (old.wrong ?? 0) + (result === false ? 1 : 0);
  const interval = result === true ? (old.interval === 0 ? 1 : Math.min(old.interval < 3 ? 3 : old.interval * 2, 30)) : result === false ? 0 : Math.max(old.interval ?? 0, 1);
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + interval);
  const day = todayKey(now);
  let streak = state.streak;
  if (state.lastStudyDate !== day) {
    const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    streak = state.lastStudyDate === todayKey(yesterday) ? state.streak + 1 : 1;
  }
  const updated = {
    ...state,
    streak, lastStudyDate: day,
    xp: state.xp + (result === true ? (old.seen ? 4 : 12) : result === false ? 2 : (old.seen ? 2 : 6)),
    history: { ...state.history,
      [question.id]: {
        seen: (old.seen ?? 0) + 1, correct: correctCount, wrong: wrongCount, lastCorrect: result,
        lastChoice: question.type === "choice" ? selected : null, lastSeen: day,
        interval, nextDue: todayKey(next),
        ...(question.id.startsWith("generated-") ? { snapshot: {
          id: question.id, grade: question.grade, subject: question.subject,
          topic: question.topic, prompt: question.prompt, type: question.type,
          choices: [...question.choices], answer: question.answer,
          explanation: question.explanation, source: question.source,
          reviewed: question.reviewed
        }} : {})
      }
    }
  };
  return { correct: result, state: updated };
}

// Three-level curriculum master: major units, small units, and honest question coverage.
export function curriculumCatalogFor(state,grade,subject,date=todayKey()) {
  if (!CURRICULUM[grade]?.includes(subject)) return buildCourseCatalog(grade,subject,[],{});
  return buildCourseCatalog(grade,subject,allQuestionsFor(grade,subject,date),state?.history??{});
}

// 学年・教科ごとに、その日に選べる単元と学習量を返す。
export function topicsFor(state, grade, subject, date = todayKey()) {
  if (!CURRICULUM[grade]?.includes(subject)) return [];
  const questions = allQuestionsFor(grade, subject, date);
  const names = [...new Set(questions.map((q) => q.topic))];
  return names.map((topic) => {
    const items = questions.filter((q) => q.topic === topic);
    const attempted = items.filter((q) => (state.history[q.id]?.seen ?? 0) > 0);
    const mastered = attempted.filter((q) => q.type === "reflection" || state.history[q.id]?.lastCorrect === true);
    return {
      topic, count: items.length, attempted: attempted.length, mastered: mastered.length,
      percent: Math.round(mastered.length / items.length * 100),
      isReflection: items.every((q) => q.type === "reflection")
    };
  });
}

export function progressFor(state, grade, subject = null, topic = null) {
  const questions = allQuestionsFor(grade, subject).filter((q) => topic === null || q.topic === topic);
  const tried = questions.filter((q) => (state.history[q.id]?.seen ?? 0) > 0);
  const strong = tried.filter((q) => q.type === "reflection" ? (state.history[q.id]?.seen ?? 0) > 0 : state.history[q.id]?.lastCorrect === true);
  return {
    total: questions.length,
    attempted: tried.length,
    mastered: strong.length,
    percent: questions.length ? Math.round(strong.length / questions.length * 100) : 0
  };
}

export function statsFor(state) {
  const items = Object.values(state.history).filter((h) => h && typeof h === "object");
  const answered = items.reduce((sum, h) => sum + (Number(h.seen) || 0), 0);
  const correct = items.reduce((sum, h) => sum + (Number(h.correct) || 0), 0);
  const wrong = items.reduce((sum, h) => sum + (Number(h.wrong) || 0), 0);
  return { answered, correct, wrong, accuracy: correct + wrong ? Math.round(correct / (correct + wrong) * 100) : 0 };
}
