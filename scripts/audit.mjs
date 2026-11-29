import { QUESTIONS, GRADES, CURRICULUM } from "../src/content.js";
import { validateQuestionBank } from "../src/engine.js";

const problems = validateQuestionBank();
const groups = GRADES.map(({ id, label }) => {
  const subjects = CURRICULUM[id].map((subject) => ({
    subject,
    count: QUESTIONS.filter((q) => q.grade === id && q.subject === subject).length,
    units: new Set(QUESTIONS.filter((q) => q.grade === id && q.subject === subject).map((q) => q.topic)).size
  }));
  return {
    label,
    count: subjects.reduce((sum, s) => sum + s.count, 0),
    units: subjects.reduce((sum, s) => sum + s.units, 0),
    subjects
  };
});

console.log("# SchoolHome content audit\n");
for (const group of groups) {
  console.log(group.label + " / " + group.count + " authored questions / " + group.units + " units / " + group.subjects.length + " subjects");
  for (const { subject, count, units } of group.subjects) {
    console.log("  " + (count < 3 ? "⚠ " : "✓ ") + subject + ": " + count + "問 / " + units + "単元");
  }
}
console.log("\nTotal authored: " + QUESTIONS.length + " questions");
console.log("Total grade/subject units: " + groups.reduce((sum, g) => sum + g.units, 0));
console.log("Content validation: " + (problems.length ? problems.join(", ") : "PASS"));
console.log("Important: Structural checks do not replace human subject-matter review.");
if (problems.length) process.exitCode = 1;
