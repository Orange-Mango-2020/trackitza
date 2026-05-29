import type { Metadata } from 'next'
import './globals.css'
import Navbar from '@/components/Navbar'

export const metadata: Metadata = {
  title: 'Track It ZA — Takealot Price Tracker',
  description:
    'Track Takealot product prices, view price history, and get email alerts when prices drop. South Africa\'s smartest price tracker.',
  openGraph: {
    title: 'Track It ZA',
    description: 'Never overpay on Takealot again. Track prices, get alerts.',
    type: 'website',
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-white flex flex-col">
        <Navbar />
        <main className="flex-1">{children}</main>
        <footer className="border-t border-gray-100 py-6 text-center text-sm text-gray-500">
          <div className="mx-auto max-w-6xl px-4">
            Track It ZA &mdash; Never overpay on Takealot again.
          </div>
        </footer>
      </body>
    </html>
  )
}
