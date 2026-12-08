import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { FileSpreadsheet, Lock, Paperclip, Plus, RotateCcw } from 'lucide-react'
import {
  ManagementFilterCard,
  ManagementPageHeader,
  ManagementPageShell,
  ManagementPanel,
  ManagementSearch,
  ManagementSelect,
} from '../../shared/ui/ManagementPage'
import { ManagementTable, ManagementTableSkeleton, type ManagementTableColumn } from '../../shared/ui/ManagementTable'
import { ManagementActionButton } from '../../shared/ui/ManagementRowActions'
import { Button } from '../../shared/ui/Button'
import { CodeChip, Notice } from '../../shared/ui/Badge'
import { useGetActiveSuppliersQuery } from '../../features/purchasing/api/purchaseOrderApi'
import { useListSupplierQuotationsQuery } from '../../features/purchasing/api/supplierQuotationApi'
import { SupplierQuotationStatusBadge } from '../../features/purchasing/components/SupplierQuotationStatusBadge'
import type {
  SupplierQuotationListItem,
  SupplierQuotationStatus,
} from '../../features/purchasing/types/supplierQuotation.types'

export function SupplierQuotationsPage() {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [supplierId, setSupplierId] = useState('')
  const [status, setStatus] = useState<SupplierQuotationStatus | ''>('')
  const [expiredOnly, setExpiredOnly] = useState(false)
  const [page, setPage] = useState(1)

  const { data: suppliers = [] } = useGetActiveSuppliersQuery()
  const { data, isLoading, isFetching, isError, error, refetch } = useListSupplierQuotationsQuery({
    search: search.trim() || undefined,
    supplierId: supplierId || undefined,
    status: status || undefined,
    expiredOnly: expiredOnly || undefined,
    page,
    size: 20,
  })

  const errorMessage = isError
    ? ((error as any)?.data?.message ||
        (error as any)?.error ||
        ((error as any)?.status
          ? `Máy chủ trả về lỗi HTTP ${(error as any).status}. Hãy kiểm tra terminal backend hoặc tab Response.`
          : 'Không thể tải danh sách báo giá nhà cung cấp.'))
    : null

  const rows = data?.items ?? []
  const totalPages = data?.totalPages ?? 0
  const totalElements = data?.totalElements ?? 0

  const columns: ManagementTableColumn<SupplierQuotationListItem>[] = [
    {
      key: 'code',
      header: 'Mã báo giá',
      cell: (r) => (
        <div className="space-y-0.5">
          <div className="flex items-center gap-1.5">
            <CodeChip tone="accent">{r.quotationCode}</CodeChip>
            {r.lockedByPo && (
              <span title="Đã khóa sửa bởi PO CONFIRMED+">
                <Lock className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
              </span>
            )}
          </div>
          {r.supplierQuoteNo && (
            <p className="text-[11px] text-aqs-ink-muted">Số NCC: {r.supplierQuoteNo}</p>
          )}
        </div>
      ),
    },
    {
      key: 'supplier',
      header: 'Nhà cung cấp',
      cell: (r) => (
        <div>
          <p className="font-semibold text-aqs-ink">{r.supplierName || '—'}</p>
          {r.rfqCode && (
            <p className="text-[11px] text-aqs-accent-hover">RFQ: {r.rfqCode}</p>
          )}
        </div>
      ),
    },
    {
      key: 'items',
      header: 'Dòng / Tệp gốc',
      align: 'center',
      cell: (r) => (
        <div className="inline-flex items-center gap-2 text-xs tabular-nums">
          <span className="font-semibold text-aqs-ink">{r.itemCount} dòng</span>
          <span className="inline-flex items-center gap-1 text-aqs-ink-muted">
            <Paperclip className="h-3 w-3" aria-hidden="true" />
            {r.attachmentCount}
          </span>
        </div>
      ),
    },
    {
      key: 'vat',
      header: 'Thuế VAT',
      align: 'center',
      cell: (r) => (
        <span className="text-xs text-aqs-ink-muted">
          {r.priceIncludesVat ? 'Đã gồm VAT' : 'Chưa gồm VAT'}
        </span>
      ),
    },
    {
      key: 'dates',
      header: 'Hiệu lực',
      cell: (r) => (
        <div className="text-xs tabular-nums">
          <div>Ngày BG: {r.quotationDate}</div>
          <div className={r.expired ? 'font-semibold text-aqs-danger' : 'text-aqs-ink-muted'}>
            Hết hạn: {r.validUntil || 'Không giới hạn'}
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Trạng thái',
      align: 'center',
      cell: (r) => <SupplierQuotationStatusBadge status={r.status} expired={r.expired} />,
    },
    {
      key: 'actions',
      header: 'Thao tác',
      align: 'right',
      cell: (r) => (
        <ManagementActionButton
          variant="view"
          label="Chi tiết"
          ariaLabel={`Xem chi tiết ${r.quotationCode}`}
          onClick={() => navigate(`/app/supplier-quotations/${r.supplierQuotationId}`)}
        />
      ),
    },
  ]

  const resetFilters = () => {
    setSearch('')
    setSupplierId('')
    setStatus('')
    setExpiredOnly(false)
    setPage(1)
  }

  return (
    <ManagementPageShell>
      <ManagementPageHeader
        title="Báo giá Nhà cung cấp"
        description="Lưu file báo giá gốc (PDF/Excel/Ảnh) lên MinIO, chuẩn hóa dòng sản phẩm theo ĐVT & VAT, đối chiếu và chốt báo giá mua hàng."
        group="Kho & Mua hàng"
        breadcrumb="Báo giá NCC"
        icon={<FileSpreadsheet className="h-5 w-5" aria-hidden="true" />}
        actions={
          <Button
            variant="primary"
            icon={<Plus className="h-4 w-4" />}
            onClick={() => navigate('/app/supplier-quotations/new')}
          >
            Nhập báo giá NCC
          </Button>
        }
      />

      <ManagementFilterCard
        headingId="sq-filter-heading"
        title="Tìm và lọc báo giá NCC"
        description="Lọc theo mã hệ thống, số báo giá NCC, nhà cung cấp hoặc trạng thái hiệu lực."
        resultCount={`Hiển thị ${rows.length} / ${totalElements} báo giá`}
        hasActiveFilters={Boolean(search || supplierId || status || expiredOnly)}
        onReset={resetFilters}
      >
        <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1.2fr)_minmax(0,1fr)_auto_auto]">
          <ManagementSearch
            id="sq-search"
            label="Tìm kiếm"
            value={search}
            onChange={(v) => {
              setSearch(v)
              setPage(1)
            }}
            placeholder="Mã SQ-yyyyMM-xxxx hoặc số báo giá NCC..."
          />
          <ManagementSelect
            id="sq-supplier"
            label="Nhà cung cấp"
            value={supplierId}
            onChange={(v) => {
              setSupplierId(v)
              setPage(1)
            }}
          >
            <option value="">Tất cả nhà cung cấp</option>
            {suppliers.map((s) => (
              <option key={s.supplierId} value={s.supplierId}>
                {s.supplierName}
              </option>
            ))}
          </ManagementSelect>
          <ManagementSelect
            id="sq-status"
            label="Trạng thái"
            value={status}
            onChange={(v) => {
              setStatus(v as SupplierQuotationStatus | '')
              setPage(1)
            }}
          >
            <option value="">Tất cả trạng thái</option>
            <option value="DRAFT">Bản nháp</option>
            <option value="ACTIVE">Đang hiệu lực</option>
            <option value="ACCEPTED">Đã chốt</option>
            <option value="ARCHIVED">Đã lưu trữ</option>
          </ManagementSelect>
          <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-control border border-aqs-border bg-aqs-surface-subtle/60 px-3 text-sm font-medium text-aqs-ink">
            <input
              type="checkbox"
              checked={expiredOnly}
              onChange={(e) => {
                setExpiredOnly(e.target.checked)
                setPage(1)
              }}
              className="h-4 w-4 rounded border-aqs-border-strong accent-aqs-accent"
            />
            Chỉ quá hạn
          </label>
          <Button variant="secondary" onClick={resetFilters}>
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Đặt lại
          </Button>
        </div>
      </ManagementFilterCard>

      {isError && errorMessage && (
        <Notice tone="danger" role="alert" title="Không tải được danh sách báo giá NCC">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>{errorMessage}</span>
            <Button variant="secondary" size="sm" onClick={() => refetch()}>
              Thử lại
            </Button>
          </div>
        </Notice>
      )}

      <ManagementPanel
        headingId="sq-table-heading"
        title="Danh sách báo giá nhà cung cấp"
        description={`Tổng ${totalElements} báo giá đã ghi nhận.`}
        refreshing={isFetching && rows.length > 0}
        busy={isFetching}
      >
        {isLoading && !rows.length ? (
          <ManagementTableSkeleton columns={7} rows={5} />
        ) : (
          <ManagementTable
            columns={columns}
            rows={rows}
            rowKey={(r) => r.supplierQuotationId}
            labelledBy="sq-table-heading"
            emptyMessage="Chưa có báo giá nhà cung cấp nào."
          />
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-aqs-border bg-aqs-surface-subtle/60 px-5 py-3 text-xs text-aqs-ink-muted">
            <span>
              Trang {page} / {totalPages}
            </span>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Trang trước
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Trang sau
              </Button>
            </div>
          </div>
        )}
      </ManagementPanel>
    </ManagementPageShell>
  )
}
