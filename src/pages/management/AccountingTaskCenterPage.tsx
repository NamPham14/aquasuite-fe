import { useId, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react'
import { useAuth } from '../../features/iam/hooks/useAuth.ts'
import { useGetAccountingTaskCenterQuery } from '../../features/finance/api/accountingDashboardApi.ts'
import type {
  AccountingBucketCode,
  AccountingTaskBucketResponse,
  AccountingTaskItemResponse,
  TaskPriority,
} from '../../features/finance/types/accountingDashboard.types.ts'
import { normalizeApiError } from '../../shared/api/apiError.ts'
import { formatDateTime, formatVnd } from '../../shared/lib/money.ts'
import { CodeChip, Notice, StatusBadge, type StatusTone } from '../../shared/ui/Badge.tsx'
import { Button } from '../../shared/ui/Button.tsx'
import { EmptyState, ErrorState } from '../../shared/ui/FeedbackStates.tsx'
import {
  ManagementFilterCard,
  ManagementFilterChip,
  ManagementPageHeader,
  ManagementPageShell,
  ManagementPanel,
  ManagementSearch,
  ManagementSelect,
  ManagementStatCard,
} from '../../shared/ui/ManagementPage.tsx'
import {
  ManagementMobileList,
  ManagementTable,
  ManagementTableSkeleton,
  type ManagementTableColumn,
} from '../../shared/ui/ManagementTable.tsx'

function priorityMeta(priority: TaskPriority): { label: string; tone: StatusTone } {
  if (priority === 'HIGH') return { label: 'Ưu tiên cao', tone: 'danger' }
  if (priority === 'MEDIUM') return { label: 'Trung bình', tone: 'warning' }
  return { label: 'Thông thường', tone: 'accent' }
}

function formatDueOrDate(dueDate?: string | null, createdAt?: string | null): string {
  if (dueDate) {
    const [y, m, d] = dueDate.split('-')
    if (y && m && d) return `${d}/${m}/${y}`
    return dueDate
  }
  return formatDateTime(createdAt)
}

export function AccountingTaskCenterPage({ embedded = false }: { embedded?: boolean } = {}) {
  const { user } = useAuth()
  const filterHeadingId = useId()
  const tableHeadingId = useId()
  const searchId = useId()
  const priorityId = useId()
  const ownerFilterId = useId()

  const roles = useMemo(
    () => (user?.roles ?? []).map((r) => r.replace(/^ROLE_/, '').toUpperCase()),
    [user?.roles],
  )
  const isOwner = roles.includes('SHOP_OWNER')
  const isAccountant = roles.includes('ACCOUNTANT')
  const canView = isAccountant || isOwner

  const [selectedBucket, setSelectedBucket] = useState<AccountingBucketCode | 'ALL'>('ALL')
  const [keyword, setKeyword] = useState('')
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | TaskPriority>('ALL')
  const [ownerOnly, setOwnerOnly] = useState<'ALL' | 'OWNER_ONLY'>('ALL')

  const { data, isLoading, isFetching, isError, error, refetch } = useGetAccountingTaskCenterQuery(
    undefined,
    { skip: !canView, refetchOnFocus: true, refetchOnReconnect: true },
  )

  const buckets = data?.buckets ?? []

  const bucketMap = useMemo(() => {
    const map = new Map<AccountingBucketCode, AccountingTaskBucketResponse>()
    for (const b of buckets) {
      map.set(b.bucketCode, b)
    }
    return map
  }, [buckets])

  const allItems = useMemo(() => {
    const items: AccountingTaskItemResponse[] = []
    for (const bucket of buckets) {
      if (selectedBucket !== 'ALL' && bucket.bucketCode !== selectedBucket) {
        continue
      }
      items.push(...bucket.items)
    }
    return items
  }, [buckets, selectedBucket])

  const filteredItems = useMemo(() => {
    const kw = keyword.trim().toLowerCase()
    return allItems.filter((item) => {
      if (priorityFilter !== 'ALL' && item.priority !== priorityFilter) {
        return false
      }
      if (ownerOnly === 'OWNER_ONLY' && !item.requiresOwnerAction) {
        return false
      }
      if (kw) {
        const haystack = [
          item.documentCode,
          item.title,
          item.subtitle,
          item.counterpartyName,
          item.statusLabel,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
        if (!haystack.includes(kw)) {
          return false
        }
      }
      return true
    })
  }, [allItems, keyword, priorityFilter, ownerOnly])

  const hasFilters =
    selectedBucket !== 'ALL' || keyword.trim() !== '' || priorityFilter !== 'ALL' || ownerOnly !== 'ALL'

  const resetFilters = () => {
    setSelectedBucket('ALL')
    setKeyword('')
    setPriorityFilter('ALL')
    setOwnerOnly('ALL')
  }

  const columns: ManagementTableColumn<AccountingTaskItemResponse>[] = useMemo(
    () => [
      {
        key: 'documentCode',
        header: 'Mã chứng từ',
        cell: (row) => {
          const bucket = bucketMap.get(row.bucketCode)
          return (
            <div className="flex flex-col gap-1">
              <CodeChip>{row.documentCode || '—'}</CodeChip>
              <span className="text-[11px] text-aqs-ink-faint">{bucket?.bucketTitle ?? row.bucketCode}</span>
            </div>
          )
        },
      },
      {
        key: 'title',
        header: 'Nội dung công việc',
        cell: (row) => (
          <div className="max-w-[340px]">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-semibold text-aqs-ink">{row.title}</span>
              {row.requiresOwnerAction && (
                <StatusBadge tone="danger">Cần Owner duyệt</StatusBadge>
              )}
            </div>
            <p className="mt-0.5 text-xs text-aqs-ink-faint">{row.subtitle}</p>
          </div>
        ),
      },
      {
        key: 'counterpartyName',
        header: 'Đối tác / Người nhận',
        cell: (row) => <span className="font-medium text-aqs-ink">{row.counterpartyName || '—'}</span>,
      },
      {
        key: 'amount',
        header: 'Số tiền',
        align: 'right',
        cell: (row) => (
          <span className="font-bold tabular-nums text-aqs-ink">{formatVnd(row.amount)}</span>
        ),
      },
      {
        key: 'dueDate',
        header: 'Hạn / Ngày tạo',
        cell: (row) => (
          <span className="tabular-nums text-aqs-ink-muted">
            {formatDueOrDate(row.dueDate, row.createdAt)}
          </span>
        ),
      },
      {
        key: 'priority',
        header: 'Ưu tiên & Trạng thái',
        cell: (row) => {
          const meta = priorityMeta(row.priority)
          return (
            <div className="flex flex-col items-start gap-1">
              <StatusBadge tone={meta.tone}>{meta.label}</StatusBadge>
              <span className="text-[11.5px] font-medium text-aqs-ink-muted">{row.statusLabel}</span>
            </div>
          )
        },
      },
      {
        key: 'action',
        header: 'Thao tác',
        align: 'right',
        cell: (row) => (
          <Link
            to={row.targetRoute}
            className="inline-flex min-h-[32px] items-center gap-1 rounded-control bg-aqs-accent px-2.5 text-xs font-semibold text-white transition-colors hover:bg-aqs-accent-hover focus-visible:outline-2 focus-visible:outline-aqs-focus"
          >
            Xử lý ngay
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        ),
      },
    ],
    [bucketMap],
  )

  if (!canView) {
    return (
      <div className="mx-auto mt-8 max-w-md rounded-card border border-aqs-border bg-aqs-surface p-8 text-center">
        <ShieldCheck className="mx-auto mb-2 h-8 w-8 text-aqs-ink-faint" aria-hidden="true" />
        <h2 className="text-base font-bold text-aqs-ink">Không có quyền truy cập</h2>
        <p className="mt-1 text-xs text-aqs-ink-muted">
          Trung tâm công việc Kế toán chỉ dành cho vai trò Kế toán (ACCOUNTANT) hoặc Chủ cửa hàng (SHOP_OWNER).
        </p>
      </div>
    )
  }

  const content = (
    <>
      {isError ? (
        <ErrorState
          sectionLabel="Trung tâm công việc Kế toán"
          title="Không thể tải danh sách đầu việc"
          message={normalizeApiError(error).message}
          retrying={isFetching}
          onRetry={() => refetch()}
        />
      ) : (
        <>
          {/* Summary Stats */}
          <section aria-label="Tổng hợp đầu việc" className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <ManagementStatCard
              label="Tổng đầu việc cần xử lý"
              value={data?.totalPendingTasks}
              loading={isLoading}
              tone="accent"
              active={selectedBucket === 'ALL'}
              onClick={() => setSelectedBucket('ALL')}
            />
            <ManagementStatCard
              label="Đầu việc ưu tiên cao"
              value={data?.highPriorityCount}
              loading={isLoading}
              tone="danger"
              active={priorityFilter === 'HIGH'}
              onClick={() => setPriorityFilter((prev) => (prev === 'HIGH' ? 'ALL' : 'HIGH'))}
            />
            <div className="flex flex-col justify-between gap-1.5 rounded-card border border-aqs-border bg-aqs-surface px-4 py-3.5">
              <span className="text-[12.5px] font-semibold text-aqs-ink-muted">Tổng giá trị chứng từ liên quan</span>
              {isLoading ? (
                <span className="aqs-animate-skeleton inline-block h-[26px] w-32 rounded bg-aqs-skeleton" />
              ) : (
                <strong className="text-[22px] font-bold leading-tight tracking-tight tabular-nums text-aqs-ink">
                  {formatVnd(data?.totalActionableAmount ?? 0)}
                </strong>
              )}
            </div>
          </section>

          {/* 7 Bucket Filter Cards */}
          <section aria-label="Phân loại theo 7 nhóm công việc" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {isLoading
              ? Array.from({ length: 7 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-24 rounded-card border border-aqs-border bg-aqs-surface p-3.5"
                  >
                    <div className="aqs-animate-skeleton h-4 w-2/3 rounded bg-aqs-skeleton" />
                    <div className="aqs-animate-skeleton mt-3 h-6 w-16 rounded bg-aqs-skeleton" />
                  </div>
                ))
              : buckets.map((bucket) => {
                  const active = selectedBucket === bucket.bucketCode
                  const meta = priorityMeta(bucket.priority)
                  return (
                    <button
                      key={bucket.bucketCode}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        setSelectedBucket((prev) =>
                          prev === bucket.bucketCode ? 'ALL' : bucket.bucketCode,
                        )
                      }
                      className={`flex cursor-pointer flex-col justify-between gap-2 rounded-card border p-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-aqs-focus ${
                        active
                          ? 'border-aqs-accent bg-aqs-accent-soft ring-1 ring-inset ring-aqs-accent'
                          : 'border-aqs-border bg-aqs-surface hover:border-aqs-border-strong hover:bg-aqs-surface-subtle'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-bold leading-snug text-aqs-ink">
                          {bucket.bucketTitle}
                        </span>
                        <StatusBadge tone={bucket.totalCount > 0 ? meta.tone : 'neutral'}>
                          {bucket.totalCount}
                        </StatusBadge>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold tabular-nums text-aqs-ink-muted">
                          {formatVnd(bucket.totalAmount)}
                        </span>
                        <span className="text-[11px] font-medium text-aqs-accent-hover">
                          {active ? 'Đang lọc' : 'Xem nhóm →'}
                        </span>
                      </div>
                    </button>
                  )
                })}
          </section>

          {/* Search & Priority Filters */}
          <ManagementFilterCard
            headingId={filterHeadingId}
            title="Lọc danh sách đầu việc"
            hasActiveFilters={hasFilters}
            onReset={resetFilters}
            summaryChips={
              <>
                {selectedBucket !== 'ALL' && (
                  <ManagementFilterChip>
                    Nhóm: {bucketMap.get(selectedBucket)?.bucketTitle ?? selectedBucket}
                  </ManagementFilterChip>
                )}
                {priorityFilter !== 'ALL' && (
                  <ManagementFilterChip>
                    Ưu tiên: {priorityMeta(priorityFilter).label}
                  </ManagementFilterChip>
                )}
                {ownerOnly === 'OWNER_ONLY' && (
                  <ManagementFilterChip>Chỉ việc cần Owner duyệt</ManagementFilterChip>
                )}
              </>
            }
            resultCount={`${filteredItems.length.toLocaleString('vi-VN')} đầu việc hiển thị`}
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <ManagementSearch
                id={searchId}
                label="Tìm nhanh chứng từ / đối tác"
                value={keyword}
                onChange={setKeyword}
                placeholder="Nhập mã phiếu, mã hóa đơn, tên NCC hoặc khách hàng..."
              />
              <ManagementSelect
                id={priorityId}
                label="Mức độ ưu tiên"
                value={priorityFilter}
                onChange={(val) => setPriorityFilter(val as 'ALL' | TaskPriority)}
                className="sm:w-48"
              >
                <option value="ALL">Tất cả mức ưu tiên</option>
                <option value="HIGH">Ưu tiên cao</option>
                <option value="MEDIUM">Trung bình</option>
                <option value="LOW">Thông thường</option>
              </ManagementSelect>
              <ManagementSelect
                id={ownerFilterId}
                label="Thẩm quyền xử lý"
                value={ownerOnly}
                onChange={(val) => setOwnerOnly(val as 'ALL' | 'OWNER_ONLY')}
                className="sm:w-56"
              >
                <option value="ALL">Tất cả đầu việc</option>
                <option value="OWNER_ONLY">Chỉ việc cần Chủ cửa hàng (Owner)</option>
              </ManagementSelect>
            </div>
          </ManagementFilterCard>

          {/* Main Task List Panel */}
          <ManagementPanel
            headingId={tableHeadingId}
            title={
              selectedBucket === 'ALL'
                ? 'Danh sách đầu việc cần xử lý'
                : bucketMap.get(selectedBucket)?.bucketTitle ?? 'Đầu việc'
            }
            description={
              selectedBucket === 'ALL'
                ? 'Nhấn "Xử lý ngay" để mở đúng màn hình thao tác chứng từ.'
                : bucketMap.get(selectedBucket)?.description
            }
            refreshing={isFetching}
            busy={isLoading}
            headerActions={
              selectedBucket !== 'ALL' && bucketMap.get(selectedBucket) ? (
                <Link
                  to={bucketMap.get(selectedBucket)!.targetRoute}
                  className="inline-flex min-h-[32px] items-center gap-1 rounded-control border border-aqs-border-strong bg-aqs-surface px-2.5 text-xs font-semibold text-aqs-accent-hover hover:bg-aqs-accent-soft"
                >
                  Mở màn hình nhóm này
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              ) : undefined
            }
          >
            {isLoading ? (
              <ManagementTableSkeleton rows={6} columns={6} />
            ) : filteredItems.length === 0 ? (
              data && data.totalPendingTasks === 0 && !hasFilters ? (
                <div className="p-6">
                  <Notice tone="success" title="Hộp thư công việc kế toán đã sạch!">
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="h-4 w-4 text-aqs-positive" aria-hidden="true" />
                      Không còn phiếu chi chờ duyệt, hóa đơn lệch 3 chiều hay giao dịch chờ đối soát.
                    </span>
                  </Notice>
                </div>
              ) : (
                <EmptyState
                  title="Không tìm thấy đầu việc phù hợp"
                  search={keyword}
                  hasFilters={hasFilters}
                  onClearSearch={() => setKeyword('')}
                  onResetFilters={resetFilters}
                />
              )
            ) : (
              <>
                <div className="hidden md:block">
                  <ManagementTable
                    columns={columns}
                    rows={filteredItems}
                    rowKey={(row) => `${row.bucketCode}-${row.itemId}`}
                    labelledBy={tableHeadingId}
                    wrapCells
                    emptyMessage="Không có đầu việc."
                  />
                </div>
                <ManagementMobileList
                  rows={filteredItems}
                  rowKey={(row) => `${row.bucketCode}-${row.itemId}`}
                  emptyMessage="Không có đầu việc."
                  renderRow={(row) => {
                    const meta = priorityMeta(row.priority)
                    return (
                      <div className="flex flex-col gap-2">
                        <div className="flex items-center justify-between gap-2">
                          <CodeChip>{row.documentCode || '—'}</CodeChip>
                          <StatusBadge tone={meta.tone}>{meta.label}</StatusBadge>
                        </div>
                        <div>
                          <p className="text-sm font-bold text-aqs-ink">{row.title}</p>
                          <p className="text-xs text-aqs-ink-faint">{row.subtitle}</p>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="text-aqs-ink-muted">{row.counterpartyName || '—'}</span>
                          <strong className="tabular-nums text-aqs-ink">{formatVnd(row.amount)}</strong>
                        </div>
                        <div className="flex items-center justify-between gap-2 pt-1">
                          <span className="text-[11px] text-aqs-ink-faint">
                            {row.statusLabel} · {formatDueOrDate(row.dueDate, row.createdAt)}
                          </span>
                          <Link
                            to={row.targetRoute}
                            className="inline-flex min-h-[30px] items-center gap-1 rounded-control bg-aqs-accent px-2.5 text-xs font-semibold text-white"
                          >
                            Xử lý ngay
                            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                        </div>
                      </div>
                    )
                  }}
                />
              </>
            )}
          </ManagementPanel>
        </>
      )}
    </>
  )

  if (embedded) {
    return <div className="flex flex-col gap-5">{content}</div>
  }

  return (
    <ManagementPageShell>
      <ManagementPageHeader
        group="Kế toán & Tài chính"
        breadcrumb="Trung tâm công việc"
        title="Trung tâm công việc Kế toán"
        description="Hộp thư đầu việc tổng hợp theo 7 nhóm nghiệp vụ: phê duyệt phiếu chi, thực chi, hoàn tiền, đối chiếu 3 chiều, công nợ đến hạn, xác minh chuyển khoản và hóa đơn điện tử."
        actions={
          <>
            <Link
              to="/app/accounting-dashboard"
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-control border border-aqs-border-strong bg-aqs-surface px-3 text-[12.5px] font-semibold text-aqs-ink transition-colors hover:bg-aqs-surface-subtle focus-visible:outline-2 focus-visible:outline-aqs-focus"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Bảng điều khiển
            </Link>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              loading={isFetching}
              icon={<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
              onClick={() => refetch()}
            >
              Làm mới
            </Button>
          </>
        }
      />
      {content}
    </ManagementPageShell>
  )
}
