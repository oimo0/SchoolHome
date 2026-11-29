// 数式で正解を構成する追加算数・数学問題集。
// 9学年の各単元8問を、安定したID・固定シードで用意する。全生成問題はCIで検証する。
// 教員監修済みではなく、独自制作した学習用問題。
const GRADES = ["e1","e2","e3","e4","e5","e6","j1","j2","j3"];
const source = (grade) => "https://www.mext.go.jp/a_menu/shotou/new-cs/youryou/" + (grade.startsWith("e") ? "syo/" : "chu/");
function rngFor(seed) {
  let a = (0x12345 + seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function integer(random, low, high) { return low + Math.floor(random() * (high - low + 1)); }
function numberQuestion(prompt, answer, explanation, unit = "", customWrong = []) {
  const value = Number(answer);
  if (!Number.isFinite(value)) throw Error("Non-finite answer: " + prompt);
  const correct = String(answer) + unit;
  let wrong = customWrong.map(String).filter((v) => v !== String(answer)).map((v) => v + unit);
  let distance = 1;
  while (wrong.length < 2) {
    const candidate = value + (distance % 2 ? distance : -distance);
    if (candidate >= 0 || value < 0) wrong.push(String(Number(candidate.toFixed(3))) + unit);
    distance++;
    wrong = [...new Set(wrong.filter((w) => w !== correct))];
  }
  return { prompt, correct, wrong: wrong.slice(0,2), explanation, numericAnswer: value };
}
function textQuestion(prompt, correct, wrong, explanation) {
  return { prompt, correct, wrong, explanation };
}
const N = numberQuestion;
const T = textQuestion;
const generators = {
  e1: {
    "20までのたし算": (r) => { const a=integer(r,3,9),b=integer(r,2,10);return N(a+"＋"+b+" は？",a+b,a+"＋"+b+"＝"+(a+b)+" だよ。"); },
    "20までのひき算": (r) => { const a=integer(r,10,20),b=integer(r,2,a-1);return N(a+"－"+b+" は？",a-b,a+"から"+b+"をとると"+(a-b)+"だよ。"); },
    "10のまとまり": (r) => { const a=integer(r,1,9);return N(a+" とあわせて 10 になる数は？",10-a,a+"＋"+(10-a)+"＝10 だよ。"); },
    "数の大小": (r) => { const a=integer(r,3,12),b=a+integer(r,1,5);return T("次のうち いちばん 大きい数は？",String(b),[String(a),String(Math.max(0,a-1))],"いちばん大きいのは"+b+"だよ。"); },
    "数をならべる": (r) => { const a=integer(r,2,11),b=a+integer(r,1,3);return T("次のうち いちばん 小さい数は？",String(a),[String(b),String(b+2)],"いちばん小さいのは"+a+"だよ。"); },
    "くり上がりのたし算": (r) => { const a=integer(r,7,9),b=integer(r,4,9);return N(a+"＋"+b+" は？",a+b,"10のまとまりをつくって計算すると"+(a+b)+"だよ。"); },
    "くり下がりのひき算": (r) => { const a=integer(r,11,18),b=integer(r,a-9,9);return N(a+"－"+b+" は？",a-b,"10からのひき算を使うと"+(a-b)+"だよ。"); }
  },
  e2: {
    "かけ算九九": (r) => {const a=integer(r,2,9),b=integer(r,2,9);return N(a+"×"+b+" は？",a*b,a+"を"+b+"回たすと"+(a*b)+"だよ。");},
    "2けたのたし算": (r) => {const a=integer(r,18,69),b=integer(r,12,49);return N(a+"＋"+b+" は？",a+b,"一の位と十の位をそろえてたすと"+(a+b)+"。");},
    "2けたのひき算": (r) => {const a=integer(r,51,98),b=integer(r,12,49);return N(a+"－"+b+" は？",a-b,"位をそろえてひくと"+(a-b)+"。");},
    "1000までの数": (r) => {const a=integer(r,1,9),b=integer(r,0,9),c=integer(r,0,9);return N("100が"+a+"こ、10が"+b+"こ、1が"+c+"こ。いくつ？",a*100+b*10+c,a+"×100＋"+b+"×10＋"+c+"＝"+(a*100+b*10+c)+"。");},
    "長さの単位": (r) => {const a=integer(r,1,9);return N(a+"mは何cm？",a*100,"1m＝100cmだから"+a+"m＝"+(a*100)+"cm。","cm",[a*10,a*100+10]);},
    "時間の計算": (r) => {const a=integer(r,1,4),b=integer(r,1,5)*10;return N(a+"時間"+b+"分は全部で何分？",a*60+b,"1時間＝60分だから"+(a*60)+"＋"+b+"＝"+(a*60+b)+"分。","分");},
    "かけ算の文章題": (r) => {const a=integer(r,2,9),b=integer(r,2,9);return N("1はこに"+a+"こ。"+b+"はこで何こ？",a*b,a+"×"+b+"＝"+(a*b)+"こ。","こ");}
  },
  e3: {
    "わり算のきほん": (r) => {const a=integer(r,2,9),b=integer(r,2,9);return N((a*b)+"÷"+a+" は？",b,a+"×"+b+"＝"+(a*b)+"を使おう。");},
    "あまりのあるわり算": (r) => {const a=integer(r,2,8),b=integer(r,2,8),m=integer(r,1,a-1);return T((a*b+m)+"÷"+a+" は？",b+"あまり"+m,[b+1+"あまり"+m,b+"あまり"+(m+1)],a+"×"+b+"＋"+m+"＝"+(a*b+m)+"。");},
    "3けたのたし算": (r) => {const a=integer(r,110,478),b=integer(r,111,499);return N(a+"＋"+b+" は？",a+b,"位をそろえてたすと"+(a+b)+"。");},
    "かけ算の筆算": (r) => {const a=integer(r,12,57),b=integer(r,2,8);return N(a+"×"+b+" は？",a*b,"十の位と一の位に分けて計算して"+(a*b)+"。");},
    "時こくと時間": (r) => {const a=integer(r,9,15),b=integer(r,1,4);return N(a+"時から"+(a+b)+"時までは何時間？",b,a+"時から"+(a+b)+"時まで"+b+"時間。","時間");},
    "小数のしくみ": (r) => {const a=integer(r,1,8),b=integer(r,1,8);return N("0."+a+"＋0."+b+" は？",(a+b)/10,"0.1を"+(a+b)+"こ合わせた数だよ。");},
    "分数のしくみ": (r) => {const d=integer(r,3,12);return T("1/"+d+" が2こで表される分数は？","2/"+d,["1/"+(d+2),"1/"+d], "1/"+d+" が2こで2/"+d+"。");}
  },
  e4: {
    "小数のたし算": (r) => {const a=integer(r,11,48),b=integer(r,12,49);return N((a/10)+"＋"+(b/10)+" は？",(a+b)/10,"小数点をそろえると"+((a+b)/10)+"。");},
    "3けたのわり算": (r) => {const b=integer(r,3,9),a=integer(r,20,90);return N((a*b)+"÷"+b+" は？",a,b+"×"+a+"＝"+(a*b)+"だから"+a+"。");},
    "長方形の面積": (r) => {const a=integer(r,4,19),b=integer(r,3,15);return N("たて"+a+"cm、横"+b+"cmの長方形の面積は？",a*b,"たて×横＝"+(a*b)+"cm²。","cm²");},
    "角の大きさ": (r) => {const a=integer(r,3,11)*10,b=integer(r,2,5)*10;return N("一直線上に並ぶ2つの角のうち、1つが"+a+"°ならもう1つは？",180-a,"180－"+a+"＝"+(180-a)+"°。","°");},
    "四捨五入": (r) => {const a=integer(r,110,987);return N(a+"を十の位までの概数にすると？",Math.round(a/10)*10,"一の位を四捨五入して"+Math.round(a/10)*10+"。");},
    "分数のたし算": (r) => {const a=integer(r,1,3),b=integer(r,1,3),d=integer(r,6,9);return T(a+"/"+d+"＋"+b+"/"+d+" は？",(a+b)+"/"+d,[(a+b)+"/"+(d+1),Math.max(1,a+b-1)+"/"+d],"分母が同じなので分子をたして"+(a+b)+"/"+d+"。");},
    "大きな数": (r) => {const a=integer(r,2,9),b=integer(r,1,9);return N("1万が"+a+"こ、1000が"+b+"こ。いくつ？",a*10000+b*1000,"万と千の位を合わせて"+(a*10000+b*1000)+"。");}
  },
  e5: {
    "割合の計算": (r) => {const a=integer(r,3,16)*10,b=integer(r,1,4)*10;return N(a+"人の"+b+"%は？",a*b/100,a+"×"+(b/100)+"＝"+(a*b/100)+"。","人");},
    "小数のかけ算": (r) => {const a=integer(r,11,45),b=integer(r,2,8);return N((a/10)+"×"+b+" は？",a*b/10,"小数の位を考えて"+(a*b/10)+"。");},
    "小数のわり算": (r) => {const a=integer(r,2,9),b=integer(r,2,9);return N((a*b/10)+"÷"+(a/10)+" は？",b,"わる数を10倍して計算すると"+b+"。");},
    "直方体の体積": (r) => {const a=integer(r,2,8),b=integer(r,2,6),c=integer(r,2,7);return N("たて"+a+"cm、横"+b+"cm、高さ"+c+"cmの直方体の体積は？",a*b*c,"たて×横×高さ＝"+(a*b*c)+"cm³。","cm³");},
    "平均": (r) => {const a=integer(r,4,18),d=integer(r,1,Math.min(7,a));return N((a-d)+"と"+(a+d)+"の平均は？",a,"（"+(a-d)+"＋"+(a+d)+"）÷2＝"+a+"。");},
    "比例する量": (r) => {const a=integer(r,2,9),b=integer(r,3,9);return N("1本"+a+"cmの棒を"+b+"本並べると、合わせて何cm？",a*b,a+"×"+b+"＝"+(a*b)+"cm。","cm");},
    "分数の計算": (r) => {const d=integer(r,5,9),a=integer(r,1,3),b=integer(r,1,3);return T(a+"/"+d+"＋"+b+"/"+d+" は？",(a+b)+"/"+d,[(a+b+1)+"/"+d,(a+b)+"/"+(d+1)],"分母を変えずに分子をたして"+(a+b)+"/"+d+"。");}
  },
  e6: {
    "分数のかけ算": (r) => {const a=integer(r,1,4),b=integer(r,2,13);return N("1/2 × "+(2*b)+" は？",b,"半分を"+(2*b)+"こ分とると"+b+"。");},
    "分数のわり算": (r) => {const b=integer(r,2,13);return N(b+" ÷ 1/2 は？",b*2,"1/2が"+(b*2)+"こあるから"+(b*2)+"。");},
    "比を使った計算": (r) => {const a=integer(r,2,8),b=integer(r,2,7);return T(a+":"+b+" の両方を3倍した比は？",(a*3)+":"+(b*3),[(a*3)+":"+b,a+":"+(b*3)],"両方に同じ3をかけて"+(a*3)+":"+(b*3)+"。");},
    "速さ・道のり": (r) => {const a=integer(r,3,12),b=integer(r,2,5);return N("時速"+a+"kmで"+b+"時間進む。道のりは？",a*b,"道のり＝速さ×時間＝"+(a*b)+"km。","km");},
    "円の面積": (r) => {const a=integer(r,2,13),result=Number((a*a*3.14).toFixed(2));return N("半径"+a+"cm、円周率3.14の円の面積は？",result,a+"×"+a+"×3.14＝"+result+"cm²。","cm²");},
    "比例": (r) => {const a=integer(r,2,7),x=integer(r,2,9);return N("y="+a+"xでx="+x+"のときyは？",a*x,a+"×"+x+"＝"+(a*x)+"。");},
    "対称な図形": (r) => {const a=integer(r,2,9);return N("線対称な図形を対称の軸で折ると重なる2つの部分がある。片方に点が"+a+"個あるとき、対応する点はもう片方に何個？",a,"線対称なら対応する点も"+a+"個。");}
  },
  j1: {
    "正負の数の加減": (r) => {const a=integer(r,2,16),b=integer(r,1,13);return N("(-"+a+")＋"+b+" は？",b-a,b+"－"+a+"＝"+(b-a)+"。");},
    "正負の数の乗法": (r) => {const a=integer(r,2,12),b=integer(r,2,9);return N("(-"+a+")×"+b+" は？",-a*b,"負×正は負、"+a+"×"+b+"＝"+(a*b)+"。");},
    "文字式の値": (r) => {const a=integer(r,2,6),x=integer(r,2,9),b=integer(r,1,9);return N("x="+x+"のとき"+a+"x＋"+b+" は？",a*x+b,a+"×"+x+"＋"+b+"＝"+(a*x+b)+"。");},
    "一次方程式": (r) => {const x=integer(r,2,12),a=integer(r,2,9),b=integer(r,2,9);return N("x＋"+a+"＝"+(x+a)+"。xは？",x,"両辺から"+a+"を引くとx＝"+x+"。");},
    "比例の式": (r) => {const k=integer(r,2,8),x=integer(r,2,9);return N("y="+k+"x で x="+x+" のときyは？",k*x,k+"×"+x+"＝"+(k*x)+"。");},
    "反比例": (r) => {const a=integer(r,2,9),b=integer(r,2,7);return N("y="+(a*b)+"/x で x="+a+" のときyは？",b,(a*b)+"÷"+a+"＝"+b+"。");},
    "平面図形の角": (r) => {const a=integer(r,2,6)*10,b=integer(r,3,7)*10;return N("三角形の2つの角が"+a+"°と"+b+"°。残りは？",180-a-b,"内角の和は180°だから"+(180-a-b)+"°。","°");}
  },
  j2: {
    "連立方程式": (r) => {const x=integer(r,2,9),y=integer(r,1,7);return N("x＋y="+(x+y)+"、x－y="+(x-y)+"。xは？",x,"式を加えると2x="+(2*x)+"、x="+x+"。");},
    "一次関数": (r) => {const a=integer(r,2,5),x=integer(r,2,9),b=integer(r,1,9);return N("y="+a+"x＋"+b+"、x="+x+" のときyは？",a*x+b,a+"×"+x+"＋"+b+"＝"+(a*x+b)+"。");},
    "平行線と角": (r) => {const a=integer(r,3,14)*10;return N("平行な2直線を1本の直線が横切る。同位角の1つが"+a+"°なら対応する同位角は？",a,"平行線の同位角は等しい。","°");},
    "多角形の内角": (r) => {const n=integer(r,4,13);return N(n+"角形の内角の和は？",(n-2)*180,"(n－2)×180＝"+((n-2)*180)+"°。","°");},
    "確率": (r) => {const n=integer(r,3,14);return T("赤い玉1個、青い玉"+(n-1)+"個が入った袋から1個取り出す。赤い玉の確率は？","1/"+n,["1/"+(n+1),"2/"+n],"全"+n+"個のうち赤は1個なので1/"+n+"。");},
    "式の計算": (r) => {const a=integer(r,2,8),b=integer(r,1,9),x=integer(r,2,9);return N("x="+x+"のとき ("+a+"x＋"+b+")＋2x は？",(a+2)*x+b,"("+a+"＋2)×"+x+"＋"+b+"＝"+((a+2)*x+b)+"。");},
    "三角形の合同": (r) => {const a=integer(r,3,15);return N("合同な2つの三角形で、対応する辺が"+a+"cmなら、もう一方の対応する辺は？",a,"合同な図形では対応する辺の長さが等しい。","cm");}
  },
  j3: {
    "展開": (r) => {const a=integer(r,2,8),b=integer(r,2,8);return T("(x＋"+a+")(x＋"+b+")を展開した式は？","x²＋"+(a+b)+"x＋"+(a*b),["x²＋"+(a+b+1)+"x＋"+(a*b),"x²＋"+(a+b)+"x－"+(a*b)],"分配法則でx²＋"+(a+b)+"x＋"+(a*b)+"になる。");},
    "因数分解": (r) => {const a=integer(r,2,9),b=integer(r,1,8);return T("x²＋"+(a+b)+"x＋"+(a*b)+"を因数分解すると？","(x＋"+a+")(x＋"+b+")",["(x－"+a+")(x－"+b+")","(x＋"+(a+1)+")(x＋"+(b+1)+")"],"和が"+(a+b)+"、積が"+(a*b)+"となる"+a+"と"+b+"を使う。");},
    "二次方程式": (r) => {const a=integer(r,1,7),b=a+integer(r,1,5);return N("x²－"+(a+b)+"x＋"+(a*b)+"＝0。小さい方の解は？",a,"(x－"+a+")(x－"+b+")＝0なので"+a+"と"+b+"。");},
    "平方根": (r) => {const a=integer(r,2,13);return N("√"+(a*a)+" は？",a,"0以上の平方根を表すため"+a+"。");},
    "関数 y=ax²": (r) => {const a=integer(r,1,5),x=integer(r,2,8);return N("y="+a+"x²でx="+x+"のときyは？",a*x*x,a+"×"+x+"²＝"+(a*x*x)+"。");},
    "三平方の定理": (r) => {const a=integer(r,1,12);return N("直角をはさむ2辺が"+(3*a)+"cmと"+(4*a)+"cm。斜辺の長さは？",5*a,"3:4:5の辺の比を使うと"+(5*a)+"cm。","cm");},
    "相似な図形": (r) => {const a=integer(r,2,7),b=integer(r,2,9);return N("相似比が1:"+a+"のとき、小さい図形の辺"+b+"cmに対応する大きい辺は？",a*b,b+"×"+a+"＝"+(a*b)+"cm。","cm");}
  }
};
const items = [];
for (const grade of GRADES) {
  const subject = grade.startsWith("e") ? "算数" : "数学";
  let ti = 0;
  for (const [topic, generator] of Object.entries(generators[grade])) {
    const seenPrompts = new Set();
    for (let i = 0; i < 8; i++) {
      let random, q, attempt = 0;
      do {
        random = rngFor(GRADES.indexOf(grade)*10000+ti*997+i*23+7+attempt*313);
        q = generator(random);
        attempt++;
      } while (seenPrompts.has(q.prompt+"|"+q.correct+"|"+q.wrong.slice().sort().join(",")) && attempt < 160);
      if (seenPrompts.has(q.prompt+"|"+q.correct+"|"+q.wrong.slice().sort().join(","))) throw new Error("too few distinct math questions: " + grade + "/" + topic);
      seenPrompts.add(q.prompt+"|"+q.correct+"|"+q.wrong.slice().sort().join(","));
      const choices = [q.correct,...q.wrong];
      if (new Set(choices).size !== 3) throw new Error("duplicate math options: "+grade+" "+topic+" "+i);
      for (let k = 2; k > 0; k--) {
        const j = integer(random,0,k);
        [choices[j],choices[k]] = [choices[k],choices[j]];
      }
      const answer = choices.indexOf(q.correct);
      items.push(Object.freeze({
        id: "math-"+grade+"-"+ti+"-"+i,
        grade,subject,topic,prompt:q.prompt,type:"choice",choices,answer,
        explanation:q.explanation,source:source(grade),reviewed:"algorithm-tested",
        ...(q.numericAnswer !== undefined ? {expectedNumericAnswer:q.numericAnswer}: {})
      }));
    }
    ti++;
  }
}
export const MATH_QUESTIONS = Object.freeze(items);
export const MATH_TOPICS_PER_GRADE = Object.freeze(Object.fromEntries(
  GRADES.map((grade) => [grade,Object.keys(generators[grade]).length])
));
