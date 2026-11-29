import test from "node:test";
import assert from "node:assert/strict";
import { CURRICULUM, GRADES, QUESTIONS, SOURCES } from "../src/content.js";
import { MATH_QUESTIONS, MATH_TOPICS_PER_GRADE } from "../src/math-bank.js";
import { SUBJECT_QUESTIONS } from "../src/subject-bank.js";
import {
  todayKey, validateQuestionBank, generateMath, makeSession, recordAnswer,
  defaultState, progressFor, statsFor, allQuestionsFor, topicsFor
} from "../src/engine.js";

test("学年・教科のカタログが過不足なく問題を持つ", () => {
  assert.equal(GRADES.length, 9);
  assert.ok(QUESTIONS.length >= 1000, "単元数だけでなく練習問題の量を確保する");
  assert.equal(MATH_QUESTIONS.length, 504);
  assert.ok(SUBJECT_QUESTIONS.length >= 400);
  assert.deepEqual(validateQuestionBank(), []);
  for (const grade of GRADES) {
    assert.ok(CURRICULUM[grade.id].length >= 8);
    for (const subject of CURRICULUM[grade.id]) {
      const q = QUESTIONS.filter((v) => v.grade === grade.id && v.subject === subject);
      assert.ok(q.length >= 1, grade.id + "/" + subject);
      assert.ok(q.every((v) => v.source === (grade.group === "elementary" ? SOURCES.elementary : SOURCES.junior)));
    }
  }
});
test("選択肢と正解が一意、振り返り問題は自動採点しない", () => {
  for (const q of QUESTIONS) {
    assert.ok(q.explanation && q.prompt && q.topic);
    if (q.type === "choice") {
      assert.equal(q.choices.length, 3);
      assert.equal(new Set(q.choices).size, 3);
      assert.ok(q.answer >= 0 && q.answer < 3);
    } else {
      assert.equal(q.answer, null);
      assert.deepEqual(q.choices, []);
    }
  }
});
test("9学年の自動生成問題を異なる日付・100回分相当検証する", () => {
  for (const grade of GRADES) {
    for (let day = 1; day <= 40; day++) {
      const qs = generateMath(grade.id, "2026-12-" + String(day).padStart(2, "0"), 12);
      assert.equal(qs.length, 12);
      for (const q of qs) {
        assert.equal(q.choices.length, 3);
        assert.equal(new Set(q.choices).size, 3, q.id);
        assert.ok(q.choices[q.answer], q.id);
        if ("expectedNumericAnswer" in q) {
          assert.equal(Number.parseFloat(q.choices[q.answer]), q.expectedNumericAnswer, q.id);
          for (let c = 0; c < q.choices.length; c++) {
            if (c !== q.answer) assert.notEqual(Number.parseFloat(q.choices[c]), q.expectedNumericAnswer, q.id);
          }
        }
        if ("expectedRatio" in q) {
          const [a, b] = q.expectedRatio.split(":").map(Number);
          for (let c = 0; c < q.choices.length; c++) {
            const [x, y] = q.choices[c].split(":").map(Number);
            assert.equal(x * b === y * a, c === q.answer, q.id);
          }
        }
        if ("expectedRoots" in q) {
          const [a, b] = q.expectedRoots;
          assert.equal(a * a - (a + b) * a + a * b, 0);
          assert.equal(b * b - (a + b) * b + a * b, 0);
          assert.equal(q.choices[q.answer], "x = " + a + ", " + b);
        }
      }
    }
  }
});
test("学習履歴・XP・復習間隔・誤答を正しく記録する", () => {
  const q = QUESTIONS.find((v) => v.type === "choice");
  let state = defaultState();
  const day1 = new Date(2026, 10, 28, 14, 0);
  const miss = recordAnswer(state, q, (q.answer + 1) % 3, day1);
  assert.equal(miss.correct, false);
  state = miss.state;
  assert.equal(state.history[q.id].wrong, 1);
  assert.equal(state.history[q.id].interval, 0);
  assert.equal(state.streak, 1);
  const day2 = new Date(2026, 10, 29, 10, 0);
  const win = recordAnswer(state, q, q.answer, day2);
  assert.equal(win.correct, true);
  state = win.state;
  assert.equal(state.history[q.id].correct, 1);
  assert.equal(state.history[q.id].interval, 1);
  assert.equal(state.streak, 2);
  assert.equal(state.history[q.id].nextDue, todayKey(new Date(2026, 10, 30)));
  assert.ok(state.xp > 0);
  const stats = statsFor(state);
  assert.equal(stats.correct, 1);
  assert.equal(stats.wrong, 1);
  assert.equal(stats.accuracy, 50);
});
test("自由記述には○×を付けず、文章を保存しない", () => {
  const q = QUESTIONS.find((v) => v.type === "reflection");
  const out = recordAnswer(defaultState(), q, null);
  assert.equal(out.correct, null);
  assert.equal(out.state.history[q.id].lastCorrect, null);
  assert.ok(!JSON.stringify(out.state).includes("考えをメモ"));
});
test("セッションは重複なく最大5問で構成される", () => {
  const state = defaultState();
  for (const grade of GRADES) {
    state.grade = grade.id;
    const all = makeSession(state);
    assert.ok(all.length > 0 && all.length <= 5);
    assert.equal(new Set(all.map((q) => q.id)).size, all.length);
    const maths = makeSession(state, grade.group === "elementary" ? "算数" : "数学");
    assert.equal(maths.length, 5);
    assert.equal(new Set(maths.map((q) => q.id)).size, 5);
    assert.ok(progressFor(state, grade.id).total > 0);
    assert.ok(allQuestionsFor(grade.id).length >= CURRICULUM[grade.id].length);
  }
});

test("単元別の一覧は学年・教科に限定され、単元別の出題も混ざらない", () => {
  const state = defaultState();
  for (const grade of GRADES) {
    state.grade = grade.id;
    for (const subject of CURRICULUM[grade.id]) {
      const units = topicsFor(state, grade.id, subject);
      assert.ok(units.length > 0, grade.id + "/" + subject);
      const unique = new Set(units.map((unit) => unit.topic));
      assert.equal(unique.size, units.length);
      assert.equal(units.reduce((sum, unit) => sum + unit.count, 0), allQuestionsFor(grade.id, subject).length);
      for (const unit of units) {
        assert.equal(unit.percent, 0);
        const session = makeSession(state, subject, { topic: unit.topic, size: 5 });
        assert.ok(session.length >= 1 && session.length <= 5);
        assert.ok(session.every((q) => q.grade === grade.id && q.subject === subject && q.topic === unit.topic));
      }
    }
  }
  assert.deepEqual(topicsFor(state, "e1", "数学"), []);
});
test("単元で正解したら対応する単元だけ進捗が更新される", () => {
  let state = defaultState();
  const subject = "算数";
  const topics = topicsFor(state, "e1", subject);
  const first = allQuestionsFor("e1", subject).find((q) => q.topic === topics[0].topic);
  state = recordAnswer(state, first, first.answer).state;
  const updated = topicsFor(state, "e1", subject);
  assert.ok(updated.find((unit) => unit.topic === first.topic).attempted >= 1);
  assert.ok(updated.filter((unit) => unit.topic !== first.topic).every((unit) => unit.attempted === 0));
});

test("各学年の算数・数学に7つの追加単元と8問ずつがある", () => {
  for (const grade of GRADES) {
    assert.equal(MATH_TOPICS_PER_GRADE[grade.id], 7);
    const subject = grade.group === "elementary" ? "算数" : "数学";
    const qs = MATH_QUESTIONS.filter((q) => q.grade === grade.id && q.subject === subject);
    assert.equal(qs.length, 56);
    const byTopic = new Map();
    for (const q of qs) {
      const arr = byTopic.get(q.topic) ?? [];
      arr.push(q);
      byTopic.set(q.topic, arr);
    }
    assert.equal(byTopic.size, 7);
    for (const [topic, items] of byTopic) {
      assert.equal(items.length, 8, topic);
      const signatures = items.map((q) => q.prompt+"|"+q.choices.slice().sort().join(","));
      assert.equal(new Set(signatures).size, items.length, grade.id+"/"+topic);
      for (const q of items) {
        assert.equal(new Set(q.choices).size, 3);
        assert.ok(q.choices[q.answer]);
        if ("expectedNumericAnswer" in q) {
          assert.equal(Number.parseFloat(q.choices[q.answer]), q.expectedNumericAnswer);
          assert.equal(q.choices.filter((opt) => Number.parseFloat(opt) === q.expectedNumericAnswer).length, 1);
        }
      }
    }
  }
});
test("国語・理科・社会・外国語と表現活動を全学年で増補する", () => {
  for (const grade of GRADES) {
    const subjects = CURRICULUM[grade.id];
    for (const subject of subjects) {
      const all = QUESTIONS.filter((q) => q.grade === grade.id && q.subject === subject);
      assert.ok(all.length >= 6, grade.id+"/"+subject+" has fewer than 6 questions");
      const units = new Set(all.map((q) => q.topic));
      assert.ok(units.size >= 5, grade.id+"/"+subject+" has fewer than 5 units");
    }
  }
});
