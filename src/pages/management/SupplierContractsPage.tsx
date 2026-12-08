import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, FileSignature, Paperclip, Plus, RotateCcw } from 'lucide-react'
import {
  ManagementFilterCard,
  ManagementPageHeader,
  ManagementPageShell,
  ManagementPanel,
  ManagementSearch,
  ManagementSelect,
} from '../../shared/ui/ManagementPage'
import {
  ManagementTable,
  ManagementTableSkeleton,
  type ManagementTableColumn,
} from '../../shared/ui/ManagementTable'
import { ManagementActionButton } from '../../shared/ui/ManagementRowActions'
import { Button } from '../../shared/ui/Button'
import { CodeChip, StatusBadge } from '../../shared/ui/Badge'
import { useGetActiveSuppliersQuery } from '../../features/purchasing/api/purchaseOrderApi'
import { useListSupplierContractsQuery } from '../../features/purchasing/api/supplierContractApi'
import { SupplierContractStatusBadge } from '../../features/purchasing/components/SupplierContractStatusBadge'
import { formatContractAlertLabel } from '../../features/purchasing/lib/contractFlowRole'
import {
  formatContractPaymentSummary,
  type ContractAlertType,
  type ContractCommitmentType,
  type SupplierContractEffectiveStatus,
  type SupplierContractListItem,
} from '../../features/purchasing/types/supplierContract.types'

export function SupplierContractsPage() {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [supplierId, setSupplierId] = useState('')
  const [effectiveStatus, setEffectiveStatus] = useState<SupplierContractEffectiveStatus | ''>('')
  const [commitmentType, setCommitmentType] = useState<ContractCommitmentType | ''>('')
  const [alertType, setAlertType] = useState<ContractAlertType | ''>('')
  const [expiringOnly, setExpiringOnly] = useState(false)
  const [page, setPage] = useState(1)

  const { data: suppliers = [] } = useGetActiveSuppliersQuery()
  const { data, isLoading, isFetching } = useListSupplierContractsQuery({
    search: search.trim() || undefined,
    supplierId: supplierId || undefined,
    effectiveStatus: effectiveStatus || undefined,
    commitmentType: commitmentType || undefined,
    alertType: alertType || undefined,
    expiringWithinDays: expiringOnly ? 30 : undefined,
    page,
    size: 20,
  })

  const rows = data?.items ?? []
  const totalPages = data?.totalPages ?? 0
  const totalElements = data?.totalElements ?? 0

  const formatMoney = (val?: number | null) => {
    if (val == null) return 'Không giới hạn'
    return `${new Intl.NumberFormat('vi-VN').format(val)} đ`
  }

  const columns: ManagementTableColumn<SupplierContractListItem>[] = [
    {
      key: 'code',
      header: 'Mã hợp đồng',
      cell: (r) => (
        <div className="space-y-0.5">
          <CodeChip tone="accent">{r.contractCode}</CodeChip>
          {r.contractNo && (
            <p className="text-[11px] text-aqs-ink-muted">Số HĐ: {r.contractNo}</p>
          )}
        </div>
      ),
    },
    {
      key: 'supplier',
      header: 'Nhà cung cấp',
      cell: (r) => <p className="font-semibold text-aqs-ink">{r.supplierName || '—'}</p>,
    },
    {
      key: 'commitment',
      header: 'Cam kết / Thanh toán',
      cell: (r) => (
        <div className="space-y-1 text-xs">
          <StatusBadge tone={r.commitmentType === 'COMMITTED' ? 'accent' : 'neutral'}>
            {r.commitmentType === 'COMMITTED' ? 'Cam kết SL' : 'Lấy linh hoạt'}
          </StatusBadge>
          <p className="text-aqs-ink-muted">
            {formatContractPaymentSummary(r.paymentType, r.paymentDays, r.paymentDueDate)}
          </p>
        </div>
      ),
    },
    {
      key: 'period',
      header: 'Hiệu lực',
      cell: (r) => (
        <div className="text-xs tabular-nums">
          <div className="font-medium text-aqs-ink">
            {r.effectiveFrom} → {r.effectiveTo}
          </div>
          <div className="text-aqs-ink-muted">Hạn mức: {formatMoney(r.maxTotalAmount)}</div>
        </div>
      ),
    },
    {
      key: 'items',
      header: 'SKU / Tệp',
      align: 'center',
      cell: (r) => (
        <div className="inline-flex items-center gap-2 text-xs tabular-nums">
          <span className="font-semibold text-aqs-ink">{r.itemCount} SKU</span>
          <span className="inline-flex items-center gap-1 text-aqs-ink-muted">
            <Paperclip className="h-3 w-3" aria-hidden="true" />
            {r.attachmentCount}
          </span>
        </div>
      ),
    },
    {
      key: 'progress',
      header: 'Tiến độ / Cảnh báo',
      cell: (r) => (
        <div className="space-y-1 text-xs">
          {r.valueProgressPercent != null ? (
            <div className="flex items-center gap-1.5">
              <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-sky-600"
                  style={{ width: `${Math.min(100, r.valueProgressPercent)}%` }}
                />
              </div>
              <span className="font-mono text-[11px] font-semibold text-slate-600">
                {r.valueProgressPercent}%
              </span>
            </div>
          ) : (
            <span className="text-aqs-ink-faint">—</span>
          )}
          {r.alertTypes && r.alertTypes.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {r.alertTypes.map((t) => (
                <span
                  key={t}
                  title={formatContractAlertLabel(t)}
                  className="inline-flex items-center gap-0.5 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 border border-amber-200"
                >
                  <AlertTriangle className="h-2.5 w-2.5" aria-hidden="true" />
                  {formatContractAlertLabel(t)}
                </span>
              ))}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Hiệu lực',
      align: 'center',
      cell: (r) => <SupplierContractStatusBadge effectiveStatus={r.effectiveStatus} />,
    },
    {
      key: 'actions',
      header: 'Thao tác',
      align: 'right',
      cell: (r) => (
        <ManagementActionButton
          variant="view"
          label="Chi tiết"
          ariaLabel={`Xem chi tiết ${r.contractCode}`}
          onClick={() => navigate(`/app/supplier-contracts/${r.supplierContractId}`)}
        />
      ),
    },
  ]

  const resetFilters = () => {
    setSearch('')
    setSupplierId('')
    setEffectiveStatus('')
    setCommitmentType('')
    setAlertType('')
    setExpiringOnly(false)
    setPage(1)
  }

  return (
    <ManagementPageShell>
      <ManagementPageHeader
        title="Hợp đồng nguyên tắc NCC"
        description="Quản lý bảng giá chốt theo SKU, cam kết số lượng, điều khoản thanh toán, phụ lục và tệp hợp đồng ký."
        group="Kho vận & Cung ứng"
        breadcrumb="Hợp đồng NCC"
        icon={<FileSignature className="h-5 w-5" aria-hidden="true" />}
        actions={
          <Button
            variant="primary"
            icon={<Plus className="h-4 w-4" />}
            onClick={() => navigate('/app/supplier-contracts/new')}
          >
            Tạo hợp đồng mới
          </Button>
        }
      />

      <ManagementFilterCard
        headingId="sc-filter-heading"
        title="Tìm kiếm & Lọc hợp đồng"
        description="Lọc theo mã HD-yyyyMM-xxxx, số hợp đồng văn bản, NCC, trạng thái hiệu lực hoặc loại cam kết."
        resultCount={`Hiển thị ${rows.length} / ${totalElements} hợp đồng`}
        hasActiveFilters={Boolean(
          search || supplierId || effectiveStatus || commitmentType || alertType || expiringOnly,
        )}
        onReset={resetFilters}
      >
        <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto_auto]">
          <ManagementSearch
            id="sc-search"
            label="Tìm kiếm"
            value={search}
            onChange={(v) => {
              setSearch(v)
              setPage(1)
            }}
            placeholder="Mã HD-yyyyMM-xxxx hoặc số HĐ văn bản..."
          />
          <ManagementSelect
            id="sc-supplier"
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
            id="sc-status"
            label="Hiệu lực"
            value={effectiveStatus}
            onChange={(v) => {
              setEffectiveStatus(v as SupplierContractEffectiveStatus | '')
              setPage(1)
            }}
          >
            <option value="">Tất cả trạng thái</option>
            <option value="DRAFT">Bản nháp</option>
            <option value="NOT_YET_EFFECTIVE">Chưa hiệu lực</option>
            <option value="EFFECTIVE">Đang hiệu lực</option>
            <option value="EXPIRED">Hết hạn</option>
            <option value="TERMINATED">Đã chấm dứt</option>
            <option value="ARCHIVED">Đã lưu trữ</option>
          </ManagementSelect>
          <ManagementSelect
            id="sc-commitment"
            label="Cam kết"
            value={commitmentType}
            onChange={(v) => {
              setCommitmentType(v as ContractCommitmentType | '')
              setPage(1)
            }}
          >
            <option value="">Tất cả</option>
            <option value="NONE">Lấy linh hoạt (NONE)</option>
            <option value="COMMITTED">Cam kết SL (COMMITTED)</option>
          </ManagementSelect>
          <ManagementSelect
            id="sc-alert"
            label="Cảnh báo"
            value={alertType}
            onChange={(v) => {
              setAlertType(v as ContractAlertType | '')
              setPage(1)
            }}
          >
            <option value="">Tất cả cảnh báo</option>
            <option value="EXPIRING_SOON">Sắp hết hạn ≤ 30d</option>
            <option value="COMMITTED_BEHIND">Cam kết chậm tiến độ</option>
            <option value="CAP_NEAR_LIMIT">Gần chạm hạn mức ≥ 80%</option>
          </ManagementSelect>
          <label className="flex h-10 cursor-pointer items-center gap-2 rounded-control border border-aqs-border bg-aqs-surface px-3 text-xs font-medium text-aqs-ink">
            <input
              type="checkbox"
              checked={expiringOnly}
              onChange={(e) => {
                setExpiringOnly(e.target.checked)
                setPage(1)
              }}
              className="h-4 w-4 rounded border-aqs-border-strong accent-aqs-accent"
            />
            Sắp hết hạn ≤ 30d
          </label>
          <Button variant="secondary" onClick={resetFilters}>
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Đặt lại
          </Button>
        </div>
      </ManagementFilterCard>

      <ManagementPanel
        headingId="sc-table-heading"
        title="Danh sách hợp đồng nguyên tắc"
        description={`Tổng ${totalElements} hợp đồng trong hệ thống.`}
        refreshing={isFetching && rows.length > 0}
        busy={isFetching}
      >
        {isLoading && !rows.length ? (
          <ManagementTableSkeleton columns={7} rows={5} />
        ) : (
          <ManagementTable
            columns={columns}
            rows={rows}
            rowKey={(r) => r.supplierContractId}
            labelledBy="sc-table-heading"
            emptyMessage="Chưa có hợp đồng nguyên tắc nào."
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
