import { baseApi } from '../../../shared/api/baseApi.ts'
import type { ApiResponse, PageResponse } from '../../../shared/api/types.ts'
import type {
  ApproveSupplierDiscrepancyRequest,
  CreateSupplierInvoiceRequest,
  PoMatchingCandidateResponse,
  ProposedPaymentVoucherResponse,
  ProposeSupplierPaymentVoucherRequest,
  SupplierFinanceProfileResponse,
  SupplierInvoiceDetailResponse,
  SupplierInvoiceListItemResponse,
  SupplierInvoiceListParams,
  SupplierPayableListParams,
  SupplierPayableSummaryResponse,
  UpdateSupplierFinanceProfileRequest,
} from '../types/accountsPayable.types.ts'

function dataOf<T>(response: ApiResponse<T>): T {
  if (response.data === undefined) {
    throw new Error(response.message || 'Phản hồi dữ liệu công nợ nhà cung cấp không hợp lệ.')
  }
  return response.data
}

export const accountsPayableApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getSupplierPayables: builder.query<PageResponse<SupplierPayableSummaryResponse>, SupplierPayableListParams>({
      query: (params) => ({ url: '/finance/payables/suppliers', params }),
      transformResponse: dataOf<PageResponse<SupplierPayableSummaryResponse>>,
      providesTags: (result) => [
        { type: 'SupplierPayable', id: 'LIST' },
        ...(result?.items.map((item) => ({ type: 'SupplierPayable' as const, id: item.supplierId })) ?? []),
      ],
    }),
    updateSupplierFinanceProfile: builder.mutation<
      SupplierFinanceProfileResponse,
      { supplierId: string; body: UpdateSupplierFinanceProfileRequest }
    >({
      query: ({ supplierId, body }) => ({
        url: `/finance/payables/suppliers/${supplierId}/finance-profile`,
        method: 'PUT',
        body,
      }),
      transformResponse: dataOf<SupplierFinanceProfileResponse>,
      invalidatesTags: (_res, _err, { supplierId }) => [
        { type: 'SupplierPayable', id: 'LIST' },
        { type: 'SupplierPayable', id: supplierId },
      ],
    }),
    exportSupplierReconciliationPdf: builder.query<
      Blob,
      { supplierId: string; from?: string; to?: string }
    >({
      query: ({ supplierId, from, to }) => ({
        url: `/finance/payables/suppliers/${supplierId}/reconciliation-minutes.pdf`,
        params: { ...(from ? { from } : {}), ...(to ? { to } : {}) },
        responseHandler: (response) => response.blob(),
      }),
    }),
    getSupplierInvoices: builder.query<PageResponse<SupplierInvoiceListItemResponse>, SupplierInvoiceListParams>({
      query: (params) => ({ url: '/finance/payables/supplier-invoices', params }),
      transformResponse: dataOf<PageResponse<SupplierInvoiceListItemResponse>>,
      providesTags: (result) => [
        { type: 'SupplierInvoice', id: 'LIST' },
        ...(result?.items.map((item) => ({ type: 'SupplierInvoice' as const, id: item.supplierInvoiceId })) ?? []),
      ],
    }),
    getPoMatchingCandidates: builder.query<PoMatchingCandidateResponse[], string | void>({
      query: (supplierId) => ({
        url: '/finance/payables/supplier-invoices/po-candidates',
        params: supplierId ? { supplierId } : undefined,
      }),
      transformResponse: dataOf<PoMatchingCandidateResponse[]>,
      providesTags: [{ type: 'SupplierInvoice', id: 'PO_CANDIDATES' }],
    }),
    createSupplierInvoice: builder.mutation<SupplierInvoiceDetailResponse, CreateSupplierInvoiceRequest>({
      query: (body) => ({ url: '/finance/payables/supplier-invoices', method: 'POST', body }),
      transformResponse: dataOf<SupplierInvoiceDetailResponse>,
      invalidatesTags: (res) => [
        { type: 'SupplierInvoice', id: 'LIST' },
        { type: 'SupplierInvoice', id: 'PO_CANDIDATES' },
        { type: 'SupplierPayable', id: 'LIST' },
        ...(res?.supplierId ? [{ type: 'SupplierPayable' as const, id: res.supplierId }] : []),
      ],
    }),
    getSupplierInvoiceDetail: builder.query<SupplierInvoiceDetailResponse, string>({
      query: (id) => `/finance/payables/supplier-invoices/${id}`,
      transformResponse: dataOf<SupplierInvoiceDetailResponse>,
      providesTags: (_res, _err, id) => [{ type: 'SupplierInvoice', id }],
    }),
    reEvaluateSupplierInvoiceMatching: builder.mutation<SupplierInvoiceDetailResponse, string>({
      query: (id) => ({
        url: `/finance/payables/supplier-invoices/${id}/re-evaluate-matching`,
        method: 'POST',
      }),
      transformResponse: dataOf<SupplierInvoiceDetailResponse>,
      invalidatesTags: (res, _err, id) => [
        { type: 'SupplierInvoice', id },
        { type: 'SupplierInvoice', id: 'LIST' },
        { type: 'SupplierPayable', id: 'LIST' },
        ...(res?.supplierId ? [{ type: 'SupplierPayable' as const, id: res.supplierId }] : []),
      ],
    }),
    approveSupplierDiscrepancy: builder.mutation<
      SupplierInvoiceDetailResponse,
      { id: string; body: ApproveSupplierDiscrepancyRequest }
    >({
      query: ({ id, body }) => ({
        url: `/finance/payables/supplier-invoices/${id}/approve-discrepancy`,
        method: 'POST',
        body,
      }),
      transformResponse: dataOf<SupplierInvoiceDetailResponse>,
      invalidatesTags: (res, _err, { id }) => [
        { type: 'SupplierInvoice', id },
        { type: 'SupplierInvoice', id: 'LIST' },
        { type: 'SupplierPayable', id: 'LIST' },
        ...(res?.supplierId ? [{ type: 'SupplierPayable' as const, id: res.supplierId }] : []),
      ],
    }),
    proposeSupplierPaymentVoucher: builder.mutation<
      ProposedPaymentVoucherResponse,
      ProposeSupplierPaymentVoucherRequest
    >({
      query: (body) => ({
        url: '/finance/payables/supplier-invoices/propose-payment-voucher',
        method: 'POST',
        body,
      }),
      transformResponse: dataOf<ProposedPaymentVoucherResponse>,
      invalidatesTags: (_res, _err, req) => [
        { type: 'PaymentVoucher', id: 'LIST' },
        { type: 'PaymentVoucher', id: 'STATS' },
        { type: 'SupplierPayable', id: 'LIST' },
        { type: 'SupplierPayable', id: req.supplierId },
        { type: 'SupplierInvoice', id: 'LIST' },
      ],
    }),
  }),
})

export const {
  useGetSupplierPayablesQuery,
  useUpdateSupplierFinanceProfileMutation,
  useLazyExportSupplierReconciliationPdfQuery,
  useGetSupplierInvoicesQuery,
  useGetPoMatchingCandidatesQuery,
  useCreateSupplierInvoiceMutation,
  useGetSupplierInvoiceDetailQuery,
  useReEvaluateSupplierInvoiceMatchingMutation,
  useApproveSupplierDiscrepancyMutation,
  useProposeSupplierPaymentVoucherMutation,
} = accountsPayableApi
