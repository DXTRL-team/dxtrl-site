# 現場AX LP

元サイト https://dxtrl-genba.workspace-998732.chatgpt.site の公開済み version 11（source commit 1883dd2686eea25133e43d9f07735a1a13cb5501）を移植しています。未公開の version 12 は対象外です。本文・計算ロジック・画像・PDFを維持しています。PDFの SHA256: 8d4a504891bace3a0ac72ab79166d8b833b263d74ee612a54b9e8eb59f481f5d。

公開先は /genba-ax/、PDF は /genba-ax/dxtrl-chatgpt-guide.pdf。公式サイトとの内部リンク、アセットパス、資料申込の受付だけを移植先に合わせました。資料フォームは個人情報の取り扱いへの同意を必須にし、公式サイトの既存 /api/contact に source=genba-guide として会社名・氏名・メールアドレスを送ります。CloudflareのD1データや資格情報は移植しません。既存の公式サイトの受信先とreCAPTCHA設定を利用し、受理したときのみPDFリンクを開きます。既存の問い合わせには変更しません。費用試算入力はブラウザ内だけで使用します。

## 更新手順

このディレクトリの TSX/CSS を編集後、同じディレクトリで `npm ci` と `npm run build` を実行し、生成された src/pages/genba-ax.html、src/assets/genba-ax/site.js、style.css と編集ソースをコミットします。ルートの標準サイトビルドはPythonだけで動くため、Vercel側にReactやNodeビルドの追加は不要です。

確認: リポジトリルートで `python3 scripts/build_site.py && python3 scripts/validate_site.py && node --check dist/assets/genba-ax/site.js && node --check api/contact.js`。
