// Illustrative monthly amounts in yen, not product quotes. Compare only cancellable fees.
export const services = [
  {key:"workflow",name:"受付・業務管理",unit:"拠点",price:30000,run:15000,
   scope:"問い合わせ・作業依頼の受付、担当割当、確認待ち管理",remain:"既存基幹システム、連絡基盤"},
  {key:"check",name:"帳票・照合検査",unit:"拠点",price:5000,run:2500,
   scope:"帳票の読み取り、入力値・実績の照合、例外通知",remain:"読み取りエンジン、機器保守、人的検査"},
  {key:"rpa",name:"定型操作（RPA）",unit:"本",price:50000,run:10000,
   scope:"承認済みシステムからの抽出・転記、失敗時の再実行",remain:"実行環境・処理記録・監視"},
  {key:"bi",name:"集計・ダッシュボード",unit:"ID",price:2000,run:300,
   scope:"拠点別の稼働・品質・進捗集計と閲覧権限",remain:"データベース・配信環境"}
] as const;
export const processMap=[
  ["受付・案件管理","依頼受付、予約、担当割当","拠点・利用者数","未対応・期限超過の抽出"],
  ["計画・手配","生産計画、作業割当、資材管理","拠点・端末・取引数","予定と手配の不一致を検出"],
  ["記録・帳票","日報、作業記録、検査報告","帳票・利用者数","文書の抽出・分類、報告草案"],
  ["品質・検査","画像検査、センサー、帳票照合","機器・処理量","異常候補と原票の照合"],
  ["保全・安全","点検予約、設備履歴、作業指示","設備・利用者数","点検漏れ、異常の傾向を提示"],
  ["教育・引継ぎ","手順書、FAQ、対応履歴","ID・更新費","承認済み手順から回答案を作成"],
  ["定型事務","システム間転記（RPA）","実行ライセンス","転記と完了件数の照合"],
  ["経営管理","拠点ごとの実績集計、BI","有料ID・改修費","現場が共通指標・画面を更新"]
] as const;
export const references=[] as const;
export const presets = [
  {sites:10,full:false,days:30,hours:16,cloud:20000},
  {sites:10,full:true,days:120,hours:40,cloud:100000},
  {sites:30,full:false,days:45,hours:36,cloud:20000},
  {sites:30,full:true,days:150,hours:60,cloud:100000}
] as const;
export const daysRate=100000, hourRate=5000;

export type Entry = {on:boolean;qty:string;price:string;run:string};
export type Portfolio = {rows:Entry[];central:string;initial:string;overlap:string;discount:string};
function quantity(key:typeof services[number]["key"],sites:number) {
  return String(key==="rpa"?Math.ceil(sites/5):key==="bi"?sites*10:sites);
}
export function resize(input:Portfolio,sites:number):Portfolio {
  return {...input,rows:input.rows.map((row,i)=>({...row,qty:quantity(services[i].key,sites)}))};
}
export function scenario(i=0):Portfolio {
  const {sites,full,days,hours,cloud}=presets[i];
  const initial=days*daysRate, central=hours*hourRate+cloud;
  return {rows:services.map(s=>({on:full||s.key==="rpa"||s.key==="bi",qty:quantity(s.key,sites),price:String(s.price),run:String(s.run)})),
    central:String(central),initial:String(initial),overlap:"3",discount:"0"};
}
export function integer(raw:string,limit:number) {
  const s=raw.normalize("NFKC").trim();
  if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(s)) return NaN;
  const x=Number(s.replaceAll(",",""));
  return x<=limit?x:NaN;
}
export function calculate(input:Portfolio) {
  const overhead=integer(input.central,999999999);
  const initial=integer(input.initial,9999999999);
  const months=integer(input.overlap,36);
  const discount=integer(input.discount,100);
  const rows=input.rows.map(row=>{
    const qty=row.on?integer(row.qty,999999):0;
    const price=row.on?integer(row.price,9999999):0;
    const run=row.on?integer(row.run,9999999):0;
    const now=Math.round(qty*price*(100-discount)/100);
    const later=qty*run;
    return {qty,now,later,gross:(now-later)*12};
  });
  const old=rows.reduce((s,q)=>s+q.now,0);
  const variable=rows.reduce((s,q)=>s+q.later,0);
  if(!Number.isFinite(old+variable+overhead+initial+months+discount)) return null;
  const selected=rows.filter(r=>r.qty>0).length;
  const after=variable+overhead;
  const saving=old-after;
  // During the overlap the old services are still charged while all new costs start at month 1.
  const net=(n:number)=>saving*n-initial-old*Math.min(months,n);
  const payback=saving>0?Math.ceil((initial+old*months)/saving):null;
  return {selected,rows,old,after,variable,overhead,initial,months,discount,
    annual:saving*12,rate:old?saving/old*100:null,year1:net(12),year2:net(24),year3:net(36),year5:net(60),payback,extra:old*months};
}
export const plans=presets.map((p,i)=>({...p,model:calculate(scenario(i))!}));

