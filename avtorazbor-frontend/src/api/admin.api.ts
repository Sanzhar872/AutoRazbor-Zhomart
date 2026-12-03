import { client } from './client'

export interface DashboardData {
  total_parts: number
  active_parts: number
  low_stock_parts: number
  added_today: number
  top_favorites: Array<{ id: string; title: string; favorites: number }>
}

export interface StockChangeResponse {
  part_id: string
  title: string
  stock: number
  status: string
}

export const adminApi = {
  getDashboard: () =>
    client.get<DashboardData>('/admin/dashboard', { params: { tz: new Date().getTimezoneOffset() } }).then((r) => r.data),

  // Stock
  getStock: (q?: string, page = 1) =>
    client.get('/admin/stock', { params: { ...(q ? { q } : {}), page, per_page: 50 } }).then((r) => r.data),

  increaseStock: (partId: string, delta: number, comment?: string) =>
    client.post<StockChangeResponse>(`/admin/stock/${partId}/increase`, { delta, comment }).then((r) => r.data),

  setStock: (partId: string, stock: number, comment?: string) =>
    client.post<StockChangeResponse>(`/admin/stock/${partId}/set`, { stock, comment }).then((r) => r.data),

  resetAll: () =>
    client.delete('/admin/reset').then((r) => r.data),
}
