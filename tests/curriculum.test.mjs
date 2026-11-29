import test from "node:test";
import assert from "node:assert/strict";
import { GRADES, CURRICULUM, QUESTIONS } from "../src/content.js";
import { courseOutlineFor, curriculumOutlineAudit, CURRICULUM_VERSION } from "../src/curriculum.js";
import { curriculumCatalogFor, makeSession, defaultState, recordAnswer, allQuestionsFor } from "../src/engine.js";

test("全9学年の全教科に大単元・小単元を独立して登録する", () => {
  assert.deepEqual(curriculumOutlineAudit(CURRICULUM), []);
  const total = { majors:0,small:0,subjects:0 };
  for(const grade of GRADES) for(const subject of CURRICULUM[grade.id]) {
    const outline=courseOutlineFor(grade.id,subject);
    assert.equal(outline.grade,grade.id);
    assert.equal(outline.subject,subject);
    assert.equal(outline.version,CURRICULUM_VERSION);
    assert.ok(outline.majorCount>=3,grade.id+"/"+subject);
    assert.ok(outline.smallCount>=10,grade.id+"/"+subject);
    assert.equal(outline.sections.reduce((n,u)=>n+u.subunits.length,0),outline.smallCount);
    assert.equal(outline.mappingStatus,"editorial_draft_not_code_verified");
    assert.ok(outline.source.standard.includes("mext.go.jp"));
    assert.ok(outline.source.textbookPlans.includes("tokyo-shoseki"));
    assert.ok(["82V12","83V11"].includes(outline.source.codeTableVersion));
    for(const major of outline.sections) {
      assert.equal(major.mextCode,null);
      for(const unit of major.subunits){
        assert.equal(unit.mextCode,null);
        assert.ok(unit.id.startsWith("unit-"+grade.id+"-"));
      }
    }
    total.majors+=outline.majorCount; total.small+=outline.smallCount; total.subjects++;
  }
  assert.equal(total.subjects,98,JSON.stringify(total));
  assert.ok(total.majors>=400,JSON.stringify(total));
  assert.ok(total.small>=1000,JSON.stringify(total));
});

test("全問題を既存の正確に一致する小単元か分類待ちに必ず一度だけ振り分ける",()=>{
  const state=defaultState();
  for(const grade of GRADES) {
    state.grade=grade.id;
    for(const subject of CURRICULUM[grade.id]) {
      const data=curriculumCatalogFor(state,grade.id,subject,"2026-11-29");
      const qs=allQuestionsFor(grade.id,subject,"2026-11-29");
      const all=data.sections.flatMap(s=>s.subunits);
      const ids=all.flatMap(u=>u.questionIds);
      assert.equal(data.stats.questionCount,qs.length,grade.id+"/"+subject);
      assert.equal(ids.length,qs.length,grade.id+"/"+subject);
      assert.equal(new Set(ids).size,ids.length,"duplicate mapping "+grade.id+"/"+subject);
      assert.deepEqual(new Set(ids),new Set(qs.map(q=>q.id)),"unmapped questions "+grade.id+"/"+subject);
      const tracked=data.sections.filter(s=>s.kind==="curriculum").flatMap(s=>s.subunits);
      assert.equal(tracked.length,data.stats.plannedSmallCount);
      assert.equal(data.stats.practicedSmallCount+data.stats.notReadySmallCount,tracked.length);
      assert.equal(data.stats.questionCount,data.stats.matchedQuestionCount+data.stats.unmappedQuestionCount);
      assert.ok(all.every(u=>u.status==="practice"||u.status==="limited"||u.status==="planned"));
      for(const section of data.sections) {
        assert.ok(section.subunits.every(u=>u.mextCode===null));
        assert.ok(section.subunits.every(u=>u.id && u.title));
      }
    }
  }
});

test("未完成の小単元から問題を出さず、準備済み単元だけに絞る",()=>{
  const state=defaultState();
  for(const grade of GRADES) {
    state.grade=grade.id;
    for(const subject of CURRICULUM[grade.id]) {
      const data=curriculumCatalogFor(state,grade.id,subject,"2026-11-29");
      const units=data.sections.flatMap(s=>s.subunits);
      const ready=units.find(u=>u.count>0);
      const planned=units.find(u=>u.count===0);
      assert.ok(ready);
      const got=makeSession(state,subject,{date:"2026-11-29",unitId:ready.id});
      assert.ok(got.length>=1 && got.length<=5,grade.id+"/"+subject);
      assert.ok(got.every(q=>ready.questionIds.includes(q.id)));
      assert.ok(got.every(q=>q.grade===grade.id && q.subject===subject));
      if(planned){
        const absent=makeSession(state,subject,{date:"2026-11-29",unitId:planned.id});
        assert.deepEqual(absent,[],grade.id+"/"+subject+" "+planned.title);
      }
      assert.deepEqual(makeSession(state,subject,{date:"2026-11-29",unitId:"fake-unknown-unit"}),[]);
    }
  }
});

test("履歴の進捗は該当する小単元だけに反映される",()=>{
  let state=defaultState();
  const base=curriculumCatalogFor(state,"e1","算数","2026-11-29");
  const unit=base.sections.flatMap(s=>s.subunits).find(u=>u.count>0);
  const q=allQuestionsFor("e1","算数","2026-11-29").find(q=>q.id===unit.questionIds[0]);
  assert.ok(q);
  state=recordAnswer(state,q,q.answer,new Date(2026,10,29,12)).state;
  const current=curriculumCatalogFor(state,"e1","算数","2026-11-29");
  const after=current.sections.flatMap(s=>s.subunits).find(u=>u.id===unit.id);
  assert.equal(after.attempted,1);
  assert.ok(after.percent>0);
  const untouched=current.sections.flatMap(s=>s.subunits).filter(u=>u.id!==unit.id && u.count>0);
  assert.ok(untouched.every(u=>u.attempted===0));
  assert.equal(QUESTIONS.length,1141);
});
