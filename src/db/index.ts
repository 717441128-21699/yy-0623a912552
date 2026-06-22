import Dexie, { type Table } from "dexie"
import type { OrderRecord, ScheduleRecord, FollowUpRecord, AnomalyItem, CorrectionRecord, CommissionItem, ArchiveBatch } from "@/types"

class AppDatabase extends Dexie {
  orders!: Table<OrderRecord, string>
  schedules!: Table<ScheduleRecord, string>
  followups!: Table<FollowUpRecord, string>
  anomalies!: Table<AnomalyItem, string>
  corrections!: Table<CorrectionRecord, string>
  commissions!: Table<CommissionItem, string>
  archives!: Table<ArchiveBatch, string>

  constructor() {
    super("CommissionReviewDB")
    this.version(1).stores({
      orders: "id, orderNo, customerPhone, status, orderDate",
      schedules: "id, consultantName, date",
      followups: "id, customerPhone, consultantName, followUpDate",
      anomalies: "id, type, severity, resolved",
      corrections: "id, orderNo, timestamp",
      commissions: "++id, consultantName, orderNo",
      archives: "id, month, locked",
    })
  }
}

export const db = new AppDatabase()
