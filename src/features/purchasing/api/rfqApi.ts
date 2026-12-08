import { baseApi } from '../../../shared/api/baseApi.ts'
import type { PageResponse } from '../../../shared/api/types.ts'
import type {
  CategoryOption,
  CreateRfqRequest,
  ReplenishmentCandidate,
  ReplenishmentCandidateFilterParams,
  RfqFilterParams,
  RfqListItem,
  RfqResponse,
  SupplierOptionResponse,
  UpdateRfqRequest,
} from '../types/rfq.types.ts'

export const rfqApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getRfqSuppliers: builder.query<SupplierOptionResponse[], void>({
      query: () => '/purchasing/rfqs/suppliers',
      transformResponse: (res: any) => res?.data ?? res ?? [],
    }),

    getRfqCategories: builder.query<CategoryOption[], void>({
      query: () => '/purchasing/rfqs/categories',
      transformResponse: (res: any) => res?.data ?? res ?? [],
    }),

    getReplenishmentCandidates: builder.query<
      PageResponse<ReplenishmentCandidate>,
      ReplenishmentCandidateFilterParams | void
    >({
      query: (params) => {
        const qs = new URLSearchParams()
        if (params?.supplierId) qs.append('supplierId', params.supplierId)
        if (params?.categoryId) qs.append('categoryId', params.categoryId)
        if (params?.stockCondition) qs.append('stockCondition', params.stockCondition)
        if (params?.thresholdQty !== undefined && params?.thresholdQty !== null) {
          qs.append('thresholdQty', String(params.thresholdQty))
        }
        if (params?.keyword) qs.append('keyword', params.keyword)
        if (params?.includeUnlinkedSkus) qs.append('includeUnlinkedSkus', 'true')
        qs.append('page', String(Math.max(0, (params?.page ?? 1) - 1)))
        qs.append('size', String(params?.size ?? 25))
        return { url: `/purchasing/rfqs/replenishment-candidates?${qs.toString()}`, method: 'GET' }
      },
      transformResponse: (res: any) => {
        const d = res?.data ?? res ?? {}
        return {
          items: d.items ?? [],
          page: (d.page ?? 0) + 1,
          size: d.size ?? 25,
          totalElements: d.totalElements ?? 0,
          totalPages: d.totalPages ?? 0,
        }
      },
      providesTags: [{ type: 'Rfq', id: 'CANDIDATES' }],
    }),

    getReplenishmentCandidateIds: builder.query<string[], ReplenishmentCandidateFilterParams | void>({
      query: (params) => {
        const qs = new URLSearchParams()
        if (params?.supplierId) qs.append('supplierId', params.supplierId)
        if (params?.categoryId) qs.append('categoryId', params.categoryId)
        if (params?.stockCondition) qs.append('stockCondition', params.stockCondition)
        if (params?.thresholdQty !== undefined && params?.thresholdQty !== null) {
          qs.append('thresholdQty', String(params.thresholdQty))
        }
        if (params?.keyword) qs.append('keyword', params.keyword)
        if (params?.includeUnlinkedSkus) qs.append('includeUnlinkedSkus', 'true')
        return { url: `/purchasing/rfqs/replenishment-candidates/ids?${qs.toString()}`, method: 'GET' }
      },
      transformResponse: (res: any) => res?.data ?? res ?? [],
    }),

    listRfqs: builder.query<PageResponse<RfqListItem>, RfqFilterParams | void>({
      query: (params) => {
        const qs = new URLSearchParams()
        if (params?.search) qs.append('search', params.search)
        if (params?.supplierId) qs.append('supplierId', params.supplierId)
        if (params?.status) qs.append('status', params.status)
        qs.append('page', String(Math.max(0, (params?.page ?? 1) - 1)))
        qs.append('size', String(params?.size ?? 20))
        return { url: `/purchasing/rfqs?${qs.toString()}`, method: 'GET' }
      },
      transformResponse: (res: any) => {
        const d = res?.data ?? res ?? {}
        return {
          items: d.items ?? [],
          page: (d.page ?? 0) + 1,
          size: d.size ?? 20,
          totalElements: d.totalElements ?? 0,
          totalPages: d.totalPages ?? 0,
        }
      },
      providesTags: (result) => [
        { type: 'Rfq', id: 'LIST' },
        ...(result?.items?.map(({ rfqId }) => ({ type: 'Rfq' as const, id: rfqId })) ?? []),
      ],
    }),

    getRfqDetail: builder.query<RfqResponse, string>({
      query: (id) => `/purchasing/rfqs/${id}`,
      transformResponse: (res: any) => res?.data ?? res,
      providesTags: (_res, _err, id) => [{ type: 'Rfq', id }],
    }),

    createRfq: builder.mutation<RfqResponse, CreateRfqRequest>({
      query: (body) => ({
        url: '/purchasing/rfqs',
        method: 'POST',
        body,
      }),
      transformResponse: (res: any) => res?.data ?? res,
      invalidatesTags: [
        { type: 'Rfq', id: 'LIST' },
        { type: 'Rfq', id: 'CANDIDATES' },
        { type: 'Inventory', id: 'LIST' },
      ],
    }),

    updateRfq: builder.mutation<RfqResponse, { id: string; body: UpdateRfqRequest }>({
      query: ({ id, body }) => ({
        url: `/purchasing/rfqs/${id}`,
        method: 'PUT',
        body,
      }),
      transformResponse: (res: any) => res?.data ?? res,
      invalidatesTags: (_res, _err, { id }) => [
        { type: 'Rfq', id },
        { type: 'Rfq', id: 'LIST' },
        { type: 'Rfq', id: 'CANDIDATES' },
      ],
    }),

    markRfqSent: builder.mutation<RfqResponse, { id: string; messageText?: string; version?: number }>({
      query: ({ id, messageText, version }) => ({
        url: `/purchasing/rfqs/${id}/mark-sent`,
        method: 'POST',
        body: { messageText, version },
      }),
      transformResponse: (res: any) => res?.data ?? res,
      invalidatesTags: (_res, _err, { id }) => [
        { type: 'Rfq', id },
        { type: 'Rfq', id: 'LIST' },
        { type: 'Rfq', id: 'CANDIDATES' },
        { type: 'Inventory', id: 'LIST' },
      ],
    }),

    closeRfq: builder.mutation<RfqResponse, { id: string; reason?: string; version?: number }>({
      query: ({ id, reason, version }) => ({
        url: `/purchasing/rfqs/${id}/close`,
        method: 'POST',
        body: { reason, version },
      }),
      transformResponse: (res: any) => res?.data ?? res,
      invalidatesTags: (_res, _err, { id }) => [
        { type: 'Rfq', id },
        { type: 'Rfq', id: 'LIST' },
        { type: 'Rfq', id: 'CANDIDATES' },
        { type: 'Inventory', id: 'LIST' },
      ],
    }),

    cancelRfq: builder.mutation<RfqResponse, { id: string; reason?: string; version?: number }>({
      query: ({ id, reason, version }) => ({
        url: `/purchasing/rfqs/${id}/cancel`,
        method: 'POST',
        body: { reason, version },
      }),
      transformResponse: (res: any) => res?.data ?? res,
      invalidatesTags: (_res, _err, { id }) => [
        { type: 'Rfq', id },
        { type: 'Rfq', id: 'LIST' },
        { type: 'Rfq', id: 'CANDIDATES' },
        { type: 'Inventory', id: 'LIST' },
      ],
    }),
  }),
})

export const {
  useGetRfqSuppliersQuery,
  useGetRfqCategoriesQuery,
  useGetReplenishmentCandidatesQuery,
  useLazyGetReplenishmentCandidatesQuery,
  useLazyGetReplenishmentCandidateIdsQuery,
  useListRfqsQuery,
  useGetRfqDetailQuery,
  useCreateRfqMutation,
  useUpdateRfqMutation,
  useMarkRfqSentMutation,
  useCloseRfqMutation,
  useCancelRfqMutation,
} = rfqApi
