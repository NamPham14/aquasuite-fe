import { baseApi } from '../../../shared/api/baseApi.ts'
import type { PageResponse } from '../../../shared/api/types.ts'
import type {
  ApplicableContractResponse,
  ContractAttachmentKind,
  ContractAttachmentResponse,
  CreateContractAmendmentRequest,
  CreateSupplierContractRequest,
  SupplierContractAlertResponse,
  SupplierContractAmendmentResponse,
  SupplierContractFilterParams,
  SupplierContractListItem,
  SupplierContractResponse,
  SupplierContractUsageResponse,
  UpdateSupplierContractRequest,
} from '../types/supplierContract.types.ts'

export const supplierContractApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    listSupplierContracts: builder.query<
      PageResponse<SupplierContractListItem>,
      SupplierContractFilterParams | void
    >({
      query: (params) => {
        const qs = new URLSearchParams()
        if (params?.search) qs.append('search', params.search)
        if (params?.supplierId) qs.append('supplierId', params.supplierId)
        if (params?.effectiveStatus) qs.append('effectiveStatus', params.effectiveStatus)
        if (params?.commitmentType) qs.append('commitmentType', params.commitmentType)
        if (params?.alertType) qs.append('alertType', params.alertType)
        if (params?.expiringWithinDays != null) {
          qs.append('expiringWithinDays', String(params.expiringWithinDays))
        }
        qs.append('page', String(Math.max(0, (params?.page ?? 1) - 1)))
        qs.append('size', String(params?.size ?? 20))
        return { url: `/purchasing/supplier-contracts?${qs.toString()}`, method: 'GET' }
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
        { type: 'SupplierContract', id: 'LIST' },
        ...(result?.items?.map(({ supplierContractId }) => ({
          type: 'SupplierContract' as const,
          id: supplierContractId,
        })) ?? []),
      ],
    }),

    getSupplierContractDetail: builder.query<SupplierContractResponse, string>({
      query: (id) => `/purchasing/supplier-contracts/${id}`,
      transformResponse: (res: any) => res?.data ?? res,
      providesTags: (_res, _err, id) => [{ type: 'SupplierContract', id }],
    }),

    createSupplierContract: builder.mutation<SupplierContractResponse, CreateSupplierContractRequest>({
      query: (body) => ({
        url: '/purchasing/supplier-contracts',
        method: 'POST',
        body,
      }),
      transformResponse: (res: any) => res?.data ?? res,
      invalidatesTags: [{ type: 'SupplierContract', id: 'LIST' }],
    }),

    updateSupplierContract: builder.mutation<
      SupplierContractResponse,
      { id: string; body: UpdateSupplierContractRequest }
    >({
      query: ({ id, body }) => ({
        url: `/purchasing/supplier-contracts/${id}`,
        method: 'PUT',
        body,
      }),
      transformResponse: (res: any) => res?.data ?? res,
      invalidatesTags: (_res, _err, { id }) => [
        { type: 'SupplierContract', id },
        { type: 'SupplierContract', id: 'LIST' },
      ],
    }),

    createContractFromQuotation: builder.mutation<SupplierContractResponse, string>({
      query: (quotationId) => ({
        url: `/purchasing/supplier-contracts/from-quotation/${quotationId}`,
        method: 'POST',
      }),
      transformResponse: (res: any) => res?.data ?? res,
      invalidatesTags: (_res, _err, quotationId) => [
        { type: 'SupplierContract', id: 'LIST' },
        { type: 'SupplierQuotation', id: quotationId },
        { type: 'SupplierQuotation', id: 'LIST' },
      ],
    }),

    createContractNewVersion: builder.mutation<SupplierContractResponse, string>({
      query: (id) => ({
        url: `/purchasing/supplier-contracts/${id}/new-version`,
        method: 'POST',
      }),
      transformResponse: (res: any) => res?.data ?? res,
      invalidatesTags: [{ type: 'SupplierContract', id: 'LIST' }],
    }),

    activateSupplierContract: builder.mutation<
      SupplierContractResponse,
      { id: string; version?: number; contractNo?: string; signedDate?: string }
    >({
      query: ({ id, version, contractNo, signedDate }) => ({
        url: `/purchasing/supplier-contracts/${id}/activate`,
        method: 'POST',
        body: { version, contractNo, signedDate },
      }),
      transformResponse: (res: any) => res?.data ?? res,
      invalidatesTags: (_res, _err, { id }) => [
        { type: 'SupplierContract', id },
        { type: 'SupplierContract', id: 'LIST' },
      ],
    }),

    archiveSupplierContractDraft: builder.mutation<
      SupplierContractResponse,
      { id: string; version?: number; reason?: string }
    >({
      query: ({ id, version, reason }) => ({
        url: `/purchasing/supplier-contracts/${id}/archive`,
        method: 'POST',
        body: { version, reason },
      }),
      transformResponse: (res: any) => res?.data ?? res,
      invalidatesTags: (_res, _err, { id }) => [
        { type: 'SupplierContract', id },
        { type: 'SupplierContract', id: 'LIST' },
        { type: 'SupplierQuotation', id: 'LIST' },
      ],
    }),

    deleteSupplierContractDraft: builder.mutation<void, string>({
      query: (id) => ({
        url: `/purchasing/supplier-contracts/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_res, _err, id) => [
        { type: 'SupplierContract', id },
        { type: 'SupplierContract', id: 'LIST' },
        { type: 'SupplierQuotation', id: 'LIST' },
      ],
    }),

    terminateSupplierContract: builder.mutation<
      SupplierContractResponse,
      { id: string; version?: number; reason: string }
    >({
      query: ({ id, version, reason }) => ({
        url: `/purchasing/supplier-contracts/${id}/terminate`,
        method: 'POST',
        body: { version, reason },
      }),
      transformResponse: (res: any) => res?.data ?? res,
      invalidatesTags: (_res, _err, { id }) => [
        { type: 'SupplierContract', id },
        { type: 'SupplierContract', id: 'LIST' },
      ],
    }),

    createContractAmendment: builder.mutation<
      SupplierContractAmendmentResponse,
      { id: string; body: CreateContractAmendmentRequest }
    >({
      query: ({ id, body }) => ({
        url: `/purchasing/supplier-contracts/${id}/amendments`,
        method: 'POST',
        body,
      }),
      transformResponse: (res: any) => res?.data ?? res,
      invalidatesTags: (_res, _err, { id }) => [
        { type: 'SupplierContract', id },
        { type: 'SupplierContract', id: `AMENDMENTS-${id}` },
        { type: 'SupplierContract', id: 'LIST' },
      ],
    }),

    listContractAmendments: builder.query<SupplierContractAmendmentResponse[], string>({
      query: (id) => `/purchasing/supplier-contracts/${id}/amendments`,
      transformResponse: (res: any) => res?.data ?? res ?? [],
      providesTags: (_res, _err, id) => [{ type: 'SupplierContract', id: `AMENDMENTS-${id}` }],
    }),

    uploadContractAttachment: builder.mutation<
      ContractAttachmentResponse,
      { id: string; kind?: ContractAttachmentKind; amendmentId?: string; file: File }
    >({
      query: ({ id, kind = 'CONTRACT', amendmentId, file }) => {
        const formData = new FormData()
        formData.append('file', file)
        const qs = new URLSearchParams({ kind })
        if (amendmentId) qs.append('amendmentId', amendmentId)
        return {
          url: `/purchasing/supplier-contracts/${id}/attachments?${qs.toString()}`,
          method: 'POST',
          body: formData,
        }
      },
      transformResponse: (res: any) => res?.data ?? res,
      invalidatesTags: (_res, _err, { id }) => [
        { type: 'SupplierContract', id },
        { type: 'SupplierContract', id: 'LIST' },
      ],
    }),

    deleteContractAttachment: builder.mutation<void, { id: string; attachmentId: string }>({
      query: ({ id, attachmentId }) => ({
        url: `/purchasing/supplier-contracts/${id}/attachments/${attachmentId}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_res, _err, { id }) => [
        { type: 'SupplierContract', id },
        { type: 'SupplierContract', id: 'LIST' },
      ],
    }),

    getSupplierContractUsage: builder.query<SupplierContractUsageResponse, string>({
      query: (id) => `/purchasing/supplier-contracts/${id}/usage`,
      transformResponse: (res: any) => res?.data ?? res,
      providesTags: (_res, _err, id) => [
        { type: 'SupplierContract', id: `USAGE-${id}` },
        { type: 'SupplierContract', id },
      ],
    }),

    listApplicableContracts: builder.query<ApplicableContractResponse[], { supplierId?: string } | void>({
      query: (params) => {
        const qs = new URLSearchParams()
        if (params?.supplierId) qs.append('supplierId', params.supplierId)
        const str = qs.toString()
        return `/purchasing/supplier-contracts/applicable${str ? `?${str}` : ''}`
      },
      transformResponse: (res: any) => res?.data ?? res ?? [],
      providesTags: [{ type: 'SupplierContract', id: 'LIST' }],
    }),

    getSupplierContractAlerts: builder.query<SupplierContractAlertResponse[], void>({
      query: () => '/purchasing/supplier-contracts/alerts',
      transformResponse: (res: any) => res?.data ?? res ?? [],
      providesTags: [{ type: 'SupplierContract', id: 'LIST' }],
    }),
  }),
  overrideExisting: false,
})

export const {
  useListSupplierContractsQuery,
  useGetSupplierContractDetailQuery,
  useCreateSupplierContractMutation,
  useUpdateSupplierContractMutation,
  useCreateContractFromQuotationMutation,
  useCreateContractNewVersionMutation,
  useActivateSupplierContractMutation,
  useArchiveSupplierContractDraftMutation,
  useDeleteSupplierContractDraftMutation,
  useTerminateSupplierContractMutation,
  useCreateContractAmendmentMutation,
  useListContractAmendmentsQuery,
  useUploadContractAttachmentMutation,
  useDeleteContractAttachmentMutation,
  useGetSupplierContractUsageQuery,
  useListApplicableContractsQuery,
  useLazyListApplicableContractsQuery,
  useGetSupplierContractAlertsQuery,
} = supplierContractApi
