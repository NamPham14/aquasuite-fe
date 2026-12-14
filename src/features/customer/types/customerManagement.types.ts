import type { CustomerDebtDetail, DebtStatus } from '../../finance/types/customerDebt.types'
import type { WarrantyDisplayStatus } from '../../servicedesk/types/warranty.types'
import type { WarrantyTicketStatus } from '../../servicedesk/types/warrantyTicket.types'
import type { DeliveryAddressDto } from './profile.types'

export type CustomerType = 'RETAIL' | 'CONTRACTOR' | 'INSTALLER' | 'PROJECT_CUSTOMER'

export interface ManagedCustomerResponse {
  customerId: string
  userId?: string | null
  customerCode: string
  customerName: string
  phone?: string | null
  email?: string | null
  customerType: CustomerType
  taxCode?: string | null
  companyName?: string | null
  address?: string | null
  creditLimit?: number
  creditTermDays?: number | null
  status: string
  createdAt?: string
  updatedAt?: string
}

export interface CustomerOrderSummaryDto {
  orderId: string
  orderCode: string
  orderChannel: string
  orderType: string
  orderDate: string
  dueDate?: string | null
  orderStatus: string
  paymentStatus: string
  totalAmount: number
  quotationCode?: string | null
  projectName?: string | null
}

export interface CustomerQuotationSummaryDto {
  quotationId: string
  quotationCode: string
  revisionNo: number
  projectName: string
  quotationDate: string
  validUntil: string
  status: string
  totalAmount: number
  orderId?: string | null
  orderCode?: string | null
}

export interface CustomerWarrantyCardItem {
  warrantyRecordId: string
  warrantyCode: string
  orderId?: string | null
  orderCode?: string | null
  productName?: string | null
  variantName?: string | null
  sku?: string | null
  serialNumber?: string | null
  warrantyMonths: number
  startDate: string
  endDate: string
  remainingDays: number
  status: 'ACTIVE' | 'VOIDED'
  displayStatus: WarrantyDisplayStatus
}

export interface CustomerWarrantyTicketItem {
  ticketId: string
  ticketCode: string
  warrantyRecordId: string
  warrantyCode?: string | null
  productName?: string | null
  variantName?: string | null
  serialNumber?: string | null
  issueDescription: string
  preferredDate?: string | null
  preferredSlot?: string | null
  siteAddress: string
  status: WarrantyTicketStatus
  mediaCount: number
  createdAt: string
}

export interface CustomerCreditSummary {
  customerId: string
  customerCode: string
  customerName: string
  customerStatus: string
  creditTermDays?: number | null
  creditLimit: number
  outstandingBalance: number
  overdueBalance: number
  availableCredit: number
  debtStatus: DebtStatus
}

export interface CustomerDashboardResponse {
  profile: ManagedCustomerResponse
  hasLoginAccount: boolean
  linkedUsername?: string | null
  linkedAccountEmail?: string | null
  linkedAccountStatus?: string | null
  projects: string[]
  deliveryAddresses: DeliveryAddressDto[]
  kpi: {
    totalOrders: number
    completedOrders: number
    totalSpent: number
    totalQuotations: number
    totalWarrantyCards: number
    activeWarrantyCards: number
    claimedWarrantyCards: number
    totalWarrantyTickets: number
    openWarrantyTickets: number
  }
  orders: CustomerOrderSummaryDto[]
  quotations: CustomerQuotationSummaryDto[]
  warrantyCards: CustomerWarrantyCardItem[]
  warrantyTickets: CustomerWarrantyTicketItem[]
  creditSummary?: CustomerCreditSummary | null
  debtDetail?: CustomerDebtDetail | null
}

export interface CustomerListParams {
  search?: string
  customerType?: CustomerType | ''
  status?: string
  page?: number
  size?: number
  sort?: string
}

export interface CreateManagedCustomerRequest {
  customerName: string
  phone?: string
  email?: string
  customerType?: CustomerType
  taxCode?: string
  companyName?: string
  address?: string
}

export interface UpdateManagedCustomerRequest {
  customerName: string
  phone: string
  email?: string
  customerType?: CustomerType
  taxCode?: string
  companyName?: string
  address?: string
  projects?: string[]
}
