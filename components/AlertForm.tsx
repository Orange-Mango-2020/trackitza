'use client'

import { useState } from 'react'
import { Bell, CheckCircle2, Loader2 } from 'lucide-react'
import { formatRand } from '@/lib/utils'

interface AlertFormProps {
  productId: string
  currentPrice: number | null
}

export default function AlertForm({ productId, currentPrice }: AlertFormProps) {
  const [email, setEmail] = useState('')
  const [targetPrice, setTargetPrice] = useState(
    currentPrice ? String(Math.floor(currentPrice * 0.9)) : ''
  )
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)

    const price = parseFloat(targetPrice)
    if (isNaN(price) || price <= 0) {
      setError('Enter a valid target price')
      setLoading(false)
      return
    }

    try {
      const res = await fetch('/api/alerts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          product_id: productId,
          target_price: price,
          email,
        }),
      })

      const data = await res.json()

      if (!res.ok) {
        setError(data.error ?? 'Failed to set alert')
        return
      }

      setSuccess(true)
    } catch {
      setError('Network error. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  if (success) {
    return (
      <div className="card p-6 text-center">
        <CheckCircle2 className="mx-auto mb-3 h-10 w-10 text-brand-600" />
        <h3 className="font-semibold text-gray-900">Alert set!</h3>
        <p className="mt-1 text-sm text-gray-500">
          We&apos;ll email you at <strong>{email}</strong> when the price drops to{' '}
          <strong className="text-brand-700">{formatRand(parseFloat(targetPrice))}</strong> or below.
        </p>
        <button
          onClick={() => setSuccess(false)}
          className="btn-secondary mt-4 w-full"
        >
          Set another alert
        </button>
      </div>
    )
  }

  return (
    <div className="card p-6">
      <div className="mb-4 flex items-center gap-2">
        <Bell className="h-5 w-5 text-brand-600" />
        <h2 className="font-semibold text-gray-900">Price drop alert</h2>
      </div>

      {currentPrice && (
        <p className="mb-4 text-sm text-gray-500">
          Current price:{' '}
          <span className="font-bold text-gray-900">{formatRand(currentPrice)}</span>
        </p>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-gray-700">
            Your email
          </label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            required
            className="input"
            disabled={loading}
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-gray-700">
            Alert me when price drops to (R)
          </label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium text-gray-400">
              R
            </span>
            <input
              type="number"
              value={targetPrice}
              onChange={(e) => setTargetPrice(e.target.value)}
              placeholder="e.g. 899"
              required
              min="1"
              step="0.01"
              className="input pl-8"
              disabled={loading}
            />
          </div>
          {currentPrice && targetPrice && parseFloat(targetPrice) >= currentPrice && (
            <p className="mt-1 text-xs text-amber-600">
              Tip: set a target below the current price to get alerted on a drop.
            </p>
          )}
        </div>

        {error && <p className="text-xs text-red-500">{error}</p>}

        <button type="submit" disabled={loading} className="btn-primary w-full">
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Setting alert…
            </>
          ) : (
            <>
              <Bell className="h-4 w-4" />
              Notify me
            </>
          )}
        </button>
      </form>

      <p className="mt-3 text-center text-xs text-gray-400">
        Free — no account required.
      </p>
    </div>
  )
}
