import { Resend } from 'resend';

const FIELDS = ['name', 'email', 'company', 'phone', 'message'];
const LABELS = { name: 'お名前', email: 'メールアドレス', company: '会社名', phone: 'お電話番号', message: 'お問い合わせ内容' };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LIMITS = { name: 120, email: 200, company: 200, phone: 30, message: 4000 };

function sanitize(value, max) {
  if (typeof value !== 'string') return '';
  let out = '';
  const normalized = value.split('\r\n').join('\n');
  for (const ch of normalized) {
    const code = ch.charCodeAt(0);
    if (code < 32 && code !== 10) continue;
    if (code === 127) continue;
    out += ch;
  }
  return out.trim().slice(0, max);
}

function escapeHtml(value) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

async function checkRecaptcha(token) {
  if (typeof token !== 'string' || !token || token.length > 4096) return 'rejected';
  const secret = process.env.CONTACT_RECAPTCHA_SECRET_KEY;
  if (!secret) return 'unavailable';
  const hostnames = (process.env.CONTACT_RECAPTCHA_HOSTS || 'dxtrl.com,www.dxtrl.com')
    .split(',').map(host => host.trim().toLowerCase()).filter(Boolean);
  try {
    const result = await fetch('https://www.google.com/recaptcha/api/siteverify', {
      method: 'POST',
      body: new URLSearchParams({ secret, response: token }),
      signal: AbortSignal.timeout(4000)
    });
    if (!result.ok) return 'unavailable';
    const assessment = await result.json();
    if (assessment['error-codes']?.some(code =>
      ['missing-input-secret', 'invalid-input-secret'].includes(code))) return 'unavailable';
    return assessment.success === true && assessment.action === 'contact' &&
      typeof assessment.hostname === 'string' && hostnames.includes(assessment.hostname.toLowerCase()) &&
      typeof assessment.score === 'number' && assessment.score >= 0.5 ? 'accepted' : 'rejected';
  } catch {
    return 'unavailable';
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const body = typeof req.body === 'object' && req.body ? req.body : {};

  // Genba AX guide requests collect only the declared three fields plus consent.
  // They use the established corporate contact delivery route and CAPTCHA policy.
  const guide = body.source === 'genba-guide';
  if (guide) {
    const site = req.headers?.['sec-fetch-site'];
    if (site && site !== 'same-origin') return res.status(403).json({ error: '同じサイトからお申し込みください。' });
    if (body.consent !== true) return res.status(400).json({ error: '個人情報の取り扱いへの同意が必要です。' });
    if (JSON.stringify(body).length > 8192) return res.status(413).json({ error: '入力内容が長すぎます。' });
    for (const key of ['name', 'company', 'email']) {
      if (typeof body[key] !== 'string' || /[\x00-\x1f\x7f]/.test(body[key])) {
        return res.status(400).json({ error: '入力内容をご確認ください。' });
      }
    }
  }

  if (typeof body.company_url === 'string' && body.company_url.trim() !== '') {
    return res.status(200).json({ ok: true });
  }

  const fields = guide ? FIELDS.filter(key => key !== 'phone') : FIELDS;
  const data = Object.fromEntries(fields.map(key => [key, sanitize(body[key],
    guide && key === 'name' ? 80 : guide && key === 'company' ? 120 : LIMITS[key])]));
  if (guide) data.message = '現場AX 完全ガイド（PDF）資料請求・個人情報の取り扱いに同意済み';

  const missing = fields.filter(key => !data[key]);
  if (missing.length) {
    return res.status(400).json({ error: `${missing.map(k => LABELS[k]).join('、')} を入力してください。` });
  }
  if (!EMAIL_RE.test(data.email)) {
    return res.status(400).json({ error: 'メールアドレスの形式を確認してください。' });
  }

  if (process.env.CONTACT_RECAPTCHA_ENABLED === '1') {
    const result = await checkRecaptcha(body.recaptcha_token);
    if (result !== 'accepted') {
      if (result === 'unavailable') console.error('Contact reCAPTCHA verification unavailable');
      return res.status(result === 'unavailable' ? 503 : 403).json({
        error: '送信の確認ができませんでした。時間を置いて再度お試しいただくか、お電話でお問い合わせください。'
      });
    }
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.error('RESEND_API_KEY is not set');
    return res.status(500).json({ error: 'サーバー設定が完了していません。' });
  }
  const to = (process.env.CONTACT_TO_EMAIL || '').split(',').map(s => s.trim()).filter(Boolean);
  if (!to.length) {
    console.error('CONTACT_TO_EMAIL is not set');
    return res.status(500).json({ error: 'サーバー設定が完了していません。' });
  }
  const from = process.env.CONTACT_FROM_EMAIL || 'DXTRL Website <noreply@dxtrl.com>';

  const lines = fields.map(key => `${LABELS[key]}: ${data[key]}`).join('\n');
  const subject = `[DXTRL ${guide ? '現場AX 資料請求' : 'お問い合わせ'}] ${data.name} 様 / ${data.company}`;
  const intro = guide ? 'DXTRL 現場AX 完全ガイドの資料請求フォームより受信しました。' : 'DXTRLコーポレートサイトのお問い合わせフォームより受信しました。';
  const text = `${intro}\n\n${lines}\n\n---\n返信は上記メールアドレスへ直接お送りください。`;
  const rows = fields.map(key => `<tr><th align="left" style="padding:8px 16px 8px 0;color:#56625b;font-weight:600;white-space:nowrap;vertical-align:top">${LABELS[key]}</th><td style="padding:8px 0;white-space:pre-wrap">${escapeHtml(data[key])}</td></tr>`).join('');
  const html = `<div style="font-family:'Noto Sans JP',sans-serif;color:#16211d;line-height:1.7"><p>${intro}</p><table cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin-top:16px">${rows}</table><p style="margin-top:24px;color:#56625b;font-size:12px">返信は上記メールアドレスへ直接お送りください。</p></div>`;

  const resend = new Resend(apiKey);
  const { data: sent, error: emailError } = await resend.emails.send({
    from,
    to,
    replyTo: data.email,
    subject,
    text,
    html
  });
  if (emailError) {
    console.error('Resend error', emailError);
    return res.status(502).json({ error: '送信に失敗しました。時間を置いて再度お試しください。' });
  }

  const slackUrl = process.env.SLACK_WEBHOOK_URL;
  if (slackUrl) {
    try {
      const slackValue = value => guide ? escapeHtml(value) : value;
      const summary = `${slackValue(data.name)} 様 (${slackValue(data.company)}) より${guide ? '現場AX 資料請求' : '新規お問い合わせ'}`;
      const blocks = [
        {
          type: 'header',
          text: { type: 'plain_text', text: guide ? ':mailbox_with_mail: 現場AX 完全ガイド 資料請求' : ':mailbox_with_mail: DXTRLコーポレートサイトに新規お問い合わせ', emoji: true }
        },
        {
          type: 'section',
          fields: [
            { type: 'mrkdwn', text: `*お名前*\n${slackValue(data.name)}` },
            { type: 'mrkdwn', text: `*会社名*\n${slackValue(data.company)}` },
            { type: 'mrkdwn', text: guide ? `*メールアドレス*\n${escapeHtml(data.email)}` : `*メールアドレス*\n<mailto:${data.email}|${data.email}>` },
            ...(guide ? [] : [{ type: 'mrkdwn', text: `*お電話番号*\n${data.phone}` }])
          ]
        },
        {
          type: 'section',
          text: { type: 'mrkdwn', text: `*お問い合わせ内容*\n${data.message}` }
        },
        {
          type: 'context',
          elements: [
            { type: 'mrkdwn', text: `:clock3: ${new Date().toLocaleString('ja-JP', { timeZone: 'Asia/Tokyo' })} ｜ Resend ID: \`${sent?.id || 'n/a'}\`` }
          ]
        }
      ];
      const slackResponse = await fetch(slackUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: summary, blocks })
      });
      if (!slackResponse.ok) console.error('Slack webhook non-2xx', slackResponse.status, await slackResponse.text().catch(() => ''));
    } catch (slackErr) {
      console.error('Slack webhook error', slackErr);
    }
  }

  return res.status(200).json({ ok: true, id: sent?.id || null });
}
