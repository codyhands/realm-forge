export function formatNumber(value: number | null | undefined): string {
  return new Intl.NumberFormat().format(value ?? 0)
}

export function formatWordCount(value: number | null | undefined): string {
  const count = value ?? 0

  if (count >= 1_000_000) {
    return `${(count / 1_000_000).toFixed(1)}M words`
  }

  if (count >= 1_000) {
    return `${(count / 1_000).toFixed(1)}K words`
  }

  return `${count} words`
}

export function formatRelativeTime(
  value: string | Date | null | undefined
): string {
  if (!value) return "recently"

  const date = value instanceof Date ? value : new Date(value)

  if (Number.isNaN(date.getTime())) {
    return "recently"
  }

  const seconds = Math.floor((Date.now() - date.getTime()) / 1000)

  if (seconds < 60) return "just now"

  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`

  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`

  const days = Math.floor(hours / 24)
  if (days < 30) return `${days}d ago`

  const months = Math.floor(days / 30)
  if (months < 12) return `${months}mo ago`

  const years = Math.floor(months / 12)
  return `${years}y ago`
}
