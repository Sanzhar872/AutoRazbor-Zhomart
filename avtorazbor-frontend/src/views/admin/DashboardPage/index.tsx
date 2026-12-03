'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import { Package, TrendingUp, AlertTriangle, Plus, ShoppingCart, TrendingDown, CalendarDays, CalendarRange, Calendar, Search, LockKeyhole } from 'lucide-react'
import { useAdminDashboard } from '@/hooks/useAdmin'
import { useTrackerSummary, useTrackerLogin } from '@/hooks/useTracker'
import { Skeleton } from '@/components/ui/Skeleton'
import { ROUTES } from '@/constants/routes'
import { formatPrice } from '@/lib/formatPrice'
import { adminApi } from '@/api/admin.api'
import { trackerApi, isTrackerUnauthorized, getTrackerError, trackerCarLabel } from '@/api/tracker.api'
import type { TrackerSale, TrackerReturn } from '@/api/tracker.api'
import type { ElementType } from 'react'

export function DashboardPageClient() {
  const { data, isLoading } = useAdminDashboard()
  const tracker = useTrackerSummary()
  const t = tracker.data
  const trackerLoading = tracker.isLoading

  return (
    <>
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <h1 className="text-xl font-semibold text-text-primary">Журнал</h1>
          <div className="flex items-center gap-2">
            <button
              onClick={async () => {
                if (!confirm('Удалить ВСЕ товары и журнал на сайте? Данные трекера продаж не затрагиваются. Это нельзя отменить!')) return
                await adminApi.resetAll()
                window.location.reload()
              }}
              className="flex items-center gap-1.5 px-4 py-2 bg-danger/10 hover:bg-danger text-danger hover:text-white border border-danger/30 text-sm font-medium rounded-md transition-colors"
            >
              <AlertTriangle size={15} />
              Сбросить всё
            </button>
            <Link
              href={ROUTES.ADMIN_PART_NEW}
              className="flex items-center gap-2 px-4 py-2 bg-accent hover:bg-accent-hover text-white text-sm font-medium rounded-md transition-colors"
            >
              <Plus size={16} />
              Добавить запчасть
            </Link>
          </div>
        </div>

        {tracker.needLogin && <TrackerLoginCard />}
        {tracker.isError && !tracker.needLogin && (
          <p className="text-sm text-danger">
            Трекер продаж не ответил: {getTrackerError(tracker.error)}{' '}
            <button onClick={() => tracker.refetch()} className="underline">Повторить</button>
          </p>
        )}

        {/* Stats grid: stock numbers from the site, sales numbers from the tracker */}
        <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
          {isLoading
            ? Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-lg" />)
            : (
              <>
                <StatCard icon={Package}      label="Всего позиций"  value={data?.total_parts ?? 0}    color="text-accent" />
                <StatCard icon={TrendingUp}   label="Активных"       value={data?.active_parts ?? 0}   color="text-success" />
                <StatCard icon={AlertTriangle} label="Дефицит < 5 шт" value={data?.low_stock_parts ?? 0} color="text-warning" />
                <StatCard icon={Plus}         label="Добавлено сегодня" value={data?.added_today ?? 0} color="text-text-secondary" />
              </>
            )}
          {trackerLoading
            ? Array.from({ length: 2 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-lg" />)
            : (
              <>
                <StatCard icon={ShoppingCart} label="Продано сегодня" value={t?.soldToday ?? 0} color="text-success" suffix="шт" />
                <StatCard icon={TrendingDown} label="Всего продаж"   value={t?.soldTotal ?? 0} color="text-text-muted" suffix="шт" />
              </>
            )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Recent sales from the tracker */}
          <div className="bg-bg-surface border border-border rounded-lg overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3 border-b border-border">
              <p className="font-medium text-text-primary text-sm flex items-center gap-2">
                <ShoppingCart size={15} className="text-success" />
                Последние продажи
              </p>
              <span className="text-xs text-text-muted">трекер продаж</span>
            </div>
            {trackerLoading ? (
              <div className="p-4 flex flex-col gap-2">
                {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-10" />)}
              </div>
            ) : !t?.recentSales.length ? (
              <p className="text-center text-text-muted text-sm py-8">
                {tracker.needLogin ? 'Войдите в трекер продаж' : 'Продаж ещё не было'}
              </p>
            ) : (
              <div className="divide-y divide-border">
                {t.recentSales.map((sale) => (
                  <TrackerSaleRow key={sale.id} sale={sale} />
                ))}
              </div>
            )}
          </div>

          {/* Top favorites (site data) */}
          <div className="bg-bg-surface border border-border rounded-lg overflow-hidden">
            <div className="px-5 py-3 border-b border-border">
              <p className="font-medium text-text-primary text-sm">Топ-5 в избранном</p>
            </div>
            {isLoading ? (
              <div className="p-4 flex flex-col gap-2">
                {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-8" />)}
              </div>
            ) : !data?.top_favorites?.length ? (
              <p className="text-center text-text-muted text-sm py-8">Нет данных</p>
            ) : (
              <div className="divide-y divide-border">
                {data.top_favorites.map((item, i) => (
                  <div key={item.id} className="flex items-center gap-3 px-5 py-2.5">
                    <span className="text-xs text-text-muted w-4 font-mono">{i + 1}</span>
                    <p className="flex-1 text-sm text-text-primary truncate">{item.title}</p>
                    <span className="text-sm font-semibold text-accent">{item.favorites} ♥</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Revenue by period */}
        <div className="bg-bg-surface border border-border rounded-lg overflow-hidden">
          <div className="px-5 py-3 border-b border-border flex items-center justify-between gap-3">
            <p className="font-medium text-text-primary text-sm flex items-center gap-2">
              <TrendingUp size={15} className="text-success" />
              Выручка по периодам
            </p>
            <span className="text-xs text-text-muted">продажи минус возвраты</span>
          </div>
          {trackerLoading ? (
            <div className="p-4 grid grid-cols-3 gap-3">
              {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-lg" />)}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-border">
              <RevenueCard icon={CalendarDays}  label="Сегодня"      value={t?.revenue.today ?? 0} />
              <RevenueCard icon={CalendarRange} label="Эта неделя"   value={t?.revenue.week ?? 0} />
              <RevenueCard icon={Calendar}      label="Этот месяц"   value={t?.revenue.month ?? 0} />
            </div>
          )}
        </div>

        {/* Custom period revenue */}
        <CustomRevenueWidget locked={tracker.needLogin} onUnauthorized={() => tracker.refetch()} />
      </div>
    </>
  )
}

function TrackerLoginCard() {
  const [password, setPassword] = useState('')
  const { mutate, isPending, error } = useTrackerLogin()

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (password) mutate(password, { onSuccess: () => setPassword('') })
  }

  return (
    <form onSubmit={submit} className="bg-bg-surface border border-accent/30 rounded-lg p-4 flex flex-wrap items-end gap-3">
      <div className="flex flex-col gap-1 flex-1 min-w-[220px]">
        <label className="text-xs text-text-muted font-medium flex items-center gap-1.5">
          <LockKeyhole size={13} /> Продажи и выручка берутся из трекера продаж — введите его пароль
        </label>
        <input type="password" value={password} onChange={e => setPassword(e.target.value)}
          autoComplete="current-password" placeholder="Пароль трекера"
          className="px-3 py-2 text-sm bg-bg-input border border-border rounded-md text-text-primary focus:outline-none focus:border-border-focus transition-colors" />
      </div>
      <button type="submit" disabled={isPending || !password}
        className="px-5 py-2 bg-accent hover:bg-accent-hover text-white text-sm font-medium rounded-md transition-colors disabled:opacity-50">
        {isPending ? 'Вхожу...' : 'Войти'}
      </button>
      {error && <p className="w-full text-sm text-danger">{getTrackerError(error)}</p>}
    </form>
  )
}

function TrackerSaleRow({ sale }: { sale: TrackerSale }) {
  return (
    <div className="flex items-center gap-3 px-5 py-2.5 hover:bg-bg-elevated/40 transition-colors">
      <div className="flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center bg-success/10">
        <ShoppingCart size={13} className="text-success" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm text-text-primary truncate">{sale.part}</p>
        <p className="text-xs text-text-muted truncate">{trackerCarLabel(sale)}</p>
      </div>
      <div className="flex-shrink-0 text-right">
        <p className="text-sm font-bold text-success">+{formatPrice(sale.price)}</p>
        <p className="text-xs text-text-muted">
          {new Date(sale.sold_date).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' })}
        </p>
      </div>
    </div>
  )
}

function CustomRevenueWidget({ locked, onUnauthorized }: { locked: boolean; onUnauthorized: () => void }) {
  const today = new Date().toLocaleDateString('en-CA')
  const [dateFrom, setDateFrom] = useState(today)
  const [dateTo, setDateTo]     = useState(today)
  const [sales, setSales]       = useState<TrackerSale[] | null>(null)
  const [returns, setReturns]   = useState<TrackerReturn[]>([])
  const [salesSum, setSalesSum] = useState(0)
  const [returnsSum, setReturnsSum] = useState(0)
  const [loading, setLoading]   = useState(false)
  const [error, setError]       = useState('')

  const calculate = async () => {
    if (!dateFrom || !dateTo) return
    setLoading(true); setError('')
    try {
      const [s, r] = await Promise.all([
        trackerApi.getSales(dateFrom, dateTo),
        trackerApi.getReturns(dateFrom, dateTo),
      ])
      setSales(s.items); setSalesSum(s.sum)
      setReturns(r.items); setReturnsSum(r.sum)
    } catch (err) {
      if (isTrackerUnauthorized(err)) onUnauthorized()
      else setError(getTrackerError(err))
    } finally {
      setLoading(false)
    }
  }

  const hasData = sales !== null
  const revenue = salesSum - returnsSum

  return (
    <div className="bg-bg-surface border border-border rounded-lg overflow-hidden">
      {/* Header */}
      <div className="px-5 py-3 border-b border-border flex items-center justify-between gap-3">
        <p className="font-medium text-text-primary text-sm flex items-center gap-2">
          <Search size={15} className="text-accent" />
          Отчёт за период
        </p>
        <span className="text-xs text-text-muted">данные трекера продаж</span>
      </div>

      <div className="p-5 flex flex-col gap-5">
        {locked ? (
          <p className="text-sm text-text-muted">Войдите в трекер продаж выше, чтобы построить отчёт.</p>
        ) : (
          /* Date picker */
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-xs text-text-muted font-medium">С</label>
              <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)}
                className="px-3 py-2 text-sm bg-bg-input border border-border rounded-md text-text-primary focus:outline-none focus:border-border-focus transition-colors" />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-text-muted font-medium">По</label>
              <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)}
                className="px-3 py-2 text-sm bg-bg-input border border-border rounded-md text-text-primary focus:outline-none focus:border-border-focus transition-colors" />
            </div>
            <button onClick={calculate} disabled={loading}
              className="flex items-center gap-2 px-5 py-2 bg-accent hover:bg-accent-hover text-white text-sm font-medium rounded-md transition-colors disabled:opacity-50">
              {loading ? 'Считаю...' : 'Посчитать'}
            </button>
          </div>
        )}

        {loading && (
          <p className="text-xs text-text-muted">Если сервер отчётов спал, первый ответ может занять до минуты…</p>
        )}
        {error && <p className="text-sm text-danger">{error}</p>}

        {hasData && !locked && (
          <>
            {/* Summary cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="bg-success/5 border border-success/30 rounded-xl p-4 flex flex-col gap-1">
                <p className="text-xs font-medium text-success uppercase tracking-wider">💰 Чистая выручка</p>
                <p className="text-2xl font-bold text-success">
                  {revenue >= 0 ? '+' : ''}{formatPrice(revenue)}
                </p>
                <p className="text-xs text-text-muted">{dateFrom} — {dateTo}</p>
              </div>
              <div className="bg-blue-500/5 border border-blue-500/20 rounded-xl p-4 flex flex-col gap-1">
                <p className="text-xs font-medium text-blue-500 uppercase tracking-wider">📈 Продажи</p>
                <p className="text-2xl font-bold text-text-primary">{formatPrice(salesSum)}</p>
                <p className="text-xs text-text-muted">{sales!.length} шт</p>
              </div>
              <div className="bg-danger/5 border border-danger/20 rounded-xl p-4 flex flex-col gap-1">
                <p className="text-xs font-medium text-danger uppercase tracking-wider">📉 Возвраты</p>
                <p className="text-2xl font-bold text-danger">-{formatPrice(returnsSum)}</p>
                <p className="text-xs text-text-muted">{returns.length} шт</p>
              </div>
            </div>

            {/* Lists */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <TrackerList
                title="Продажи" tone="text-blue-500" headerBg="bg-blue-500/5" empty="Продаж нет"
                items={sales!} total={salesSum} sign=""
                dateOf={(s) => s.sold_date}
              />
              <TrackerList
                title="Возвраты" tone="text-danger" headerBg="bg-danger/5" empty="Возвратов нет"
                items={returns} total={returnsSum} sign="-"
                dateOf={(r) => (r as TrackerReturn).returned_date}
              />
            </div>
          </>
        )}
      </div>
    </div>
  )
}

function TrackerList({ title, tone, headerBg, empty, items, total, sign, dateOf }: {
  title: string; tone: string; headerBg: string; empty: string
  items: TrackerSale[]; total: number; sign: string; dateOf: (item: TrackerSale) => string
}) {
  return (
    <div className="border border-border rounded-xl overflow-hidden">
      <div className={`px-4 py-2.5 ${headerBg} border-b border-border flex items-center justify-between`}>
        <span className={`text-xs font-semibold ${tone} uppercase tracking-wider`}>{title}</span>
        <span className="text-xs text-text-muted">{items.length} шт</span>
      </div>
      {items.length === 0
        ? <p className="text-center text-text-muted text-sm py-6">{empty}</p>
        : (
          <div className="divide-y divide-border max-h-72 overflow-y-auto">
            {items.map((s) => (
              <div key={s.id} className="flex items-center gap-3 px-4 py-2.5 hover:bg-bg-elevated/50 transition-colors">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-text-primary truncate">{s.part}</p>
                  <p className="text-xs text-text-muted truncate">
                    {trackerCarLabel(s)} · {new Date(dateOf(s)).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' })}
                  </p>
                </div>
                <p className={`flex-shrink-0 text-sm font-bold ${sign ? 'text-danger' : 'text-text-primary'}`}>
                  {sign}{formatPrice(s.price)}
                </p>
              </div>
            ))}
          </div>
        )}
      {items.length > 0 && (
        <div className="px-4 py-2.5 bg-bg-elevated border-t border-border flex items-center justify-between">
          <span className="text-xs text-text-muted font-medium">Итого</span>
          <span className={`text-sm font-bold ${tone}`}>{sign}{formatPrice(total)}</span>
        </div>
      )}
    </div>
  )
}

function StatCard({ icon: Icon, label, value, color, suffix }: {
  icon: ElementType; label: string; value: number; color: string; suffix?: string
}) {
  return (
    <div className="bg-bg-surface border border-border rounded-lg p-4 flex flex-col gap-2">
      <Icon size={18} className={color} />
      <p className="text-2xl font-bold text-text-primary">{value}</p>
      <p className="text-xs text-text-muted leading-tight">{label}{suffix ? ` · ${suffix}` : ''}</p>
    </div>
  )
}

function RevenueCard({ icon: Icon, label, value }: { icon: ElementType; label: string; value: number }) {
  return (
    <div className="px-6 py-5 flex flex-col gap-1.5">
      <div className="flex items-center gap-2 text-text-muted text-xs"><Icon size={13} />{label}</div>
      <p className="text-2xl font-bold text-success">
        {value > 0 ? `+${formatPrice(value)}` : formatPrice(value)}
      </p>
    </div>
  )
}
