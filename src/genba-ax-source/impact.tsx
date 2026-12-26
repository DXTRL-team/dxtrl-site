"use client";

import {useState} from "react";
import {Plus,RotateCcw} from "lucide-react";
import {calculate,scenario,presets,services,plans,integer,resize,type Portfolio,type Entry} from "./portfolio";
import {Effect} from "./effect";

const fmt=(v:number)=>Math.abs(v).toLocaleString("ja-JP");
const yen=(v:number)=>fmt(v)+"円";
const compact=(v:number)=>{
  const a=Math.abs(v);
  if (a<10000) return yen(a);
  const man=Math.round(a/10000);
  const oku=Math.floor(man/10000);
  return (oku?fmt(oku)+"億":"")+(man%10000?fmt(man%10000)+"万":"")+"円";
};
const sign=(v:number)=>v>0?"削減":v<0?"増加":"増減なし";
function amount(v:number) {
  if(!v)return "増減なし";
  return compact(v)+sign(v);
}
type Fixed=Exclude<keyof Portfolio,"rows">;
type RowField=Exclude<keyof Entry,"on">;

function Edit({name,value,unit,limit,onChange,disabled=false}:{name:string;value:string;unit:string;limit:number;onChange:(v:string)=>void;disabled?:boolean}){
 const [isEditing,focus]=useState(false);
 const parsed=integer(value,limit);
 const display=!isEditing && Number.isFinite(parsed) ? parsed.toLocaleString("ja-JP") : value;
 return <span className="edit-val"><input type="text" aria-label={name+"（"+unit+"）"} inputMode="numeric" autoComplete="off" maxLength={14}
  value={display} disabled={disabled} aria-invalid={!disabled && isNaN(parsed)}
  onFocus={e=>{focus(true);e.currentTarget.select()}} onChange={e=>onChange(e.currentTarget.value)}
  onBlur={()=>{focus(false);if(Number.isFinite(parsed))onChange(String(parsed))}}/>
  <span>{unit}</span></span>;
}

export function Impact(){
 const [pick,setPick]=useState(0);
 const [size,setSize]=useState(String(presets[0].sites));
 const count=integer(size,99999);
 const [data,set]=useState<Portfolio>(()=>scenario());
 const result=calculate(data);
 const base=scenario(pick);
 const normalized=(_:string,v:unknown)=>typeof v==="string"?v.normalize("NFKC").trim().replaceAll(",",""):v;
 const modified=JSON.stringify(data,normalized)!==JSON.stringify(base);
 function reset(i:number){setPick(i);set(scenario(i));setSize(String(presets[i].sites))}
 function row(i:number,props:Partial<Entry>){
  set(d=>({...d,rows:d.rows.map((x,n)=>n===i?{...x,...props}:x)}));
 }
 function input(i:number,k:RowField,label:string,unit:string){
  const item=data.rows[i];
  return <Edit name={services[i].name+" "+label} unit={unit} value={item[k]} limit={k==="qty"?999999:9999999} disabled={!item.on} onChange={v=>row(i,{[k]:v})}/>;
 }
 function fix(k:Fixed,label:string,unit:string,limit:number){
  return <label>{label}<Edit name={label} unit={unit} limit={limit} value={data[k]} onChange={v=>set(d=>({...d,[k]:v}))}/></label>
 }
 const error=!result?"赤枠の入力欄を確認してください。数量は6桁、月額単価は7桁、本部費は9桁、初期費用は10桁までの整数です。並行期間は0〜36か月、割引は0〜100%です。":
  !result.selected?"比較するサービスを選び、対象数に1以上を入れてください。":"";
 const a=result?.selected?result:null;
 const plan=presets[pick];
 const other=plans[plan.full?pick-1:pick+1].model;
 const capital=a?a.annual*3-a.extra:0;
 const max=a?Math.max(1,a.old,a.after):1;
 return <section className="wrap section impact" id="effect" aria-labelledby="portfolio-title">
  <div className="impact-intro">
   <p className="category">内製化の費用シミュレーション</p>
   <h2 id="portfolio-title">どこまで内製すると、<wbr/>投資を回収できるか。</h2>
   <p>転記と集計の2業務から始める場合と、受付・業務管理、帳票・照合検査を含む4業務に広げる場合を比べます。<br/>開発費や保守の負担も変わるため、内製する範囲は拠点数と投資回収の目標に合わせて選びます。</p>
  </div>
  <div className="portfolio-tools">
   <div className="switch-sites" role="group" aria-label="拠点数の例">
    {[10,30].map((n,i)=><button key={n} type="button" aria-pressed={plan.sites===n} onClick={()=>reset(i*2+Number(plan.full))}>{n}拠点</button>)}
   </div>
   <div className="switch-sites scope-choice" role="group" aria-label="内製する範囲の例">
     <button type="button" aria-pressed={!plan.full} onClick={()=>reset(pick-(pick%2))}>転記・集計の2業務</button>
     <button type="button" aria-pressed={plan.full} onClick={()=>reset(pick-(pick%2)+1)}>受付・照合検査も含む4業務</button>
   </div>
   <button type="button" className="reset-model" onClick={()=>reset(pick)}><RotateCcw size={16} aria-hidden="true"/>例に戻す</button>
  </div>
  <div className="impact-totals" aria-live="polite" aria-atomic="true">
   {!a?<p className="model-issue" role="alert">{error}</p>:<>
    <div className="impact-main">
     <span>{modified?"入力した条件":presets[pick].sites+"拠点の試算例"}　／　対象の{a.selected}業務のみ</span>
     <h3>移行後の年間コスト{a.annual>0?"削減額":a.annual<0?"増加額":"の差"}</h3>
     <div className={"impact-amount"+(a.annual>0?" gain":"")} title={yen(a.annual)}>
       {a.annual%10000!==0 && Math.abs(a.annual)>10000?<small>約</small>:null}
       <strong>{compact(a.annual)}</strong>
     </div>
     <p>{a.rate!==null&&a.annual!==0?<b>対象業務で {Math.abs(a.rate).toLocaleString("ja-JP",{maximumFractionDigits:1})}%{a.annual>0?"減":"増"}　</b>:null}本部の運用・保守費を含む</p>
    </div>
    <div className="impact-bars">
      <div><span>対象業務の契約費</span><b>{compact(a.old*12)}／年</b></div>
      <div className="impact-track" aria-hidden="true"><i style={{width:a.old/max*100+"%"}}/></div>
      <div><span>内製後の運用費</span><b>{compact(a.after*12)}／年</b></div>
      <div className="impact-track" aria-hidden="true"><i style={{width:a.variable/max*100+"%"}}/><i style={{width:a.overhead/max*100+"%"}}/></div>
      <p><span>業務別の費用 {compact(a.variable*12)}</span><span>本部共通 {compact(a.overhead*12)}</span></p>
    </div>
    <dl className="impact-horizon">
     <div><dt>初年度の費用差</dt><dd>{amount(a.year1)}</dd></div>
     <div><dt>3年間の累計差額</dt><dd className={a.year3>0?"gain":""}>{amount(a.year3)}</dd></div>
     <div><dt>5年間の累計差額</dt><dd>{amount(a.year5)}</dd></div>
     <div><dt>投資回収の目安</dt><dd>{a.payback===null?"回収できず":!a.payback?"追加負担なし":fmt(a.payback)+"か月"}</dd></div>
    </dl>
    <p className="impact-basis">初期費用は{compact(a.initial)}、旧契約と重なる{a.months}か月分の支払いは{compact(a.extra)}です。各期間の累計に両方を含めています。{a.months>12?"初年度には並行期間のうち最初の12か月分を計上しています。":""}</p>
    {!modified&&<div className="alternative">
     <strong>同じ{plan.sites}拠点で{plan.full?"2":"4"}業務を内製した場合</strong>
     <span>3年間で{amount(other.year3)}、5年間で{amount(other.year5)}。</span>
     <p>{plan.full?"既存ツールとの連携や帳票・検査の調整にかかる開発・保守費を抑えられます。":"受付・照合検査の契約も見直せますが、基幹システムとの連携や障害対応の費用が増えます。"}</p>
    </div>}
   </>}
  </div>
  <p className="impact-disclosure">試算の金額はすべて仮定です。実績や見積額を示すものではありません。金額は原則として万円単位に丸め、作業時間の短縮や増収は含めていません。対象外の契約はそのまま継続し、差額の計算から除きます。</p>
  <div className="impact-edit">
   <h3>自社の契約に置き換える</h3>
   <p>請求書をもとに、解約で支払いが減る拠点・ライセンス・IDの数と単価を入力してください。上の試算例を切り替えると、入力内容もその例の数値に戻ります。</p>
   <div className="resize-contracts">
    <div>
     <label>自社の拠点数<Edit name="自社の拠点数" unit="拠点" value={size} limit={99999} onChange={setSize}/></label>
     <button type="button" onClick={()=>set(d=>resize(d,count))} disabled={!(count>0)}>対象数を一括変更</button>
    </div>
    <p>{!(count>0)?"拠点数は1〜99,999の整数で入力してください。":"受付・照合検査は全拠点、RPAは5拠点ごとに1本、ダッシュボードは1拠点あたり10 IDで計算します。単価・本部費・初期費用は別途調整してください。"}</p>
   </div>
   <div className="impact-row impact-head" aria-hidden="true">
    <span>内製する業務</span><span>対象数</span><span>現行月額／単位</span><span>内製月額／単位</span><span>年間の差額</span>
   </div>
   {services.map((s,i)=>{
     const enabled=data.rows[i].on;const net=result?.rows[i].gross;
     return <div key={s.key} className={"impact-row"+(!enabled?" excluded":"")}>
       <label className="impact-name"><input type="checkbox" checked={enabled} onChange={e=>row(i,{on:e.target.checked})}/>{s.name}</label>
       <label><span>対象数</span>{input(i,"qty","対象数",s.unit)}</label>
       <label><span>現行月額／単位</span>{input(i,"price","現行月額","円")}</label>
       <label><span>内製月額／単位</span>{input(i,"run","内製月額","円")}</label>
       <strong aria-label={s.name+" 年間差額"} title={net!=null?yen(net):undefined}>{!enabled?"対象外":net==null?"—":amount(net)}</strong>
      </div>;
   })}
   <div className="impact-shared">
     {fix("central","本部の運用・保守費","円/月",999999999)}
     {fix("initial","初期開発・移行費","円",9999999999)}
     {fix("overlap","旧契約との並行期間","か月",36)}
     {fix("discount","現行単価からの割引","%",100)}
   </div>
   <p className="impact-disclosure">各行の差額は本部費を引く前の金額です。対象を外しても本部費と初期費用は変わりません。実際の請求単価を使う場合は割引を0%にします。入力内容は送信しません。</p>
   <div className="impact-recap" aria-live="polite">
     {a?<><span>移行後の年間コスト　<b>{amount(a.annual)}</b></span><span>3年間で　<b>{amount(a.year3)}</b></span></>:<span role="alert">{error}</span>}
   </div>
   {a&&<p className="limit">{capital>0?<>この条件で3年以内に回収できる初期費用の上限は<b>{yen(capital)}</b>です。</>:capital===0?"この条件で3年間の費用が現状以下になるのは、初期費用が0円の場合だけです。":"この条件では、初期費用が0円でも3年以内に回収できません。"}</p>}
  </div>
  <details className="impact-detail">
   <summary>内製する機能と、引き続き費用がかかるもの<Plus aria-hidden="true"/></summary>
   <p>ChatGPTを開発に使い、案件・作業・実績データやアクセス権限を各機能で共用する想定です。既存サービスとの機能やサポートの差は、契約を切り替える前に確かめます。</p>
   {services.map(s=><div className="impact-function" key={s.key}><b>{s.name}</b><span>{s.scope}</span><span>継続費用　{s.remain}</span></div>)}
   <p>既存の機器や基幹システムは必要に応じて再利用します。買い替えや解約の違約金が必要なら初期費用に、追加の利用料や保守人件費は月額に加えてください。</p>
  </details>
  <details className="impact-detail">
   <summary>試算条件と計算方法<Plus aria-hidden="true"/></summary>
   <p>既存の設備を活用し、必要な機能をChatGPTで開発する想定です。現行単価と内製後の費用は比較用の仮定です。実際の費用は既存契約や開発範囲、必要な保守体制によって変わります。</p>
   <p>試算例では、初期費用は開発・検証・移行・研修を含めて1人日10万円、本部の月額費用は保守1時間5,000円と共通のAI・サーバー利用料で計算しています。</p>
   <ul>{plans.map(p=><li key={p.sites+String(p.full)}><b>{p.sites}拠点・{p.full?4:2}業務</b>　初期費用は{p.days}人日で{compact(p.model.initial)}。本部費は月{p.hours}時間の保守と共通利用料{compact(p.cloud)}で月{compact(p.model.overhead)}。</li>)}</ul>
   <p>自動転記は5拠点ごとに実行用1本、集計は各拠点10個の有料IDを仮定。旧契約と並行して使う期間は3か月です。試算期間中の数量、単価、運用費は一定とし、大規模な再開発費は含めません。</p>
   <p>年間差額 ＝（現行の月額合計 − 内製後の各サービス月額合計 − 本部月額）× 12。期間累計は年間差額に年数を掛け、初期費用と期間内に重複する旧契約費を差し引きます。移行開始月から内製費が全額発生します。回収月は累計差額がゼロ以上になる最初の月です。3年で回収できる初期費用の上限は、年間差額の3年分から重複する旧契約費を引いた額です。</p>
   {a&&<p>円単位での試算　現行年額 {yen(a.old*12)}、移行後年額 {yen(a.after*12)}、年間で{yen(a.annual)}{a.annual===0?"の差":sign(a.annual)}。3年間で{yen(a.year3)}{a.year3===0?"の差":sign(a.year3)}。</p>}
  </details>
  <details className="impact-detail individual">
   <summary>個別業務の試算も見る（月報・検査日報・部品表）<Plus aria-hidden="true"/></summary>
   <p>こちらは作業時間を人件費に換算する別の試算です。上の全社試算に加算していません。</p>
   <Effect/>
  </details>
 </section>
}

