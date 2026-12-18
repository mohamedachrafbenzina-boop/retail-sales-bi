// Number and date formatting, in one place so every page looks the same.

export const CURRENCY = 'TND'

const money = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: CURRENCY,
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})
const integer = new Intl.NumberFormat('en-US')
const percent = new Intl.NumberFormat('en-US', { style: 'percent', maximumFractionDigits: 1 })
const dateTime = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' })

const isMissing = (value) => value === null || value === undefined || Number.isNaN(value)

export const formatMoney = (value) => (isMissing(value) ? '—' : money.format(value))
export const formatInteger = (value) => (isMissing(value) ? '—' : integer.format(value))
export const formatPercent = (value) => (isMissing(value) ? '—' : percent.format(value))
export const formatDecimal = (value, digits = 2) => (isMissing(value) ? '—' : Number(value).toFixed(digits))
export const formatDateTime = (value) => (value ? dateTime.format(new Date(value)) : '—')
