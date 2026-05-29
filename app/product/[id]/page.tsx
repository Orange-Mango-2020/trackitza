import { createClient } from '@/lib/supabase-server'
import { notFound } from 'next/navigation'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowLeft, TrendingDown, TrendingUp, Minus } from 'lucide-react'
import PriceChart from '@/components/PriceChart'
import AlertForm from '@/components/AlertForm'
import { formatRand, formatDate } from '@/lib/utils'

interface PageProps {
  params: Promise<{ id: string }>
}

export default async function ProductPage({ params }: PageProps) {
  const { id } = await params
  const supabase = await createClient()

  const { data: product } = await supabase
    .from('products')
    .select('*')
    .eq('id', id)
    .single()

  if (!product) notFound()

  const { data: history } = await supabase
    .from('price_history')
    .select('price, recorded_at')
    .eq('product_id', id)
    .order('recorded_at', { ascending: true })

  const priceHistory = history ?? []
  const prices = priceHistory.map((h) => h.price)
  const minPrice = prices.length ? Math.min(...prices) : null
  const maxPrice = prices.length ? Math.max(...prices) : null
  const firstPrice = priceHistory[0]?.price ?? null
  const currentPrice = product.current_price

  let trendIcon = <Minus className="h-4 w-4 text-gray-400" />
  let trendText = 'No change'
  let trendColor = 'text-gray-500'

  if (firstPrice && currentPrice) {
    if (currentPrice < firstPrice) {
      trendIcon = <TrendingDown className="h-4 w-4 text-brand-600" />
      trendText = `Down from ${formatRand(firstPrice)}`
      trendColor = 'text-brand-600'
    } else if (currentPrice > firstPrice) {
      trendIcon = <TrendingUp className="h-4 w-4 text-red-500" />
      trendText = `Up from ${formatRand(firstPrice)}`
      trendColor = 'text-red-500'
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <Link
        href="/"
        className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 hover:text-gray-900 transition"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to home
      </Link>

      <div className="grid gap-8 lg:grid-cols-3">
        {/* Left: Product info */}
        <div className="lg:col-span-2 flex flex-col gap-6">
          <div className="card p-6">
            <div className="flex gap-5">
              {product.image_url && (
                <div className="relative h-28 w-28 flex-none overflow-hidden rounded-xl border border-gray-100">
                  <Image
                    src={product.image_url}
                    alt={product.title ?? 'Product image'}
                    fill
                    className="object-contain"
                    sizes="112px"
                  />
                </div>
              )}
              <div className="flex-1 min-w-0">
                <h1 className="text-lg font-bold leading-snug text-gray-900 line-clamp-3">
                  {product.title ?? 'Untitled product'}
                </h1>
                <a
                  href={product.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 inline-block text-xs text-brand-600 hover:underline truncate max-w-full"
                >
                  View on Takealot →
                </a>
                <div className="mt-3 flex items-end gap-3">
                  <span className="text-3xl font-extrabold text-gray-900">
                    {formatRand(currentPrice)}
                  </span>
                  <span className={`mb-1 flex items-center gap-1 text-sm font-medium ${trendColor}`}>
                    {trendIcon}
                    {trendText}
                  </span>
                </div>
                <p className="mt-1 text-xs text-gray-400">
                  Tracked since {formatDate(product.created_at)}
                </p>
              </div>
            </div>
          </div>

          {/* Price stats */}
          {prices.length > 0 && (
            <div className="grid grid-cols-3 gap-4">
              {[
                { label: 'Lowest price', value: formatRand(minPrice), color: 'text-brand-700' },
                { label: 'Highest price', value: formatRand(maxPrice), color: 'text-red-600' },
                { label: 'Data points', value: String(prices.length), color: 'text-gray-700' },
              ].map((stat) => (
                <div key={stat.label} className="card p-4 text-center">
                  <p className="text-xs text-gray-500">{stat.label}</p>
                  <p className={`mt-1 text-lg font-bold ${stat.color}`}>{stat.value}</p>
                </div>
              ))}
            </div>
          )}

          {/* Chart */}
          <div className="card p-6">
            <h2 className="mb-4 text-base font-semibold text-gray-900">
              Price history
            </h2>
            {priceHistory.length < 2 ? (
              <div className="flex h-48 items-center justify-center text-sm text-gray-400">
                Not enough data yet — check back after the next daily scrape.
              </div>
            ) : (
              <PriceChart data={priceHistory} />
            )}
          </div>
        </div>

        {/* Right: Alert form */}
        <div>
          <AlertForm productId={product.id} currentPrice={currentPrice} />
        </div>
      </div>
    </div>
  )
}
