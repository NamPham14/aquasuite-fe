/** Phân loại loại đơn hàng */
export type OrderType = 'RETAIL' | 'PROJECT'

/** Kênh bán hàng phát sinh đơn */
export type OrderChannel = 'COUNTER' | 'POS' | 'ONLINE' | 'DIRECT_SALES'

/** Trạng thái đơn hàng (Khớp 100% OrderStatus.java Backend) */
export type OrderStatus =
  | 'DRAFT'
  | 'PENDING_CONFIRMATION'
  | 'PROCESSING'
  | 'COMPLETED'
  | 'CANCELLED'

/** Trạng thái thanh toán của đơn hàng (Khớp 100% PaymentStatus.java Backend) */
export type PaymentStatus = 'UNPAID' | 'PARTIALLY_PAID' | 'PAID'

/** Phương thức thực hiện / nhận hàng */
export type FulfillmentMethod = 'IN_STORE_PICKUP' | 'SCHEDULED_DELIVERY'

/** Toàn bộ enum hình thức thanh toán phía Backend Java */
export type BackendPaymentMethod = 'CASH' | 'BANK_TRANSFER' | 'CARD' | 'CREDIT'

/**
 * Phương thức thanh toán HỢP LỆ được phép chọn khi tạo đơn tại quầy POS (UC-21).
 * Tuyệt đối loại trừ 'CARD' ở cấp độ Type-System để không gửi lên Backend.
 */
export type AllowedPosPaymentMethod = 'CASH' | 'BANK_TRANSFER' | 'CREDIT'

// =================== REQUEST DTOS ===================

export interface CreateOrderItemRequest {
  variantId: string
  quantity: number
  discountAmount?: number
}

export interface CreateComboItemRequest {
  comboId: string
  quantity: number
  discountAmount?: number
}

export interface CreateSalesOrderRequest {
  customerId?: string
  customerPhone?: string
  customerName?: string
  orderType?: OrderType
  orderChannel?: OrderChannel
  fulfillmentMethod?: FulfillmentMethod
  paymentMethod: AllowedPosPaymentMethod
  discountAmount?: number
  deliveryAddress?: string
  note?: string
  items?: CreateOrderItemRequest[]
  combos?: CreateComboItemRequest[]
}

export interface UpdateOrderFulfillmentRequest {
  deliveryAddress?: string
  deliverySchedule?: string
  note?: string
}

export interface ConfirmOnlineOrderRequest {
  deliveryAddress?: string
  deliverySchedule?: string
  note?: string
}

export interface RejectOnlineOrderRequest {
  reason: string
}

export interface PayosPaymentLinkInfo {
  payosOrderCode: number
  paymentLinkId: string
  checkoutUrl: string
  qrCode?: string | null
  bin?: string | null
  accountNumber?: string | null
  accountName?: string | null
  amount: number
  amountPaid: number
  description?: string | null
  status: string
}

export interface SalesOrderFilterParams {
  keyword?: string
  orderStatus?: OrderStatus
  paymentStatus?: PaymentStatus
  orderType?: OrderType
  orderChannel?: OrderChannel
  fromDate?: string
  toDate?: string
  page?: number
  size?: number
  sort?: string
}

// =================== RESPONSE DTOS ===================

export interface SalesOrderItemResponse {
  orderItemId: string
  orderId: string
  variantId: string
  comboId?: string | null
  sku: string
  productName: string
  variantName: string
  quantity: number
  unitPrice: number
  discountAmount: number
  lineTotal: number
}

export interface SalesOrderDisplayItemResponse {
  itemType: 'SINGLE' | 'COMBO'
  sku: string | null
  unitPrice: number | null
  discountAmount: number | null
  comboId: string | null
  productName: string
  quantity: number | null
  lineTotal: number
  item: SalesOrderItemResponse | null
  components: SalesOrderItemResponse[]
}

export interface SalesOrderMilestoneResponse {
  milestoneId: string
  stageName: string
  percent: number
  amount: number
  sortOrder: number
}

export interface SalesOrderDetailResponse {
  orderId: string
  orderCode: string
  storeInvoiceId?: string | null
  totalInvoiceCount?: number | null
  draftInvoiceCount?: number | null
  issuedInvoiceCount?: number | null
  customerId?: string | null
  customerName?: string | null
  customerPhone?: string | null
  quotationId?: string | null
  quotationCode?: string | null
  projectName?: string | null
  deliverySchedule?: string | null
  vatRate?: number | null
  shippingFee?: number | null
  depositPercent?: number | null
  depositAmount?: number | null
  creditTermDays?: number | null
  remainingDebtAmount?: number | null
  debtCondition?: string | null
  salesStaffId?: string | null
  salesStaffName?: string | null
  orderType: OrderType
  orderChannel: OrderChannel
  fulfillmentMethod?: FulfillmentMethod | string | null
  orderStatus: OrderStatus
  paymentStatus: PaymentStatus
  paymentMethod?: BackendPaymentMethod | string | null
  orderDate: string
  dueDate?: string | null
  subtotal: number
  discountAmount: number
  totalAmount: number
  deliveryAddress?: string | null
  note?: string | null
  createdAt: string
  updatedAt: string
  displayItems?: SalesOrderDisplayItemResponse[]
  items: SalesOrderItemResponse[]
  milestones: SalesOrderMilestoneResponse[]
  payosPayment?: PayosPaymentLinkInfo | null
}

export interface SalesOrderSummaryResponse {
  orderId: string
  orderCode: string
  customerId?: string | null
  customerName?: string | null
  customerPhone?: string | null
  quotationId?: string | null
  quotationCode?: string | null
  projectName?: string | null
  depositPercent?: number | null
  depositAmount?: number | null
  creditTermDays?: number | null
  remainingDebtAmount?: number | null
  salesStaffId?: string | null
  salesStaffName?: string | null
  orderType: OrderType
  orderChannel: OrderChannel
  fulfillmentMethod?: FulfillmentMethod | string | null
  orderStatus: OrderStatus
  paymentStatus: PaymentStatus
  orderDate: string
  dueDate?: string | null
  subtotal: number
  discountAmount: number
  totalAmount: number
  deliveryAddress?: string | null
  itemCount: number
  createdAt: string
}

// =================== CREDIT CONTROL (HÀO) INTEGRATION DTOS ===================

/** Minimal Finance projection exposed to POS; it does not contain invoices, receipts or audit history. */
export interface CustomerCreditSummaryResponse {
  customerId: string
  customerCode: string
  customerName: string
  customerStatus: string
  creditTermDays?: number | null
  creditLimit: number
  outstandingBalance: number
  overdueBalance: number
  availableCredit: number
  debtStatus: string
}

export interface CreditCheckRequest {
  orderId?: string
  orderChannel: string
  newOrderAmount: number
}

export interface CreditCheckResponse {
  customerId: string
  approved: boolean
  overrideAllowed: boolean
  debtStatus: string
  reasonCode?: string | null
  creditLimit: number
  outstandingBalance: number
  overdueBalance: number
  availableCredit: number
}

// =================== FINANCE (NAM) INTEGRATION DTOS ===================

export interface OrderPaymentSummaryResponse {
  orderId: string
  totalAmount: number
  verifiedPaid: number
  pendingAmount: number
  remaining: number
  paymentStatus: string
}

// =================== SALES INVOICES (DRAFT -> ISSUED) ===================

export type SalesInvoiceStatus = 'DRAFT' | 'ISSUED' | 'CANCELLED'
export type SalesInvoiceType = 'STORE' | 'PROJECT'

export interface SalesInvoiceItemResponse {
  invoiceItemId: string
  orderItemId: string
  variantId: string
  sku?: string | null
  description?: string | null
  quantity: number
  unitPrice: number
  discountAmount: number
  taxRate: number
  lineTotal: number
}

export interface SalesInvoiceResponse {
  invoiceId: string
  invoiceCode: string
  orderId: string
  orderCode: string
  customerId: string
  invoiceType: SalesInvoiceType | string
  status: SalesInvoiceStatus | string
  batchNo: number
  batchName?: string | null
  scheduledDeliveryDate?: string | null
  issueDate: string
  creditTermDays?: number | null
  dueDate?: string | null
  subtotal: number
  discountAmount: number
  taxAmount: number
  totalAmount: number
  createdBy: string
  createdAt: string
  issuedBy?: string | null
  issuedAt?: string | null
  cancelledBy?: string | null
  cancelledAt?: string | null
  note?: string | null
  editable: boolean
  lockedByModificationRequest: boolean
  items: SalesInvoiceItemResponse[]
}

export interface InvoiceLineInput {
  variantId: string
  quantity: number
  discountAmount?: number
}

export interface CreateDraftInvoiceRequest {
  batchName?: string
  scheduledDeliveryDate?: string | null
  note?: string
  splitFromInvoiceId?: string | null
  items: InvoiceLineInput[]
}

export interface UpdateSalesInvoiceRequest {
  batchName?: string
  scheduledDeliveryDate?: string | null
  note?: string
  discountAmount?: number
  items: InvoiceLineInput[]
}

// =================== ORDER FULFILLMENT & STATUS HELPERS ===================

export function isOrderInStorePickup(order?: {
  fulfillmentMethod?: string | null
  orderChannel?: string | null
  orderType?: string | null
  deliveryAddress?: string | null
} | null): boolean {
  if (!order) return false
  if (order.fulfillmentMethod) {
    return order.fulfillmentMethod.toUpperCase() === 'IN_STORE_PICKUP'
  }
  const isCounterChannel = order.orderChannel === 'COUNTER' || order.orderChannel === 'POS'
  const isNotProject = order.orderType !== 'PROJECT'
  const hasNoDeliveryAddress = !order.deliveryAddress || !order.deliveryAddress.trim()
  return isCounterChannel && isNotProject && hasNoDeliveryAddress
}

export function getOrderStatusLabel(status: OrderStatus | string, isPickup = false): string {
  switch (status) {
    case 'DRAFT':
      return 'Chờ duyệt công nợ'
    case 'PENDING_CONFIRMATION':
      return 'Chờ xác nhận'
    case 'PROCESSING':
      return isPickup ? 'Chờ nhận tại quầy' : 'Chờ giao hàng'
    case 'COMPLETED':
      return isPickup ? 'Đã nhận tại quầy' : 'Đã nhận hàng'
    case 'CANCELLED':
      return 'Đã hủy'
    default:
      return status
  }
}
