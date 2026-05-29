import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { createClient as createServerSupabase } from '@/lib/supabase-server'

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { product_id, target_price, email } = body

    if (!product_id || !target_price || !email) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }

    if (typeof target_price !== 'number' || target_price <= 0) {
      return NextResponse.json({ error: 'Invalid target price' }, { status: 400 })
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(email)) {
      return NextResponse.json({ error: 'Invalid email address' }, { status: 400 })
    }

    // Check product exists
    const { data: product } = await supabaseAdmin
      .from('products')
      .select('id, current_price')
      .eq('id', product_id)
      .single()

    if (!product) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 })
    }

    // Get user if logged in
    const serverSupabase = await createServerSupabase()
    const { data: { user } } = await serverSupabase.auth.getUser()

    const { error } = await supabaseAdmin.from('alerts').insert({
      product_id,
      target_price,
      email,
      user_id: user?.id ?? null,
      triggered: false,
    })

    if (error) {
      console.error('Alert insert error:', error)
      return NextResponse.json({ error: 'Failed to create alert' }, { status: 500 })
    }

    return NextResponse.json({ success: true }, { status: 201 })
  } catch (err) {
    console.error('Alert error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
