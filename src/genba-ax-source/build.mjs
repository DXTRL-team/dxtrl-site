import {build} from 'esbuild';
import React from 'react';
import ReactDOMServer from 'react-dom/server';
import {readFile,writeFile,mkdir,rm} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import path from 'node:path';
const here=path.dirname(fileURLToPath(import.meta.url));
const repo=path.resolve(process.argv[2]||path.join(here,'../..'));
const assetDir=path.join(repo,'src/assets/genba-ax');
const pageFile=path.join(repo,'src/pages/genba-ax.html');
const title='現場オペレーションのAX | ChatGPT内製化支援 | DXTRL';
const description='DXからAXへ。製造・物流・サービス・設備保全・研究開発など、現場を持つ企業のAIによる業務内製化を支援。現場の社員が試作・検証・改善を続ける組織をつくり、業務別の契約費と効果を試算します。';
await mkdir(assetDir,{recursive:true});
await build({entryPoints:[path.join(here,'browser-entry.tsx')],bundle:true,minify:true,platform:'browser',format:'iife',jsx:'automatic',define:{'process.env.NODE_ENV':'\"production\"'},outfile:path.join(assetDir,'site.js'),legalComments:'eof',target:['es2020']});
const temp=path.join(here,'_server-render.mjs');
await build({entryPoints:[path.join(here,'page.tsx')],bundle:true,platform:'node',format:'esm',jsx:'automatic',define:{'process.env.NODE_ENV':'\"production\"'},packages:'external',outfile:temp});
try {
 const {default:Page}=await import(pathToFileURL(temp).href);
 const markup=ReactDOMServer.renderToString(React.createElement(Page));
 const html='<!doctype html>\n<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+'</title><meta name="description" content="'+description+'"><link rel="canonical" href="https://dxtrl.com/genba-ax/"><meta property="og:url" content="https://dxtrl.com/genba-ax/"><meta property="og:title" content="'+title+'"><meta property="og:description" content="'+description+'"><meta property="og:image" content="https://dxtrl.com/assets/genba-ax/production.webp"><meta property="og:type" content="website"><meta name="twitter:card" content="summary_large_image"><link rel="icon" href="/assets/genba-ax/favicon.svg"><link rel="stylesheet" href="/assets/genba-ax/style.css?v=20261226"><!-- GENBA_AX_ANALYTICS --><script defer src="/assets/genba-ax/site.js?v=20261226"></script></head><body><div id="genba-root"><!-- GENBA_AX_APP -->'+markup+'</div><noscript><p><a href="/genba-ax/dxtrl-chatgpt-guide.pdf">現場AX 完全ガイドPDFを開く</a>。費用シミュレーション・お申し込みにはJavaScriptが必要です。</p></noscript></body></html>\n';
 await writeFile(pageFile,html);
 await writeFile(path.join(assetDir,'style.css'),await readFile(path.join(here,'globals.css')));
 console.log('Built Genba AX static HTML and client hydration bundle');
} finally { await rm(temp,{force:true}); }
