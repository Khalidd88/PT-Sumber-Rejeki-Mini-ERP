const rpFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
})

const numFormatter = new Intl.NumberFormat('id-ID', {
  maximumFractionDigits: 2,
})

export function formatRupiah(value: number): string {
  return rpFormatter.format(Number.isFinite(value) ? value : 0)
}

export function formatNumber(value: number): string {
  return numFormatter.format(Number.isFinite(value) ? value : 0)
}

export function formatKm(value: number): string {
  return `${numFormatter.format(Number.isFinite(value) ? value : 0)} km`
}

export function formatPercent(value: number): string {
  return `${numFormatter.format(Number.isFinite(value) ? value : 0)}%`
}
