import type { ApplicableContractResponse, ContractAlertType } from '../types/supplierContract.types.ts'

export function canOrderFromContract(roles?: string[] | null): boolean {
  if (!roles || roles.length === 0) return false
  return roles.some(
    (r) => r === 'SHOP_OWNER' || r === 'ROLE_SHOP_OWNER' || r === 'ACCOUNTANT' || r === 'ROLE_ACCOUNTANT',
  )
}

export function findContractForVariant(
  contracts: ApplicableContractResponse[],
  variantId: string,
  preferredSupplierId?: string,
): ApplicableContractResponse | undefined {
  const matches = contracts.filter((c) => c.items.some((it) => it.variantId === variantId))
  if (matches.length === 0) return undefined
  if (preferredSupplierId) {
    const exact = matches.find((c) => c.supplierId === preferredSupplierId)
    if (exact) return exact
  }
  return matches[0]
}

export function findContractsMatchingVariants(
  contracts: ApplicableContractResponse[],
  variantIds: string[],
): ApplicableContractResponse[] {
  if (!variantIds.length || !contracts.length) return []
  const set = new Set(variantIds)
  return contracts.filter((c) => c.items.some((it) => set.has(it.variantId)))
}

export function formatContractAlertLabel(type: ContractAlertType): string {
  switch (type) {
    case 'EXPIRING_SOON':
      return 'Sắp hết hạn'
    case 'COMMITTED_BEHIND':
      return 'Chậm tiến độ cam kết'
    case 'CAP_NEAR_LIMIT':
      return 'Gần chạm hạn mức'
    default:
      return String(type)
  }
}
