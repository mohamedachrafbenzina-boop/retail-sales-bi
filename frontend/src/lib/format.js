// Number and date formatting, in one place so every page looks the same.

export const CURRENCY = 'TND'

const money = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: CURRENCY,
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})
const integer = new Intl.NumberFormat('en-US')
const percent = new Intl.NumberFormat('en-US', { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 })
const dateTime = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' })

const isMissing = (value) => value === null || value === undefined || Number.isNaN(value)

export const formatMoney = (value) => (isMissing(value) ? '—' : money.format(value))
// Amounts under a label that already says TND.
const amount = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 })
export const formatAmount = (value) => (isMissing(value) ? '—' : amount.format(value))
export const formatCompact = (value) => (isMissing(value) ? '—' : compact.format(value))
export const formatInteger = (value) => (isMissing(value) ? '—' : integer.format(value))
export const formatPercent = (value) => (isMissing(value) ? '—' : percent.format(value))
export const formatDecimal = (value, digits = 2) => (isMissing(value) ? '—' : Number(value).toFixed(digits))
export const formatDateTime = (value) => (value ? dateTime.format(new Date(value)) : '—')

const monthYear = new Intl.DateTimeFormat('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' })
const dayMonthYear = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' })

const dayMonth = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const weekday = new Intl.DateTimeFormat('en-GB', { weekday: 'long', timeZone: 'UTC' })

export const formatDay = (value) => (value ? dayMonth.format(new Date(value)) : '—')
export const formatWeekday = (value) => (value ? weekday.format(new Date(value)) : '—')
export const formatMonth = (value) => (value ? monthYear.format(new Date(value)) : '—')
export const formatDate = (value) => (value ? dayMonthYear.format(new Date(value)) : '—')

// Sales period of a load: "Jun 2025" for a whole month, otherwise "3 Jun 2025 – 5 Jul 2025".
export function formatPeriod(from, to) {
  if (!from || !to) return '—'
  const start = new Date(from)
  const end = new Date(to)
  const sameMonth = start.getUTCFullYear() === end.getUTCFullYear() && start.getUTCMonth() === end.getUTCMonth()
  const lastDay = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + 1, 0)).getUTCDate()
  if (sameMonth && start.getUTCDate() === 1 && end.getUTCDate() === lastDay) return monthYear.format(start)
  if (from === to) return dayMonthYear.format(start)
  return `${dayMonthYear.format(start)} – ${dayMonthYear.format(end)}`
}
