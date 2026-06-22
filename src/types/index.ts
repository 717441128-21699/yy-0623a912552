export interface OrderRecord {
  id: string
  orderNo: string
  customerName: string
  customerPhone: string
  itemName: string
  amount: number
  orderDate: string
  orderType: "normal" | "refund" | "supplement"
  relatedOrderNo?: string
  status: "matched" | "pending" | "unmatched"
  assignedTo?: string[]
  splitRatio?: number[]
}

export interface ScheduleRecord {
  id: string
  consultantName: string
  date: string
  shift: "morning" | "afternoon" | "evening" | "full"
}

export interface FollowUpRecord {
  id: string
  customerName: string
  customerPhone: string
  consultantName: string
  followUpDate: string
  followUpType: "first_visit" | "return_visit" | "referral"
  referredBy?: string
}

export interface MatchRule {
  firstVisitProtectionDays: number
  repurchaseAttributionDays: number
  referralRewardRate: number
}

export interface AnomalyItem {
  id: string
  type: "multi_claim" | "refund_counted" | "supplement_unmerged"
  severity: "critical" | "warning" | "info"
  orderIds: string[]
  description: string
  resolved: boolean
}

export interface CorrectionRecord {
  id: string
  orderNo: string
  field: string
  oldValue: string
  newValue: string
  reason: string
  operator: string
  timestamp: string
}

export interface CommissionItem {
  consultantName: string
  itemName: string
  amount: number
  rate: number
  commission: number
  orderNo: string
}

export interface ConsultantSummary {
  name: string
  totalRevenue: number
  totalCommission: number
  orderCount: number
}

export interface ArchiveBatch {
  id: string
  month: string
  createdAt: string
  locked: boolean
  consultantSummaries: ConsultantSummary[]
  correctionCount: number
  totalCommission: number
}

export interface ItemCommissionRate {
  itemName: string
  rate: number
}

export type StepKey = "import" | "match" | "check" | "correct" | "calculate" | "archive"
