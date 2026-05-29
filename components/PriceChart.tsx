'use client'

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts'
import { formatRand, formatDateShort } from '@/lib/utils'

interface PricePoint {
  price: number
  recorded_at: string
}

interface PriceChartProps {
  data: PricePoint[]
}

function CustomTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean
  payload?: { value: number }[]
  label?: string
}) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-xl border border-gray-100 bg-white p-3 shadow-lg">
      <p className="text-xs text-gray-500">{label}</p>
      <p className="text-base font-bold text-brand-700">{formatRand(payload[0].value)}</p>
    </div>
  )
}

export default function PriceChart({ data }: PriceChartProps) {
  const prices = data.map((d) => d.price)
  const minPrice = Math.min(...prices)
  const maxPrice = Math.max(...prices)
  const padding = (maxPrice - minPrice) * 0.1 || 50

  const chartData = data.map((d) => ({
    price: d.price,
    date: formatDateShort(d.recorded_at),
  }))

  return (
    <ResponsiveContainer width="100%" height={280}>
      <LineChart data={chartData} margin={{ top: 5, right: 5, left: 10, bottom: 5 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
        <XAxis
          dataKey="date"
          tick={{ fontSize: 11, fill: '#9ca3af' }}
          tickLine={false}
          axisLine={false}
        />
        <YAxis
          domain={[minPrice - padding, maxPrice + padding]}
          tickFormatter={(v) => `R${(v / 1000).toFixed(0)}k`}
          tick={{ fontSize: 11, fill: '#9ca3af' }}
          tickLine={false}
          axisLine={false}
          width={48}
        />
        <Tooltip content={<CustomTooltip />} />
        {minPrice !== maxPrice && (
          <ReferenceLine
            y={minPrice}
            stroke="#16a34a"
            strokeDasharray="4 4"
            label={{ value: 'Lowest', position: 'insideTopRight', fontSize: 10, fill: '#16a34a' }}
          />
        )}
        <Line
          type="monotone"
          dataKey="price"
          stroke="#16a34a"
          strokeWidth={2.5}
          dot={{ fill: '#16a34a', r: 3, strokeWidth: 0 }}
          activeDot={{ r: 5, fill: '#15803d' }}
        />
      </LineChart>
    </ResponsiveContainer>
  )
}
