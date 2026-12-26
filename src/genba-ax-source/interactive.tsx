"use client";

import {useState,useRef,useEffect, type FormEvent} from "react";
import {Download,Mail,Copy,Check,Menu,X,FileText} from "lucide-react";
import {contact} from "./contact";
import {examples,samples} from "./data";

const menuLinks=[["DXとAX","service"],["費用の棚卸し","inventory"],["導入効果","effect"],["活用例","examples"],["導入事例","story"],["よくある質問","faq"]];
export function Header(){
 const [open,setOpen]=useState(false);
 const toggle=useRef<HTMLButtonElement>(null);
 const head=useRef<HTMLElement>(null);
 useEffect(()=>{
  function hide(e:Event){if(!head.current?.contains(e.target as Node))setOpen(false)}
  function key(e:KeyboardEvent){if(e.key==="Escape" && open){setOpen(false);toggle.current?.focus()}}
  document.addEventListener("keydown",key);
  document.addEventListener("pointerdown",hide);
  document.addEventListener("focusin",hide);
  return ()=>{document.removeEventListener("keydown",key);document.removeEventListener("pointerdown",hide);document.removeEventListener("focusin",hide)}
 },[open]);
 return <header ref={head} className="mast">
 <div className="topbar">
 <a className="brand" href="#top" onClick={()=>setOpen(false)}>
   <img src="/assets/genba-ax/dxtrl-official.png" alt="DXTRL" width="360" height="168"/><span>ChatGPT導入支援</span>
 </a>
 <nav id="main-nav" aria-label="ページ内メニュー" className={open?"open":""}>
  {menuLinks.map(([text,id])=><a key={id} href={"#"+id} onClick={()=>setOpen(false)}>{text}</a>)}
  <a className="small-only" href="#guide" onClick={()=>setOpen(false)}>無料ガイドを入手する</a>
 </nav>
 <a className="head-contact btn primary" href={contact} target="_blank" rel="noopener" onClick={()=>setOpen(false)}><Mail aria-hidden="true"/><span><i>導入を</i>相談する</span></a>
 <button aria-expanded={open} aria-controls="main-nav" aria-label={open?"メニューを閉じる":"メニューを開く"} className="menu-toggle" ref={toggle} onClick={()=>setOpen(!open)}>{open?<X/>:<Menu/>}</button>
 </div>
 </header>;
}

  function getContactToken(siteKey: string): Promise<string> {
    return new Promise((resolve, reject) => {
      const unavailable = '送信の確認ができませんでした。時間を置いて再度お試しいただくか、お電話でお問い合わせください。';
      let script;
      const fail = () => {
        clearTimeout(timer);
        script?.remove();
        reject(new Error(unavailable));
      };
      const timer = setTimeout(fail, 7000);
      function execute() {
        // api.js defines grecaptcha.ready first; execute only exists once ready() fires.
        if (typeof window.grecaptcha?.ready !== 'function') { fail(); return; }
        window.grecaptcha.ready(() => Promise.resolve()
          .then(() => window.grecaptcha.execute(siteKey, { action: 'contact' }))
          .then(token => {
            if (!token) { fail(); return; }
            clearTimeout(timer);
            resolve(token);
          }, fail));
      }
      if (window.grecaptcha?.execute) { execute(); return; }
      script = document.createElement('script');
      script.src = 'https://www.google.com/recaptcha/api.js?render=' + encodeURIComponent(siteKey);
      script.async = true;
      script.onload = execute;
      script.onerror = fail;
      document.head.appendChild(script);
    });
  }

const pdf="/genba-ax/dxtrl-chatgpt-guide.pdf";
export function Guide(){
 const [phase,setPhase]=useState<"ready"|"loading"|"success"|"invalid"|"failed">("ready");
 const privacy=useRef<HTMLDialogElement>(null);
 const anchor=useRef<HTMLAnchorElement>(null);
 const busy=useRef(false);
 async function getGuide(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    if(busy.current)return;
    const form=e.currentTarget;
    const fields=new FormData(form);
    const value=(k:string)=>String(fields.get(k)??"").trim();
    const data={source:"genba-guide",company:value("company"),name:value("name"),email:value("email"),company_url:value("website"),consent:fields.has("consent"),recaptcha_token:""};
    if(!data.consent||!data.name||!data.company||!data.email){setPhase("invalid");return;}
    busy.current=true;setPhase("loading");
    try{
     const siteKey=document.getElementById("genba-root")?.dataset.recaptchaSiteKey;
     if(siteKey)data.recaptcha_token=await getContactToken(siteKey);
     const r=await fetch("/api/contact",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data),signal:AbortSignal.timeout?.(18000)});
     if(!r.ok||!(await r.json() as {ok?:boolean}).ok){setPhase(r.status===400?"invalid":"failed");return;}
     form.reset();
     setPhase("success");
     anchor.current?.click();
    }catch{setPhase("failed")}finally{busy.current=false}
 }
 return <section className="guide" id="guide" aria-labelledby="guide-title">
  <div className="guide-title">
   <img alt="" width="346" height="490" src="/assets/genba-ax/guide.png"/>
   <div><span>無料資料　PDF・全24ページ</span><h2 id="guide-title">現場AX 完全ガイド</h2>
   <p>ChatGPTの優位性、内外製比較、<br className="guide-wide"/>セキュリティ・RPA・経営変革まで。</p></div>
  </div>
  {phase==="success" ? <div className="success" role="status">
   <Check size={44}/><h3>お申し込みありがとうございます</h3>
   <p>ダウンロードが始まらない場合は、下のボタンからPDFを開いてください。</p>
   <a className="btn primary" href={pdf} rel="noopener" target="_blank"><FileText aria-hidden="true"/>ガイドを開く</a>
   <a className="textlink" href={contact} rel="noopener" target="_blank">導入について相談する</a>
  </div>:
  <form method="post" action="/api/contact" onSubmit={getGuide}>
   <label className="field">会社名<small>必須</small><input name="company" autoComplete="organization" required placeholder="株式会社サンプル" maxLength={120}/></label>
   <label className="field">お名前<small>必須</small><input name="name" autoComplete="name" required placeholder="山田 太郎" maxLength={80}/></label>
   <label className="field">メールアドレス<small>必須</small><input name="email" type="email" required autoComplete="email" placeholder="yamada@example.co.jp" maxLength={200}/></label>
   <input type="text" hidden name="website" autoComplete="off" aria-hidden="true" tabIndex={-1}/>
   <div className="consent"><input type="checkbox" name="consent" id="consent" required aria-label="個人情報の取り扱いに同意する"/><span><button type="button" onClick={()=>privacy.current?.showModal()}>個人情報の取り扱い</button><label htmlFor="consent">に同意する</label></span></div>
   {phase==="invalid"&&<p role="alert">会社名、お名前、メールアドレスをご確認ください。</p>}
   {phase==="failed"&&<p role="alert">通信に失敗しました。時間をおいて再度お試しいただくか、<a href={contact} target="_blank" rel="noopener">お問い合わせ窓口</a>をご利用ください。</p>}
   <button className="btn primary" type="submit" disabled={phase==="loading"}><Download aria-hidden="true"/>{phase==="loading"?"準備中です…":"資料をダウンロード（無料）"}</button>
  </form>}
  <a hidden ref={anchor} href={pdf} download="DXTRL_ChatGPT内製化ガイド.pdf">資料を保存</a>
  <dialog ref={privacy} aria-labelledby="privacy-title" onClick={e=>{if(e.target===e.currentTarget)privacy.current?.close()}}>
   <div><h3 id="privacy-title">個人情報の取り扱い</h3>
   <p>株式会社DXTRLは、ご入力いただいた会社名・お名前・メールアドレスを当社のお問い合わせ受付システムで受け付け、資料の提供および本サービスに関するご連絡のために利用します。</p>
   <p>登録情報の確認・訂正・削除をご希望の場合は、<a href={contact} target="_blank" rel="noopener">DXTRLのお問い合わせ窓口</a>までご連絡ください。</p>
   <button className="btn dark" type="button" onClick={()=>privacy.current?.close()}>閉じる</button></div>
  </dialog>
 </section>
}

const sectors=[
 ["machine","製造・品質"],["logistics","物流・手配"],["service","サービス業"],["repair","設備保全"],["lab","研究開発"],["dealer","自動車販売"]
] as const;

export function Examples(){
 const [index,setIndex]=useState(0);
 const [sample,setSample]=useState(true);
 const [copied,setCopied]=useState<"idle"|"copied"|"select">("idle");
 const [key]=sectors[index];
 const [title,problem,prompt,check]=examples[key];
 const text=sample?prompt+"\n\n【以下は架空のサンプルデータです】\n"+samples[key]:prompt;
 const area=useRef<HTMLTextAreaElement>(null);
 const tabs=useRef<(HTMLButtonElement|null)[]>([]);
 const tick=useRef(0);
 useEffect(()=>{return ()=>{window.clearTimeout(tick.current)}},[]);
 useEffect(()=>{if(copied==="select"){area.current?.focus();area.current?.select()}},[copied]);
 const activate=(i:number)=>{setIndex(i);setCopied("idle");};
 async function copy(){
    try{
     await navigator.clipboard.writeText(text);
     setCopied("copied");
     window.clearTimeout(tick.current);
     tick.current=window.setTimeout(()=>setCopied("idle"),3000);
    }catch{setCopied("select");}
 }
 return <>
  <div className="tablist" role="tablist" aria-label="業種を選択">
   {sectors.map(([code,label],i)=><button key={code} role="tab" ref={el=>{tabs.current[i]=el}} type="button" id={"tab-"+code} aria-controls="example-panel" aria-selected={i===index} tabIndex={i===index?0:-1} onClick={()=>activate(i)} onKeyDown={e=>{
    const n=sectors.length;
    const k=({ArrowRight:(i+1)%n,ArrowLeft:(i+n-1)%n,Home:0,End:n-1} as Record<string,number>)[e.key];
    if(k!==undefined){e.preventDefault();activate(k);tabs.current[k]?.focus()}
   }}>{label}</button>)}
  </div>
  <div className="ex-panel" id="example-panel" role="tabpanel" tabIndex={0} aria-labelledby={"tab-"+key}>
   <div className="ex-copy">
    <h3>{title}</h3><p>{problem}</p>
    <div className="prompt"><h4>ChatGPTへの依頼文</h4><p>{prompt}</p>
     <div className="tools">
      <label><input type="checkbox" checked={sample} onChange={e=>{setSample(e.target.checked);setCopied("idle")}}/>架空のデータを含める</label>
      <button onClick={copy} type="button" className="copy" aria-live="polite">{copied==="copied"?<><Check/>コピー済み</>:<><Copy/>コピーする</>}</button>
     </div>
     {copied==="select"&&<><p>文章を選択しました。端末のコピー機能をご利用ください。</p><textarea aria-label="コピー用の文章" ref={area} value={text} readOnly rows={4}/></>}
    </div>
   </div>
   <div className="ex-visual">
    <img width="620" height="411" loading="lazy" alt="" src={"/assets/genba-ax/"+(key==="logistics"?"production":key==="repair"?"physical":key)+".webp"}/>
    <h4>担当者が確認すること</h4><p>{check}</p>
   </div>
  </div>
 </>
}
