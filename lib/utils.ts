export function formatRand(amount: number | null | undefined): string {
  if (amount == null) return 'Price unavailable'
  return new Intl.NumberFormat('en-ZA', {
    style: 'currency',
    currency: 'ZAR',
    minimumFractionDigits: 2,
  }).format(amount)
}

export function formatDate(dateString: string): string {
  return new Intl.DateTimeFormat('en-ZA', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(dateString))
}

export function formatDateShort(dateString: string): string {
  return new Intl.DateTimeFormat('en-ZA', {
    day: 'numeric',
    month: 'short',
  }).format(new Date(dateString))
}

export function priceDrop(current: number, previous: number): number {
  if (previous === 0) return 0
  return Math.round(((previous - current) / previous) * 100)
}

export function isTakealotUrl(url: string): boolean {
  try {
    const parsed = new URL(url)
    return parsed.hostname.includes('takealot.com')
  } catch {
    return false
  }
}

export function normaliseTakealotUrl(url: string): string {
  try {
    const parsed = new URL(url)
    // Strip query params and tracking info, keep the path
    return `${parsed.origin}${parsed.pathname}`
  } catch {
    return url
  }
}
