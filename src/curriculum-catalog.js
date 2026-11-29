// Translate the editorial curriculum into a honest practice catalog.
// Exact name matches are treated as draft associations, not verified mappings to official codes.
// All unassigned authored questions remain available in an explicitly separate supplement section.
import { courseOutlineFor } from "./curriculum.js";

function normalized(value) { return String(value).normalize("NFKC").replace(/\s+/g,"").toLowerCase(); }
function metrics(ids,questionById,history) {
  const qs=ids.map(id=>questionById.get(id)).filter(Boolean);
  const attempted=qs.filter(q=>(history[q.id]?.seen??0)>0);
  const mastered=attempted.filter(q=>q.type==="reflection"||(history[q.id]?.lastCorrect===true));
  return {
    count:qs.length,attempted:attempted.length,mastered:mastered.length,
    percent:qs.length?Math.round(mastered.length/qs.length*100):0,
    status:qs.length===0?"planned":qs.length<5?"limited":"practice",
    isReflection:qs.length>0&&qs.every(q=>q.type==="reflection")
  };
}
export function buildCourseCatalog(grade,subject,questions,history={}) {
  const plan=courseOutlineFor(grade,subject);
  const questionById=new Map(questions.map(q=>[q.id,q]));
  const assignments=new Map(); // unit ID => exact question IDs
  const exactNames=new Map();
  for(const major of plan.sections){
    for(const unit of major.subunits){
      assignments.set(unit.id,[]);
      const key=normalized(unit.title);
      if(!exactNames.has(key)) exactNames.set(key,[]);
      exactNames.get(key).push(unit.id);
    }
  }
  const supplemental=new Map();
  for(const q of questions){
    const candidates=exactNames.get(normalized(q.topic))??[];
    const mappedUnit=candidates[0]; // exact title association only
    if(mappedUnit) assignments.get(mappedUnit).push(q.id);
    else {
      if(!supplemental.has(q.topic)) supplemental.set(q.topic,[]);
      supplemental.get(q.topic).push(q.id);
    }
  }
  const sections=plan.sections.map((major)=>({
    ...major,kind:"curriculum",subunits:major.subunits.map((unit)=>({
      ...unit,
      questionIds:assignments.get(unit.id),
      ...metrics(assignments.get(unit.id),questionById,history),
      matchedBy:"exact_topic_name_only",
      isSupplemental:false
    }))
  }));
  if(supplemental.size){
    sections.push({
      id:"major-"+grade+"-supplement",
      title:"既存の演習（分類待ち）",
      kind:"supplement",
      order:sections.length+1,
      mextCode:null,
      subunits:Array.from(supplemental.entries()).map(([topic,ids],i)=>({
        id:"supp:"+grade+":"+subject+":"+topic,
        title:topic,majorTitle:"既存の演習（分類待ち）",
        order:i+1,mextCode:null,textbookUnitId:null,
        questionIds:ids,
        ...metrics(ids,questionById,history),
        matchedBy:"not_yet_classified",
        isSupplemental:true
      }))
    });
  }
  const plannedSubunits=sections.filter(s=>s.kind==="curriculum").flatMap(s=>s.subunits);
  const allSubunits=sections.flatMap(s=>s.subunits);
  const matchedQuestionCount=plannedSubunits.reduce((n,u)=>n+u.count,0);
  return {
    ...plan,
    sections,
    stats:{
      plannedMajorCount:plan.majorCount,
      plannedSmallCount:plan.smallCount,
      totalListedSmallCount:allSubunits.length,
      practicedSmallCount:plannedSubunits.filter(u=>u.count>0).length,
      limitedSmallCount:plannedSubunits.filter(u=>u.status==="limited").length,
      notReadySmallCount:plannedSubunits.filter(u=>u.count===0).length,
      supplementalTopicCount:supplemental.size,
      questionCount:questions.length,
      matchedQuestionCount,
      unmappedQuestionCount:questions.length-matchedQuestionCount
    }
  };
}
export function unitForId(catalog,id){
  return catalog.sections.flatMap(s=>s.subunits).find(u=>u.id===id)??null;
}
