'use client'

import { useState, useEffect } from 'react'
import { Search, ChevronLeft, ChevronRight } from 'lucide-react'
import { useAdminStock } from '@/hooks/useAdmin'
import { Skeleton } from '@/components/ui/Skeleton'
import { formatPrice } from '@/lib/formatPrice'
import { cn } from '@/lib/cn'

interface StockItem {
  id: string
  title: string
  price_kzt: number
  stock: number
  status: string
  slug: string
  favorites_count: number
  max_favorite_slots: number
}

export function StockPageClient() {
  const [search, setSearch] = useState(() => {
    if (typeof window !== 'undefined') {
      return new URLSearchParams(window.location.search).get('q') ?? ''
    }
    return ''
  })
  const [debouncedSearch, setDebouncedSearch] = useState(search)
  const [page, setPage] = useState(1)

  useEffect(() => {
    const t = setTimeout(() => { setDebouncedSearch(search.trim()); setPage(1) }, 400)
    return () => clearTimeout(t)
  }, [search])

  const { data, isLoading } = useAdminStock(debouncedSearch || undefined, page)
  const items = Array.isArray(data) ? data : data?.items ?? []
  const totalPages = Array.isArray(data) ? 1 : (data?.pages ?? 1)
  const totalItems = Array.isArray(data) ? items.length : (data?.total ?? 0)

  return (
    <>
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <h1 className="text-xl font-semibold text-text-primary">Склад</h1>
          <div className="relative flex-1 max-w-sm">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Поиск по названию..."
              className="w-full pl-8 pr-3 py-2 text-sm bg-bg-input border border-border rounded-md text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-focus transition-colors"
            />
          </div>
          <div className="flex items-center gap-3 text-xs text-text-muted">
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-success inline-block" />В наличии</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-warning inline-block" />Мало</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-danger inline-block" />Нет</span>
          </div>
        </div>

        <div className="bg-bg-surface border border-border rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-bg-elevated text-text-muted font-medium">
                  <th className="text-left px-4 py-3">Запчасть</th>
                  <th className="text-right px-4 py-3 whitespace-nowrap">Цена</th>
                  <th className="text-right px-4 py-3">Остаток</th>
                  <th className="text-right px-4 py-3 hidden md:table-cell">Слоты ♥</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {isLoading
                  ? Array.from({ length: 8 }).map((_, i) => (
                      <tr key={i}><td colSpan={4} className="px-4 py-3"><Skeleton className="h-5 w-full" /></td></tr>
                    ))
                  : items.map((item: StockItem) => (
                      <tr key={item.id} className="hover:bg-bg-elevated/40 transition-colors group">
                        <td className="px-4 py-3 max-w-[240px]">
                          <p className="text-text-primary font-medium truncate">{item.title}</p>
                          <p className="text-xs text-text-muted mt-0.5">
                            {item.status === 'active' ? 'Активна' : item.status === 'sold_out' ? 'Нет в наличии' : 'Черновик'}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-right text-text-secondary whitespace-nowrap">
                          {formatPrice(item.price_kzt)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <span className={cn(
                            'inline-flex items-center gap-1 font-semibold text-base',
                            item.stock === 0 ? 'text-danger' : item.stock < 5 ? 'text-warning' : 'text-success'
                          )}>
                            <span className={cn('w-2 h-2 rounded-full', item.stock === 0 ? 'bg-danger' : item.stock < 5 ? 'bg-warning' : 'bg-success')} />
                            {item.stock} шт
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right text-text-secondary hidden md:table-cell">
                          {item.favorites_count}/{item.max_favorite_slots}
                        </td>
                      </tr>
                    ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-border">
              <span className="text-xs text-text-muted">Стр. {page} из {totalPages} · {totalItems} товаров</span>
              <div className="flex gap-2">
                <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
                  className="p-1.5 border border-border rounded-md disabled:opacity-40 hover:bg-bg-elevated transition-colors">
                  <ChevronLeft size={14} />
                </button>
                <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}
                  className="p-1.5 border border-border rounded-md disabled:opacity-40 hover:bg-bg-elevated transition-colors">
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

    </>
  )
}
