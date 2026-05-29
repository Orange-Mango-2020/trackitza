import { createBrowserClient } from '@supabase/ssr'

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}

export type Product = {
  id: string
  url: string
  title: string | null
  image_url: string | null
  current_price: number | null
  created_at: string
}

export type PriceHistory = {
  id: string
  product_id: string
  price: number
  recorded_at: string
}

export type Alert = {
  id: string
  user_id: string | null
  product_id: string
  target_price: number
  email: string
  triggered: boolean
  created_at: string
}
