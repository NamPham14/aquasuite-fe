import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { MessageSquarePlus, Plus, RotateCcw } from 'lucide-react'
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
import { CodeChip } from '../../shared/ui/Badge'
import { useGetRfqSuppliersQuery, useListRfqsQuery } from '../../features/purchasing/api/rfqApi'
import { RfqStatusBadge } from '../../features/purchasing/components/RfqStatusBadge'
import { BulkRfqModal } from '../../features/purchasing/components/BulkRfqModal'
import type { RfqListItem, RfqStatus } from '../../features/purchasing/types/rfq.types'

function formatDateTime(value?: string | null): string {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function RfqsPage() {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [supplierId, setSupplierId] = useState('')
  const [status, setStatus] = useState<RfqStatus | ''>('')
  const [page, setPage] = useState(1)
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false)

  const { data: suppliers = [] } = useGetRfqSuppliersQuery()
  const { data, isLoading, isFetching } = useListRfqsQuery({
    search: search.trim() || undefined,
    supplierId: supplierId || undefined,
    status: status || undefined,
    page,
    size: 20,
  })

  const rows = data?.items ?? []
  const totalPages = data?.totalPages ?? 0
  const totalElements = data?.totalElements ?? 0

  const columns: ManagementTableColumn<RfqListItem>[] = [
    {
      key: 'rfqCode',
      header: 'Mã RFQ',
      cell: (r) => <CodeChip tone="accent">{r.rfqCode}</CodeChip>,
    },
    {
      key: 'supplier',
      header: 'Nhà cung cấp',
      cell: (r) => (
        <div>
          <p className="font-semibold text-aqs-ink">{r.supplierName || '—'}</p>
          {r.supplierCode && <p className="text-[11px] text-aqs-ink-faint">{r.supplierCode}</p>}
        </div>
      ),
    },
    {
      key: 'items',
      header: 'Số SKU / SL',
      align: 'right',
      cellClassName: 'tabular-nums',
      cell: (r) => (
        <span>
          <strong>{r.itemCount}</strong> SKU · {r.totalQuantity}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Trạng thái',
      align: 'center',
      cell: (r) => <RfqStatusBadge status={r.status} />,
    },
    {
      key: 'sentAt',
      header: 'Thời gian gửi',
      cell: (r) => <span className="text-xs text-aqs-ink-muted">{formatDateTime(r.sentAt)}</span>,
    },
    {
      key: 'createdBy',
      header: 'Người tạo',
      cell: (r) => (
        <div>
          <p className="text-xs font-medium text-aqs-ink">{r.createdByName || '—'}</p>
          <p className="text-[11px] text-aqs-ink-faint">{formatDateTime(r.createdAt)}</p>
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Thao tác',
      align: 'right',
      cell: (r) => (
        <ManagementActionButton
          variant="view"
          label="Chi tiết"
          ariaLabel={`Xem chi tiết ${r.rfqCode}`}
          onClick={() => navigate(`/app/rfqs/${r.rfqId}`)}
        />
      ),
    },
  ]

  const resetFilters = () => {
    setSearch('')
    setSupplierId('')
    setStatus('')
    setPage(1)
  }

  return (
    <ManagementPageShell>
      <ManagementPageHeader
        title="Yêu cầu báo giá (RFQ)"
        description="Quản lý danh sách yêu cầu báo giá gửi Nhà cung cấp qua Zalo và theo dõi phản hồi."
        group="Kho & Mua hàng"
        breadcrumb="Yêu cầu báo giá"
        icon={<MessageSquarePlus className="h-5 w-5" aria-hidden="true" />}
        actions={
          <Button
            variant="primary"
            icon={<Plus className="h-4 w-4" />}
            onClick={() => setIsBulkModalOpen(true)}
          >
            Chọn hàng loạt xin báo giá
          </Button>
        }
      />

      <ManagementFilterCard
        headingId="rfq-filter-heading"
        title="Tìm và lọc RFQ"
        description="Lọc theo mã RFQ, nhà cung cấp hoặc trạng thái."
        resultCount={`Hiển thị ${rows.length} / ${totalElements} RFQ`}
        hasActiveFilters={Boolean(search || supplierId || status)}
        onReset={resetFilters}
      >
        <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1.2fr)_minmax(0,1fr)_auto]">
          <ManagementSearch
            id="rfq-search"
            label="Tìm kiếm"
            value={search}
            onChange={(v) => {
              setSearch(v)
              setPage(1)
            }}
            placeholder="Mã RFQ-yyyyMM-xxxx..."
          />
          <ManagementSelect
            id="rfq-supplier"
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
            id="rfq-status"
            label="Trạng thái"
            value={status}
            onChange={(v) => {
              setStatus(v as RfqStatus | '')
              setPage(1)
            }}
          >
            <option value="">Tất cả trạng thái</option>
            <option value="DRAFT">Bản nháp</option>
            <option value="SENT">Đã gửi NCC</option>
            <option value="QUOTED">Đã có báo giá</option>
            <option value="CLOSED">Đã đóng</option>
            <option value="CANCELLED">Đã hủy</option>
          </ManagementSelect>
          <Button variant="secondary" onClick={resetFilters}>
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Đặt lại
          </Button>
        </div>
      </ManagementFilterCard>

      <ManagementPanel
        headingId="rfq-table-heading"
        title="Danh sách yêu cầu báo giá"
        description={`Tổng ${totalElements} yêu cầu báo giá.`}
        refreshing={isFetching && rows.length > 0}
        busy={isFetching}
      >
        {isLoading && !rows.length ? (
          <ManagementTableSkeleton columns={7} rows={5} />
        ) : (
          <ManagementTable
            columns={columns}
            rows={rows}
            rowKey={(r) => r.rfqId}
            labelledBy="rfq-table-heading"
            emptyMessage="Chưa có yêu cầu báo giá nào."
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

      {isBulkModalOpen && (
        <BulkRfqModal
          isOpen={isBulkModalOpen}
          onClose={() => setIsBulkModalOpen(false)}
        />
      )}
    </ManagementPageShell>
  )
}
