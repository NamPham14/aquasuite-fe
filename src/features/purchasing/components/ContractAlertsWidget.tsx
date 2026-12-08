import { Link } from 'react-router-dom'
import { AlertTriangle, ArrowRight, FileSignature } from 'lucide-react'
import { ManagementPanel } from '../../../shared/ui/ManagementPage.tsx'
import { CodeChip, StatusBadge } from '../../../shared/ui/Badge.tsx'
import { useGetSupplierContractAlertsQuery } from '../api/supplierContractApi.ts'
import { formatContractAlertLabel } from '../lib/contractFlowRole.ts'

export function ContractAlertsWidget() {
  const { data: alerts = [], isLoading } = useGetSupplierContractAlertsQuery()

  return (
    <ManagementPanel
      headingId="dashboard-contract-alerts"
      title="Hợp đồng cần chú ý"
      description="Sắp hết hạn ≤ 30 ngày, cam kết lấy hàng chậm tiến độ, hoặc tiêu thụ ≥ 80% hạn mức."
      headerActions={
        <Link
          to="/app/supplier-contracts"
          className="inline-flex items-center gap-1 text-xs font-semibold text-aqs-accent-ink hover:underline"
        >
          Quản lý HĐ <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      }
    >
      {isLoading ? (
        <div className="p-5 text-xs text-aqs-ink-muted">Đang kiểm tra cảnh báo hợp đồng...</div>
      ) : alerts.length === 0 ? (
        <div className="flex items-center gap-2 p-5 text-xs text-aqs-ink-muted">
          <FileSignature className="h-4 w-4 text-aqs-ink-faint" aria-hidden="true" />
          <span>Hiện không có hợp đồng nguyên tắc nào cần cảnh báo.</span>
        </div>
      ) : (
        <ul className="divide-y divide-aqs-divider">
          {alerts.slice(0, 5).map((alert) => (
            <li key={alert.supplierContractId} className="px-5 py-3 hover:bg-aqs-surface-hover/50">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    to={`/app/supplier-contracts/${alert.supplierContractId}`}
                    className="inline-flex items-center gap-1.5 font-semibold text-aqs-ink hover:text-aqs-accent-ink hover:underline"
                  >
                    <CodeChip tone="accent">{alert.contractCode}</CodeChip>
                    <span className="text-xs">{alert.supplierName || '—'}</span>
                  </Link>
                  {alert.alertTypes.map((type) => (
                    <StatusBadge
                      key={type}
                      tone={type === 'EXPIRING_SOON' ? 'warning' : type === 'CAP_NEAR_LIMIT' ? 'danger' : 'accent'}
                    >
                      <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                      {formatContractAlertLabel(type)}
                    </StatusBadge>
                  ))}
                </div>
                <span className="text-xs font-mono text-aqs-ink-faint">
                  Còn {alert.daysRemaining} ngày
                </span>
              </div>
              {alert.messages.length > 0 && (
                <p className="mt-1 text-xs text-aqs-ink-muted">{alert.messages.join(' · ')}</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </ManagementPanel>
  )
}
