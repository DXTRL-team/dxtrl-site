import {Mail,Download,Phone,Plus} from 'lucide-react';
import {Header,Guide,Examples} from "./interactive";
import {Impact} from "./impact";
import {processMap,services,plans} from "./portfolio";
import {contact} from "./contact";

const questions=[
 ["ChatGPTを使ったことがない社員でも参加できますか？","はい。日報や検査記録など、担当者が普段から扱っている書類を使います。まずは架空のデータで依頼の仕方と回答の確かめ方を覚え、慣れたら社内で利用を認めたデータで試します。"],
 ["契約中のSaaSは、すべて内製に切り替えられますか？","業務ごとに判断します。例えば画像検査や電話対応では、既設機器や専門サービスを残し、作業記録との照合や例外通知を社内で開発する方法もあります。品質、障害対応、契約の更新日、引き継ぎ先まで確認して、切り替える範囲を決めます。"],
 ["顧客情報や図面など、機密情報はどのように扱いますか？","最初に社内規程と契約プラン、データの取り扱い設定を確認し、入力できる情報の範囲を決めます。許可がない情報は入力せず、架空のデータや、社内で承認を受けた加工済みの資料を使います。"],
 ["工場の設備を使うフィジカルAIも相談できますか？","はい。カメラの画像やセンサーの記録を使えるか、どの工程なら効果を見込めるかを検討します。設備の購入や制御システムの導入を決める前に、小規模な実証の内容と判断基準を整理します。"],
 ["費用と支援期間はどのくらいですか？","対象業務の数、参加人数、開発や現場での支援の範囲によって変わります。初回のご相談で優先する業務を伺い、期間と費用を個別にお見積もりします。ChatGPTの利用料や機器費用が発生する場合は、支援費と分けてご案内します。"]
];
const steps=[
 ["業務の条件を決める","現場担当者が「翌日の作業予定に対し、必要な準備が完了していない案件」を定義します。取消、番号の重複、記録漏れも洗い出します。"],
 ["AIと試作し、照合する","社員が条件と架空の作業予定表をChatGPTに渡し、照合用のプログラムを試作します。従来の手順と比べ、例外の見落としや誤った通知を調べます。"],
 ["現場で直せるようにする","現場でルールが変わったら、社内で条件を直して再検証します。担当者が異動しても使えるよう、テスト用のデータと復旧手順も引き継ぎます。"]
];

function Inventory(){
 const yen=(n:number)=>n.toLocaleString("ja-JP")+"円";
 const man=(n:number)=>(n/10000).toLocaleString("ja-JP")+"万円";
 return <section className="inventory section tinted" id="inventory" aria-labelledby="inventory-title">
  <div className="wrap">
   <p className="category">現場オペレーションのDX</p>
   <h2 id="inventory-title">業務と契約の棚卸しから、<wbr/>内製化できる範囲を見つける。</h2>
   <p>受付、手配、作業、品質管理、報告、引き継ぎ。業種は違っても、現場に共通する仕事があります。既存のDX投資を業務別に並べ、契約費と内製できる機能を整理します。</p>
   <table className="process-map">
    <thead><tr><th scope="col">業務</th><th scope="col">デジタル化した業務の例</th><th scope="col">費用が決まる単位</th><th scope="col">内製を検討できる機能</th></tr></thead>
    <tbody>{processMap.map(([name,dx,cost,ax])=><tr key={name}><th scope="row">{name}</th><td data-label="DXの例">{dx}</td><td data-label="課金単位">{cost}</td><td data-label="内製候補">{ax}</td></tr>)}</tbody>
   </table>
   <p className="inventory-note">例えば電子契約の署名機能は引き続き利用し、契約前に書類の不足を見つける仕組みだけを社内で開発できます。契約料が変わらない場合は、削減額に含めません。</p>

   <h3>4業務の支払いを、年額に直してみる</h3>
   <p>ここでは受付・業務管理、帳票・照合検査、自動転記、実績集計の4つをまとめて見直す架空の契約例を取り上げます。自動転記は5拠点に1本、集計用の有料IDは1拠点に10個と仮定しています。</p>
   <table className="charges">
    <thead><tr><th scope="col">契約</th><th scope="col">月額単価</th><th scope="col">10拠点<wbr/>の年額</th><th scope="col">30拠点<wbr/>の年額</th></tr></thead>
    <tbody>{services.map((s,i)=><tr key={s.key}>
      <th scope="row">{s.name}</th>
      <td>{yen(s.price)}<wbr/>／{s.unit}</td>
      {[1,3].map(k=><td key={k}>{man(plans[k].model.rows[i].now*12)}</td>)}
    </tr>)}</tbody>
    <tfoot><tr><th scope="row" colSpan={2}>4業務の年間契約額</th><td>{man(plans[1].model.old*12)}</td><td>{man(plans[3].model.old*12)}</td></tr></tfoot>
   </table>
   <p className="inventory-note">合計額のすべてが削減できるわけではありません。現在の請求額から、契約を縮小しても残る料金を除き、内製後の運用・保守と初期投資を織り込みます。</p>
  </div>
 </section>
}
function Contact({children}:{children:React.ReactNode}){
 return <a className="btn primary" rel="noopener" target="_blank" href={contact}><Mail aria-hidden="true"/>{children}</a>
}
function GuideLink(){return <a className="btn secondary" href="#guide"><Download aria-hidden="true"/>無料資料を入手する</a>}

export default function Page(){
return <>
 <div id="top" />
 <Header/>
 <main>
 <section className="hero" aria-label="ChatGPT導入支援サービス">
  <div className="hero-photo"><img src="/assets/genba-ax/production.webp" width="1774" height="887" fetchPriority="high" alt=""/></div>
  <div className="hero-layout shell">
   <div className="hero-copy">
    <p className="audience">製造・物流・サービスなど、現場を持つ企業様へ</p>
    <h1>日々の業務を、<br/><strong>ChatGPTで内製化。</strong></h1>
    <p className="intro">日報・点検記録の照合、定型操作、実績集計。今ある設備やシステムを生かし、現場の社員が自ら改善できる仕組みを、DXTRLが開発から運用まで支援します。</p>
    <div className="hero-proof" aria-label="DXTRLの支援実績"><span>支援実績</span><p><b>70拠点規模の大手自動車販売会社</b><br/>販売・整備・管理部門で、マスキング・RPA・ダッシュボードの試作・検証を支援。</p><small>企業の規模を記載。全拠点への導入・削減実績を示すものではありません。</small><a href="#story">導入事例を詳しく見る</a></div>
    <div className="hero-actions"><Contact>業務を相談する</Contact><GuideLink/></div>
   </div>
   <Guide/>
  </div>
 </section>

 <section id="story" className="section wrap story">
   <div className="feature-grid">
    <div>
     <p className="category">支援事例　大手自動車販売会社（70拠点規模）</p>
     <h2>大手自動車販売会社での<wbr/>現場主導の業務改善。</h2>
     <p>出発点は、データから顧客情報を探して伏せるツールでした。DXTRLが作り方を実演すると、販売や整備、管理などの部門で、社員が自分たちの職場で改善したい仕事を選びました。</p>
     <p>販売・整備・管理などの部門で、マスキング、定型操作の自動化（RPA）、実績を可視化するダッシュボードなどの試作・検証が進んでいます。業種が変わっても、現場が課題を選び、自分たちで改善を続けるという考え方は共通です。</p>
     <p>※支援・検証の取り組み事例。記載の拠点数は企業規模です。全拠点への導入、全社の削減額や本番展開の確定値を示すものではありません。</p>
     <details className="behind"><summary>現場に定着させるために工夫したこと<Plus aria-hidden="true"/></summary><p>経営陣が各部門の担当者を決め、業務の手順をよく知る社員にテーマ選びを任せました。試した結果、手作業のほうが速かった工程は元の方法を残し、効果の出た手順をチームで共有しました。</p></details>
    </div>
    <img src="/assets/genba-ax/dealer.webp" alt="自動車販売会社のショールームのイメージ" width="620" height="411" loading="lazy"/>
   </div>
   <div className="mid-cta"><h3>どの業務から始めるか、<wbr/>お悩みの方へ</h3>
     <div className="buttons"><Contact>導入を相談する</Contact><GuideLink/></div>
   </div>
 </section>

 <section className="ax-scope" aria-label="支援対象">
  <div className="wrap"><p>業界ではなく、現場の仕事から考える。</p><div className="scope-grid">
   {[
     ["製造・品質","検査記録、作業標準、生産集計","production"],
     ["物流・設備保全","手配、点検、例外管理","physical"],
     ["サービス・受付","問い合わせ、案件管理、FAQ","service"],
     ["研究開発・技術","試験データ、部品表、技術文書","lab"]
   ].map(([label,desc,img])=><article key={label}><img src={"/assets/genba-ax/"+img+".webp"} alt="" loading="lazy"/><div><h3>{label}</h3><p>{desc}</p></div></article>)}
  </div></div>
 </section>
 <section id="service" className="wrap section intro-section">
  <div className="feature-grid">
   <div>
    <p className="category">DXTRLが考えるDXとAXの違い</p>
    <h2>変わるのは、<br/>内製化の実現性です。</h2>
    <p>紙の日報をシステムに記録する。作業予定をデジタルで共有する。DXによって、現場の多くの業務が見えるようになりました。</p>
    <p>その次に現場から「明日の作業で準備が揃っていない案件だけ知りたい」と要望が出たとき、誰が仕組みを変えられるでしょうか。</p>
    <p>AIを使って業務を変えるAXでは、現場の社員が条件を言葉で伝えると、AIがプログラムやテストの原案をつくります。社員が自ら試し、修正まで担えれば、これまで外注費や開発の順番待ちで見送ってきた改善にも、社内で取り組めるようになります。</p>
   </div>
   <img src="/assets/genba-ax/engineers.webp" alt="工場で部品と照らし合わせながら画面を確認する担当者のイメージ" width="1248" height="621" loading="lazy"/>
  </div>
  <div className="steps">
   {steps.map(([title,desc],i)=><article key={title}><h3><span>{i+1}</span>{title}</h3><p>{desc}</p></article>)}
  </div>
  <div className="literacy">
   <h3>DXTRLが開発と<wbr/>引き継ぎを支援します。</h3>
   <p>自社で担う部分と、専門会社に任せる部分を整理し、社内の担当者と一緒に開発・検証します。顧客情報の扱いを定めるAIセキュリティガイドラインも合わせて策定します。</p>
  </div>
 </section>

 <section className="ax-loop section wrap">
  <p className="category">実務を通じて身につける</p><h2>現場から全社へ、改善が続く仕組み。</h2>
  <div className="loop-track">{[["01","テーマ発見","現場の作業を棚卸し"],["02","試作・検証","AIで業務ツールを開発"],["03","引継ぎ・改善","担当者が自分で修正"],["04","横展開","共通基盤・ルールを整備"]].map(([n,t,d])=><article key={n}><small>{n}</small><h3>{t}</h3><p>{d}</p></article>)}</div>
  <p>経営陣・情報システム部門と現場が一緒に対象を選び、効果・品質・保守の責任を決めます。DXTRLはAI研修だけで終わらず、実際の開発と運用に伴走します。</p>
 </section>
 <Inventory/>
 <Impact/>
 <section id="examples" className="section tinted">
  <div className="wrap">
   <div className="section-title"><h2>業種別に見る、<wbr/>ChatGPTの活用例</h2>
    <p>業種を選び、依頼文と架空のデータをコピーして<wbr/>ChatGPTでお試しください。</p></div>
   <Examples/>
  </div>
 </section>
 <section id="platform" className="wrap section">
  <p className="category">ChatGPTを選ぶ理由</p><h2>日々の相談から業務の実装まで、<wbr/>一つの入口で。</h2>
  <p>多くの人が使い慣れた対話形式から始め、資料・データの整理、コードの作成、業務支援へ広げる。部署ごとに別のAIツールを増やす前に、共通基盤の活用余地を整理します。</p>
  <div className="platform-points">
   <article><h3>コストと使いやすさ</h3><p>既存の利用経験を研修に生かし、必要な社員に必要な利用枠を選択。個別SaaS・外注費と契約単位で比べます。</p></article>
   <article><h3>Codexによる内製開発</h3><p>現場の要望を条件・コード・テストに変え、IT部門のレビューを経て社内ツールとして改善します。</p></article>
   <article><h3>dot・Skydiveで実務へ</h3><p>dotで許可済みの情報検索・継続タスク・相談を支援。Skydiveでは許可した画面を見ながら操作方法を案内・補助します。</p></article>
  </div>
  <p className="platform-note">機能・利用上限は契約プラン、端末、組織の管理設定、提供状況で異なります。画面共有・連携機能はデータ取扱いを事前に承認した環境に限ります。API・追加利用料、保守費は別途確認します。</p>
 </section>
 <section className="deep-ax" id="management"><div className="wrap">
  <p className="category">現場AX 完全ガイド</p><h2>効率化の先に、経営の変革を。</h2>
  <p>業務の内製化そのものではなく、品質・生産性・顧客価値と意思決定の改善を目的にします。安全性と収益性を両立する方法をガイドで詳しく解説します。</p>
  <div className="deep-grid">
   {[
    ["01","セキュリティ・ガバナンス","データ分類、契約・権限・ログ、承認と停止・復旧のルール。"],
    ["02","内製と外部サービスの比較","SaaSの機能・保守・変更速度・3年TCOから最適な組み合わせを選ぶ。"],
    ["03","マスキングRPA","社内処理で機微情報を除去し、検証・承認を経たデータだけをAIに渡す。"],
    ["04","創出した時間の使い方","品質、顧客対応、教育、次の改善へ時間を再配分し成果を測る。"],
    ["05","ハードウェアと現場の連携","機器・センサー・既存制御との接続。監視と安全制御を分離する。"],
    ["06","経営・意思決定のAX","現場データを共通指標にし、例外の発見と意思決定・実行・振り返りを循環させる。"]
   ].map(([n,t,d])=><article key={n}><small>{n}</small><h3>{t}</h3><p>{d}</p></article>)}
  </div><GuideLink/>
 </div></section>
 <section id="physical" className="physical">
  <img src="/assets/genba-ax/physical.webp" alt="歯車の表面を撮影する検査カメラのイメージ" width="1248" height="621" loading="lazy"/>
  <div className="wrap"><div>
   <p className="category">フィジカルAIの導入検討</p>
   <h2>外観検査や設備保全に、<br/>AIを使えるか。</h2>
   <p>部品の傷をカメラで見つける。モーターの振動から異常の兆候を捉える。センサーやロボットを使った現場の自動化についてもご相談いただけます。</p>
   <p>まず、手元の画像や保全記録を確認します。見逃しや誤検知をどう測るか、人がどこで判断するかを決め、設備投資の前に小規模な実証計画をまとめます。</p>
   <Contact>フィジカルAIについて相談する</Contact>
  </div></div>
 </section>


 <section className="team tinted">
  <div className="wrap">
   <div className="portrait"><img src="/assets/genba-ax/sakuma.png" width="514" height="490" alt="株式会社DXTRL代表取締役 佐久間俊輔" loading="lazy"/></div>
   <div className="bio">
    <p className="category">支援チーム</p>
    <h2>現場の業務とAI実装を知る<wbr/>メンバーが直接担当します。</h2>
    <p>代表の佐久間は、製造業向けの設備リースや、デジタル技術を使った資産管理サービスの提供に携わり、大企業のAI導入も支援してきました。</p>
    <p>現場の業務改善とAI実装に取り組んできたメンバーが、佐久間とともに、現場での検証から運用の引き継ぎまで担当します。</p>
    <p className="signature">株式会社DXTRL　代表取締役 <strong>佐久間 俊輔</strong></p>
   </div>
  </div>
 </section>

 <section className="wrap section faq" id="faq">
   <div><h2>よくあるご質問</h2></div>
   <div>{questions.map(([q,a])=><details key={q}><summary>{q}<Plus aria-hidden="true"/></summary><p>{a}</p></details>)}</div>
 </section>
 <section id="contact" className="end">
  <div className="wrap">
   <h2>現場の改善余地を、<wbr/>一緒に見つけます。</h2>
   <p>日々の作業、見直したい契約、拠点数をお聞かせください。<br/>業務負担と支払額の両面から、優先テーマと投資回収を一緒に整理します。</p>
   <div className="buttons"><Contact>導入を相談する</Contact><GuideLink/></div>
   <div className="call">お電話でのご相談<a href="tel:0342188642"><Phone aria-hidden="true"/>03-4218-8642</a></div>
  </div>
 </section>
 </main>
 <footer><div className="shell">
  <div className="bottom-links"><a href="#top"><img src="/assets/genba-ax/dxtrl-official.png" alt="DXTRL トップへ" width="360" height="168"/></a>
  <a href="/about/" target="_blank" rel="noopener">会社概要</a><a href={contact} target="_blank" rel="noopener">お問い合わせ</a></div>
  <div className="disclosure"><p>本サービスは株式会社DXTRLが独自に提供しています。代表の写真を除き、掲載画像はAIで制作したイメージです。</p><small>© DXTRL Inc.</small></div>
 </div></footer>
</>
}
