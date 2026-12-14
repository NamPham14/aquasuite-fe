import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, RotateCcw, Users } from 'lucide-react'
import { useAuth } from '../../features/iam/hooks/useAuth'
import { useGetManagedCustomersQuery } from '../../features/customer/api/customerManagementApi'
import { CustomerFormDialog } from '../../features/customer/components/CustomerFormDialog'
import type {
  CustomerType,
  ManagedCustomerResponse,
} from '../../features/customer/types/customerManagement.types'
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
import { CodeChip, StatusBadge } from '../../shared/ui/Badge'
import { EmptyState, ErrorState } from '../../shared/ui/FeedbackStates'
import { normalizeApiError } from '../../shared/api/apiError'
import { formatVnd } from '../../shared/lib/money'

const CUSTOMER_TYPE_LABELS: Record<CustomerType, string> = {
  RETAIL: 'Khách lẻ',
  CONTRACTOR: 'Nhà thầu',
  INSTALLER: 'Thợ lắp đặt',
  PROJECT_CUSTOMER: 'Khách dự án',
}

function hasAnyRole(roles: string[] | undefined, targets: string[]): boolean {
  return roles?.some((r) => targets.includes(r.replace(/^ROLE_/, '').toUpperCase())) ?? false
}

export function CustomersPage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const canCreateOrEdit = hasAnyRole(user?.roles, ['SHOP_OWNER', 'SALES_STAFF'])

  const [search, setSearch] = useState('')
  const [customerType, setCustomerType] = useState<CustomerType | ''>('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)

  const [formDialog, setFormDialog] = useState<{
    mode: 'create' | 'edit'
    customer?: ManagedCustomerResponse
  } | null>(null)

  const { data, isLoading, isFetching, error, refetch } = useGetManagedCustomersQuery({
    search: search.trim() || undefined,
    customerType: customerType || undefined,
    status: status || undefined,
    page,
    size: 15,
    sort: 'createdAt,desc',
  })

  const rows = data?.items ?? []
  const totalElements = data?.totalElements ?? rows.length
  const hasFilters = Boolean(search.trim() || customerType || status)

  const resetFilters = () => {
    setSearch('')
    setCustomerType('')
    setStatus('')
    setPage(1)
  }

  const columns: readonly ManagementTableColumn<ManagedCustomerResponse>[] = [
    {
      key: 'code',
      header: 'Mã KH',
      cell: (c) => <CodeChip>{c.customerCode}</CodeChip>,
    },
    {
      key: 'name',
      header: 'Khách hàng / Công ty',
      cellClassName: 'max-w-[260px]',
      cell: (c) => (
        <div className="max-w-[260px]">
          <button
            type="button"
            onClick={() => navigate(`/app/customers/${c.customerId}`)}
            className="text-left font-semibold text-aqs-ink hover:text-aqs-accent hover:underline cursor-pointer"
          >
            {c.customerName}
          </button>
          <p className="truncate text-xs text-aqs-ink-muted">
            {c.companyName ? `${c.companyName}${c.taxCode ? ` · MST: ${c.taxCode}` : ''}` : c.address || '—'}
          </p>
        </div>
      ),
    },
    {
      key: 'contact',
      header: 'Liên hệ',
      cell: (c) => (
        <div className="text-xs">
          <div className="font-medium tabular-nums text-aqs-ink">{c.phone || '—'}</div>
          <div className="text-aqs-ink-muted">{c.email || '—'}</div>
        </div>
      ),
    },
    {
      key: 'type',
      header: 'Nhóm KH',
      align: 'center',
      cell: (c) => (
        <span className="inline-flex rounded-full bg-aqs-surface-subtle px-2.5 py-0.5 text-xs font-medium text-aqs-ink">
          {CUSTOMER_TYPE_LABELS[c.customerType] ?? c.customerType}
        </span>
      ),
    },
    {
      key: 'account',
      header: 'Tài khoản online',
      align: 'center',
      cell: (c) => (
        <StatusBadge tone={c.userId ? 'positive' : 'neutral'}>
          {c.userId ? 'Đã liên kết' : 'Tại quầy / B2B'}
        </StatusBadge>
      ),
    },
    {
      key: 'credit',
      header: 'Hạn mức nợ',
      align: 'right',
      cell: (c) => (
        <div className="text-xs tabular-nums">
          <div className="font-semibold text-aqs-ink">{formatVnd(c.creditLimit ?? 0)}</div>
          <div className="text-aqs-ink-muted">
            {c.creditTermDays ? `Kỳ hạn ${c.creditTermDays} ngày` : 'Chưa cấp kỳ hạn'}
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Trạng thái',
      align: 'center',
      cell: (c) => (
        <StatusBadge tone={c.status === 'ACTIVE' ? 'positive' : 'danger'}>
          {c.status === 'ACTIVE' ? 'Hoạt động' : 'Đã khóa'}
        </StatusBadge>
      ),
    },
    {
      key: 'actions',
      header: 'Thao tác',
      align: 'right',
      cell: (c) => (
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          <ManagementActionButton
            variant="view"
            label="Dashboard 360°"
            ariaLabel={`Xem tổng quan khách hàng ${c.customerName}`}
            onClick={() => navigate(`/app/customers/${c.customerId}`)}
          />
          {canCreateOrEdit && (
            <ManagementActionButton
              variant="edit"
              label="Sửa"
              ariaLabel={`Sửa thông tin ${c.customerName}`}
              onClick={() => setFormDialog({ mode: 'edit', customer: c })}
            />
          )}
        </div>
      ),
    },
  ]

  return (
    <ManagementPageShell>
      <ManagementPageHeader
        title="Quản lý khách hàng"
        description="Quản lý toàn bộ khách hàng trực tuyến, khách tại quầy và đối tác B2B; mở Dashboard 360° để theo dõi đơn mua, báo giá, bảo hành và công nợ."
        breadcrumb="Khách hàng"
        group="Bán hàng & Đơn hàng"
        icon={<Users className="h-5 w-5" />}
        actions={
          canCreateOrEdit ? (
            <SakugaActionButton onClick={() => setFormDialog({ mode: 'create' })}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Thêm khách hàng</span>
            </SakugaActionButton>
          ) : undefined
        }
      />

      <ManagementFilterCard
        headingId="customer-filters"
        title="Tìm và lọc khách hàng"
        description="Tìm theo mã KH, tên khách hàng, số điện thoại, tên công ty hoặc mã số thuế."
        resultCount={isLoading ? 'Đang tải...' : `${totalElements} khách hàng`}
        hasActiveFilters={hasFilters}
        onReset={resetFilters}
      >
        <div className="grid grid-cols-1 items-end gap-3 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
          <ManagementSearch
            id="customer-search"
            label="Tìm kiếm"
            placeholder="Tìm theo mã KH, tên, SĐT, công ty hoặc MST..."
            value={search}
            onChange={(val) => {
              setSearch(val)
              setPage(1)
            }}
          />
          <ManagementSelect
            id="customer-type-filter"
            label="Nhóm khách hàng"
            value={customerType}
            onChange={(val) => {
              setCustomerType(val as CustomerType | '')
              setPage(1)
            }}
          >
            <option value="">Tất cả nhóm</option>
            <option value="RETAIL">Khách lẻ</option>
            <option value="CONTRACTOR">Nhà thầu</option>
            <option value="INSTALLER">Thợ lắp đặt</option>
            <option value="PROJECT_CUSTOMER">Khách dự án</option>
          </ManagementSelect>
          <ManagementSelect
            id="customer-status-filter"
            label="Trạng thái"
            value={status}
            onChange={(val) => {
              setStatus(val)
              setPage(1)
            }}
          >
            <option value="">Tất cả trạng thái</option>
            <option value="ACTIVE">Hoạt động</option>
            <option value="BLOCKED">Đã khóa</option>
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
        headingId="customer-list"
        title="Danh sách khách hàng"
        description={`Tổng số ${totalElements} khách hàng trong hệ thống CRM.`}
        refreshing={isFetching && !isLoading}
        busy={isFetching}
      >
        {isLoading ? (
          <ManagementTableSkeleton columns={columns.length} rows={6} />
        ) : error ? (
          <div className="p-5">
            <ErrorState
              sectionLabel="Danh sách khách hàng"
              title="Không thể tải danh sách khách hàng"
              message={normalizeApiError(error).message || 'Không thể tải danh sách khách hàng.'}
              retrying={isFetching}
              onRetry={() => void refetch()}
            />
          </div>
        ) : rows.length === 0 ? (
          <div className="p-5">
            <EmptyState
              title={hasFilters ? 'Không tìm thấy khách hàng phù hợp' : 'Chưa có khách hàng nào'}
              description={
                hasFilters
                  ? 'Thử đổi từ khóa hoặc đặt lại bộ lọc.'
                  : 'Tạo khách hàng mới hoặc ghi nhận đơn hàng để lưu hồ sơ khách hàng.'
              }
              search={search}
              hasFilters={hasFilters}
              onClearSearch={search ? () => { setSearch(''); setPage(1) } : undefined}
              onResetFilters={hasFilters ? resetFilters : undefined}
            />
          </div>
        ) : (
          <>
            <ManagementTable
              columns={columns}
              rows={rows}
              rowKey={(c) => c.customerId}
              labelledBy="customer-list"
              emptyMessage="Không tìm thấy khách hàng phù hợp."
            />
            {data && (
              <ManagementPagination
                page={data.page}
                totalPages={data.totalPages}
                totalElements={data.totalElements}
                shownCount={rows.length}
                noun="khách hàng"
                disabled={isFetching}
                onPageChange={(nextZeroBasedPage) => setPage(nextZeroBasedPage + 1)}
              />
            )}
          </>
        )}
      </ManagementPanel>

      {formDialog && (
        <CustomerFormDialog
          mode={formDialog.mode}
          customer={formDialog.customer}
          onClose={() => setFormDialog(null)}
        />
      )}
    </ManagementPageShell>
  )
}
