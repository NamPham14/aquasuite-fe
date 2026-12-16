import { baseApi } from '../../../shared/api/baseApi.ts'
import type { ApiResponse } from '../../../shared/api/types.ts'
import { cleanQueryParams, parseContentDispositionFileName } from '../lib/dashboardFormat.ts'
import type {
  DashboardOverview,
  DashboardOverviewParams,
  DownloadedReportFile,
  InventoryValuationExportParams,
  InventoryValuationParams,
  InventoryValuationReport,
  RevenueExportParams,
  RevenueReport,
  RevenueReportParams,
} from '../types/dashboard.types.ts'

function dataOf<T>(response: ApiResponse<T>): T {
  if (response.data === undefined) throw new Error('Phản hồi báo cáo không có dữ liệu.')
  return response.data
}

async function binaryResponseHandler(response: Response, fallbackFileName: string): Promise<unknown> {
  if (!response.ok) {
    try {
      return await response.json()
    } catch {
      return await response.text()
    }
  }
  const blob = await response.blob()
  const fileName = parseContentDispositionFileName(
    response.headers.get('Content-Disposition'),
    fallbackFileName,
  )
  return { blob, fileName } satisfies DownloadedReportFile
}

export const dashboardApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getDashboardOverview: builder.query<DashboardOverview, DashboardOverviewParams>({
      query: (params) => ({ url: '/dashboard/overview', params }),
      transformResponse: dataOf<DashboardOverview>,
      keepUnusedDataFor: 60,
    }),

    getRevenueReport: builder.query<RevenueReport, RevenueReportParams>({
      query: (params) => ({
        url: '/dashboard/reports/revenue',
        params: cleanQueryParams(params),
      }),
      transformResponse: dataOf<RevenueReport>,
      keepUnusedDataFor: 60,
    }),

    exportRevenueReport: builder.mutation<DownloadedReportFile, RevenueExportParams>({
      query: (params) => ({
        url: '/dashboard/reports/revenue/export',
        method: 'GET',
        params: cleanQueryParams(params),
        responseHandler: (response) =>
          binaryResponseHandler(response, `bao-cao-doanh-thu.${params.format}`),
      }),
    }),

    getInventoryValuationReport: builder.query<InventoryValuationReport, InventoryValuationParams>({
      query: (params) => ({
        url: '/dashboard/reports/inventory-valuation',
        params: cleanQueryParams(params),
      }),
      transformResponse: dataOf<InventoryValuationReport>,
      keepUnusedDataFor: 60,
    }),

    exportInventoryValuationReport: builder.mutation<DownloadedReportFile, InventoryValuationExportParams>({
      query: (params) => ({
        url: '/dashboard/reports/inventory-valuation/export',
        method: 'GET',
        params: cleanQueryParams(params),
        responseHandler: (response) =>
          binaryResponseHandler(response, `bao-cao-dinh-gia-ton-kho.${params.format}`),
      }),
    }),
  }),
})

export const {
  useGetDashboardOverviewQuery,
  useGetRevenueReportQuery,
  useExportRevenueReportMutation,
  useGetInventoryValuationReportQuery,
  useExportInventoryValuationReportMutation,
} = dashboardApi
