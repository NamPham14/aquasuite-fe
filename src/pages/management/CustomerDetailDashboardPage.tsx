import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  Edit,
  FileSpreadsheet,
  LifeBuoy,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  User,
  WalletCards,
} from 'lucide-react'
import { useAuth } from '../../features/iam/hooks/useAuth'
import { useGetCustomerDashboardQuery } from '../../features/customer/api/customerManagementApi'
import {
  CustomerDashboardTabs,
  type Customer360Tab,
} from '../../features/customer/components/CustomerDashboardTabs'
import { CustomerFormDialog } from '../../features/customer/components/CustomerFormDialog'
import { Button } from '../../shared/ui/Button'
import { CodeChip, StatusBadge } from '../../shared/ui/Badge'
import { ManagementPageShell } from '../../shared/ui/ManagementPage'
import { normalizeApiError } from '../../shared/api/apiError'
import { formatVnd } from '../../shared/lib/money'

function hasAnyRole(roles: string[] | undefined, targets: string[]): boolean {
  return roles?.some((r) => targets.includes(r.replace(/^ROLE_/, '').toUpperCase())) ?? false
}

export function CustomerDetailDashboardPage() {
  const { customerId = '' } = useParams<{ customerId: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()

  const canEdit = hasAnyRole(user?.roles, ['SHOP_OWNER', 'SALES_STAFF'])
  const canViewFullDebt = hasAnyRole(user?.roles, ['SHOP_OWNER', 'ACCOUNTANT'])

  const [activeTab, setActiveTab] = useState<Customer360Tab>('overview')
  const [isEditOpen, setIsEditOpen] = useState(false)

  const { data, isLoading, error } = useGetCustomerDashboardQuery(customerId, { skip: !customerId })

  if (isLoading) {
    return (
      <div className="py-24 text-center text-sm text-aqs-ink-muted">
        Đang tải Dashboard 360° của khách hàng...
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="mx-auto my-12 max-w-md rounded-card border border-aqs-border bg-aqs-surface p-8 text-center">
        <AlertCircle className="mx-auto mb-3 h-10 w-10 text-aqs-danger" />
        <h2 className="text-base font-bold text-aqs-ink">Không tìm thấy hồ sơ khách hàng</h2>
        <p className="mt-1 mb-4 text-xs text-aqs-ink-muted">
          {error ? normalizeApiError(error).message : 'Khách hàng không tồn tại hoặc bạn không có quyền truy cập.'}
        </p>
        <Link
          to="/app/customers"
          className="inline-flex h-10 items-center gap-1.5 rounded-control bg-aqs-accent px-4 text-sm font-semibold text-white hover:bg-aqs-accent-hover"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Về danh sách khách hàng</span>
        </Link>
      </div>
    )
  }

  const { profile, kpi, creditSummary } = data

  const tabs: { key: Customer360Tab; label: string }[] = [
    { key: 'overview', label: 'Tổng quan & Hồ sơ' },
    { key: 'orders', label: `Đơn mua (${kpi.totalOrders}) & Báo giá (${kpi.totalQuotations})` },
    { key: 'warranties', label: `Thẻ bảo hành (${kpi.totalWarrantyCards})` },
    { key: 'tickets', label: `Yêu cầu bảo hành (${kpi.totalWarrantyTickets})` },
    { key: 'debt', label: 'Công nợ & Tín dụng' },
  ]

  return (
    <ManagementPageShell>
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 rounded-card border border-aqs-border bg-aqs-surface p-5 sm:flex-row sm:items-center">
        <div className="space-y-1.5">
          <Link
            to="/app/customers"
            className="inline-flex items-center gap-1 text-xs font-medium text-aqs-ink-muted hover:text-aqs-accent"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Quay lại danh sách khách hàng</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <User className="h-6 w-6 text-aqs-accent" />
            <h1 className="text-xl font-bold text-aqs-ink">{profile.customerName}</h1>
            <CodeChip>{profile.customerCode}</CodeChip>
            <StatusBadge tone={profile.status === 'ACTIVE' ? 'positive' : 'danger'}>
              {profile.status === 'ACTIVE' ? 'Hoạt động' : 'Đã khóa'}
            </StatusBadge>
          </div>
          <p className="text-xs text-aqs-ink-muted">
            {profile.phone || 'Chưa có SĐT'} {profile.email ? `· ${profile.email}` : ''}{' '}
            {profile.companyName ? `· ${profile.companyName}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canEdit && (
            <>
              <Button type="button" variant="secondary" onClick={() => navigate('/app/quotations/new')}>
                <FileSpreadsheet className="h-4 w-4" />
                <span>Tạo báo giá</span>
              </Button>
              <Button type="button" variant="secondary" onClick={() => navigate('/app/orders/pos')}>
                <ShoppingCart className="h-4 w-4" />
                <span>Tạo đơn POS</span>
              </Button>
              <Button type="button" variant="secondary" onClick={() => setIsEditOpen(true)}>
                <Edit className="h-4 w-4" />
                <span>Chỉnh sửa</span>
              </Button>
            </>
          )}
          {canViewFullDebt && (
            <Button
              type="button"
              variant="secondary"
              onClick={() => navigate(`/app/customer-debts/${encodeURIComponent(profile.customerId)}`)}
            >
              <WalletCards className="h-4 w-4" />
              <span>Quản lý công nợ</span>
            </Button>
          )}
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setActiveTab('orders')}
          className="rounded-card border border-aqs-border bg-aqs-surface p-4 text-left transition hover:border-aqs-accent cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-aqs-ink-muted">
            <span>Đơn mua hàng & Doanh số</span>
            <ShoppingBag className="h-4 w-4 text-sky-600" />
          </div>
          <div className="mt-2 text-lg font-bold tabular-nums text-aqs-ink">{formatVnd(kpi.totalSpent)}</div>
          <div className="mt-1 text-xs text-aqs-ink-muted tabular-nums">
            {kpi.totalOrders} đơn ({kpi.completedOrders} hoàn tất) · {kpi.totalQuotations} báo giá
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('debt')}
          className="rounded-card border border-aqs-border bg-aqs-surface p-4 text-left transition hover:border-aqs-accent cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-aqs-ink-muted">
            <span>Công nợ hiện tại</span>
            <WalletCards className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 text-lg font-bold tabular-nums text-amber-700">
            {formatVnd(creditSummary?.outstandingBalance ?? 0)}
          </div>
          <div className="mt-1 text-xs text-aqs-ink-muted tabular-nums">
            Hạn mức còn: {formatVnd(creditSummary?.availableCredit ?? 0)} / {formatVnd(creditSummary?.creditLimit ?? 0)}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('warranties')}
          className="rounded-card border border-aqs-border bg-aqs-surface p-4 text-left transition hover:border-aqs-accent cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-aqs-ink-muted">
            <span>Thẻ bảo hành điện tử</span>
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-lg font-bold tabular-nums text-aqs-ink">{kpi.totalWarrantyCards} thẻ</div>
          <div className="mt-1 text-xs text-aqs-ink-muted tabular-nums">
            {kpi.activeWarrantyCards} còn hiệu lực · {kpi.claimedWarrantyCards} đang bảo hành
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('tickets')}
          className="rounded-card border border-aqs-border bg-aqs-surface p-4 text-left transition hover:border-aqs-accent cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-aqs-ink-muted">
            <span>Yêu cầu bảo hành</span>
            <LifeBuoy className="h-4 w-4 text-indigo-600" />
          </div>
          <div className="mt-2 text-lg font-bold tabular-nums text-aqs-ink">{kpi.totalWarrantyTickets} yêu cầu</div>
          <div className="mt-1 text-xs text-aqs-ink-muted tabular-nums">
            {kpi.openWarrantyTickets} đang chờ / xử lý
          </div>
        </button>
      </div>

      {/* Tabs Navigation */}
      <div className="flex flex-wrap gap-1 border-b border-aqs-border">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`cursor-pointer border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${
              activeTab === tab.key
                ? 'border-aqs-accent text-aqs-accent'
                : 'border-transparent text-aqs-ink-muted hover:text-aqs-ink'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <CustomerDashboardTabs
        activeTab={activeTab}
        data={data}
        canViewFullDebt={canViewFullDebt}
      />

      {isEditOpen && (
        <CustomerFormDialog
          mode="edit"
          customer={profile}
          onClose={() => setIsEditOpen(false)}
        />
      )}
    </ManagementPageShell>
  )
}
