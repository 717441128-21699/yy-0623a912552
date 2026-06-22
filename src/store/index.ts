import { create } from "zustand"
import type { OrderRecord, ScheduleRecord, FollowUpRecord, MatchRule, AnomalyItem, CorrectionRecord, CommissionItem, ArchiveBatch, ItemCommissionRate, StepKey } from "@/types"
import { db } from "@/db"

interface AppState {
  currentStep: StepKey
  orders: OrderRecord[]
  schedules: ScheduleRecord[]
  followups: FollowUpRecord[]
  rules: MatchRule
  anomalies: AnomalyItem[]
  corrections: CorrectionRecord[]
  commissions: CommissionItem[]
  archives: ArchiveBatch[]
  itemRates: ItemCommissionRate[]
  operatorName: string

  setCurrentStep: (step: StepKey) => void
  setOrders: (orders: OrderRecord[]) => void
  setSchedules: (schedules: ScheduleRecord[]) => void
  setFollowups: (followups: FollowUpRecord[]) => void
  setRules: (rules: MatchRule) => void
  setAnomalies: (anomalies: AnomalyItem[]) => void
  setCorrections: (corrections: CorrectionRecord[]) => void
  setCommissions: (commissions: CommissionItem[]) => void
  setArchives: (archives: ArchiveBatch[]) => void
  setItemRates: (rates: ItemCommissionRate[]) => void
  setOperatorName: (name: string) => void

  updateOrder: (id: string, updates: Partial<OrderRecord>) => void
  addCorrection: (correction: CorrectionRecord) => void
  resolveAnomaly: (id: string) => void

  loadFromDB: () => Promise<void>
  resetAll: () => Promise<void>
}

const DEFAULT_RULES: MatchRule = {
  firstVisitProtectionDays: 30,
  repurchaseAttributionDays: 90,
  referralRewardRate: 0.1,
}

export const useAppStore = create<AppState>((set, get) => ({
  currentStep: "import",
  orders: [],
  schedules: [],
  followups: [],
  rules: DEFAULT_RULES,
  anomalies: [],
  corrections: [],
  commissions: [],
  archives: [],
  itemRates: [],
  operatorName: "",

  setCurrentStep: (step) => set({ currentStep: step }),
  setOrders: (orders) => set({ orders }),
  setSchedules: (schedules) => set({ schedules }),
  setFollowups: (followups) => set({ followups }),
  setRules: (rules) => set({ rules }),
  setAnomalies: (anomalies) => set({ anomalies }),
  setCorrections: (corrections) => set({ corrections }),
  setCommissions: (commissions) => set({ commissions }),
  setArchives: (archives) => set({ archives }),
  setItemRates: (rates) => set({ itemRates: rates }),
  setOperatorName: (name) => set({ operatorName: name }),

  updateOrder: (id, updates) => {
    const orders = get().orders.map((o) => (o.id === id ? { ...o, ...updates } : o))
    set({ orders })
    db.orders.update(id, updates)
  },

  addCorrection: (correction) => {
    const corrections = [...get().corrections, correction]
    set({ corrections })
    db.corrections.add(correction)
  },

  resolveAnomaly: (id) => {
    const anomalies = get().anomalies.map((a) => (a.id === id ? { ...a, resolved: true } : a))
    set({ anomalies })
    db.anomalies.update(id, { resolved: true })
  },

  loadFromDB: async () => {
    const [orders, schedules, followups, anomalies, corrections, commissions, archives] = await Promise.all([
      db.orders.toArray(),
      db.schedules.toArray(),
      db.followups.toArray(),
      db.anomalies.toArray(),
      db.corrections.toArray(),
      db.commissions.toArray(),
      db.archives.toArray(),
    ])
    const rulesStr = localStorage.getItem("matchRules")
    const rules = rulesStr ? JSON.parse(rulesStr) : DEFAULT_RULES
    const operatorName = localStorage.getItem("operatorName") || ""
    const ratesStr = localStorage.getItem("itemRates")
    const itemRates = ratesStr ? JSON.parse(ratesStr) : []

    set({ orders, schedules, followups, anomalies, corrections, commissions, archives, rules, operatorName, itemRates })
  },

  resetAll: async () => {
    await Promise.all([
      db.orders.clear(),
      db.schedules.clear(),
      db.followups.clear(),
      db.anomalies.clear(),
      db.corrections.clear(),
      db.commissions.clear(),
      db.archives.clear(),
    ])
    localStorage.removeItem("matchRules")
    localStorage.removeItem("operatorName")
    localStorage.removeItem("itemRates")
    set({
      currentStep: "import",
      orders: [],
      schedules: [],
      followups: [],
      rules: DEFAULT_RULES,
      anomalies: [],
      corrections: [],
      commissions: [],
      archives: [],
      itemRates: [],
      operatorName: "",
    })
  },
}))
