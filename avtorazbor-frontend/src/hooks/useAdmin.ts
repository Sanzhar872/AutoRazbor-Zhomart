import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { adminApi } from '@/api/admin.api'
import { queryKeys } from '@/constants/queryKeys'
import { getApiError } from '@/api/client'

export function useAdminDashboard() {
  return useQuery({ queryKey: queryKeys.adminDashboard, queryFn: adminApi.getDashboard })
}

export function useAdminStock(q?: string, page = 1) {
  return useQuery({
    queryKey: [...queryKeys.adminStock, q ?? '', page],
    queryFn: () => adminApi.getStock(q, page),
  })
}

// Увеличить склад вручную
export function useIncreaseStock() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ partId, delta, comment }: { partId: string; delta: number; comment?: string }) =>
      adminApi.increaseStock(partId, delta, comment),
    onSuccess: (data) => {
      toast.success(`Склад пополнен: ${data.stock} шт`)
      qc.invalidateQueries({ queryKey: queryKeys.adminStock })
    },
    onError: (err) => toast.error(getApiError(err)),
  })
}
