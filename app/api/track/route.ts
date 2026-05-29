import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import * as cheerio from 'cheerio'
import { isTakealotUrl, normaliseTakealotUrl } from '@/lib/utils'

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

const SCRAPE_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'en-ZA,en;q=0.9',
}

async function scrapeProduct(url: string): Promise<{
  title: string | null
  image_url: string | null
  price: number | null
}> {
  try {
    const res = await fetch(url, { headers: SCRAPE_HEADERS, next: { revalidate: 0 } })
    if (!res.ok) return { title: null, image_url: null, price: null }

    const html = await res.text()
    const $ = cheerio.load(html)

    // Strategy 1: JSON-LD Product schema
    let price: number | null = null
    let title: string | null = null
    let image_url: string | null = null

    $('script[type="application/ld+json"]').each((_, el) => {
      if (price !== null) return
      try {
        const data = JSON.parse($(el).html() ?? '{}')
        const candidates = Array.isArray(data) ? data : [data]
        for (const item of candidates) {
          if (item['@type'] === 'Product') {
            title = item.name ?? null
            const img = item.image
            image_url = Array.isArray(img) ? img[0] : (img ?? null)
            const offers = item.offers
            if (offers) {
              const offerList = Array.isArray(offers) ? offers : [offers]
              const firstOffer = offerList[0]
              const raw = parseFloat(firstOffer?.price)
              if (!isNaN(raw)) price = raw
            }
            break
          }
        }
      } catch {}
    })

    // Strategy 2: meta / og tags for image and title
    if (!title) {
      title =
        $('meta[property="og:title"]').attr('content') ??
        $('h1').first().text().trim() ??
        null
    }
    if (!image_url) {
      image_url = $('meta[property="og:image"]').attr('content') ?? null
    }

    // Strategy 3: CSS selectors for price
    if (price === null) {
      const priceSelectors = [
        '[class*="buybox-price"]',
        '[class*="price_module"]',
        '[data-ref="price"]',
        '.price',
        '[class*="Price"]',
      ]
      for (const sel of priceSelectors) {
        const el = $(sel).first()
        if (el.length) {
          const raw = el.text().replace(/[^0-9.]/g, '')
          const parsed = parseFloat(raw)
          if (!isNaN(parsed) && parsed > 0) {
            price = parsed
            break
          }
        }
      }
    }

    return { title, image_url, price }
  } catch {
    return { title: null, image_url: null, price: null }
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const rawUrl: string = body.url ?? ''

    if (!rawUrl) {
      return NextResponse.json({ error: 'URL is required' }, { status: 400 })
    }

    if (!isTakealotUrl(rawUrl)) {
      return NextResponse.json(
        { error: 'Only Takealot product URLs are supported' },
        { status: 400 }
      )
    }

    const url = normaliseTakealotUrl(rawUrl)

    // Check if already tracked
    const { data: existing } = await supabaseAdmin
      .from('products')
      .select('id')
      .eq('url', url)
      .maybeSingle()

    if (existing) {
      return NextResponse.json({ productId: existing.id })
    }

    // Scrape initial data
    const scraped = await scrapeProduct(url)

    const { data: product, error } = await supabaseAdmin
      .from('products')
      .insert({
        url,
        title: scraped.title,
        image_url: scraped.image_url,
        current_price: scraped.price,
      })
      .select('id')
      .single()

    if (error) {
      console.error('Insert error:', error)
      return NextResponse.json({ error: 'Failed to save product' }, { status: 500 })
    }

    // Seed the first price history entry
    if (scraped.price !== null) {
      await supabaseAdmin.from('price_history').insert({
        product_id: product.id,
        price: scraped.price,
      })
    }

    return NextResponse.json({ productId: product.id }, { status: 201 })
  } catch (err) {
    console.error('Track error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
