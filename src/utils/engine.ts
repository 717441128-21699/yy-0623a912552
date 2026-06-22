import type { OrderRecord, ScheduleRecord, FollowUpRecord, AnomalyItem, MatchRule, CommissionItem, ItemCommissionRate } from "@/types"
import dayjs from "dayjs"

export function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substring(2, 9)
}

export function runMatch(
  orders: OrderRecord[],
  schedules: ScheduleRecord[],
  followups: FollowUpRecord[],
  rules: MatchRule
): { orders: OrderRecord[]; anomalies: AnomalyItem[] } {
  const updatedOrders: OrderRecord[] = orders.map((order) => ({ ...order, assignedTo: [], splitRatio: [], status: "unmatched" as OrderRecord["status"] }))
  const anomalies: AnomalyItem[] = []

  const phoneFollowups = new Map<string, FollowUpRecord[]>()
  followups.forEach((f) => {
    const list = phoneFollowups.get(f.customerPhone) || []
    list.push(f)
    phoneFollowups.set(f.customerPhone, list)
  })

  const phoneOrders = new Map<string, OrderRecord[]>()
  orders.forEach((o) => {
    const list = phoneOrders.get(o.customerPhone) || []
    list.push(o)
    phoneOrders.set(o.customerPhone, list)
  })

  updatedOrders.forEach((order) => {
    const relatedFollowups = phoneFollowups.get(order.customerPhone) || []
    const orderDate = dayjs(order.orderDate)

    if (relatedFollowups.length === 0) {
      order.status = "unmatched"
      return
    }

    const sortedFollowups = [...relatedFollowups].sort((a, b) => dayjs(a.followUpDate).valueOf() - dayjs(b.followUpDate).valueOf())

    const firstFollowup = sortedFollowups.find((f) => f.followUpType === "first_visit")
    const referralFollowup = sortedFollowups.find((f) => f.followUpType === "referral")

    if (firstFollowup) {
      const daysDiff = orderDate.diff(dayjs(firstFollowup.followUpDate), "day")
      if (daysDiff >= 0 && daysDiff <= rules.firstVisitProtectionDays) {
        order.assignedTo = [firstFollowup.consultantName]
        order.splitRatio = [1]
        order.status = "matched"
      }
    }

    if (order.status === "unmatched") {
      const returnFollowup = sortedFollowups.find((f) => f.followUpType === "return_visit")
      if (returnFollowup) {
        const daysDiff = orderDate.diff(dayjs(returnFollowup.followUpDate), "day")
        if (daysDiff >= 0 && daysDiff <= rules.repurchaseAttributionDays) {
          order.assignedTo = [returnFollowup.consultantName]
          order.splitRatio = [1]
          order.status = "matched"
        }
      }
    }

    if (order.status === "unmatched") {
      const closestFollowup = sortedFollowups.reduce((prev, curr) => {
        const prevDiff = Math.abs(orderDate.diff(dayjs(prev.followUpDate), "day"))
        const currDiff = Math.abs(orderDate.diff(dayjs(curr.followUpDate), "day"))
        return currDiff < prevDiff ? curr : prev
      })
      order.assignedTo = [closestFollowup.consultantName]
      order.splitRatio = [1]
      order.status = "pending"
    }

    if (referralFollowup && order.assignedTo.length > 0 && !order.assignedTo.includes(referralFollowup.consultantName)) {
      const referredBy = referralFollowup.referredBy || referralFollowup.consultantName
      if (!order.assignedTo.includes(referredBy)) {
        const refRate = rules.referralRewardRate
        const ownerRate = 1 - refRate
        order.assignedTo = [order.assignedTo[0], referredBy]
        order.splitRatio = [ownerRate, refRate]
      }
    }
  })

  const claimMap = new Map<string, string[]>()
  updatedOrders.forEach((o) => {
    if (o.assignedTo.length > 0) {
      const claimants = claimMap.get(o.customerPhone) || []
      o.assignedTo.forEach((name) => {
        if (!claimants.includes(name)) claimants.push(name)
      })
      claimMap.set(o.customerPhone, claimants)
    }
  })

  claimMap.forEach((claimants, phone) => {
    if (claimants.length > 1) {
      const relatedOrders = updatedOrders.filter((o) => o.customerPhone === phone)
      anomalies.push({
        id: generateId(),
        type: "multi_claim",
        severity: "critical",
        orderIds: relatedOrders.map((o) => o.id),
        description: `顾客 ${phone} 被多人认领：${claimants.join("、")}`,
        resolved: false,
      })
    }
  })

  const refundOrders = updatedOrders.filter((o) => o.orderType === "refund")
  refundOrders.forEach((refundOrder) => {
    if (refundOrder.relatedOrderNo) {
      const originalOrder = updatedOrders.find((o) => o.orderNo === refundOrder.relatedOrderNo)
      if (originalOrder && originalOrder.status === "matched") {
        anomalies.push({
          id: generateId(),
          type: "refund_counted",
          severity: "warning",
          orderIds: [originalOrder.id, refundOrder.id],
          description: `退单 ${refundOrder.orderNo} 对应的原单 ${originalOrder.orderNo} 仍计业绩`,
          resolved: false,
        })
      }
    }
  })

  const supplementOrders = updatedOrders.filter((o) => o.orderType === "supplement")
  supplementOrders.forEach((supp) => {
    if (supp.relatedOrderNo) {
      const originalOrder = updatedOrders.find((o) => o.orderNo === supp.relatedOrderNo)
      if (originalOrder && (originalOrder.assignedTo?.toString() !== supp.assignedTo?.toString())) {
        anomalies.push({
          id: generateId(),
          type: "supplement_unmerged",
          severity: "warning",
          orderIds: [originalOrder.id, supp.id],
          description: `补款 ${supp.orderNo} 与原单 ${originalOrder.orderNo} 归属人不一致`,
          resolved: false,
        })
      }
    }
  })

  return { orders: updatedOrders, anomalies }
}

export function calculateCommissions(
  orders: OrderRecord[],
  itemRates: ItemCommissionRate[]
): CommissionItem[] {
  const rateMap = new Map(itemRates.map((r) => [r.itemName, r.rate]))

  const commissions: CommissionItem[] = []
  orders
    .filter((o) => o.status === "matched" && o.orderType !== "refund" && o.assignedTo && o.assignedTo.length > 0)
    .forEach((order) => {
      const baseRate = rateMap.get(order.itemName) ?? 0.1
      order.assignedTo!.forEach((consultant, idx) => {
        const ratio = order.splitRatio?.[idx] ?? 1 / order.assignedTo!.length
        commissions.push({
          consultantName: consultant,
          itemName: order.itemName,
          amount: order.amount * ratio,
          rate: baseRate,
          commission: order.amount * ratio * baseRate,
          orderNo: order.orderNo,
        })
      })
    })

  return commissions
}
