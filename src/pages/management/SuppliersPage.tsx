import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Ban, Building2, CheckCircle2, Plus, RotateCcw } from 'lucide-react'
import { useAuth } from '../../features/iam/hooks/useAuth'
import {
  SupplierDeactivateDialog,
  SupplierFormDialog,
  SupplierStatusBadge,
  useGetSuppliersQuery,
  type SupplierListItemResponse,
  type SupplierStatus,
} from '../../features/purchasing'
import {
  ManagementFilterCard,
  ManagementPageHeader,
  ManagementPageShell,
  ManagementPanel,
  ManagementSearch,
  ManagementSelect,
} from '../../shared/ui/ManagementPage'
import {
  ManagementPagination,
  ManagementTable,
  ManagementTableSkeleton,
  type ManagementTableColumn,
} from '../../shared/ui/ManagementTable'
import { ManagementActionButton } from '../../shared/ui/ManagementRowActions'
import { Button, SakugaActionButton } from '../../shared/ui/Button'
import { CodeChip } from '../../shared/ui/Badge'
import { EmptyState, ErrorState } from '../../shared/ui/FeedbackStates'
import { normalizeApiError } from '../../shared/api/apiError'

function hasAnyRole(roles: string[] | undefined, targets: string[]): boolean {
  return roles?.some((r) => targets.includes(r.replace(/^ROLE_/, '').toUpperCase())) ?? false
}

export function SuppliersPage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const canManage = hasAnyRole(user?.roles, ['SHOP_OWNER', 'ACCOUNTANT'])

  const [keyword, setKeyword] = useState('')
  const [status, setStatus] = useState<SupplierStatus | ''>('')
  const [page, setPage] = useState(1)

  const [formDialog, setFormDialog] = useState<{
    mode: 'create' | 'edit'
    supplier?: SupplierListItemResponse
  } | null>(null)
  const [statusTarget, setStatusTarget] = useState<SupplierListItemResponse | null>(null)

  const { data, isLoading, isFetching, error, refetch } = useGetSuppliersQuery({
    keyword: keyword.trim() || undefined,
    status: status || undefined,
    page,
    size: 10,
    sortBy: 'supplierName',
    direction: 'asc',
  })

  const rows = data?.items ?? []
  const totalElements = data?.totalElements ?? rows.length
  const hasFilters = Boolean(keyword.trim() || status)

  const resetFilters = () => {
    setKeyword('')
    setStatus('')
    setPage(1)
  }

  const columns: readonly ManagementTableColumn<SupplierListItemResponse>[] = [
    {
      key: 'code',
      header: 'Mã NCC',
      cell: (s) => <CodeChip>{s.supplierCode}</CodeChip>,
    },
    {
      key: 'name',
      header: 'Nhà cung cấp',
      cellClassName: 'max-w-[240px]',
      cell: (s) => (
        <div className="max-w-[240px]">
          <button
            type="button"
            onClick={() => navigate(`/app/suppliers/${s.supplierId}`)}
            className="text-left font-semibold text-aqs-ink hover:text-aqs-accent hover:underline cursor-pointer"
          >
            {s.supplierName}
          </button>
          <p className="truncate text-xs text-aqs-ink-muted">
            {s.contactName ? `Liên hệ: ${s.contactName}` : 'Chưa có người liên hệ'}
          </p>
        </div>
      ),
    },
    {
      key: 'contact',
      header: 'Điện thoại / Email',
      cell: (s) => (
        <div className="text-xs">
          <div className="font-medium text-aqs-ink tabular-nums">{s.phone || '—'}</div>
          <div className="text-aqs-ink-muted">{s.email || '—'}</div>
        </div>
      ),
    },
    {
      key: 'tax',
      header: 'MST / Địa chỉ',
      cellClassName: 'max-w-[220px]',
      cell: (s) => (
        <div className="max-w-[220px] text-xs">
          <div className="font-mono text-aqs-ink">{s.taxCode ? `MST: ${s.taxCode}` : '—'}</div>
          <div className="truncate text-aqs-ink-muted" title={s.address ?? ''}>
            {s.address || '—'}
          </div>
        </div>
      ),
    },
    {
      key: 'products',
      header: 'SP cung ứng',
      align: 'center',
      cell: (s) => (
        <span className="inline-flex min-w-8 justify-center rounded-full bg-aqs-surface-subtle px-2.5 py-0.5 text-xs font-semibold tabular-nums text-aqs-ink">
          {s.suppliedProductCount}
        </span>
      ),
    },
    {
      key: 'pos',
      header: 'PO đang mở',
      align: 'center',
      cell: (s) => (
        <div className="flex flex-col items-center gap-0.5 text-[11px] tabular-nums">
          <span className={s.activePoCount > 0 ? 'font-semibold text-sky-700' : 'text-aqs-ink-muted'}>
            Đang chạy: {s.activePoCount}
          </span>
          <span className={s.draftPoCount > 0 ? 'font-medium text-amber-700' : 'text-aqs-ink-faint'}>
            Nháp: {s.draftPoCount}
          </span>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Trạng thái',
      align: 'center',
      cell: (s) => <SupplierStatusBadge status={s.status} />,
    },
    {
      key: 'actions',
      header: 'Thao tác',
      align: 'right',
      cell: (s) => (
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          <ManagementActionButton
            variant="view"
            label="Chi tiết"
            ariaLabel={`Xem chi tiết ${s.supplierName}`}
            onClick={() => navigate(`/app/suppliers/${s.supplierId}`)}
          />
          {canManage && (
            <>
              <ManagementActionButton
                variant="edit"
                label="Sửa"
                ariaLabel={`Sửa ${s.supplierName}`}
                onClick={() => setFormDialog({ mode: 'edit', supplier: s })}
              />
              <Button
                type="button"
                size="sm"
                variant={s.status === 'ACTIVE' ? 'danger' : 'secondary'}
                onClick={() => setStatusTarget(s)}
              >
                {s.status === 'ACTIVE' ? (
                  <>
                    <Ban className="h-3.5 w-3.5" />
                    <span>Ngừng hợp tác</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Kích hoạt</span>
                  </>
                )}
              </Button>
            </>
          )}
        </div>
      ),
    },
  ]

  return (
    <ManagementPageShell>
      <ManagementPageHeader
        title="Quản lý nhà cung cấp"
        description="Quản lý hồ sơ đối tác cung ứng, trạng thái hợp tác và danh mục sản phẩm cung cấp cho Đơn mua hàng (PO)."
        breadcrumb="Nhà cung cấp"
        group="Kho vận & Cung ứng"
        icon={<Building2 className="h-5 w-5" />}
        actions={
          canManage ? (
            <SakugaActionButton onClick={() => setFormDialog({ mode: 'create' })}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Thêm nhà cung cấp</span>
            </SakugaActionButton>
          ) : undefined
        }
      />

      <ManagementFilterCard
        headingId="supplier-filters"
        title="Tìm và lọc nhà cung cấp"
        description="Tìm theo mã NCC, tên đối tác, người liên hệ, số điện thoại hoặc mã số thuế."
        resultCount={isLoading ? 'Đang tải...' : `${totalElements} nhà cung cấp`}
        hasActiveFilters={hasFilters}
        onReset={resetFilters}
      >
        <div className="grid grid-cols-1 items-end gap-3 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto]">
          <ManagementSearch
            id="supplier-search"
            label="Tìm kiếm"
            placeholder="Tìm theo mã NCC, tên NCC, người liên hệ, SĐT hoặc MST..."
            value={keyword}
            onChange={(val) => {
              setKeyword(val)
              setPage(1)
            }}
          />
          <ManagementSelect
            id="supplier-status-filter"
            label="Trạng thái"
            value={status}
            onChange={(val) => {
              setStatus(val as SupplierStatus | '')
              setPage(1)
            }}
          >
            <option value="">Tất cả trạng thái</option>
            <option value="ACTIVE">Đang hợp tác</option>
            <option value="INACTIVE">Ngừng hợp tác</option>
          </ManagementSelect>
          {hasFilters && (
            <Button type="button" variant="secondary" onClick={resetFilters}>
              <RotateCcw className="h-4 w-4" />
              <span>Đặt lại</span>
            </Button>
          )}
        </div>
      </ManagementFilterCard>

      <ManagementPanel
        headingId="supplier-list"
        title="Danh sách nhà cung cấp"
        description={`Tổng số ${totalElements} nhà cung cấp được đồng bộ từ hệ thống.`}
        refreshing={isFetching && !isLoading}
        busy={isFetching}
      >
        {isLoading ? (
          <ManagementTableSkeleton columns={columns.length} rows={6} />
        ) : error ? (
          <div className="p-5">
            <ErrorState
              sectionLabel="Danh sách nhà cung cấp"
              title="Không thể tải danh sách nhà cung cấp"
              message={normalizeApiError(error).message || 'Không thể tải danh sách nhà cung cấp.'}
              retrying={isFetching}
              onRetry={() => void refetch()}
            />
          </div>
        ) : rows.length === 0 ? (
          <div className="p-5">
            <EmptyState
              title={hasFilters ? 'Không tìm thấy nhà cung cấp phù hợp' : 'Chưa có nhà cung cấp nào'}
              description={
                hasFilters
                  ? 'Thử đổi từ khóa tìm kiếm hoặc đặt lại bộ lọc trạng thái.'
                  : 'Tạo nhà cung cấp đầu tiên để liên kết sản phẩm và lập đơn mua hàng (PO).'
              }
              search={keyword}
              hasFilters={hasFilters}
              onClearSearch={keyword ? () => { setKeyword(''); setPage(1) } : undefined}
              onResetFilters={hasFilters ? resetFilters : undefined}
            />
          </div>
        ) : (
          <>
            <ManagementTable
              columns={columns}
              rows={rows}
              rowKey={(r) => r.supplierId}
              labelledBy="supplier-list"
              emptyMessage="Không tìm thấy nhà cung cấp phù hợp."
            />
            {data && (
              <ManagementPagination
                page={data.page}
                totalPages={data.totalPages}
                totalElements={data.totalElements}
                shownCount={rows.length}
                noun="nhà cung cấp"
                disabled={isFetching}
                onPageChange={(nextZeroBasedPage) => setPage(nextZeroBasedPage + 1)}
              />
            )}
          </>
        )}
      </ManagementPanel>

      {formDialog && (
        <SupplierFormDialog
          mode={formDialog.mode}
          supplier={formDialog.supplier}
          onClose={() => setFormDialog(null)}
        />
      )}

      {statusTarget && (
        <SupplierDeactivateDialog
          supplier={statusTarget}
          onClose={() => setStatusTarget(null)}
        />
      )}
    </ManagementPageShell>
  )
}
