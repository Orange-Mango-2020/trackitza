'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import type { User } from '@supabase/supabase-js'
import { TrendingDown, LogOut, LayoutDashboard } from 'lucide-react'

export default function Navbar() {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const supabase = createClient()

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setUser(data.user)
      setLoading(false)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
    })

    return () => subscription.unsubscribe()
  }, [])

  const handleLogin = async () => {
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    })
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    setUser(null)
  }

  return (
    <header className="sticky top-0 z-50 border-b border-gray-100 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link href="/" className="flex items-center gap-2 font-extrabold text-brand-700">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600">
            <TrendingDown className="h-4 w-4 text-white" />
          </div>
          <span className="text-lg">Track It ZA</span>
        </Link>

        <nav className="flex items-center gap-2">
          {!loading && (
            <>
              {user ? (
                <>
                  <Link href="/dashboard" className="btn-secondary flex items-center gap-1.5 text-xs px-3 py-1.5">
                    <LayoutDashboard className="h-3.5 w-3.5" />
                    Dashboard
                  </Link>
                  <button
                    onClick={handleLogout}
                    className="btn-secondary flex items-center gap-1.5 text-xs px-3 py-1.5"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign out
                  </button>
                </>
              ) : (
                <button onClick={handleLogin} className="btn-primary text-sm px-4 py-2">
                  Sign in with Google
                </button>
              )}
            </>
          )}
        </nav>
      </div>
    </header>
  )
}
