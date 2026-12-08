import { Resend } from 'resend'
import { createClient } from '@supabase/supabase-js'

const resend = new Resend(process.env.RESEND_API_KEY)

// Resend's API is rate-limited to ~2 requests/second on this account. Firing one
// resend.emails.send() per recipient in parallel (the old approach) blew straight
// through that past the first couple of recipients, so most of a bulk send just
// silently failed with no retry — which is exactly why a 50-recipient offer only
// showed a handful of "Delivered" rows in the Resend dashboard. Use the batch
// endpoint instead (up to 100 personalized emails in one API call) and pace the
// batch calls themselves so a very large list still respects the rate limit.
const BATCH_SIZE = 100
const BATCH_PAUSE_MS = 600
const sleep = ms => new Promise(r => setTimeout(r, ms))
const chunk = (arr, size) => { const out = []; for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size)); return out }

export async function POST(req) {
  try {
    const { products, subject, headline, message, ctaText, footer, targetClients } = await req.json()
    const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY)

    // Use targetClients if provided, otherwise get all approved clients
    let clients
    if (targetClients?.length) {
      clients = targetClients
    } else {
      const { data } = await supabase.from('clients').select('email, contact_name, business_name')
      clients = data
    }
    if (!clients?.length) return Response.json({ error: 'No clients found' }, { status: 400 })

    const productRows = products.map(p => {
      const hasOffer = typeof p.offer_price === 'number' && p.offer_price > 0 && p.offer_price < p.price
      const off = hasOffer ? Math.round((1 - p.offer_price / p.price) * 100) : 0
      const priceHtml = hasOffer
        ? `<span style="font-size:13px;font-weight:400;color:#aaa;text-decoration:line-through;margin-right:8px">$${p.price?.toLocaleString()}</span><span style="font-size:20px;font-weight:900;color:#166534">$${p.offer_price.toLocaleString()}</span><span style="font-size:11px;font-weight:400;color:#aaa">/unit</span>`
        : `<span style="font-size:20px;font-weight:900;color:#111">$${p.price?.toLocaleString()}</span><span style="font-size:11px;font-weight:400;color:#aaa">/unit</span>`
      return `
      <tr>
        <td style="padding:16px;border-bottom:1px solid #f0f0f0;vertical-align:top;width:80px">
          ${p.image_url
            ? `<img src="${p.image_url}" width="72" height="72" style="object-fit:contain;border-radius:6px;background:#f8f8f8;display:block"/>`
            : `<div style="width:72px;height:72px;background:#f0f2f4;border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:22px;font-weight:700;color:#8b909a">${(p.name || '?').charAt(0).toUpperCase()}</div>`
          }
        </td>
        <td style="padding:16px;border-bottom:1px solid #f0f0f0;vertical-align:top">
          ${p.brand ? `<div style="font-size:10px;font-weight:700;color:#2d7dd2;letter-spacing:0.1em;text-transform:uppercase;margin-bottom:4px">${p.brand}</div>` : ''}
          <div style="font-size:15px;font-weight:700;color:#111;margin-bottom:4px">${p.name}</div>
          ${p.description ? `<div style="font-size:12px;color:#888;line-height:1.5;margin-bottom:8px">${p.description.slice(0,120)}${p.description.length > 120 ? '...' : ''}</div>` : ''}
          <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center">
            ${priceHtml}
            ${hasOffer ? `<span style="font-size:11px;color:#166534;background:rgba(22,163,74,0.1);border:0.5px solid rgba(22,163,74,0.25);padding:3px 10px;border-radius:20px;font-weight:700;align-self:center">${off}% off</span>` : ''}
            ${p.moq ? `<span style="font-size:11px;color:#2d7dd2;background:rgba(45,125,210,0.08);border:0.5px solid rgba(45,125,210,0.2);padding:3px 10px;border-radius:20px;font-weight:600;align-self:center">Min. ${p.moq} units</span>` : ''}
            ${p.stock ? `<span style="font-size:11px;color:#2a7d4f;background:rgba(42,125,79,0.08);border:0.5px solid rgba(42,125,79,0.2);padding:3px 10px;border-radius:20px;font-weight:600;align-self:center">${p.stock} in stock</span>` : ''}
          </div>
        </td>
      </tr>
    `}).join('')

    const buildHtml = (clientName) => `<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f4f5f7;font-family:-apple-system,BlinkMacSystemFont,'Helvetica Neue',Arial,sans-serif">
  <div style="max-width:600px;margin:0 auto;padding:32px 16px">

    <!-- HEADER -->
    <div style="background:#111;border-radius:10px 10px 0 0;padding:28px 32px;display:flex;justify-content:space-between;align-items:center">
      <div>
        <div style="font-size:10px;letter-spacing:0.25em;color:#555;text-transform:uppercase;margin-bottom:4px">Corp · Distributors</div>
        <div style="font-size:24px;font-weight:900;color:#fff;letter-spacing:0.12em">LEVAM<span style="color:#2d7dd2">CORP</span></div>
      </div>
      <div style="font-size:10px;color:#555;text-align:right;line-height:1.8">
        Doral, FL 33178<br>partners@levamcorp.com
      </div>
    </div>
    <div style="height:3px;background:#2d7dd2"></div>

    <!-- HERO -->
    <div style="background:#fff;padding:36px 32px 28px;text-align:center;border-left:1px solid #eee;border-right:1px solid #eee">
      <div style="display:inline-block;background:rgba(45,125,210,0.08);border:0.5px solid rgba(45,125,210,0.2);color:#2d7dd2;font-size:10px;font-weight:700;letter-spacing:0.15em;text-transform:uppercase;padding:5px 16px;border-radius:20px;margin-bottom:16px">Exclusive Partner Offer</div>
      <h1 style="font-size:28px;font-weight:900;color:#111;margin:0 0 12px;letter-spacing:-0.02em;line-height:1.2">${headline}</h1>
      <p style="font-size:14px;color:#888;line-height:1.7;margin:0 0 24px;max-width:440px;margin-left:auto;margin-right:auto">Hi ${clientName}, ${message}</p>
    </div>

    <!-- PRODUCTS -->
    <div style="background:#fff;border-left:1px solid #eee;border-right:1px solid #eee;padding:0 32px">
      <div style="font-size:9px;font-weight:700;color:#aaa;text-transform:uppercase;letter-spacing:0.15em;padding:16px 0 8px;border-top:1px solid #f0f0f0">Featured products</div>
      <table style="width:100%;border-collapse:collapse">
        ${productRows}
      </table>
    </div>

    <!-- CTA -->
    <div style="background:#fff;border-left:1px solid #eee;border-right:1px solid #eee;padding:28px 32px;text-align:center">
      <a href="https://www.levamcorp.com/portal/catalog" style="display:inline-block;background:#111;color:#fff;font-size:13px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;text-decoration:none;padding:14px 36px;border-radius:4px">${ctaText || 'Browse catalog & place order'}</a>
      <p style="font-size:11px;color:#bbb;margin:16px 0 0">Login to your partner portal to order at wholesale prices</p>
    </div>

    <!-- FOOTER -->
    <div style="background:#f8f9fa;border:1px solid #eee;border-radius:0 0 10px 10px;padding:20px 32px;text-align:center">
      <p style="font-size:11px;color:#aaa;margin:0 0 8px;line-height:1.7">${footer || 'Levam Corp Distributors · 6315 NW 99th Ave, Doral, FL 33178'}</p>
      <p style="font-size:10px;color:#ccc;margin:0">You received this because you are an approved Levam Corp partner.<br>Reply to this email to unsubscribe.</p>
    </div>

  </div>
</body>
</html>`

    // Send to all clients, in paced batches (see BATCH_SIZE/BATCH_PAUSE_MS above)
    const emails = clients.map(client => ({
      from: 'Levam Corp <partners@levamcorp.com>',
      to: client.email,
      subject,
      html: buildHtml(client.contact_name || client.business_name || 'Partner'),
    }))

    let sent = 0, failed = 0
    const batches = chunk(emails, BATCH_SIZE)
    for (let i = 0; i < batches.length; i++) {
      try {
        const { data, error } = await resend.batch.send(batches[i])
        if (error) failed += batches[i].length
        else sent += data?.data?.length || batches[i].length
      } catch {
        failed += batches[i].length
      }
      if (i < batches.length - 1) await sleep(BATCH_PAUSE_MS)
    }

    return Response.json({ success: true, sent, failed, total: clients.length })
  } catch (err) {
    return Response.json({ error: err.message }, { status: 500 })
  }
}
