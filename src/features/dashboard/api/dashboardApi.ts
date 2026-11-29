import { baseApi } from '../../../shared/api/baseApi.ts'
import type { ApiResponse } from '../../../shared/api/types.ts'
import type { DashboardOverview, DashboardOverviewParams } from '../types/dashboard.types.ts'

function dataOf<T>(response: ApiResponse<T>): T {
  if (response.data === undefined) throw new Error('Phản hồi tổng quan không có dữ liệu.')
  return response.data
}

export const dashboardApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getDashboardOverview: builder.query<DashboardOverview, DashboardOverviewParams>({
      query: (params) => ({ url: '/dashboard/overview', params }),
      transformResponse: dataOf<DashboardOverview>,
      keepUnusedDataFor: 60,
    }),
  }),
})

export const { useGetDashboardOverviewQuery } = dashboardApi
