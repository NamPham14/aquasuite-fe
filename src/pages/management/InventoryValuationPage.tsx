import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { InventoryValuationView } from '../../features/dashboard'
import { useAuth } from '../../features/iam/hooks/useAuth.ts'
import { Notice } from '../../shared/ui/Badge.tsx'
import { ManagementPageHeader, ManagementPageShell } from '../../shared/ui/ManagementPage.tsx'

const ALLOWED_ROLES = new Set(['SHOP_OWNER', 'ROLE_SHOP_OWNER', 'ACCOUNTANT', 'ROLE_ACCOUNTANT'])

/** Màn hình Báo cáo Định giá tồn kho & Tồn chậm luân chuyển cho Chủ cửa hàng và Kế toán. */
export function InventoryValuationPage() {
  const { user } = useAuth()
  const canView = (user?.roles ?? []).some((role) => ALLOWED_ROLES.has(role.toUpperCase()))

  if (!canView) {
    return (
      <ManagementPageShell>
        <ManagementPageHeader
          group="Báo cáo & Phân tích"
          breadcrumb="Định giá tồn kho"
          title="Báo cáo định giá tồn kho"
          description="Thống kê giá trị tồn kho theo giá vốn, giá bán lẻ ước tính và cảnh báo hàng tồn chậm luân chuyển."
        />
        <Notice tone="warning" title="Không có quyền truy cập báo cáo định giá tồn kho">
          <p>
            Chỉ tài khoản <strong>Chủ cửa hàng (SHOP_OWNER)</strong> hoặc{' '}
            <strong>Kế toán (ACCOUNTANT)</strong> mới được xem và xuất báo cáo định giá tồn kho.
          </p>
          <div className="mt-3">
            <Link
              to="/app/dashboard"
              className="inline-flex h-9 items-center gap-1.5 rounded-control border border-aqs-border bg-aqs-surface px-3 text-xs font-semibold text-aqs-ink transition-colors hover:bg-aqs-surface-subtle"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Quay lại bảng điều khiển
            </Link>
          </div>
        </Notice>
      </ManagementPageShell>
    )
  }

  return <InventoryValuationView />
}
