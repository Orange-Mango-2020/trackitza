import { createClient } from '@/lib/supabase-server'
import URLInput from '@/components/URLInput'
import ProductCard from '@/components/ProductCard'
import { TrendingDown, Bell, BarChart2 } from 'lucide-react'
import type { Product, PriceHistory } from '@/lib/supabase'

type ProductWithHistory = Product & { price_history: PriceHistory[] }

const HOW_IT_WORKS = [
  {
    icon: <BarChart2 className="h-6 w-6 text-brand-600" />,
    title: 'Paste a Takealot URL',
    description: 'Copy any Takealot product link and paste it into the tracker.',
  },
  {
    icon: <TrendingDown className="h-6 w-6 text-brand-600" />,
    title: 'We track the price',
    description: 'Our scraper checks the price daily and logs every change.',
  },
  {
    icon: <Bell className="h-6 w-6 text-brand-600" />,
    title: 'Get notified',
    description: 'Set a target price and we\'ll email you the moment it drops.',
  },
]

export default async function HomePage() {
  const supabase = await createClient()

  const { data: products } = await supabase
    .from('products')
    .select('*, price_history(price, recorded_at)')
    .order('created_at', { ascending: false })
    .limit(6)

  const recentProducts = (products as ProductWithHistory[] | null) ?? []

  return (
    <div className="flex flex-col">
      {/* Hero */}
      <section className="bg-gradient-to-br from-brand-600 to-brand-800 px-4 py-20 text-white">
        <div className="mx-auto max-w-3xl text-center">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/20 px-4 py-1.5 text-sm font-medium backdrop-blur-sm">
            <span className="h-2 w-2 rounded-full bg-green-300 animate-pulse" />
            Free price tracking for South Africa
          </div>
          <h1 className="mb-5 text-4xl font-extrabold leading-tight sm:text-5xl">
            Never overpay on&nbsp;
            <span className="text-green-300">Takealot</span>
            &nbsp;again
          </h1>
          <p className="mb-10 text-lg text-green-100">
            Paste a product URL, track the price history, and get an email the
            moment the price drops below your target.
          </p>
          <URLInput />
        </div>
      </section>

      {/* How it works */}
      <section className="bg-brand-50 px-4 py-16">
        <div className="mx-auto max-w-4xl">
          <h2 className="mb-10 text-center text-2xl font-bold text-gray-900">
            How it works
          </h2>
          <div className="grid gap-6 sm:grid-cols-3">
            {HOW_IT_WORKS.map((step, i) => (
              <div key={i} className="card p-6">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-brand-100">
                  {step.icon}
                </div>
                <h3 className="mb-1 font-semibold text-gray-900">{step.title}</h3>
                <p className="text-sm text-gray-500">{step.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Recently tracked */}
      {recentProducts.length > 0 && (
        <section className="px-4 py-16">
          <div className="mx-auto max-w-5xl">
            <h2 className="mb-8 text-2xl font-bold text-gray-900">
              Recently tracked
            </h2>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {recentProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  )
}
