import axios from 'axios'

/**
 * Client for the separate sales tracker (autoparts-sales-tracker, FastAPI on Render).
 * Requests go through the same-origin Next.js rewrite `/tracker/*` (see next.config.mjs),
 * so the tracker's httpOnly session cookie is first-party for this site.
 * Kept separate from `client` on purpose: a 401 here means "not logged in to the tracker",
 * not "admin session expired", and must not trigger the admin logout flow.
 */
const tracker = axios.create({
  baseURL: '/tracker/api',
  // Free Render instances sleep; the first request after that takes 30–60 s.
  timeout: 90_000,
})

export interface TrackerSale {
  id: number
  car: string
  car_label: string
  old_car_code: string | null
  part: string
  price: number
  sold_date: string
}

export interface TrackerReturn extends TrackerSale {
  returned_date: string
}

interface ListResponse<T> {
  items: T[]
  total: number
  sum: number
}

const PAGE = 1000

async function listAll<T>(path: string, from: string, to: string): Promise<ListResponse<T>> {
  const items: T[] = []
  let total = 0
  let sum = 0
  for (let offset = 0; ; offset += PAGE) {
    const { data } = await tracker.get<ListResponse<T>>(path, {
      params: { from, to, limit: PAGE, offset },
    })
    items.push(...data.items)
    total = data.total
    sum = data.sum
    if (items.length >= total || data.items.length === 0) break
  }
  return { items, total, sum }
}

export const trackerApi = {
  login: (password: string) => tracker.post('/auth/login', { password }).then((r) => r.data),

  getSales: (from: string, to: string) => listAll<TrackerSale>('/sales', from, to),

  getReturns: (from: string, to: string) => listAll<TrackerReturn>('/returns', from, to),

  /** Newest sales (no period) plus the all-time count of sales. */
  getRecentSales: (limit: number) =>
    tracker
      .get<ListResponse<TrackerSale>>('/sales', { params: { limit } })
      .then((r) => r.data),
}

export function isTrackerUnauthorized(error: unknown): boolean {
  return axios.isAxiosError(error) && error.response?.status === 401
}

export function getTrackerError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    if (error.code === 'ECONNABORTED') return 'Сервер отчётов не ответил — попробуйте ещё раз'
    const status = error.response?.status
    if (status === 502 || status === 503 || status === 504) {
      return 'Сервер отчётов просыпается, повторите через минуту'
    }
    const detail = error.response?.data?.detail
    if (typeof detail === 'string') return detail
    return error.message
  }
  return 'Неизвестная ошибка'
}

/** Car label as the tracker shows it, plus the old-car code for «старый завоз». */
export function trackerCarLabel(item: TrackerSale): string {
  const label = item.car_label || item.car
  return item.old_car_code ? `${label} · ${item.old_car_code}` : label
}
