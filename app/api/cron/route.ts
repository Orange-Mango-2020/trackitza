/**
 * Vercel Cron endpoint — called daily to update all product prices
 * and fire price-drop alerts.
 *
 * Add to vercel.json:
 *   { "crons": [{ "path": "/api/cron", "schedule": "0 8 * * *" }] }
 *
 * Protect with CRON_SECRET env var matched against Authorization header.
 */
import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import * as cheerio from 'cheerio'
import { Resend } from 'resend'

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

const resend = new Resend(process.env.RESEND_API_KEY)

const SCRAPE_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
}

async function fetchPrice(url: string): Promise<number | null> {
  try {
    const res = await fetch(url, { headers: SCRAPE_HEADERS, next: { revalidate: 0 } })
    if (!res.ok) return null
    const html = await res.text()
    const $ = cheerio.load(html)

    // JSON-LD first
    let price: number | null = null
    $('script[type="application/ld+json"]').each((_, el) => {
      if (price !== null) return
      try {
        const data = JSON.parse($(el).html() ?? '{}')
        const items = Array.isArray(data) ? data : [data]
        for (const item of items) {
          if (item['@type'] === 'Product') {
            const offers = Array.isArray(item.offers) ? item.offers[0] : item.offers
            const raw = parseFloat(offers?.price)
            if (!isNaN(raw)) price = raw
          }
        }
      } catch {}
    })

    if (price !== null) return price

    const priceSelectors = [
      '[class*="buybox-price"]',
      '[class*="price_module"]',
      '[data-ref="price"]',
    ]
    for (const sel of priceSelectors) {
      const el = $(sel).first()
      if (el.length) {
        const raw = el.text().replace(/[^0-9.]/g, '')
        const parsed = parseFloat(raw)
        if (!isNaN(parsed) && parsed > 0) return parsed
      }
    }

    return null
  } catch {
    return null
  }
}

async function sendAlertEmail(
  email: string,
  productTitle: string,
  productUrl: string,
  targetPrice: number,
  currentPrice: number,
  productId: string
) {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'https://trackitza.vercel.app'
  const productPageUrl = `${appUrl}/product/${productId}`

  await resend.emails.send({
    from: 'Track It ZA <alerts@trackitza.co.za>',
    to: [email],
    subject: `Price drop alert: ${productTitle}`,
    html: `
      <div style="font-family: system-ui, sans-serif; max-width: 560px; margin: 0 auto;">
        <div style="background: #16a34a; padding: 24px 32px; border-radius: 12px 12px 0 0;">
          <h1 style="color: white; margin: 0; font-size: 22px;">Price Drop Alert 🎉</h1>
        </div>
        <div style="background: #f0fdf4; padding: 24px 32px; border: 1px solid #bbf7d0; border-top: none; border-radius: 0 0 12px 12px;">
          <p style="color: #166534; margin-top: 0;"><strong>${productTitle}</strong> has dropped to your target price!</p>
          <table style="width: 100%; border-collapse: collapse; margin: 16px 0;">
            <tr>
              <td style="padding: 8px 0; color: #6b7280;">Current price</td>
              <td style="padding: 8px 0; text-align: right; color: #16a34a; font-size: 24px; font-weight: 800;">
                R ${currentPrice.toFixed(2)}
              </td>
            </tr>
            <tr>
              <td style="padding: 8px 0; color: #6b7280; border-top: 1px solid #d1fae5;">Your target</td>
              <td style="padding: 8px 0; border-top: 1px solid #d1fae5; text-align: right; color: #374151;">
                R ${targetPrice.toFixed(2)}
              </td>
            </tr>
          </table>
          <div style="display: flex; gap: 12px; margin-top: 20px;">
            <a href="${productPageUrl}" style="display: inline-block; background: #16a34a; color: white; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: 600;">
              View price history
            </a>
            <a href="${productUrl}" style="display: inline-block; background: white; color: #16a34a; border: 1px solid #16a34a; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: 600;">
              Buy on Takealot
            </a>
          </div>
          <p style="color: #9ca3af; font-size: 12px; margin-top: 24px; margin-bottom: 0;">
            You're receiving this because you set a price alert on Track It ZA.
          </p>
        </div>
      </div>
    `,
  })
}

export async function GET(request: Request) {
  // Verify cron secret
  const authHeader = request.headers.get('authorization')
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { data: products } = await supabaseAdmin
    .from('products')
    .select('id, url, title, current_price')

  if (!products?.length) {
    return NextResponse.json({ updated: 0 })
  }

  let updatedCount = 0
  const results: { id: string; old: number | null; new: number | null }[] = []

  for (const product of products) {
    const newPrice = await fetchPrice(product.url)
    if (newPrice === null) continue

    const oldPrice = product.current_price

    // Update current price
    await supabaseAdmin
      .from('products')
      .update({ current_price: newPrice })
      .eq('id', product.id)

    // Log to price history
    await supabaseAdmin.from('price_history').insert({
      product_id: product.id,
      price: newPrice,
    })

    results.push({ id: product.id, old: oldPrice, new: newPrice })
    updatedCount++

    // Check for triggered alerts
    const { data: alerts } = await supabaseAdmin
      .from('alerts')
      .select('id, email, target_price')
      .eq('product_id', product.id)
      .eq('triggered', false)
      .lte('target_price', newPrice === null ? 999999 : newPrice + 0.01)

    // Alerts where new price <= target_price
    const triggeredAlerts = (alerts ?? []).filter((a) => newPrice <= a.target_price)

    for (const alert of triggeredAlerts) {
      try {
        await sendAlertEmail(
          alert.email,
          product.title ?? product.url,
          product.url,
          alert.target_price,
          newPrice,
          product.id
        )
        await supabaseAdmin
          .from('alerts')
          .update({ triggered: true })
          .eq('id', alert.id)
      } catch (err) {
        console.error('Failed to send alert email:', err)
      }
    }

    // Throttle between requests
    await new Promise((r) => setTimeout(r, 1000))
  }

  return NextResponse.json({ updated: updatedCount, results })
}
