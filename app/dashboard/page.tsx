import { createClient } from '@/lib/supabase-server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import ProductCard from '@/components/ProductCard'
import { Bell, Package, TrendingDown } from 'lucide-react'
import { formatRand, formatDate } from '@/lib/utils'
import type { Product, Alert } from '@/lib/supabase'

type AlertWithProduct = Alert & { products: Product | null }

export default async function DashboardPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect('/')

  const [{ data: products }, { data: alerts }] = await Promise.all([
    supabase
      .from('products')
      .select('*, price_history(price, recorded_at)')
      .order('created_at', { ascending: false }),
    supabase
      .from('alerts')
      .select('*, products(*)')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false }),
  ])

  const trackedProducts = products ?? []
  const userAlerts = (alerts as AlertWithProduct[] | null) ?? []
  const activeAlerts = userAlerts.filter((a) => !a.triggered)

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-sm text-gray-500">
            Signed in as {user.email}
          </p>
        </div>
        <Link href="/" className="btn-primary">
          + Track new product
        </Link>
      </div>

      {/* Stats */}
      <div className="mb-8 grid grid-cols-2 gap-4 sm:grid-cols-3">
        <div className="card p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50">
              <Package className="h-5 w-5 text-brand-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">{trackedProducts.length}</p>
              <p className="text-xs text-gray-500">Tracked products</p>
            </div>
          </div>
        </div>
        <div className="card p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-50">
              <Bell className="h-5 w-5 text-amber-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">{activeAlerts.length}</p>
              <p className="text-xs text-gray-500">Active alerts</p>
            </div>
          </div>
        </div>
        <div className="card p-5 col-span-2 sm:col-span-1">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-green-50">
              <TrendingDown className="h-5 w-5 text-brand-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">
                {userAlerts.filter((a) => a.triggered).length}
              </p>
              <p className="text-xs text-gray-500">Alerts triggered</p>
            </div>
          </div>
        </div>
      </div>

      {/* Active Alerts */}
      {activeAlerts.length > 0 && (
        <section className="mb-10">
          <h2 className="mb-4 text-lg font-semibold text-gray-900">Active price alerts</h2>
          <div className="flex flex-col gap-3">
            {activeAlerts.map((alert) => (
              <div key={alert.id} className="card flex items-center justify-between gap-4 p-4">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-gray-900 text-sm">
                    {alert.products?.title ?? 'Product'}
                  </p>
                  <p className="text-xs text-gray-500">
                    Alert when price drops to{' '}
                    <span className="font-semibold text-brand-600">
                      {formatRand(alert.target_price)}
                    </span>
                    {' '}• {alert.email}
                  </p>
                </div>
                <Link
                  href={`/product/${alert.product_id}`}
                  className="btn-secondary text-xs px-3 py-1.5"
                >
                  View
                </Link>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* All tracked products */}
      <section>
        <h2 className="mb-4 text-lg font-semibold text-gray-900">All tracked products</h2>
        {trackedProducts.length === 0 ? (
          <div className="card flex flex-col items-center justify-center py-16 text-center">
            <Package className="mb-3 h-10 w-10 text-gray-300" />
            <p className="font-medium text-gray-500">No products tracked yet</p>
            <Link href="/" className="btn-primary mt-4 text-sm">
              Track your first product
            </Link>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {trackedProducts.map((product) => (
              <ProductCard key={product.id} product={product as any} />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
