// SchoolHome Curriculum Master (editorial draft)
// Overall grouping references MEXT elementary/junior-high learning guidelines (2017).
// Chapter-level illustrations were checked against publisher annual plans (elementary: 2024; junior high: 2025).
// This is NOT a faithful copy of any publisher's table of contents or a certified curriculum.
// Official individual MEXT standard codes require manual verification; keep null until validated.
import { CORE_MATH, CORE_LANGUAGE } from "./curriculum-core.js";
import { SOCIAL_UNITS, SCIENCE_UNITS, ENGLISH_UNITS, LIFE_UNITS } from "./curriculum-subjects.js";
import { sharedOutlineFor } from "./curriculum-shared.js";

const SOURCE = Object.freeze({
  e: Object.freeze({
    standard: "https://www.mext.go.jp/a_menu/shotou/new-cs/youryou/syo/",
    codeTable: "https://www.mext.go.jp/a_menu/other/data_00002.htm",
    codeTableVersion: "82V12",
    textbookPlans: "https://ten.tokyo-shoseki.co.jp/text/shou/"
  }),
  j: Object.freeze({
    standard: "https://www.mext.go.jp/a_menu/shotou/new-cs/youryou/chu/",
    codeTable: "https://www.mext.go.jp/a_menu/other/data_00002.htm",
    codeTableVersion: "83V11",
    textbookPlans: "https://ten.tokyo-shoseki.co.jp/text/chu/list/keikaku/"
  })
});

export const CURRICULUM_SOURCES = SOURCE;
export const CURRICULUM_VERSION = "editorial-outline-v1.0.0";

// These IDs belong to SchoolHome; do not confuse them with the official MEXT codes.
function plan(grade, subject) {
  if (!/^(?:e[1-6]|j[1-3])$/.test(grade)) return [];
  if (subject === "算数" && grade.startsWith("e")) return CORE_MATH[grade] ?? [];
  if (subject === "数学" && grade.startsWith("j")) return CORE_MATH[grade] ?? [];
  if (subject === "国語") return CORE_LANGUAGE[grade] ?? [];
  if (subject === "社会") return SOCIAL_UNITS[grade] ?? [];
  if (subject === "理科") return SCIENCE_UNITS[grade] ?? [];
  if (subject === "生活") return LIFE_UNITS[grade] ?? [];
  if (subject === "外国語活動" || subject === "外国語") return ENGLISH_UNITS[grade] ?? [];
  return sharedOutlineFor(grade,subject);
}
const cache = new Map();
export function courseOutlineFor(grade, subject) {
  const id = grade + "::" + subject;
  if (cache.has(id)) return cache.get(id);
  const group = SOURCE[grade.startsWith("e")?"e":"j"];
  const sections = plan(grade,subject).map((major,i)=>Object.freeze({
    id: "major-"+grade+"-"+i,
    title:major.title,
    order:i+1,
    // Both levels are authored editorially; not verified publisher lesson identifiers.
    mextCode:null,
    textbookUnitId:null,
    subunits:Object.freeze(major.subunits.map((title,j)=>Object.freeze({
      id:"unit-"+grade+"-"+i+"-"+j,
      title,
      majorTitle:major.title,
      order:j+1,
      mextCode:null,
      textbookUnitId:null
    })))
  }));
  const course = Object.freeze({
    grade,subject,version:CURRICULUM_VERSION,
    source:Object.freeze({...group}),
    mappingStatus:"editorial_draft_not_code_verified",
    sections:Object.freeze(sections),
    majorCount:sections.length,
    smallCount:sections.reduce((n,group)=>n+group.subunits.length,0)
  });
  cache.set(id,course);
  return course;
}
export function curriculumOutlineAudit(gradeSubjectCatalog) {
  const errors = [];
  for (const [grade,subjects] of Object.entries(gradeSubjectCatalog)) {
    for (const subject of subjects) {
      const course = courseOutlineFor(grade,subject);
      if (course.majorCount < 3) errors.push(grade+" "+subject+": major units too sparse");
      if (course.smallCount < 10) errors.push(grade+" "+subject+": small units too sparse");
      const majors = new Set();
      const ids = new Set();
      for (const section of course.sections) {
        if (majors.has(section.title)) errors.push(grade+" "+subject+": duplicated major "+section.title);
        majors.add(section.title);
        const titles = new Set();
        for (const unit of section.subunits) {
          if (ids.has(unit.id)) errors.push("duplicate curriculum ID "+unit.id);
          ids.add(unit.id);
          if (titles.has(unit.title)) errors.push(grade+" "+subject+": duplicate small unit "+unit.title);
          titles.add(unit.title);
          if (unit.mextCode !== null) errors.push(grade+" "+subject+": unverified MEXT mapping assigned");
        }
      }
    }
  }
  return errors;
}
