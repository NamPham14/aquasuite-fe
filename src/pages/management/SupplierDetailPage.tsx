import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  Ban,
  Building2,
  CheckCircle2,
  ClipboardList,
  Edit,
  FileText,
  Mail,
  MapPin,
  Phone,
  User,
  WalletCards,
} from 'lucide-react'
import { useAuth } from '../../features/iam/hooks/useAuth'
import {
  SupplierDeactivateDialog,
  SupplierFormDialog,
  SupplierProductsPanel,
  SupplierStatusBadge,
  useGetSupplierDetailQuery,
} from '../../features/purchasing'
import { Button } from '../../shared/ui/Button'
import { CodeChip } from '../../shared/ui/Badge'
import { ManagementPageShell } from '../../shared/ui/ManagementPage'
import { normalizeApiError } from '../../shared/api/apiError'

function hasAnyRole(roles: string[] | undefined, targets: string[]): boolean {
  return roles?.some((r) => targets.includes(r.replace(/^ROLE_/, '').toUpperCase())) ?? false
}

export function SupplierDetailPage() {
  const { id = '' } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()
  const canManage = hasAnyRole(user?.roles, ['SHOP_OWNER', 'ACCOUNTANT'])
  const canViewPayables = hasAnyRole(user?.roles, ['SHOP_OWNER', 'ACCOUNTANT'])

  const { data: supplier, isLoading, error } = useGetSupplierDetailQuery(id, { skip: !id })
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [isStatusOpen, setIsStatusOpen] = useState(false)

  if (isLoading) {
    return (
      <div className="py-24 text-center text-sm text-aqs-ink-muted">
        Đang tải thông tin nhà cung cấp...
      </div>
    )
  }

  if (error || !supplier) {
    return (
      <div className="mx-auto my-12 max-w-md rounded-card border border-aqs-border bg-aqs-surface p-8 text-center">
        <AlertCircle className="mx-auto mb-3 h-10 w-10 text-aqs-danger" />
        <h2 className="text-base font-bold text-aqs-ink">Không tìm thấy nhà cung cấp</h2>
        <p className="mt-1 mb-4 text-xs text-aqs-ink-muted">
          {error ? normalizeApiError(error).message : 'Nhà cung cấp không tồn tại hoặc đã bị xóa.'}
        </p>
        <Link
          to="/app/suppliers"
          className="inline-flex h-10 items-center gap-1.5 rounded-control bg-aqs-accent px-4 text-sm font-semibold text-white hover:bg-aqs-accent-hover"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Về danh sách nhà cung cấp</span>
        </Link>
      </div>
    )
  }

  return (
    <ManagementPageShell>
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 rounded-card border border-aqs-border bg-aqs-surface p-5 sm:flex-row sm:items-center">
        <div className="space-y-1.5">
          <Link
            to="/app/suppliers"
            className="inline-flex items-center gap-1 text-xs font-medium text-aqs-ink-muted hover:text-aqs-accent"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Quay lại danh sách nhà cung cấp</span>
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <Building2 className="h-6 w-6 text-aqs-accent" />
            <h1 className="text-xl font-bold text-aqs-ink">{supplier.supplierName}</h1>
            <CodeChip>{supplier.supplierCode}</CodeChip>
            <SupplierStatusBadge status={supplier.status} />
          </div>
          <p className="text-xs text-aqs-ink-muted tabular-nums">
            Tổng đơn mua: <strong className="text-aqs-ink">{supplier.totalPoCount}</strong> · Đang thực hiện:{' '}
            <strong className="text-sky-700">{supplier.activePoCount}</strong> · Bản nháp:{' '}
            <strong className="text-amber-700">{supplier.draftPoCount}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {supplier.status === 'ACTIVE' && (
            <Button type="button" variant="secondary" onClick={() => navigate('/app/purchase-orders/new')}>
              <ClipboardList className="h-4 w-4" />
              <span>Tạo đơn mua (PO)</span>
            </Button>
          )}
          {canViewPayables && (
            <Button type="button" variant="secondary" onClick={() => navigate('/app/accounts-payable')}>
              <WalletCards className="h-4 w-4" />
              <span>Công nợ NCC</span>
            </Button>
          )}
          {canManage && (
            <>
              <Button type="button" variant="secondary" onClick={() => setIsEditOpen(true)}>
                <Edit className="h-4 w-4" />
                <span>Chỉnh sửa</span>
              </Button>
              <Button
                type="button"
                variant={supplier.status === 'ACTIVE' ? 'danger' : 'primary'}
                onClick={() => setIsStatusOpen(true)}
              >
                {supplier.status === 'ACTIVE' ? (
                  <>
                    <Ban className="h-4 w-4" />
                    <span>Ngừng hợp tác</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Kích hoạt lại</span>
                  </>
                )}
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Info Grid */}
      <div className="grid grid-cols-1 gap-4 rounded-card border border-aqs-border bg-aqs-surface p-5 md:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1 text-xs">
          <div className="flex items-center gap-1.5 text-aqs-ink-muted">
            <User className="h-3.5 w-3.5" />
            <span>Người liên hệ</span>
          </div>
          <div className="text-sm font-semibold text-aqs-ink">{supplier.contactName || '—'}</div>
        </div>
        <div className="space-y-1 text-xs">
          <div className="flex items-center gap-1.5 text-aqs-ink-muted">
            <Phone className="h-3.5 w-3.5" />
            <span>Số điện thoại</span>
          </div>
          <div className="text-sm font-semibold tabular-nums text-aqs-ink">{supplier.phone || '—'}</div>
        </div>
        <div className="space-y-1 text-xs">
          <div className="flex items-center gap-1.5 text-aqs-ink-muted">
            <Mail className="h-3.5 w-3.5" />
            <span>Email</span>
          </div>
          <div className="text-sm font-semibold text-aqs-ink">{supplier.email || '—'}</div>
        </div>
        <div className="space-y-1 text-xs">
          <div className="flex items-center gap-1.5 text-aqs-ink-muted">
            <FileText className="h-3.5 w-3.5" />
            <span>Mã số thuế</span>
          </div>
          <div className="font-mono text-sm font-semibold text-aqs-ink">{supplier.taxCode || '—'}</div>
        </div>
        <div className="space-y-1 text-xs md:col-span-2 lg:col-span-4 border-t border-aqs-border pt-3">
          <div className="flex items-center gap-1.5 text-aqs-ink-muted">
            <MapPin className="h-3.5 w-3.5" />
            <span>Địa chỉ</span>
          </div>
          <div className="text-sm text-aqs-ink">{supplier.address || 'Chưa cập nhật địa chỉ.'}</div>
        </div>
      </div>

      {/* Supplied Products */}
      <SupplierProductsPanel
        supplierId={supplier.supplierId}
        products={supplier.products}
        canManage={canManage}
      />

      {isEditOpen && (
        <SupplierFormDialog
          mode="edit"
          supplier={supplier}
          onClose={() => setIsEditOpen(false)}
        />
      )}

      {isStatusOpen && (
        <SupplierDeactivateDialog
          supplier={supplier}
          onClose={() => setIsStatusOpen(false)}
        />
      )}
    </ManagementPageShell>
  )
}
