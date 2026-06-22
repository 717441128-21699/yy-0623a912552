import * as XLSX from "xlsx"
import type { OrderRecord, ScheduleRecord, FollowUpRecord } from "@/types"
import { generateId } from "./engine"

export function parseExcelFile(file: File): Promise<any[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target!.result as ArrayBuffer)
        const workbook = XLSX.read(data, { type: "array" })
        const sheetName = workbook.SheetNames[0]
        const worksheet = workbook.Sheets[sheetName]
        const jsonData = XLSX.utils.sheet_to_json(worksheet, { defval: "" })
        resolve(jsonData)
      } catch (err) {
        reject(err)
      }
    }
    reader.onerror = () => reject(new Error("文件读取失败"))
    reader.readAsArrayBuffer(file)
  })
}

const ORDER_FIELD_MAP: Record<string, string> = {
  "订单编号": "orderNo",
  "客户姓名": "customerName",
  "客户电话": "customerPhone",
  "品项": "itemName",
  "金额": "amount",
  "订单日期": "orderDate",
  "订单类型": "orderType",
  "关联订单号": "relatedOrderNo",
}

const SCHEDULE_FIELD_MAP: Record<string, string> = {
  "咨询师": "consultantName",
  "日期": "date",
  "班次": "shift",
}

const FOLLOWUP_FIELD_MAP: Record<string, string> = {
  "客户姓名": "customerName",
  "客户电话": "customerPhone",
  "咨询师": "consultantName",
  "跟进日期": "followUpDate",
  "跟进类型": "followUpType",
  "推荐人": "referredBy",
}

function mapRow(row: Record<string, any>, fieldMap: Record<string, string>): Record<string, any> {
  const mapped: Record<string, any> = {}
  Object.entries(fieldMap).forEach(([cn, en]) => {
    const value = row[cn] ?? row[en] ?? ""
    mapped[en] = value
  })
  return mapped
}

export function mapToOrders(rawData: any[]): OrderRecord[] {
  return rawData.map((row) => {
    const mapped = mapRow(row, ORDER_FIELD_MAP)
    const orderType = String(mapped.orderType || "normal")
    return {
      id: generateId(),
      orderNo: String(mapped.orderNo || ""),
      customerName: String(mapped.customerName || ""),
      customerPhone: String(mapped.customerPhone || ""),
      itemName: String(mapped.itemName || ""),
      amount: Number(mapped.amount) || 0,
      orderDate: String(mapped.orderDate || ""),
      orderType: (["normal", "refund", "supplement"].includes(orderType) ? orderType : "normal") as OrderRecord["orderType"],
      relatedOrderNo: mapped.relatedOrderNo ? String(mapped.relatedOrderNo) : undefined,
      status: "unmatched" as const,
    }
  })
}

export function mapToSchedules(rawData: any[]): ScheduleRecord[] {
  return rawData.map((row) => {
    const mapped = mapRow(row, SCHEDULE_FIELD_MAP)
    const shift = String(mapped.shift || "full")
    return {
      id: generateId(),
      consultantName: String(mapped.consultantName || ""),
      date: String(mapped.date || ""),
      shift: (["morning", "afternoon", "evening", "full"].includes(shift) ? shift : "full") as ScheduleRecord["shift"],
    }
  })
}

export function mapToFollowups(rawData: any[]): FollowUpRecord[] {
  return rawData.map((row) => {
    const mapped = mapRow(row, FOLLOWUP_FIELD_MAP)
    const followUpType = String(mapped.followUpType || "first_visit")
    return {
      id: generateId(),
      customerName: String(mapped.customerName || ""),
      customerPhone: String(mapped.customerPhone || ""),
      consultantName: String(mapped.consultantName || ""),
      followUpDate: String(mapped.followUpDate || ""),
      followUpType: (["first_visit", "return_visit", "referral"].includes(followUpType) ? followUpType : "first_visit") as FollowUpRecord["followUpType"],
      referredBy: mapped.referredBy ? String(mapped.referredBy) : undefined,
    }
  })
}

export function validateOrders(orders: OrderRecord[]): { valid: boolean; errors: { row: number; field: string; message: string }[] } {
  const errors: { row: number; field: string; message: string }[] = []
  orders.forEach((order, idx) => {
    if (!order.orderNo) errors.push({ row: idx + 1, field: "orderNo", message: "订单编号为空" })
    if (!order.customerPhone) errors.push({ row: idx + 1, field: "customerPhone", message: "客户电话为空" })
    if (!order.itemName) errors.push({ row: idx + 1, field: "itemName", message: "品项为空" })
    if (order.amount <= 0 && order.orderType !== "refund") errors.push({ row: idx + 1, field: "amount", message: "金额异常" })
    if (!order.orderDate) errors.push({ row: idx + 1, field: "orderDate", message: "订单日期为空" })
  })
  return { valid: errors.length === 0, errors }
}
