import { GRADES, CURRICULUM } from "../src/content.js";
import { curriculumCatalogFor, defaultState, allQuestionsFor } from "../src/engine.js";
import { curriculumOutlineAudit } from "../src/curriculum.js";

const errors=curriculumOutlineAudit(CURRICULUM);
if(errors.length){
  console.error("Curriculum validation errors:",errors.join("\n"));
  process.exitCode=1;
}
const state=defaultState();
const totals={majors:0,planned:0,ready:0,missing:0,limited:0,supplemental:0,questions:0,matched:0,subjects:0};
console.log("# SchoolHome Curriculum Master — audit\n");
console.log("Editorial planning outline only: not textbook-publisher approved, nor formally crosswalked to MEXT's per-item curriculum codes.\n");
for(const grade of GRADES){
  state.grade=grade.id;
  console.log("## "+grade.label);
  for(const subject of CURRICULUM[grade.id]){
    const data=curriculumCatalogFor(state,grade.id,subject);
    const x=data.stats;
    totals.majors+=x.plannedMajorCount;
    totals.planned+=x.plannedSmallCount;
    totals.ready+=x.practicedSmallCount;
    totals.missing+=x.notReadySmallCount;
    totals.limited+=x.limitedSmallCount;
    totals.supplemental+=x.supplementalTopicCount;
    totals.questions+=x.questionCount;
    totals.matched+=x.matchedQuestionCount;
    totals.subjects++;
    const suffix=" | 既存教材分類待ち "+x.supplementalTopicCount+"題目";
    console.log("- "+subject+": 大単元 "+x.plannedMajorCount+" / 小単元 "+x.plannedSmallCount+
      " / 問題あり "+x.practicedSmallCount+" / 準備中 "+x.notReadySmallCount+
      " / 登録問題 "+x.questionCount+suffix);
    if(x.questionCount!==allQuestionsFor(grade.id,subject).length) process.exitCode=1;
  }
  console.log("");
}
console.log("## 合計");
console.log("学年×教科の組合せ: "+totals.subjects);
console.log("編集版の大単元: "+totals.majors);
console.log("編集版の小単元: "+totals.planned);
console.log("問題のある編集版小単元: "+totals.ready);
console.log("問題準備中の編集版小単元: "+totals.missing);
console.log("問題不足（1〜4問）の小単元: "+totals.limited);
console.log("既存の問題（正式分類待ち）トピック: "+totals.supplemental);
console.log("現在の登録問題の延べ数（日替わり生成分を含む）: "+totals.questions);
console.log("編集版小単元に名称が完全一致した問題の延べ数: "+totals.matched);
console.log("全問題を既存カテゴリか追加演習に表示: "+(totals.questions===totals.matched+(totals.questions-totals.matched)));
console.log("\nNOTE: 単元を増やしたことは、問題作成・教師による監修・学習指導要領コードとの対応完了を意味しません。");
