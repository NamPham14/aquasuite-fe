import { baseApi } from '../../../shared/api/baseApi.ts'
import type { ApiResponse } from '../../../shared/api/types.ts'
import type {
  AccountingCashflowParams,
  AccountingCashflowResponse,
  AccountingDashboardOverviewParams,
  AccountingDashboardOverviewResponse,
  AccountingTaskCenterResponse,
  DashboardCashAccountOption,
} from '../types/accountingDashboard.types.ts'

function cleanParams(params?: object): Record<string, string> | undefined {
  if (!params) return undefined
  const result: Record<string, string> = {}
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === 'string' && value.trim() !== '') {
      result[key] = value.trim()
    }
  }
  return Object.keys(result).length > 0 ? result : undefined
}

export const accountingDashboardApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getAccountingDashboardOverview: builder.query<
      AccountingDashboardOverviewResponse,
      AccountingDashboardOverviewParams | void
    >({
      query: (params) => ({
        url: '/finance/dashboard/overview',
        params: cleanParams(params ?? undefined),
      }),
      transformResponse: (res: ApiResponse<AccountingDashboardOverviewResponse>) =>
        res.data as AccountingDashboardOverviewResponse,
      providesTags: [{ type: 'AccountingDashboard', id: 'OVERVIEW' }],
    }),

    getAccountingCashflow: builder.query<AccountingCashflowResponse, AccountingCashflowParams | void>({
      query: (params) => ({
        url: '/finance/dashboard/cashflow',
        params: cleanParams(params ?? undefined),
      }),
      transformResponse: (res: ApiResponse<AccountingCashflowResponse>) =>
        res.data as AccountingCashflowResponse,
      providesTags: [{ type: 'AccountingDashboard', id: 'CASHFLOW' }],
    }),

    getAccountingTaskCenter: builder.query<AccountingTaskCenterResponse, void>({
      query: () => '/finance/task-center',
      transformResponse: (res: ApiResponse<AccountingTaskCenterResponse>) =>
        res.data as AccountingTaskCenterResponse,
      providesTags: [{ type: 'AccountingDashboard', id: 'TASK_CENTER' }],
    }),

    getDashboardCashAccounts: builder.query<DashboardCashAccountOption[], void>({
      query: () => '/finance/cash-accounts',
      transformResponse: (res: ApiResponse<DashboardCashAccountOption[]>) => res.data ?? [],
      providesTags: [{ type: 'CashAccount', id: 'LIST' }],
    }),
  }),
})

export const {
  useGetAccountingDashboardOverviewQuery,
  useGetAccountingCashflowQuery,
  useGetAccountingTaskCenterQuery,
  useGetDashboardCashAccountsQuery,
} = accountingDashboardApi
