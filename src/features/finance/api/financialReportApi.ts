import { baseApi } from '../../../shared/api/baseApi.ts'
import type { ApiResponse } from '../../../shared/api/types.ts'
import type {
  DebtAgingReportQueryParams,
  DebtAgingReportResponse,
  FinancialReportExportParams,
  InventoryValuationQueryParams,
  InventoryValuationReportResponse,
  PnlDrilldownItemResponse,
  PnlDrilldownQueryParams,
  PnlReportQueryParams,
  PnlReportResponse,
  RevenueReportQueryParams,
  RevenueReportResponse,
} from '../types/financialReport.types.ts'

function dataOf<T>(response: ApiResponse<T> | T): T {
  if (typeof response === 'object' && response !== null && 'data' in response && response.data !== undefined) {
    return response.data
  }
  return response as T
}

function cleanParams(params?: Record<string, unknown>): Record<string, string> | undefined {
  if (!params) return undefined
  const result: Record<string, string> = {}
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null) {
      const text = String(value).trim()
      if (text !== '') {
        result[key] = text
      }
    }
  }
  return Object.keys(result).length > 0 ? result : undefined
}

export const financialReportApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getFinancialRevenueReport: builder.query<RevenueReportResponse, RevenueReportQueryParams | void>({
      query: (params) => ({
        url: '/finance/reports/revenue',
        params: cleanParams(params ? { ...params } : undefined),
      }),
      transformResponse: (res: ApiResponse<RevenueReportResponse> | RevenueReportResponse) => dataOf(res),
      providesTags: [{ type: 'FinancialReport', id: 'REVENUE' }],
    }),

    getPnlReport: builder.query<PnlReportResponse, PnlReportQueryParams | void>({
      query: (params) => ({
        url: '/finance/reports/pnl',
        params: cleanParams(params ? { ...params } : undefined),
      }),
      transformResponse: (res: ApiResponse<PnlReportResponse> | PnlReportResponse) => dataOf(res),
      providesTags: [{ type: 'FinancialReport', id: 'PNL' }],
    }),

    getPnlDrilldown: builder.query<PnlDrilldownItemResponse[], PnlDrilldownQueryParams>({
      query: (params) => ({
        url: '/finance/reports/pnl/drilldown',
        params: cleanParams({ ...params }),
      }),
      transformResponse: (res: ApiResponse<PnlDrilldownItemResponse[]> | PnlDrilldownItemResponse[]) => dataOf(res),
      providesTags: (_res, _err, { lineCode }) => [{ type: 'FinancialReport', id: `PNL_DRILLDOWN_${lineCode}` }],
    }),

    getDebtAgingReport: builder.query<DebtAgingReportResponse, DebtAgingReportQueryParams | void>({
      query: (params) => ({
        url: '/finance/reports/debt-aging',
        params: cleanParams(params ? { ...params } : undefined),
      }),
      transformResponse: (res: ApiResponse<DebtAgingReportResponse> | DebtAgingReportResponse) => dataOf(res),
      providesTags: (_res, _err, params) => [
        { type: 'FinancialReport', id: `DEBT_AGING_${params?.type ?? 'AR'}` },
      ],
    }),

    getFinancialInventoryValuationReport: builder.query<InventoryValuationReportResponse, InventoryValuationQueryParams | void>({
      query: (params) => ({
        url: '/finance/reports/inventory-valuation',
        params: cleanParams(params ? { ...params } : undefined),
      }),
      transformResponse: (res: ApiResponse<InventoryValuationReportResponse> | InventoryValuationReportResponse) =>
        dataOf(res),
      providesTags: [{ type: 'FinancialReport', id: 'INVENTORY' }],
    }),

    exportFinancialReportExcel: builder.query<Blob, FinancialReportExportParams>({
      query: (params) => ({
        url: '/finance/reports/export/excel',
        params: cleanParams({ ...params }),
        responseHandler: (response) => response.blob(),
      }),
    }),

    exportFinancialReportPdf: builder.query<Blob, FinancialReportExportParams>({
      query: (params) => ({
        url: '/finance/reports/export/pdf',
        params: cleanParams({ ...params }),
        responseHandler: (response) => response.blob(),
      }),
    }),
  }),
})

export const {
  useGetFinancialRevenueReportQuery,
  useGetPnlReportQuery,
  useGetPnlDrilldownQuery,
  useGetDebtAgingReportQuery,
  useGetFinancialInventoryValuationReportQuery,
  useLazyExportFinancialReportExcelQuery,
  useLazyExportFinancialReportPdfQuery,
} = financialReportApi
