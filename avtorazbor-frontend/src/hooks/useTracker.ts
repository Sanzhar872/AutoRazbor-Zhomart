import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { trackerApi, isTrackerUnauthorized } from '@/api/tracker.api'
import type { TrackerSale } from '@/api/tracker.api'

export const trackerKeys = {
  all: ['tracker'] as const,
  summary: ['tracker', 'summary'] as const,
}

export interface TrackerSummary {
  soldToday: number
  soldTotal: number
  revenue: { today: number; week: number; month: number }
  recentSales: TrackerSale[]
}

/** Local calendar date as YYYY-MM-DD (the tracker stores dates in Asia/Almaty, same as the shop). */
function ymd(d: Date): string {
  return d.toLocaleDateString('en-CA')
}

function periodStarts(now = new Date()) {
  const today = ymd(now)
  const monday = new Date(now)
  monday.setDate(now.getDate() - ((now.getDay() + 6) % 7))
  const week = ymd(monday)
  const month = ymd(new Date(now.getFullYear(), now.getMonth(), 1))
  return { today, week, month, earliest: week < month ? week : month }
}

async function loadSummary(): Promise<TrackerSummary> {
  const p = periodStarts()
  const [sales, returns, recent] = await Promise.all([
    trackerApi.getSales(p.earliest, p.today),
    trackerApi.getReturns(p.earliest, p.today),
    trackerApi.getRecentSales(10),
  ])

  // Net revenue = sales by sale date minus returns by return date (same rule as the tracker).
  const net = (from: string) =>
    sales.items.filter((s) => s.sold_date >= from).reduce((sum, s) => sum + s.price, 0) -
    returns.items.filter((r) => r.returned_date >= from).reduce((sum, r) => sum + r.price, 0)

  return {
    soldToday: sales.items.filter((s) => s.sold_date === p.today).length,
    soldTotal: recent.total,
    revenue: { today: net(p.today), week: net(p.week), month: net(p.month) },
    recentSales: recent.items,
  }
}

export function useTrackerSummary() {
  const query = useQuery({
    queryKey: trackerKeys.summary,
    queryFn: loadSummary,
    retry: (count, err) => !isTrackerUnauthorized(err) && count < 1,
    staleTime: 60_000,
  })
  return { ...query, needLogin: isTrackerUnauthorized(query.error) }
}

export function useTrackerLogin() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (password: string) => trackerApi.login(password),
    onSuccess: () => qc.invalidateQueries({ queryKey: trackerKeys.all }),
  })
}
