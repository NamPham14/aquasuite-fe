import { baseApi } from '../../../shared/api/baseApi.ts'
import type { PageResponse } from '../../../shared/api/types.ts'
import type {
  CreateManagedCustomerRequest,
  CustomerDashboardResponse,
  CustomerListParams,
  ManagedCustomerResponse,
  UpdateManagedCustomerRequest,
} from '../types/customerManagement.types.ts'

export const customerManagementApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getManagedCustomers: builder.query<PageResponse<ManagedCustomerResponse>, CustomerListParams | void>({
      query: (params) => {
        const qs = new URLSearchParams()
        const pageIndex = params?.page !== undefined ? Math.max(0, params.page - 1) : 0
        qs.set('page', String(pageIndex))
        qs.set('size', String(params?.size ?? 15))
        if (params?.sort) qs.set('sort', params.sort)
        if (params?.search?.trim()) qs.set('search', params.search.trim())
        if (params?.customerType) qs.set('customerType', params.customerType)
        if (params?.status) qs.set('status', params.status)
        return {
          url: `/crm/customers?${qs.toString()}`,
          method: 'GET',
        }
      },
      transformResponse: (res: any) => res?.data ?? res,
      providesTags: (result) => [
        { type: 'Customer', id: 'LIST' },
        ...(result?.items?.map(({ customerId }) => ({ type: 'Customer' as const, id: customerId })) ?? []),
      ],
    }),

    getCustomerDashboard: builder.query<CustomerDashboardResponse, string>({
      query: (customerId) => `/crm/customers/${encodeURIComponent(customerId)}/dashboard`,
      transformResponse: (res: any) => res?.data ?? res,
      providesTags: (_res, _err, customerId) => [{ type: 'Customer', id: customerId }],
    }),

    createManagedCustomer: builder.mutation<ManagedCustomerResponse, CreateManagedCustomerRequest>({
      query: (body) => ({
        url: '/crm/customers',
        method: 'POST',
        body,
      }),
      transformResponse: (res: any) => res?.data ?? res,
      invalidatesTags: [
        { type: 'Customer', id: 'LIST' },
        { type: 'CustomerDebt', id: 'LIST' },
      ],
    }),

    updateManagedCustomer: builder.mutation<
      ManagedCustomerResponse,
      { id: string; body: UpdateManagedCustomerRequest }
    >({
      query: ({ id, body }) => ({
        url: `/crm/customers/${encodeURIComponent(id)}`,
        method: 'PUT',
        body,
      }),
      transformResponse: (res: any) => res?.data ?? res,
      invalidatesTags: (_res, _err, { id }) => [
        { type: 'Customer', id },
        { type: 'Customer', id: 'LIST' },
        { type: 'CustomerDebt', id },
        { type: 'CustomerDebt', id: 'LIST' },
      ],
    }),
  }),
})

export const {
  useGetManagedCustomersQuery,
  useGetCustomerDashboardQuery,
  useCreateManagedCustomerMutation,
  useUpdateManagedCustomerMutation,
} = customerManagementApi
