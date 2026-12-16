import { Link } from 'react-router-dom'
import {
  ShoppingCart,
  UserRound,
  ArrowRight,
  Plus,
  Truck,
  BadgeCheck,
  ReceiptText,
  LifeBuoy,
  Warehouse,
  TrendingUp,
  Boxes,
} from 'lucide-react'
import { useAuth } from '../../features/iam/hooks/useAuth.ts'
import { OwnerDashboard } from '../../features/dashboard'
import {
  ManagementPageHeader,
  ManagementPageShell,
} from '../../shared/ui/ManagementPage.tsx'

const QUICK_ACTIONS = [
  {
    title: 'Tạo đơn tại quầy (POS)',
    description: 'Lập đơn bán lẻ trực tiếp và kiểm tra hạn mức công nợ.',
    to: '/app/orders/pos',
    icon: Plus,
    roles: ['SALES_STAFF', 'SHOP_OWNER'],
  },
  {
    title: 'Quản lý đơn hàng',
    description: 'Xác nhận đơn online, theo dõi thanh toán và xuất hóa đơn.',
    to: '/app/orders',
    icon: ShoppingCart,
    roles: ['SALES_STAFF', 'ACCOUNTANT', 'SHOP_OWNER'],
  },
  {
    title: 'Đơn giao của tôi',
    description: 'Nhận hàng đi giao và cập nhật trạng thái từng đợt giao.',
    to: '/app/my-deliveries',
    icon: Truck,
    roles: ['SHIPPER'],
  },
  {
    title: 'Xác minh thanh toán',
    description: 'Đối chiếu chứng từ chuyển khoản của khách hàng.',
    to: '/app/payment-verifications',
    icon: BadgeCheck,
    roles: ['ACCOUNTANT'],
  },
  {
    title: 'Phân bổ tiền thu',
    description: 'Gán phiếu thu đã xác minh vào hóa đơn điện tử.',
    to: '/app/payment-allocations',
    icon: ReceiptText,
    roles: ['ACCOUNTANT'],
  },
  {
    title: 'Tồn kho & Ngưỡng min',
    description: 'Kiểm tra hàng khả dụng và cảnh báo SKU sắp hết hàng.',
    to: '/app/inventory',
    icon: Warehouse,
    roles: ['SHOP_OWNER', 'ACCOUNTANT'],
  },
  {
    title: 'Báo cáo doanh thu',
    description: 'Phân tích doanh thu theo kỳ, kênh bán, danh mục và xuất Excel/PDF.',
    to: '/app/reports/revenue',
    icon: TrendingUp,
    roles: ['SHOP_OWNER', 'ACCOUNTANT'],
  },
  {
    title: 'Định giá tồn kho',
    description: 'Theo dõi giá trị tồn kho, hàng chậm luân chuyển và xuất báo cáo.',
    to: '/app/reports/inventory-valuation',
    icon: Boxes,
    roles: ['SHOP_OWNER', 'ACCOUNTANT'],
  },
  {
    title: 'Yêu cầu bảo hành',
    description: 'Tiếp nhận và xử lý phiếu bảo hành từ khách hàng.',
    to: '/app/warranty-tickets',
    icon: LifeBuoy,
    roles: ['SHOP_OWNER'],
  },
] as const

export function DashboardPage() {
  const { user } = useAuth()
  const roles = user?.roles ?? []
  const isShopOwner = roles.includes('SHOP_OWNER')
  const roleQuickActions = QUICK_ACTIONS.filter((action) =>
    action.roles.some((r) => roles.includes(r)),
  )
  const visibleQuickActions = (roleQuickActions.length > 0 ? roleQuickActions : QUICK_ACTIONS).slice(0, 6)

  return (
    <ManagementPageShell>
      <ManagementPageHeader
        breadcrumb="Bảng điều khiển"
        title="Bảng điều khiển kinh doanh"
        description={
          isShopOwner
            ? `Xin chào, ${user?.username || 'Quản trị viên'}! Bán hàng, dòng tiền, công nợ, tồn kho và các việc đang chờ bạn xử lý.`
            : `Xin chào, ${user?.username || 'bạn'}! Chọn nghiệp vụ bạn cần làm hôm nay.`
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {isShopOwner && (
              <>
                <Link
                  to="/app/reports/revenue"
                  className="inline-flex h-10 items-center gap-2 rounded-control border border-aqs-border bg-aqs-surface px-3.5 text-sm font-medium text-aqs-ink transition-colors hover:border-aqs-border-strong hover:bg-aqs-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-aqs-accent"
                >
                  <TrendingUp className="h-4 w-4 text-aqs-accent" aria-hidden="true" />
                  Báo cáo doanh thu
                </Link>
                <Link
                  to="/app/reports/inventory-valuation"
                  className="inline-flex h-10 items-center gap-2 rounded-control border border-aqs-border bg-aqs-surface px-3.5 text-sm font-medium text-aqs-ink transition-colors hover:border-aqs-border-strong hover:bg-aqs-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-aqs-accent"
                >
                  <Boxes className="h-4 w-4 text-aqs-accent" aria-hidden="true" />
                  Định giá tồn kho
                </Link>
              </>
            )}
            <Link
              to="/app/system-info"
              className="inline-flex h-10 items-center gap-2 rounded-control border border-aqs-border bg-aqs-surface px-3.5 text-sm font-medium text-aqs-ink transition-colors hover:border-aqs-border-strong hover:bg-aqs-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-aqs-accent"
            >
              <UserRound className="h-4 w-4 text-aqs-ink-muted" aria-hidden="true" />
              Hồ sơ cá nhân
            </Link>
          </div>
        }
      />

      {isShopOwner ? (
        <OwnerDashboard />
      ) : (
      <section
        aria-label="Lối tắt nghiệp vụ nhanh"
        className={`grid grid-cols-1 gap-3 sm:grid-cols-2 ${visibleQuickActions.length > 4 ? 'lg:grid-cols-3' : 'lg:grid-cols-4'}`}
      >
        {visibleQuickActions.map((action) => {
          const Icon = action.icon
          return (
            <Link
              key={action.to}
              to={action.to}
              className="group flex flex-col justify-between rounded-card border border-aqs-border bg-aqs-surface p-4 transition-colors hover:border-aqs-accent-border-strong hover:bg-aqs-accent-soft/45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-aqs-accent"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-control border border-aqs-accent-border bg-aqs-accent-soft text-aqs-accent">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <ArrowRight
                  className="h-4 w-4 text-aqs-ink-faint transition-transform group-hover:translate-x-0.5 group-hover:text-aqs-accent"
                  aria-hidden="true"
                />
              </div>
              <div className="mt-3">
                <p className="text-sm font-bold text-aqs-ink group-hover:text-aqs-accent-hover">
                  {action.title}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-aqs-ink-muted">
                  {action.description}
                </p>
              </div>
            </Link>
          )
        })}
      </section>
      )}
    </ManagementPageShell>
  )
}
