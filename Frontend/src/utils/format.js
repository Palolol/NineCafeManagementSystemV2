export const RATE = 4000 // riel per USD, same as the API's report rate

export const riel = (n) => Math.round(Number(n) || 0).toLocaleString('en-US') + ' ៛'
export const usd = (n) => '$' + ((Number(n) || 0) / RATE).toFixed(2)
export const dateTime = (v) => (v ? new Date(v).toLocaleString() : '-')

// Local calendar date as YYYY-MM-DD (avoids UTC date drift before 07:00 in Cambodia).
export const localDate = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export const todayStr = () => localDate()
