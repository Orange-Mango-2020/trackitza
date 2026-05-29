import Link from 'next/link'
import Image from 'next/image'
import { TrendingDown } from 'lucide-react'
import { formatRand, priceDrop } from '@/lib/utils'
import type { Product, PriceHistory } from '@/lib/supabase'

interface ProductCardProps {
  product: Product & { price_history: Pick<PriceHistory, 'price' | 'recorded_at'>[] }
}

export default function ProductCard({ product }: ProductCardProps) {
  const history = product.price_history ?? []
  const sorted = [...history].sort(
    (a, b) => new Date(a.recorded_at).getTime() - new Date(b.recorded_at).getTime()
  )
  const firstPrice = sorted[0]?.price ?? null
  const drop =
    firstPrice && product.current_price
      ? priceDrop(product.current_price, firstPrice)
      : 0

  return (
    <Link
      href={`/product/${product.id}`}
      className="card group flex flex-col overflow-hidden transition hover:shadow-md hover:-translate-y-0.5"
    >
      <div className="relative h-44 w-full bg-gray-50">
        {product.image_url ? (
          <Image
            src={product.image_url}
            alt={product.title ?? 'Product'}
            fill
            className="object-contain p-4"
            sizes="(max-width: 768px) 100vw, 33vw"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-gray-300 text-4xl">
            🛒
          </div>
        )}
        {drop > 0 && (
          <div className="absolute left-3 top-3 badge-drop">
            <TrendingDown className="h-3 w-3" />
            {drop}% off
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="mb-2 line-clamp-2 text-sm font-semibold text-gray-800 group-hover:text-brand-700 transition">
          {product.title ?? 'Product'}
        </h3>
        <div className="mt-auto flex items-end justify-between">
          <div>
            <p className="text-xs text-gray-400">Current price</p>
            <p className="text-xl font-bold text-gray-900">
              {formatRand(product.current_price)}
            </p>
          </div>
          {firstPrice && product.current_price && firstPrice !== product.current_price && (
            <div className="text-right">
              <p className="text-xs text-gray-400">Was</p>
              <p className="text-sm font-medium text-gray-400 line-through">
                {formatRand(firstPrice)}
              </p>
            </div>
          )}
        </div>
      </div>
    </Link>
  )
}
