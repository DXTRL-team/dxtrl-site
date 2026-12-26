"use client";

import {useState} from "react";
import {ChevronDown, Plus, RotateCcw} from "lucide-react";
import {cases, fields, amounts, estimate, type Field, type Values} from "./estimate";

const number = new Intl.NumberFormat("ja-JP", {maximumFractionDigits:1});
const show = (n:number) => number.format(Math.abs(n));
const yen = (n:number) => show(n) + "円";
const change = (n:number) => n > 0 ? "削減" : n < 0 ? "増加" : "変化なし";
const diff = (n:number,unit:string) => n===0 ? "変化なし" : show(n) + unit + (n>0?"減":"増");

function Bar({name,total,fee,labor,hours,range}:{
  name:string,total:number,fee:number,labor:number,hours:number,range:number
}){
  return <div className="cost-item">
    <div className="cost-name"><b>{name}</b><strong>{yen(total)}</strong></div>
    <div className="cost-track" aria-hidden="true">
      <span style={{width:fee / range * 100+"%"}}/>
      <span style={{width:labor / range * 100+"%"}}/>
    </div>
    <div className="cost-key">
      <span>外注費・利用料 {yen(fee)}</span><span>人件費 {yen(labor)}（{show(hours)}時間）</span>
    </div>
  </div>
}

export function Effect(){
  const [index,setIndex]=useState(0);
  const [inputs,setInputs]=useState<Values[]>(()=>cases.map((_,i)=>amounts(i)));
  const current=inputs[index];
  const original=amounts(index);
  const edited=fields.some(k=>current[k]!==original[k]);
  const validResult=estimate(current);
  const result=validResult ?? estimate(original)!;
  const scale=Math.max(result.before,result.after,1);
  function setValues(next:Values){setInputs(prev=>prev.map((old,i)=>i===index?next:old))}
  function field(key:Field,label:string,unit:string){
    const time=unit==="時間";
    return <label className="cost-input">
      <input aria-label={label+"（"+unit+"）"} autoComplete="off" inputMode={time?"decimal":"numeric"} maxLength={12}
       value={current[key]} onChange={e=>setValues({...current,[key]:e.target.value})}/><span>{unit}</span>
    </label>;
  }
  return <section className="effect wrap section" id="individual-effect" aria-labelledby="effect-heading">
    <div className="effect-head">
      <h2 id="effect-heading">業務ごとの費用比較</h2>
      <label>試算する業務<span className="case-choice">
       <select aria-label="試算する業務" value={index} onChange={e=>setIndex(Number(e.target.value))}>
         {cases.map((c,i)=><option key={c.name} value={i}>{c.name}</option>)}
       </select><ChevronDown size={20} aria-hidden="true"/>
      </span></label>
    </div>
    <p className="scenario">{edited ? "入力した条件で再計算しています。金額や作業時間はこの画面だけで使用します。" : cases[index].description}</p>
    <div className="cost-body">
      <div className="estimate-box" aria-live="polite" aria-atomic="true">
       <div className={validResult ? undefined : "pending-estimate"} aria-hidden={!validResult}>
        <div className="cost-layout">
          <div className="cost-bars">
            <h3>ひと月の業務コスト</h3>
            <Bar name="導入前" total={result.before} fee={result.beforeFee} labor={result.beforeLabor} hours={result.beforeTime} range={scale}/>
            <Bar name="導入後" total={result.after} fee={result.afterFee} labor={result.afterLabor} hours={result.afterTime} range={scale}/>
          </div>
          <div className="cost-output">
            <h3 className={result.monthly>0?"saving":""}>月額{result.monthly!==0 && <strong>{show(result.monthly)}</strong>}{result.monthly!==0?"円":""}{change(result.monthly)}</h3>
            <p><span>外部への支払いは{diff(result.payments,"円")}、</span><span>社内作業は{diff(result.hours,"時間")}。</span></p>
            <dl>
             <div><dt>年間の{result.annual<0?"増加":"削減"}額</dt><dd>{yen(result.annual)}</dd></div>
             <div><dt>初年度の{result.firstYear<0?"増加":"削減"}額<small>（初期費用込み）</small></dt><dd>{yen(result.firstYear)}</dd></div>
             <div><dt>初期費用の回収期間</dt><dd>{result.months===null?"回収できません":result.months===0?"初期費用なし":show(result.months)+"か月"}</dd></div>
            </dl>
          </div>
        </div>
        <p className="cost-terms">人件費は1時間あたり{yen(result.rate)}、初期費用は{yen(result.initial)}で試算。{result.hours>0?"短縮した時間は人件費に換算しています。実際の支出が同額減るとは限りません。":"確認や修正も作業時間に含めています。"}</p>
       </div>
       {!validResult && <p className="cost-error" role="alert">各欄に0以上の数字を入力してください。金額は8桁までの整数、時間は整数部5桁、小数第1位まで入力できます。</p>}
      </div>
      <details className="cost-settings">
        <summary>自社の費用と作業時間で試算する<Plus aria-hidden="true"/></summary>
        <div className="cost-editor">
          <table>
            <thead><tr><th scope="col">月あたり</th><th scope="col">導入前</th><th scope="col">導入後</th></tr></thead>
            <tbody>
              <tr><th scope="row">外注費・<wbr/>利用料</th><td>{field("beforeFee","導入前の外注費・利用料","円")}</td><td>{field("afterFee","導入後の外注費・利用料","円")}</td></tr>
              <tr><th scope="row">社内の<wbr/>作業時間</th><td>{field("beforeTime","導入前の社内作業","時間")}</td><td>{field("afterTime","導入後の社内作業","時間")}</td></tr>
            </tbody>
          </table>
          <div className="cost-other">
           <div>1時間あたりの人件費{field("rate","1時間あたりの人件費","円")}</div>
           <div>初期費用の合計{field("initial","初期費用の合計","円")}</div>
           <button type="button" onClick={()=>setValues(original)}><RotateCcw size={16} aria-hidden="true"/>例の数値に戻す</button>
          </div>
        </div>
        <p>入力した数字で自動的に再計算します。入力内容は送信・保存されません。</p>
      </details>
    </div>
    <p className="cost-note">※ すべて仮の条件による試算です。実際の効果や料金は業務内容によって異なります。年間の差額は同じ条件で12か月間運用した場合の金額です。</p>
   </section>;
}
