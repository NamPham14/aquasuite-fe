import { baseApi } from '../../../shared/api/baseApi.ts'
import type { ApiResponse, PageResponse } from '../../../shared/api/types.ts'
import type {
  CashAccountLedgerResponse,
  CashAccountResponse,
  ConfirmVoucherPaidRequest,
  CreateCashAccountRequest,
  CreatePaymentVoucherRequest,
  PaymentVoucherDetailResponse,
  PaymentVoucherListItemResponse,
  PaymentVoucherListParams,
  PaymentVoucherStatsResponse,
  RefundCandidateResponse,
  UpdateCashAccountRequest,
  UpdatePaymentVoucherRequest,
  VoucherActionReasonRequest,
} from '../types/paymentVoucher.types.ts'

function dataOf<T>(response: ApiResponse<T>): T {
  if (response.data === undefined) {
    throw new Error(response.message || 'Phản hồi dữ liệu sổ quỹ / phiếu chi không hợp lệ.')
  }
  return response.data
}

export const paymentVoucherApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getCashAccounts: builder.query<CashAccountResponse[], void>({
      query: () => '/finance/cash-accounts',
      transformResponse: dataOf<CashAccountResponse[]>,
      providesTags: (result) => [
        { type: 'CashAccount', id: 'LIST' },
        ...(result?.map((acc) => ({ type: 'CashAccount' as const, id: acc.cashAccountId })) ?? []),
      ],
    }),
    createCashAccount: builder.mutation<CashAccountResponse, CreateCashAccountRequest>({
      query: (body) => ({ url: '/finance/cash-accounts', method: 'POST', body }),
      transformResponse: dataOf<CashAccountResponse>,
      invalidatesTags: [{ type: 'CashAccount', id: 'LIST' }, { type: 'PaymentVoucher', id: 'STATS' }],
    }),
    updateCashAccount: builder.mutation<CashAccountResponse, { id: string; body: UpdateCashAccountRequest }>({
      query: ({ id, body }) => ({ url: `/finance/cash-accounts/${id}`, method: 'PATCH', body }),
      transformResponse: dataOf<CashAccountResponse>,
      invalidatesTags: (_res, _err, { id }) => [
        { type: 'CashAccount', id: 'LIST' },
        { type: 'CashAccount', id },
        { type: 'CashAccount', id: `LEDGER-${id}` },
        { type: 'PaymentVoucher', id: 'STATS' },
      ],
    }),
    getCashAccountLedger: builder.query<CashAccountLedgerResponse, { id: string; from?: string; to?: string }>({
      query: ({ id, from, to }) => ({
        url: `/finance/cash-accounts/${id}/ledger`,
        params: { ...(from ? { from } : {}), ...(to ? { to } : {}) },
      }),
      transformResponse: dataOf<CashAccountLedgerResponse>,
      providesTags: (_res, _err, { id }) => [{ type: 'CashAccount', id: `LEDGER-${id}` }],
    }),

    getPaymentVouchers: builder.query<PageResponse<PaymentVoucherListItemResponse>, PaymentVoucherListParams>({
      query: (params) => ({ url: '/finance/payment-vouchers', params }),
      transformResponse: dataOf<PageResponse<PaymentVoucherListItemResponse>>,
      providesTags: (result) => [
        { type: 'PaymentVoucher', id: 'LIST' },
        ...(result?.items.map((v) => ({ type: 'PaymentVoucher' as const, id: v.voucherId })) ?? []),
      ],
    }),
    getPaymentVoucherStats: builder.query<PaymentVoucherStatsResponse, { from?: string; to?: string } | void>({
      query: (params) => ({
        url: '/finance/payment-vouchers/stats',
        params: params ?? undefined,
      }),
      transformResponse: dataOf<PaymentVoucherStatsResponse>,
      providesTags: [{ type: 'PaymentVoucher', id: 'STATS' }],
    }),
    getRefundCandidates: builder.query<RefundCandidateResponse[], void>({
      query: () => '/finance/payment-vouchers/refund-candidates',
      transformResponse: dataOf<RefundCandidateResponse[]>,
      providesTags: [{ type: 'PaymentVoucher', id: 'REFUND_CANDIDATES' }],
    }),
    getPaymentVoucherByGoodsReceipt: builder.query<PaymentVoucherListItemResponse | null, string>({
      query: (receiptId) => `/finance/payment-vouchers/by-goods-receipt/${receiptId}`,
      transformResponse: (response: ApiResponse<PaymentVoucherListItemResponse | null>) => response.data ?? null,
      providesTags: [{ type: 'PaymentVoucher', id: 'LIST' }],
    }),
    getPaymentVoucherById: builder.query<PaymentVoucherDetailResponse, string>({
      query: (id) => `/finance/payment-vouchers/${id}`,
      transformResponse: dataOf<PaymentVoucherDetailResponse>,
      providesTags: (_res, _err, id) => [{ type: 'PaymentVoucher', id }],
    }),
    getPaymentVoucherByRefund: builder.query<PaymentVoucherListItemResponse | null, string>({
      query: (refundTransactionId) => `/finance/payment-vouchers/by-refund/${refundTransactionId}`,
      transformResponse: (response: ApiResponse<PaymentVoucherListItemResponse | null>) => response.data ?? null,
      providesTags: (res, _err, refundTransactionId) => [
        { type: 'PaymentVoucher', id: `REFUND-${refundTransactionId}` },
        ...(res ? [{ type: 'PaymentVoucher' as const, id: res.voucherId }] : []),
      ],
    }),
    createPaymentVoucher: builder.mutation<PaymentVoucherDetailResponse, CreatePaymentVoucherRequest>({
      query: (body) => ({ url: '/finance/payment-vouchers', method: 'POST', body }),
      transformResponse: dataOf<PaymentVoucherDetailResponse>,
      invalidatesTags: (res) => [
        { type: 'PaymentVoucher', id: 'LIST' },
        { type: 'PaymentVoucher', id: 'STATS' },
        { type: 'PaymentVoucher', id: 'REFUND_CANDIDATES' },
        ...(res?.linkedRefundTransactionId
          ? [{ type: 'PaymentVoucher' as const, id: `REFUND-${res.linkedRefundTransactionId}` }]
          : []),
      ],
    }),
    createPaidGoodsReceiptVoucher: builder.mutation<PaymentVoucherDetailResponse, CreatePaymentVoucherRequest>({
      query: (body) => ({ url: '/finance/payment-vouchers/goods-receipt/confirm-paid', method: 'POST', body }),
      transformResponse: dataOf<PaymentVoucherDetailResponse>,
      invalidatesTags: (res, _err, body) => [
        { type: 'PaymentVoucher', id: 'LIST' },
        { type: 'PaymentVoucher', id: 'STATS' },
        { type: 'PaymentVoucher', id: `GRN-${body.sourceGoodsReceiptId}` },
        { type: 'CashAccount', id: 'LIST' },
        ...(res?.cashAccountId ? [{ type: 'CashAccount' as const, id: `LEDGER-${res.cashAccountId}` }] : []),
      ],
    }),
    updatePaymentVoucher: builder.mutation<PaymentVoucherDetailResponse, { id: string; body: UpdatePaymentVoucherRequest }>({
      query: ({ id, body }) => ({ url: `/finance/payment-vouchers/${id}`, method: 'PUT', body }),
      transformResponse: dataOf<PaymentVoucherDetailResponse>,
      invalidatesTags: (_res, _err, { id }) => [
        { type: 'PaymentVoucher', id: 'LIST' },
        { type: 'PaymentVoucher', id },
        { type: 'PaymentVoucher', id: 'STATS' },
      ],
    }),
    submitPaymentVoucher: builder.mutation<PaymentVoucherDetailResponse, string>({
      query: (id) => ({ url: `/finance/payment-vouchers/${id}/submit`, method: 'POST' }),
      transformResponse: dataOf<PaymentVoucherDetailResponse>,
      invalidatesTags: (_res, _err, id) => [
        { type: 'PaymentVoucher', id: 'LIST' },
        { type: 'PaymentVoucher', id },
        { type: 'PaymentVoucher', id: 'STATS' },
      ],
    }),
    approvePaymentVoucher: builder.mutation<PaymentVoucherDetailResponse, string>({
      query: (id) => ({ url: `/finance/payment-vouchers/${id}/approve`, method: 'POST' }),
      transformResponse: dataOf<PaymentVoucherDetailResponse>,
      invalidatesTags: (_res, _err, id) => [
        { type: 'PaymentVoucher', id: 'LIST' },
        { type: 'PaymentVoucher', id },
        { type: 'PaymentVoucher', id: 'STATS' },
      ],
    }),
    rejectPaymentVoucher: builder.mutation<PaymentVoucherDetailResponse, { id: string; body: VoucherActionReasonRequest }>({
      query: ({ id, body }) => ({ url: `/finance/payment-vouchers/${id}/reject`, method: 'POST', body }),
      transformResponse: dataOf<PaymentVoucherDetailResponse>,
      invalidatesTags: (res, _err, { id }) => [
        { type: 'PaymentVoucher', id: 'LIST' },
        { type: 'PaymentVoucher', id },
        { type: 'PaymentVoucher', id: 'STATS' },
        { type: 'PaymentVoucher', id: 'REFUND_CANDIDATES' },
        ...(res?.linkedRefundTransactionId
          ? [{ type: 'PaymentVoucher' as const, id: `REFUND-${res.linkedRefundTransactionId}` }]
          : []),
      ],
    }),
    confirmPaymentVoucherPaid: builder.mutation<PaymentVoucherDetailResponse, { id: string; body?: ConfirmVoucherPaidRequest }>({
      query: ({ id, body }) => ({
        url: `/finance/payment-vouchers/${id}/confirm-paid`,
        method: 'POST',
        body: body ?? {},
      }),
      transformResponse: dataOf<PaymentVoucherDetailResponse>,
      invalidatesTags: (res, _err, { id }) => [
        { type: 'PaymentVoucher', id: 'LIST' },
        { type: 'PaymentVoucher', id },
        { type: 'PaymentVoucher', id: 'STATS' },
        { type: 'PaymentVoucher', id: 'REFUND_CANDIDATES' },
        { type: 'CashAccount', id: 'LIST' },
        ...(res?.cashAccountId ? [{ type: 'CashAccount' as const, id: `LEDGER-${res.cashAccountId}` }] : []),
        ...(res?.targetCashAccountId ? [{ type: 'CashAccount' as const, id: `LEDGER-${res.targetCashAccountId}` }] : []),
        ...(res?.linkedRefundTransactionId
          ? [{ type: 'PaymentVoucher' as const, id: `REFUND-${res.linkedRefundTransactionId}` }]
          : []),
        'OrderPayment',
        'CustomerDebt',
      ],
    }),
    voidPaymentVoucher: builder.mutation<PaymentVoucherDetailResponse, { id: string; body: VoucherActionReasonRequest }>({
      query: ({ id, body }) => ({ url: `/finance/payment-vouchers/${id}/void`, method: 'POST', body }),
      transformResponse: dataOf<PaymentVoucherDetailResponse>,
      invalidatesTags: (res, _err, { id }) => [
        { type: 'PaymentVoucher', id: 'LIST' },
        { type: 'PaymentVoucher', id },
        { type: 'PaymentVoucher', id: 'STATS' },
        { type: 'PaymentVoucher', id: 'REFUND_CANDIDATES' },
        { type: 'CashAccount', id: 'LIST' },
        ...(res?.cashAccountId ? [{ type: 'CashAccount' as const, id: `LEDGER-${res.cashAccountId}` }] : []),
        ...(res?.targetCashAccountId ? [{ type: 'CashAccount' as const, id: `LEDGER-${res.targetCashAccountId}` }] : []),
        ...(res?.linkedRefundTransactionId
          ? [{ type: 'PaymentVoucher' as const, id: `REFUND-${res.linkedRefundTransactionId}` }]
          : []),
        'OrderPayment',
        'CustomerDebt',
      ],
    }),
  }),
})

export const {
  useGetCashAccountsQuery,
  useCreateCashAccountMutation,
  useUpdateCashAccountMutation,
  useGetCashAccountLedgerQuery,
  useGetPaymentVouchersQuery,
  useGetPaymentVoucherStatsQuery,
  useGetRefundCandidatesQuery,
  useGetPaymentVoucherByIdQuery,
  useLazyGetPaymentVoucherByIdQuery,
  useGetPaymentVoucherByRefundQuery,
  useGetPaymentVoucherByGoodsReceiptQuery,
  useCreatePaymentVoucherMutation,
  useCreatePaidGoodsReceiptVoucherMutation,
  useUpdatePaymentVoucherMutation,
  useSubmitPaymentVoucherMutation,
  useApprovePaymentVoucherMutation,
  useRejectPaymentVoucherMutation,
  useConfirmPaymentVoucherPaidMutation,
  useVoidPaymentVoucherMutation,
} = paymentVoucherApi
