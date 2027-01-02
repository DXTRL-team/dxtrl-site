#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Build the DXTRL static site with the Python standard library only."""
import html
import json
import os
import re
import shutil
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit, urlunsplit

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'src'
OUT = ROOT / 'dist'
E = html.escape
SITE_URL = 'https://dxtrl.com'
RECAPTCHA_ENABLED = os.environ.get('CONTACT_RECAPTCHA_ENABLED') == '1'
RECAPTCHA_SITE_KEY = os.environ.get('CONTACT_RECAPTCHA_SITE_KEY', '')
if RECAPTCHA_ENABLED and (
    not re.fullmatch(r'[A-Za-z0-9_-]{20,128}', RECAPTCHA_SITE_KEY)
    or not os.environ.get('CONTACT_RECAPTCHA_SECRET_KEY', '').strip()
):
    raise ValueError('Both contact reCAPTCHA keys are required before enabling protection')
ORG_ID = SITE_URL + '/#organization'
ANALYTICS_ID = json.loads((SRC / 'content/analytics.json').read_text()).get('measurement_id') or ''
if ANALYTICS_ID and not re.fullmatch(r'G-[A-Z0-9]{10}', ANALYTICS_ID):
    raise ValueError('analytics.json requires a valid GA4 measurement ID or null to disable tracking')

def local_link(url):
    parsed = urlsplit(url)
    if parsed.netloc in ('dxtrl.com', 'www.dxtrl.com'):
        path = parsed.path or '/'
        if not Path(path).suffix and not path.endswith('/'):
            path += '/'
        return urlunsplit(('', '', path, parsed.query, parsed.fragment))
    return url

class ArticleHTML(HTMLParser):
    """Keep public article text, headings, links and images; drop source UI attributes."""
    tags = {'p', 'strong', 'b', 'em', 'i', 'u', 's', 'br', 'a', 'img', 'h2', 'h3', 'h4',
            'ul', 'ol', 'li', 'blockquote', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'figure', 'figcaption', 'hr', 'span', 'div'}
    void = {'br', 'img', 'hr'}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.output = []
        self.skip = 0

    def handle_starttag(self, tag, attrs):
        if tag in ('script', 'style'):
            self.skip += 1
        if self.skip or tag not in self.tags:
            return
        attrs = dict(attrs)
        clean = {}
        if attrs.get('id'):
            clean['id'] = attrs['id']
        if tag == 'a' and attrs.get('href'):
            url = local_link(attrs['href'])
            if urlsplit(url).scheme in ('', 'https', 'http', 'mailto', 'tel'):
                clean['href'] = url
                if url.startswith(('https://', 'http://')):
                    clean.update(target='_blank', rel='noopener noreferrer')
        if tag == 'img' and attrs.get('src'):
            url = attrs['src']
            clean['src'] = ASSET_MAP.get(url, url)
            clean['alt'] = attrs.get('alt') or '発表資料'
            clean['loading'] = 'lazy'
        if tag in ('td', 'th'):
            for name in ('colspan', 'rowspan'):
                if attrs.get(name, '').isdigit():
                    clean[name] = attrs[name]
        self.output.append('<' + tag + ''.join(f' {key}="{E(value, quote=True)}"' for key, value in clean.items()) + '>')

    def handle_endtag(self, tag):
        if tag in ('script', 'style'):
            self.skip = max(0, self.skip - 1)
            return
        if not self.skip and tag in self.tags and tag not in self.void:
            self.output.append(f'</{tag}>')

    def handle_data(self, value):
        if not self.skip:
            self.output.append(E(value))

def article_html(value):
    parser = ArticleHTML()
    parser.feed(value)
    return re.sub(r'<p>\s*</p>', '', ''.join(parser.output))

def nav(active, mobile=False, landing=False):
    items = [('/#vision', '私たちのビジョン'), ('/service/', '事業紹介'), ('/#mobility-projects', '地域プロジェクト'), ('/news/', 'ニュース'), ('/about/', '私たちについて'), ('/recruit/', '採用情報')]
    if landing:
        items = [('#ax-case', '支援事例'), ('#ax-approach', 'AI活用'), ('#ax-services', '部門別活用'), ('#ax-process', '支援内容'), ('#ax-team', 'チーム')]
    if mobile:
        items.append(('#ax-contact', 'AI活用を相談する') if landing else ('/contact/', 'お問い合わせ'))
    return ''.join(f'<a href="{url}"' + (' aria-current="page"' if active == url else '') + '>' + (f'<small>0{i}</small>' if mobile else '') + E(label) + '</a>' for i, (url, label) in enumerate(items, 1))

LOGO = '<img src="/assets/dxtrl-official.png" width="360" height="168" alt="DXTRL" class="official-logo">'
CTA = '''<section class="contact-cta" aria-labelledby="contact-cta-title"><div class="wrap contact-inner"><div><p class="eyebrow">LET'S MOVE FORWARD.</p><h2 id="contact-cta-title">次の一歩を、一緒に。</h2><p>ディーラーの変革から、新たなモビリティ事業まで。<br>あなたの構想を、お聞かせください。</p></div><a class="contact-action" href="/contact/"><span>お問い合わせ</span><span class="contact-circle" aria-hidden="true">↗</span></a></div></section>'''

def json_ld(data):
    # Keep markup delimiters out of the inline script, even in editorial text.
    payload = json.dumps(data, ensure_ascii=False).replace('<', r'\u003c')
    return '<script type="application/ld+json">' + payload + '</script>'

def illustration_filters():
    # Select green/blue-green material accents with two soft RGB masks, then
    # composite a graded copy over the original. Warm skin, neutrals and most
    # yellow-green foliage remain intact; no raster assets are modified.
    filters = []
    palettes = (
        ('tone-ax-rose', 'hueRotate', '205'),
        ('tone-os-blue', 'hueRotate', '80'),
        ('tone-lymo-teal', 'hueRotate', '25'),
        ('tone-neutral-charcoal', 'saturate', '0.1'),
    )
    for key, kind, value in palettes:
        filters.append(f'<filter id="{key}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">'
            '<feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -10 10 0 0 -0.03" result="greenMask"/>'
            '<feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -11 0 11 0 0.35" result="tealMask"/>'
            '<feComposite in="greenMask" in2="tealMask" operator="in" result="materialMask"/>'
            f'<feColorMatrix in="SourceGraphic" type="{kind}" values="{value}" result="graded"/>'
            '<feComposite in="graded" in2="materialMask" operator="in" result="gradedMaterial"/>'
            '<feComposite in="gradedMaterial" in2="SourceGraphic" operator="over"/>'
            '</filter>')
    return '<svg xmlns="http://www.w3.org/2000/svg" class="illustration-filter-defs" width="0" height="0" aria-hidden="true" focusable="false"><defs>' + ''.join(filters) + '</defs></svg>'

def page(path, title, description, content, active='', cta=True, body_class='', extra_head=''):
    target = OUT / path.strip('/') / 'index.html' if path != '/404.html' else OUT / '404.html'
    target.parent.mkdir(parents=True, exist_ok=True)
    analytics_tag = (
        f'<script src="/analytics.js?v=20260913" data-measurement-id="{E(ANALYTICS_ID, quote=True)}" '
        f'data-page-location="https://dxtrl.com{E(path, quote=True)}" defer></script>'
        if ANALYTICS_ID else ''
    )
    if path != '/404.html':
        public_url = E(SITE_URL + path, quote=True)
        extra_head = f'<link rel="canonical" href="{public_url}"><meta property="og:url" content="{public_url}">' + extra_head
    landing = body_class == 'dealer-ax-page'
    contact_href = '#ax-contact' if landing else '/contact/'
    contact_label = 'AI活用を相談する' if landing else 'お問い合わせ'
    head = f'''<!doctype html>
<html lang="ja"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#ffffff"><meta name="description" content="{E(description, quote=True)}"><title>{E(title)}</title><meta property="og:title" content="{E(title, quote=True)}"><meta property="og:description" content="{E(description, quote=True)}"><meta property="og:type" content="website"><meta property="og:locale" content="ja_JP"><link rel="icon" sizes="192x192" href="/assets/favicon.png" type="image/png"><link rel="stylesheet" href="/styles.css?v=20261226-mobility-film"><link rel="stylesheet" href="/tech.css?v=20261228-rmp-heading"><script src="/app.js?v=20261227-recruit-mobility" defer></script>{analytics_tag}{extra_head}</head>
<body class="{body_class}">{illustration_filters()}<a class="skip-link" href="#main">本文へ移動</a><header class="site-header"><a class="wordmark" href="/" aria-label="DXTRL ホーム">{LOGO}</a><nav class="desktop-nav" aria-label="メインナビゲーション">{nav(active, landing=landing)}</nav><a class="header-contact" href="{contact_href}">{contact_label} <span aria-hidden="true">↗</span></a><button class="menu-toggle" aria-label="メニューを開く" aria-expanded="false" aria-controls="mobile-menu"><span></span><span></span></button></header><nav class="mobile-menu" id="mobile-menu" aria-label="モバイルナビゲーション" inert>{nav(active, True, landing=landing)}<p>DRIVING THE NEXT MOBILITY.</p></nav><main id="main">'''
    footer = f'''</main><footer class="site-footer"><div class="wrap"><div class="footer-top"><a class="wordmark" href="/" aria-label="DXTRL ホーム">{LOGO}</a><nav class="footer-links" aria-label="フッターナビゲーション">{nav(active)}<a href="/contact/">お問い合わせ</a><a href="/privacy-policy/">個人情報の取り扱いについて</a><a href="/access-analysis/">アクセス解析について</a></nav><a class="back-top" href="#top" aria-label="ページの先頭へ">↑</a></div><nav class="footer-external" aria-label="主な事業・公式メディア"><a href="/dealer-ax/">Dealer AX <span aria-hidden="true">↗</span></a><a href="/service/dealer-intelligence/#dealer-os">Dealer OS <span aria-hidden="true">↗</span></a><a href="/service/Lymo/">Lymo <span aria-hidden="true">↗</span></a><a href="/service/lymo-series/">Lymoシリーズ <span aria-hidden="true">↗</span></a><a href="https://note.com/dxtrl" target="_blank" rel="noopener noreferrer">公式note <span aria-hidden="true">↗</span></a></nav><div class="footer-bottom"><span>DRIVING THE NEXT MOBILITY.</span><span>© 2026 DXTRL Inc.</span></div><p class="footer-ai-note">本サイト内の画像・映像の一部はAIで生成しています</p></div></footer></body></html>'''
    if RECAPTCHA_ENABLED and path in ('/contact/', '/dealer-ax/'):
        content = content.replace('<form id="contact-form"', f'<form id="contact-form" data-recaptcha-site-key="{E(RECAPTCHA_SITE_KEY, quote=True)}"', 1)
    target.write_text(head + content + (CTA if cta else '') + footer, encoding='utf-8')

def breadcrumbs(label, parent=None):
    middle = f'<a href="{parent[0]}">{E(parent[1])}</a><span aria-hidden="true">/</span>' if parent else ''
    return f'<nav class="breadcrumbs" aria-label="現在の位置"><a href="/">HOME</a><span aria-hidden="true">/</span>{middle}<span aria-current="page">{E(label)}</span></nav>'

def page_hero(en, ja, intro=''):
    return f'<section class="page-hero" id="top"><div class="wrap">{breadcrumbs(en)}<p class="large-en large-en-display" aria-hidden="true">{E(en)}<em>.</em></p><h1 class="page-subtitle">{E(ja)}</h1>' + (f'<p class="intro">{intro}</p>' if intro else '') + '</div></section>'

def news_rows(items, heading=3):
    assert heading in (2, 3)
    return '<div class="news-list">' + ''.join(f'<a class="news-row" href="{a["path"]}/"><time datetime="{a["date"].replace(".", "-")}">{a["date"]}</time><span class="news-category">{E(" / ".join(a["categories"]))}</span><h{heading} class="news-row-title">{E(a["title"])}</h{heading}><span class="news-arrow" aria-hidden="true">↗</span></a>' for a in items) + '</div>'

def future_films():
    films = json.loads((SRC / 'content/films.json').read_text())
    tabs, panels = [], []
    for i, film in enumerate(films):
        key = film['id']
        version = '?v=' + E(film['asset_version'], quote=True) if film.get('asset_version') else ''
        tabs.append(f'<button class="future-tab" id="future-tab-{key}" role="tab" aria-controls="future-panel-{key}" aria-selected="{str(i == 0).lower()}" tabindex="{0 if i == 0 else -1}"><span>0{i+1}</span>{E(film["tab"])}</button>')
        panels.append(f'''<article class="future-panel" id="future-panel-{key}" role="tabpanel" aria-labelledby="future-tab-{key}" tabindex="0"{'' if i == 0 else ' hidden'}><div class="film-frame"><video id="film-{key}" class="concept-video" data-src="/assets/video/{key}.mp4{version}" poster="/assets/video/{key}-poster.jpg{version}" width="1280" height="720" muted loop playsinline preload="none" aria-label="{E(film['title'], quote=True)}を描くコンセプト映像" aria-describedby="future-film-caption"></video><button class="film-control" data-film-toggle="film-{key}" aria-controls="film-{key}" aria-label="映像を再生" aria-pressed="false"><span data-film-icon aria-hidden="true">▶</span><span data-film-label>再生</span></button><p class="film-error" hidden>映像を読み込めませんでした。<button type="button" data-film-retry="film-{key}">再読み込み</button></p></div><div class="future-panel-copy"><p class="eyebrow">{E(film['label'])}</p><h3>{E(film['title'])}</h3><p>{E(film['copy'])}</p></div></article>''')
    return '<div class="future-cinema"><div class="future-tabs" role="tablist" aria-label="フィジカルAIの未来構想映像を選ぶ" aria-orientation="horizontal">' + ''.join(tabs) + '</div><div class="future-panels">' + ''.join(panels) + '</div></div><p class="film-caption" id="future-film-caption">映像は将来構想を表現したものです。実際の製品・運用状況や性能を示すものではありません。</p>'

def service_visual(s, card=False):
    photos = {
        'lymo-agent.webp': ('整備士や営業担当者がディーラーで仕事について話す、Lymoキャリアのイメージイラスト', '人とクルマと、その先へ。自分らしく働けるディーラーとの出会いを。', 1008, 567),
        'lymo-service-card.webp': ('緑に囲まれた白い車と二人の実写写真に、白いLymoロゴを重ねたビジュアル', '', 1008, 567),
        'lymo-day.webp': ('Lymoの撮影より、車のそばで会話する二人', '現場から、移動の新しい可能性へ。', 1800, 1200),
        'dealer-neutral.webp': ('自動車販売店の外観イメージ', '現場から、移動の新しい可能性へ。', 1200, 600),
        'local-partner.webp': ('公園の道でCC01-Tに乗る女性。地域モビリティの実写写真', 'CC01-Tを活用した、地域の移動イメージ。', 1800, 1200),
        'dtf-ai-native.webp': ('地域の移動を支えるAIネイティブなディーラーの構想イメージ', 'AIネイティブなディーラーの構想イメージ', 1672, 941),
    }
    photo = 'lymo-service-card.webp' if card and s['path'] == '/service/Lymo' else s['photo']
    alt, caption, width, height = photos[photo]
    if card:
        return f'<figure class="service-card-media"><img src="/assets/photos/{photo}" width="{width}" height="{height}" alt="{alt}" loading="lazy"></figure>'
    return f'<figure class="service-visual"><img src="/assets/photos/{s["photo"]}" width="{width}" height="{height}" alt="{alt}" loading="lazy"><figcaption>{caption}</figcaption></figure>'

def service_summary(s):
    # Keep Japanese phrases intact instead of balancing individual characters.
    phrased_lines = {
        '/service/dtf': [('自動車ディーラーの',), ('事業承継・', 'ハンズオン経営支援')],
        '/service/x-iuiE4-': [('地域の', '自動車ディーラーの'), ('モビリティサービス', '構築支援')],
    }
    if s['path'] not in phrased_lines:
        return f'<p class="service-summary">{E(s["summary"])}</p>'
    lines = phrased_lines[s['path']]
    assert ''.join(''.join(line) for line in lines) == s['summary']
    markup = ''.join('<span class="summary-line">' + ''.join(f'<span class="summary-phrase">{E(phrase)}</span>' for phrase in line) + '</span>' for line in lines)
    return f'<p class="service-summary service-summary-phrased">{markup}</p>'

def service_card(s):
    cover = service_visual(s, card=True)
    links = f'<a class="text-link" href="{s["path"]}/">詳しく見る <span aria-hidden="true">↗</span></a>'
    if s.get('card_link_label') and s.get('external_url'):
        links += f'<a class="text-link" href="{E(s["external_url"], quote=True)}" target="_blank" rel="noopener noreferrer">{E(s["card_link_label"])} <span aria-hidden="true">↗</span></a>'
        links = f'<div class="link-actions service-card-actions">{links}</div>'
    return f'<article class="service-card"><p class="eyebrow">{s["label"]}</p>{cover}<h2>{E(s["display_name"])}</h2>{service_summary(s)}<p>{E(s["description"])}</p>{links}</article>'

def service_features(s):
    sections = []
    for feature in s.get('features', []):
        link = f'<a class="text-link" href="{E(feature["url"], quote=True)}" target="_blank" rel="noopener noreferrer">{E(feature["link_label"])} <span aria-hidden="true">↗</span></a>'
        sections.append(f'<section><h2>{E(feature["title"])}</h2><p>{E(feature["description"])}</p>{link}</section>')
    return '<div class="service-platform-grid">' + ''.join(sections) + '</div>' if sections else ''

def product_icon(role):
    paths = {
        'sales': '<path d="M8 10h32v22H25l-9 7v-7H8z"/><path d="M16 18h16m-16 7h10"/><circle cx="42" cy="42" r="9"/><path d="m38 42 3 3 5-6"/>',
        'fleet': '<path d="m9 27 5-12h25l6 12v14H9zM9 27h36M17 35h2m17 0h2M15 41v5m24-5v5"/><path d="M21 10V6h28v18h-5M28 12h14m-14 6h9"/>',
        'circle': '<circle cx="28" cy="17" r="6"/><circle cx="12" cy="37" r="5"/><circle cx="44" cy="37" r="5"/><path d="M20 29c1-7 15-7 16 0M5 49c0-9 14-9 14 0m18 0c0-9 14-9 14 0M11 24l6-8m22 0 6 8M24 44h8"/>',
    }
    return '<svg class="product-role-icon" viewBox="0 0 56 56" fill="none" aria-hidden="true">' + paths[role] + '</svg>'

def lymo_series_diagram():
    nodes = ''.join(
        f'<div class="series-role">{product_icon(p["role"])}<span>{E(p["role_label"])}</span><strong>{E(p["name"])}</strong></div>'
        for p in LYMO_PRODUCTS['dealer']
    )
    return '<figure class="series-diagram" aria-label="Lymoシリーズ3製品の役割"><div class="series-role-grid">' + nodes + '</div><div class="series-role-base">ディーラーの日々の店舗運営</div><figcaption>営業・車両・顧客接点。3つの実務を支える製品群。</figcaption></figure>'

def dealer_os_diagram():
    return '''<figure class="fms-diagram" aria-label="現在の運用からオントロジーを通じて将来のL4 POV向けFMSへつなぐ構想">
<div class="fms-stage fms-present"><span class="fms-stage-label">01 / いまの運用</span><strong>人が運転する車の共同使用・管理</strong><p>Lymoの共同使用 ＋ Lymo Fleetの車両・予定管理</p><div class="fms-entities"><span>車両</span><span>予約</span><span>店舗</span><span>整備</span><span>担当者</span></div></div>
<div class="fms-connector"><span aria-hidden="true">↓</span><span>関係と判断ルールをモデル化</span></div>
<div class="fms-stage fms-model"><span class="fms-stage-label">02 / FMSをつくる重要な土台</span><strong>Ontology <small>オントロジー</small></strong><p>「同じ車」と予定・整備・人を結びつける</p><span class="fms-rule">例：点検中の車は割り当てない</span></div>
<div class="fms-connector"><span aria-hidden="true">↓</span><span>運用経験を、地域の運行判断へ</span></div>
<div class="fms-stage fms-future"><span class="fms-stage-label">03 / 将来構想</span><strong>Dealer OS <small>L4 POV向けFMS</small></strong><div class="fms-decisions"><span>運行計画</span><span>車両割当</span><span>現場連携</span></div><p>地域の運行主体と、事業運営側の判断を支える</p></div>
<figcaption>L4 POV＝自家用車を対象とするレベル4自動運転。<br>現在の運用からつくる将来構想です。</figcaption></figure>'''

def lymo_management_section(detail=False):
    heading = 2 if detail else 4
    classes = 'product-family product-family-detail' if detail else 'product-family'
    intro = f'<section class="{classes} lymo-management" aria-labelledby="lymo-management-title"><div class="product-family-heading"><p class="eyebrow">FOR DEALERS</p><h{heading} id="lymo-management-title">自動車ディーラー様向けの二つの機能</h{heading}><p>車両の公開・利用者管理から、利用後の購入相談まで。ディーラーの日々の運営と車両活用を支えます。</p></div>'
    return intro + lymo_product_cards('management', heading=heading + 1, detail=detail) + '</section>'

def lymo_management_links():
    # Preserve previously shared series anchors while pointing to the current home of these features.
    links = []
    for p in LYMO_PRODUCTS['management']:
        legacy = f'<span id="{p["legacy_id"]}"></span>' if p.get('legacy_id') else ''
        links.append(f'{legacy}<a id="{p["id"]}" href="/service/Lymo/#{p["id"]}">{E(p["name"])}</a>')
    return '<p class="product-family-note">自動車ディーラー様向けの二つの機能（' + '・'.join(links) + '）は、Lymoの紹介ページでご案内しています。</p>'

def lymo_product_cards(group, heading=3, detail=False):
    cards = []
    for product in LYMO_PRODUCTS[group]:
        identity = f' id="{product["id"]}"' if detail else ''
        legacy_identity = f' id="{product["legacy_id"]}"' if detail and product.get('legacy_id') else ''
        status = f'<span class="product-status">{E(product["status"])}</span>' if product.get('status') else ''
        if product.get('url'):
            tab_attrs = '' if product['url'] == '/contact/' else ' target="_blank" rel="noopener noreferrer"'
            link = f'<a class="product-link" href="{E(product["url"], quote=True)}"{tab_attrs}>{E(product["link_label"])} <span aria-hidden="true">↗</span></a>'
        elif not detail:
            path = '/service/Lymo/' if group == 'management' else '/service/lymo-series/'
            link = f'<a class="product-link" href="{path}#{product["id"]}">{E(product["name"])}を知る <span aria-hidden="true">↗</span></a>'
        else:
            link = ''
        icon = product_icon(product['role']) if group == 'dealer' else ''
        purpose = f'<p class="product-purpose">{E(product["summary"])}</p>' if product.get('summary') else ''
        headline = f'<p class="product-headline">{E(product["headline"])}</p>' if product.get('headline') else ''
        fee = f'<p class="product-fee">{E(product["fee_note"])}</p>' if product.get('fee_note') else ''
        cards.append(f'''<article class="product-card"{identity}>
<div class="product-card-label"{legacy_identity}><span>{E(product['label'])}</span>{status}</div>
{icon}
<h{heading}>{E(product['name'])}</h{heading}>
{purpose}
{headline}
<p class="product-description">{E(product['description'])}</p>{fee}{link}</article>''')
    return f'<div class="product-grid product-grid-{group}">' + ''.join(cards) + '</div>'

def lymo_family_section(group):
    customer = group == 'customer'
    title = 'Lymoから広がる、3つの体験。' if customer else '営業・車両・顧客接点を支える、3製品。'
    description = 'Lymoの車両体験を軸に、Cars・Pass・Plusでクルマとの関わり方をひろげます。既存車両を共に使う運用経験を、将来のDealer OSによる地域の車両・運行管理にもつなげていきます。' if customer else 'Lymoシリーズは、ディーラー向けの実務製品群です。いま人が運転する車両と予定をLymo Fleetで管理する経験を、将来のDealer OSによるL4 POV（自家用車を対象とするレベル4自動運転）の運行管理へつなげていきます。'
    label = 'WITH LYMO' if customer else 'FOR DEALERS'
    note = '' if customer else '<p class="product-family-note">提供状況・導入する機能・既存システムとの連携範囲は、ご相談内容に合わせてご案内します。</p><a class="text-link" href="/contact/">Lymoシリーズの導入を相談する <span aria-hidden="true">↗</span></a>'
    return f'<section class="product-family product-family-detail" aria-labelledby="{group}-family-title"><div class="product-family-heading"><p class="eyebrow">{label}</p><h2 id="{group}-family-title">{title}</h2><p>{description}</p></div>' + ('' if customer else lymo_series_diagram()) + lymo_product_cards(group, detail=True) + note + ('' if customer else lymo_management_links()) + '</section>' + (lymo_management_section(detail=True) if customer else '')

def lymo_catalog_card(service, group):
    children = ''.join(f'<li><a href="{service["path"]}/#{product["id"]}"><strong>{E(product["name"])}</strong><span>{E(product["summary"])}</span><b aria-hidden="true">↗</b></a></li>' for product in LYMO_PRODUCTS[group])
    brand_class = " lymo-brand-overview" if group == "customer" else " lymo-series-overview"
    return f'<article class="service-card lymo-catalog-card{brand_class}"><p class="eyebrow">{service["label"]}</p>{service_visual(service, card=True)}<h2>{E(service["display_name"])}</h2><p class="service-summary">{E(service["summary"])}</p><p>{E(service["description"])}</p><ul class="product-mini-list" aria-label="{E(service["display_name"], quote=True)}のサービス">{children}</ul><a class="text-link" href="{service["path"]}/">{E(service["display_name"])}を詳しく見る <span aria-hidden="true">↗</span></a></article>'

def service_achievements(s):
    if not s.get('achievements'):
        return ''
    items = ''.join(f'<li>{E(item)}</li>' for item in s['achievements'])
    return f'<section class="service-achievements"><h3>実績</h3><ul>{items}</ul></section>'

if __name__ == '__main__':
    # dist is reproducible output; all editable source lives under src.
    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir()
    shutil.copytree(SRC / 'assets', OUT / 'assets')
    for file in ('styles.css', 'tech.css', 'app.js', 'analytics.js', 'dealer-ax.css', 'recruit.css'):
        shutil.copy2(SRC / file, OUT / file)
    (OUT / '.nojekyll').write_text('')
    ASSET_MAP = json.loads((SRC / 'content/asset-map.json').read_text())
    articles = json.loads((SRC / 'content/articles.json').read_text())
    services = json.loads((SRC / 'content/services.json').read_text())
    LYMO_PRODUCTS = json.loads((SRC / 'content/lymo-products.json').read_text())
    names = {
        '/service/Lymo': ('Lymo', '03 / MOBILITY PLATFORM', 'クルマとの出会いから、その先へ。', 'lymo-day.webp'),
        '/service/dealer-intelligence': ('Dealer AX / Dealer OS', 'DEALER INTELLIGENCE', 'いまの現場から、未来の車両・運行管理へ。', 'dealer-neutral.webp'),
        '/service/lymo-series': ('Lymoシリーズ', '04 / DEALER SOLUTIONS', '営業・車両・顧客接点を、店舗の力に。', 'dealer-neutral.webp'),
        '/service/dtf': ('Dealer Transformation Fund', '06 / HANDS-ON / 準備中', 'ディーラーの、その先をともに。', 'dtf-ai-native.webp'),
        '/service/x-iuiE4-': ('地域モビリティ開発プロジェクト', 'MOBILITY PROJECT', '地域に、新しい移動の選択肢を。', 'local-partner.webp'),
        '/service/lymo-agent': ('Lymoキャリア', '07 / CAREERS', 'あなたらしく働ける<br>ディーラーを見つけよう。', 'lymo-agent.webp')
    }
    for s in services:
        s['display_name'], s['label'], s['heading'], s['photo'] = names[s['path']]

    first = articles[0]
    ticker = f'<a class="news-ticker wrap" href="{first["path"]}/"><span class="eyebrow">LATEST NEWS</span><time datetime="{first["date"].replace(".", "-")}">{first["date"]}</time><strong>{E(first["title"])}</strong><span class="ticker-arrow" aria-hidden="true">↗</span></a>'
    home = (SRC / 'pages/home.html').read_text().replace('{{LATEST_NEWS}}', ticker).replace('{{NEWS_ROWS}}', news_rows(articles[:3])).replace('{{FUTURE_FILMS}}', future_films()).replace('{{MOBILITY_PROJECTS}}', (SRC / 'pages/mobility-projects.html').read_text()).replace('{{LYMO_CUSTOMER_CARDS}}', lymo_product_cards('customer', heading=5)).replace('{{LYMO_DEALER_CARDS}}', lymo_product_cards('dealer', heading=5)).replace('{{LYMO_SERIES_DIAGRAM}}', lymo_series_diagram()).replace('{{DEALER_OS_DIAGRAM}}', dealer_os_diagram()).replace('{{LYMO_MANAGEMENT_SECTION}}', lymo_management_section())
    for s in services:
        if s['path'] == '/service/dtf':
            home = home.replace(f'<p>{E(s["summary"])}</p>', service_summary(s))
    home_schema = json_ld({
        '@context': 'https://schema.org',
        '@graph': [
            {'@type': 'Organization', '@id': ORG_ID, 'name': '株式会社DXTRL',
             'alternateName': 'DXTRL', 'url': SITE_URL + '/',
             'logo': SITE_URL + '/assets/dxtrl-official.png'},
            {'@type': 'WebSite', '@id': SITE_URL + '/#website', 'name': 'DXTRL',
             'url': SITE_URL + '/', 'inLanguage': 'ja', 'publisher': {'@id': ORG_ID}}
        ],
    })
    page('/', 'DXTRL｜自動車ディーラー向けAI・モビリティ事業', '自動車ディーラーを、未来のモビリティインフラへ。DXTRLは現場のAI活用と既存車両の共同使用・管理から始め、L4 POV向けの車両・運行管理基盤となるDealer OSの構築を目指します。', home, extra_head=home_schema)
    page('/about/', '私たちについて｜DXTRL', 'DXTRLの使命、社名の由来、創業メンバーと会社概要。ディーラーの車両・整備・顧客対応の力を生かし、地域の担い手とともに、L4 POVを地域で運用する将来の基盤を目指します。', (SRC / 'pages/about.html').read_text(), active='/about/', body_class='about-page')
    page('/recruit/', '採用情報｜Dealer AX・モビリティ事業開発｜DXTRL', 'DXTRLはDealer AXコンサルタント・プロダクトマネージャー、地域モビリティ開発を推進するモビリティ事業開発マネージャーの3職種（業務委託）を募集します。', (SRC / 'pages/recruit.html').read_text(), active='/recruit/', cta=False, body_class='recruit-page', extra_head='<link rel="stylesheet" href="/recruit.css?v=20261227-navy">')
    page('/contact/', 'お問い合わせ｜DXTRL', 'DXTRLへのサービス導入、協業、取材などのお問い合わせ。', (SRC / 'pages/contact.html').read_text(), active='/contact/', cta=False)

    dealer_ax_head = '<link rel="stylesheet" href="/dealer-ax.css?v=20261226-genba-aligned-r2"><meta property="og:image" content="https://dxtrl.com/assets/photos/dealer-ax-sales.webp"><meta name="twitter:card" content="summary_large_image">'
    dealer_ax_schema = {
        '@context': 'https://schema.org', '@type': 'Service', 'name': 'Dealer AX',
        'serviceType': '自動車ディーラー向けAI導入・開発支援',
        'description': '自動車ディーラー向けにChatGPTなどの既存AI・業務支援ツール・個別開発を組み合わせ、業務内製化、業務改善から経営の意思決定まで支援します。',
        'url': 'https://dxtrl.com/dealer-ax/',
        'provider': {'@type': 'Organization', '@id': ORG_ID, 'name': '株式会社DXTRL', 'url': SITE_URL + '/'},
        'areaServed': {'@type': 'Country', 'name': 'Japan'}
    }
    dealer_ax_head += json_ld(dealer_ax_schema)
    page('/dealer-ax/', 'Dealer AX｜自動車ディーラー向けAI導入・開発支援｜DXTRL', '自動車ディーラー・販売会社向けのAI導入・業務内製化支援。ChatGPTを活用し、販売、整備、管理、経営の業務改善を導入・開発・運用まで支援します。', (SRC / 'pages/dealer-ax.html').read_text(), cta=False, body_class='dealer-ax-page', extra_head=dealer_ax_head)

    page('/privacy-policy/', '個人情報の取り扱いについて｜DXTRL', 'DXTRLのコーポレートサイト・公式SNS・広告フォームで取得する個人情報の取り扱いについて。', (SRC / 'pages/privacy-policy.html').read_text(), cta=False)
    page('/access-analysis/', 'アクセス解析について｜DXTRL', 'DXTRLサイトのGoogle Analyticsの利用目的とデータの取り扱いについて。', (SRC / 'pages/access-analysis.html').read_text(), cta=False)

    for slug, category in [('', None), ('press', 'プレスリリース'), ('notice', 'お知らせ')]:
        path = '/news/' if not slug else f'/news/category/{slug}/'
        filter_items = [('/news/', 'すべて'), ('/news/category/press/', 'プレスリリース'), ('/news/category/notice/', 'お知らせ')]
        filters = '<nav class="news-filter" aria-label="ニュースのカテゴリー">' + ''.join(f'<a href="{url}"' + (' aria-current="page"' if url == path else '') + f'>{label}</a>' for url, label in filter_items) + '</nav>'
        items = [a for a in articles if category is None or category in a['categories']]
        content = page_hero('NEWS', category or 'ニュース') + '<section class="section-pad"><div class="wrap">' + filters + news_rows(items, heading=2) + '</div></section>'
        page(path, (category or 'ニュース') + '｜DXTRL', 'DXTRLの事業やLymoの展開、プレスリリース、メディア掲載をお知らせします。', content, active='/news/')

    for a in articles:
        markup = article_html(a['body_html'])
        covers = [ASSET_MAP[x] for x in a['images'] if x in ASSET_MAP and ASSET_MAP[x] not in markup]
        cover = ''.join(f'<figure class="article-cover"><img src="{url}" alt="{E(a["title"], quote=True)}の発表資料"></figure>' for url in covers)
        content = f'<article id="top" class="content-narrow"><header class="article-head">{breadcrumbs("ARTICLE", ("/news/", "NEWS"))}<div class="article-meta"><time datetime="{a["date"].replace(".", "-")}">{a["date"]}</time><span>{E(" / ".join(a["categories"]))}</span></div><h1>{E(a["title"])}</h1></header><div class="article-body">{cover}{markup}</div><div class="article-bottom"><a class="text-link" href="/news/">ニュース一覧へ <span aria-hidden="true">↗</span></a></div></article>'
        path = a['path'] + '/'
        article_url = SITE_URL + path
        schema = {
            '@context': 'https://schema.org', '@type': 'Article',
            'headline': a['title'], 'url': article_url,
            'mainEntityOfPage': {'@type': 'WebPage', '@id': article_url},
            'datePublished': a['date'].replace('.', '-'), 'inLanguage': 'ja',
            'publisher': {'@type': 'Organization', '@id': ORG_ID, 'name': '株式会社DXTRL', 'url': SITE_URL + '/'},
        }
        images = list(dict.fromkeys(ASSET_MAP.get(image, image) for image in a['images']))
        images = [SITE_URL + image for image in images if image.startswith('/assets/')]
        if images:
            schema['image'] = images
        page(path, a['title'] + '｜DXTRL', re.sub(r'\s+', '', a['body_text'])[:130], content,
             active='/news/', extra_head=json_ld(schema))

    corporate_cards = '''
<article class="service-card dealer-ax-overview"><p class="eyebrow">01 / FIELD INTELLIGENCE</p><figure class="service-card-media"><img src="/assets/photos/dealer-ax-sales.webp" width="1280" height="720" alt="自動車販売の現場をイメージした画像" loading="lazy"></figure><h2>Dealer AX</h2><p class="service-summary">自動車ディーラー・販売会社向け AI導入・業務内製化支援</p><p>ディーラーの仕事を、AIで内製化。現場の社員が自ら業務を改善できる仕組みを、導入から運用まで支援します。</p><div class="link-actions service-card-actions"><a class="text-link dealer-ax-cta" href="/dealer-ax/">詳しく見る <span aria-hidden="true">↗</span></a><a class="text-link" href="/genba-ax/">製造・物流・サービス企業向け 現場AX <span aria-hidden="true">↗</span></a></div></article>
<article class="service-card dealer-os-overview"><p class="eyebrow">02 / OPERATING SYSTEM</p><figure class="service-card-media"><img src="/assets/illustrations/dealer-os.webp" width="1672" height="941" alt="顧客対応・車両・整備・事務の現場を、共通の基盤でつなぐDealer OSのイラスト" loading="lazy"></figure><h2>Dealer OS</h2><p class="service-summary">L4 POVの運用を支える、将来のFMSへ</p><p>人が運転する車の共同使用・管理を出発点に、L4 POV（自家用車を対象とするレベル4自動運転）のフリートマネジメントシステム（FMS）を目指します。地域の運行を支える、ディーラーの将来の基幹システム構想です。</p><div class="link-actions"><a class="text-link" href="/service/dealer-intelligence/#dealer-os">車両・運行管理の構想を見る <span aria-hidden="true">↗</span></a></div></article>'''
    services_by_path = {s['path']: s for s in services}
    lymo_groups = lymo_catalog_card(services_by_path['/service/Lymo'], 'customer') + lymo_catalog_card(services_by_path['/service/lymo-series'], 'dealer')
    supporting = [s for s in services if s['path'] in ('/service/dtf', '/service/lymo-agent')]
    marketing_card = '''<article class="service-card"><p class="eyebrow">05 / DIGITAL MARKETING</p><figure class="service-card-media marketing-reels" aria-label="Lymo公式Instagramのリール投稿3本"><a class="marketing-reel" href="https://www.instagram.com/reel/DeYIKyHCKCA/" target="_blank" rel="noopener noreferrer" aria-label="Lymo公式リール：湖畔ドライブ"><img src="/assets/dealer-marketing/social-chill.jpg" width="640" height="1136" alt="Lymo公式リールの湖畔ドライブ" loading="lazy"><span class="marketing-reel-play" aria-hidden="true">▶</span></a><a class="marketing-reel" href="https://www.instagram.com/reel/DerAFUelBo-/" target="_blank" rel="noopener noreferrer" aria-label="Lymo公式リール：Jeepディーラーでの体験"><img src="/assets/dealer-marketing/social-dealer.jpg" width="640" height="1136" alt="Lymo公式リールのJeepディーラーでの体験" loading="lazy"><span class="marketing-reel-play" aria-hidden="true">▶</span></a><a class="marketing-reel" href="https://www.instagram.com/reel/Del5tnTkt8E/" target="_blank" rel="noopener noreferrer" aria-label="Lymo公式リール：LEXUS LC Convertible"><img src="/assets/dealer-marketing/social-third-v2.jpg" width="640" height="1136" alt="Lymo公式リールのLEXUS LC Convertible" loading="lazy"><span class="marketing-reel-play" aria-hidden="true">▶</span></a><figcaption class="marketing-reels-credit">Instagram @lymo_life</figcaption></figure><h2>Dealer Marketing</h2><p class="service-summary">自動車ディーラー向けSNS・デジタルマーケティング支援</p><p>Instagram・TikTokの運用代行から広告・データ分析まで。LymoのSNS運用経験を生かし、認知拡大・来店・試乗・採用を支援します。</p><a class="text-link" href="/dealer-marketing/">詳しく見る <span aria-hidden="true">↗</span></a></article>'''
    service_content = page_hero('BUSINESS', '事業紹介', '現場のAI活用、マーケティング、既存車両の活用・管理から、自動運転時代の運行を支える基盤へ。7つの事業・サービス群で、自動車ディーラーの現在と未来を支えます。') + '<section class="section-pad"><div class="wrap"><div class="service-grid core-service-grid catalog-service-grid">' + corporate_cards + '</div><div class="service-grid lymo-catalog-groups">' + lymo_groups + '</div><div class="service-grid supporting-services catalog-service-grid">' + marketing_card + ''.join(service_card(s) for s in supporting) + '</div><div class="mobility-project-index-callout"><div class="mobility-project-footer"><div><p class="eyebrow">MOBILITY PROJECT</p><h3>地域モビリティ開発プロジェクト</h3><p>各地域の輸送資源を活用した事業開発の取組み。</p></div><a class="text-link" href="/#mobility-projects">プロジェクトを見る <span aria-hidden="true">↗</span></a></div></div></div></section>'
    page('/service/', '事業紹介｜DXTRL', 'Dealer AX、Dealer Marketing、Lymo、トップセールスマンAI・Lymo Fleet・Lymo CircleのLymoシリーズ、L4 POV向けFMSを目指すDealer OSなど、自動車ディーラーを支える事業をご紹介します。', service_content, active='/service/')
    for s in services:
        subtitle = s.get('hero_subtitle') or s['title'].split('|', 1)[-1].strip()
        hero = f'<section class="page-hero" id="top"><div class="wrap">{breadcrumbs("PROJECT", ("/#mobility-projects", "MOBILITY PROJECT")) if s["path"] == "/service/x-iuiE4-" else breadcrumbs("SERVICE", ("/service/", "BUSINESS"))}<p class="eyebrow">{s["label"]}</p><h1>{E(s["display_name"])}</h1><p class="intro">{E(subtitle)}</p></div></section>'
        external = ''
        if s['external_url']:
            external_label = s.get('external_label') or '公式サービスサイトへ'
            external = f'<a class="button secondary" href="{s["external_url"]}" target="_blank" rel="noopener noreferrer">{external_label} <span aria-hidden="true">↗</span></a>'
        if s['photo']:
            photo = service_visual(s)
        else:
            note = ('本事業は準備中です。提供内容についてはお問い合わせください。' if s['path'].endswith('dtf') else '特定小型原付などのシェアリングを、地域のモビリティ事業者とともに。導入・運用に関するご相談を承ります。')
            photo = f'<aside class="service-info"><p class="eyebrow">{s["label"]}</p><h3>地域のパートナーと、<br>次の一歩へ。</h3><p>{note}</p><a class="text-link" href="/contact/">事業について相談する <span aria-hidden="true">↗</span></a></aside>'
        related_links = [('/dealer-ax/', 'Dealer AX'), ('/service/dealer-intelligence/#dealer-os', 'Dealer OS')] + [(x['path'] + '/', x['display_name']) for x in services if x['path'] not in ('/service/dealer-intelligence', '/service/x-iuiE4-')]
        related = '<div class="related-services"><h2>ほかの事業を見る</h2><nav aria-label="関連する事業">' + ''.join(f'<a href="{url}">{E(name)} ↗</a>' for url, name in related_links if not url.startswith(s['path'] + '/')) + '</nav></div>'
        platform_details = service_features(s)
        if s['path'] == '/service/dealer-intelligence':
            platform_details = f'''<div class="service-platform-grid"><section id="dealer-ax" class="dealer-ax-overview"><p class="eyebrow">01 / FIELD INTELLIGENCE</p><h2>Dealer AX</h2><h3>ディーラーの仕事を、<em>AIで内製化。</em></h3><figure class="business-illustration"><img src="/assets/photos/dealer-ax-sales.webp" width="1280" height="720" alt="自動車販売の現場をイメージした画像" loading="lazy"></figure><p>販売・整備・管理・経営の業務で、ChatGPTを相談から実際の業務改善へ。現場の社員が自ら業務改善できる仕組みを、導入から運用まで支援します。</p><div class="tags"><span>業務設計</span><span>AI内製化</span><span>運用支援</span></div>{service_achievements(s)}<a class="text-link dealer-ax-cta" href="/dealer-ax/">Dealer AXの支援内容を見る <span aria-hidden="true">↗</span></a></section>
<section id="dealer-os" class="dealer-os-overview"><p class="eyebrow">02 / OPERATING SYSTEM</p><h2>Dealer OS</h2><h3>L4 POVの運用を支える、将来のFMSへ</h3>{dealer_os_diagram()}<p>Dealer OS（ディーラーOS）は、L4 POV（自家用車を対象とするレベル4自動運転）のフリートマネジメントシステム（FMS）を目指す、ディーラーの将来の基幹システムです。車両の予定・状態と地域での運行を一体で管理する構想です。</p>
<p>出発点は、いま人が運転する車の共同使用を支えるLymoと、車両・利用予定を管理するLymo Fleet。試乗・代車・販売など本来の用途を優先し、どの車を、いつ、どの用途に使えるかを把握する運用を積み重ねます。</p>
<p>その経験をもとに、地域の運行主体と、運行計画、整備・充電、車両の引き渡し、異常時の現場対応をつないで管理する仕組みへ。走行を制御する自動運転技術と連携しながら、車両を地域で使い続けるための事業運営側を支えることを目指します。</p>
<p>顧客・車両・店舗の関係と、「点検中の車は貸し出せない」といった業務ルールを整理した「現場の共通地図」がOntology（オントロジー）です。関係と判断ルールをモデル化し、人とAIが同じ前提で考えられるこの土台は、FMSを構築する重要な要素です。整備の遅れから影響する予約をたどり、代替車と担当者を確認する判断を支えます。</p><div class="tags"><span>車両・予定管理</span><span>地域の運行</span><span>L4 POV向けFMS構想</span></div></section></div>'''
        if s['path'] == '/service/Lymo':
            platform_details = lymo_family_section('customer')
        elif s['path'] == '/service/lymo-series':
            platform_details = lymo_family_section('dealer')
        if s['path'] == '/service/x-iuiE4-':
            film = (SRC / 'pages/local-partner-film.html').read_text()
            platform_details += '<section class="local-partner-film-section" aria-labelledby="local-partner-film-title"><p class="eyebrow">REGIONAL MOBILITY CONCEPT</p><h2 id="local-partner-film-title">地域に根ざす、多様なモビリティ。</h2>' + film + '</section><a class="text-link" href="/#mobility-projects">地域モビリティ開発プロジェクト一覧 <span aria-hidden="true">↗</span></a>'
        achievements = service_achievements(s) if s['path'] != '/service/dealer-intelligence' else ''
        content = hero + f'<section class="section-pad"><div class="wrap"><div class="service-detail"><div><h2>{s["heading"]}</h2><p>{E(s["description"])}</p>{achievements}{external}</div>{photo}</div>{platform_details}{related}</div></section>'
        page(s['path'] + '/', s['title'] + '｜DXTRL', s['description'], content, active='/service/', body_class='lymo-brand-page' if s['path'] == '/service/Lymo' else 'lymo-series-page' if s['path'] == '/service/lymo-series' else '')

    page('/404.html', 'ページが見つかりません｜DXTRL', 'お探しのページは見つかりませんでした。', '<section class="not-found wrap" id="top"><p class="eyebrow">PAGE NOT FOUND</p><h1>404<em>.</em></h1><h2>お探しのページが見つかりません。</h2><p>URLをご確認いただくか、トップページからご覧ください。</p><a class="button" href="/">トップページへ <span aria-hidden="true">↗</span></a></section>', cta=False)
    # Dealer Marketing is a standalone landing page with its own scoped visual design.
    # Reuse the existing site analytics policy and shared official assets.
    marketing_target = OUT / 'dealer-marketing' / 'index.html'
    marketing_target.parent.mkdir(parents=True, exist_ok=True)
    marketing_analytics = (
        f'<script src="/analytics.js?v=20260913" data-measurement-id="{E(ANALYTICS_ID, quote=True)}" '
        'data-page-location="https://dxtrl.com/dealer-marketing/" defer></script>'
        if ANALYTICS_ID else ''
    )
    marketing_html = (SRC / 'pages/dealer-marketing.html').read_text(encoding='utf-8')
    marketing_target.write_text(marketing_html.replace('<!-- DEALER_MARKETING_ANALYTICS -->', marketing_analytics), encoding='utf-8')

    # Genba AX: standalone deployment imported from the published source LP.
    genba_target = OUT / 'genba-ax' / 'index.html'
    genba_target.parent.mkdir(parents=True, exist_ok=True)
    genba_analytics = (
        f'<script src="/analytics.js?v=20260913" data-measurement-id="{E(ANALYTICS_ID, quote=True)}" '
        'data-page-location="https://dxtrl.com/genba-ax/" defer></script>'
        if ANALYTICS_ID else ''
    )
    genba_html = (SRC / 'pages/genba-ax.html').read_text(encoding='utf-8')
    if RECAPTCHA_ENABLED:
        genba_html = genba_html.replace('<div id="genba-root">', f'<div id="genba-root" data-recaptcha-site-key="{E(RECAPTCHA_SITE_KEY, quote=True)}">', 1)
    genba_target.write_text(genba_html.replace('<!-- GENBA_AX_ANALYTICS -->', genba_analytics), encoding='utf-8')
    shutil.copy2(SRC / 'genba-ax-source/dxtrl-chatgpt-guide.pdf', genba_target.parent / 'dxtrl-chatgpt-guide.pdf')

    public_pages = sorted(p for p in OUT.rglob('index.html'))
    sitemap_urls = ''.join('<url><loc>https://dxtrl.com/' + E(p.parent.relative_to(OUT).as_posix().strip('.') + '/', quote=True).lstrip('/') + '</loc></url>' for p in public_pages)
    (OUT / 'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + sitemap_urls + '</urlset>', encoding='utf-8')
    (OUT / 'robots.txt').write_text('User-agent: *\nAllow: /\nSitemap: https://dxtrl.com/sitemap.xml\n', encoding='utf-8')
    print(f'Built {len(list(OUT.rglob("*.html")))} pages, including {len(articles)} complete news articles.')
