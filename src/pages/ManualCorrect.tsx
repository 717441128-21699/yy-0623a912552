import { useState, useMemo } from "react"
import { Card, List, Tag, Select, Slider, Button, Input, Table, Checkbox, Timeline, message, Space, InputNumber } from "antd"
import { PenLine, Plus, Trash2, Clock, UserCircle, FileText } from "lucide-react"
import { useAppStore } from "@/store"
import { generateId } from "@/utils/engine"
import { db } from "@/db"

const STATUS_MAP: Record<string, { label: string; color: string }> = {
  pending: { label: "待确认", color: "orange" },
  unmatched: { label: "无法匹配", color: "red" },
  matched: { label: "已匹配", color: "green" },
}

interface Assignee {
  name: string
  ratio: number
}

export default function ManualCorrect() {
  const orders = useAppStore((s) => s.orders)
  const schedules = useAppStore((s) => s.schedules)
  const followups = useAppStore((s) => s.followups)
  const corrections = useAppStore((s) => s.corrections)
  const itemRates = useAppStore((s) => s.itemRates)
  const operatorName = useAppStore((s) => s.operatorName)
  const updateOrder = useAppStore((s) => s.updateOrder)
  const addCorrection = useAppStore((s) => s.addCorrection)
  const setItemRates = useAppStore((s) => s.setItemRates)
  const setOperatorName = useAppStore((s) => s.setOperatorName)

  const pendingOrders = useMemo(() => orders.filter((o) => o.status === "pending" || o.status === "unmatched"), [orders])

  const consultantNames = useMemo(() => {
    const names = new Set<string>()
    schedules.forEach((s) => names.add(s.consultantName))
    followups.forEach((f) => names.add(f.consultantName))
    return Array.from(names)
  }, [schedules, followups])

  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null)
  const selectedOrder = useMemo(() => orders.find((o) => o.id === selectedOrderId) ?? null, [orders, selectedOrderId])

  const [assignees, setAssignees] = useState<Assignee[]>([{ name: "", ratio: 100 }])
  const [reason, setReason] = useState("")
  const [operator, setOperator] = useState(operatorName)
  const [selectedItems, setSelectedItems] = useState<string[]>([])
  const [newRate, setNewRate] = useState<number | null>(null)

  const handleAssigneeChange = (index: number, field: keyof Assignee, value: string | number) => {
    setAssignees((prev) => prev.map((a, i) => (i === index ? { ...a, [field]: value } : a)))
  }

  const handleRatioChange = (index: number, val: number) => {
    setAssignees((prev) => prev.map((a, i) => (i === index ? { ...a, ratio: val } : a)))
  }

  const addAssignee = () => {
    const currentTotal = assignees.reduce((s, a) => s + a.ratio, 0)
    const remaining = Math.max(0, 100 - currentTotal)
    setAssignees((prev) => [...prev, { name: "", ratio: remaining }])
  }

  const removeAssignee = (index: number) => {
    setAssignees((prev) => prev.filter((_, i) => i !== index))
  }

  const handleSubmitCorrection = () => {
    if (!selectedOrder) return
    if (!reason.trim()) { message.warning("请填写修正原因"); return }
    if (!operator.trim()) { message.warning("请填写经办人"); return }
    if (assignees.some((a) => !a.name)) { message.warning("请为所有归属人选择顾问"); return }
    const total = assignees.reduce((s, a) => s + a.ratio, 0)
    if (total !== 100) { message.warning("分成比例之和必须为100%"); return }

    const names = assignees.map((a) => a.name)
    const ratios = assignees.map((a) => a.ratio / 100)
    const oldAssigned = selectedOrder.assignedTo?.join("、") || "无"
    const oldStatus = STATUS_MAP[selectedOrder.status]?.label || selectedOrder.status

    updateOrder(selectedOrder.id, { assignedTo: names, splitRatio: ratios, status: "matched" })

    addCorrection({
      id: generateId(),
      orderNo: selectedOrder.orderNo,
      field: "assignedTo",
      oldValue: oldAssigned,
      newValue: names.join("、"),
      reason,
      operator: operator.trim(),
      timestamp: new Date().toISOString(),
    })
    addCorrection({
      id: generateId(),
      orderNo: selectedOrder.orderNo,
      field: "status",
      oldValue: oldStatus,
      newValue: "已匹配",
      reason,
      operator: operator.trim(),
      timestamp: new Date().toISOString(),
    })

    setOperatorName(operator.trim())
    localStorage.setItem("operatorName", operator.trim())
    setReason("")
    setAssignees([{ name: "", ratio: 100 }])
    message.success("修正提交成功")
  }

  const uniqueItems = useMemo(() => {
    const map = new Map<string, number>()
    orders.forEach((o) => {
      const existing = itemRates.find((r) => r.itemName === o.itemName)
      map.set(o.itemName, existing?.rate ?? 0)
    })
    return Array.from(map.entries()).map(([itemName, rate]) => ({ itemName, rate }))
  }, [orders, itemRates])

  const handleBatchApply = () => {
    if (selectedItems.length === 0) { message.warning("请选择品项"); return }
    if (newRate === null || newRate < 0 || newRate > 100) { message.warning("请输入有效提成比例"); return }
    const updated = itemRates
      .filter((r) => !selectedItems.includes(r.itemName))
      .concat(selectedItems.map((itemName) => ({ itemName, rate: newRate / 100 })))
    setItemRates(updated)
    localStorage.setItem("itemRates", JSON.stringify(updated))
    setSelectedItems([])
    setNewRate(null)
    message.success("批量应用成功")
  }

  const correctionTimeline = useMemo(() =>
    [...corrections].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()),
    [corrections]
  )

  return (
    <div style={{ padding: 24, background: "#F5F6FA", minHeight: "100vh" }}>
      <div style={{ marginBottom: 24 }}>
        <h2 style={{ fontSize: 22, fontWeight: 700, color: "#1B2A4A", margin: 0 }}>
          <PenLine size={22} style={{ marginRight: 8, verticalAlign: "middle" }} />
          人工修正
        </h2>
        <p style={{ color: "#5B6B8A", marginTop: 4, fontSize: 14 }}>处理待确认订单归属，批量调整品项提成比例</p>
      </div>

      <div style={{ display: "flex", gap: 16, marginBottom: 16 }}>
        <Card
          title="待处理订单"
          style={{ width: 380, flexShrink: 0 }}
          styles={{ header: { background: "#1B2A4A", color: "#fff", fontWeight: 600 }, body: { padding: 0, maxHeight: 480, overflow: "auto" } }}
        >
          <List
            dataSource={pendingOrders}
            locale={{ emptyText: "暂无待处理订单" }}
            renderItem={(order) => (
              <List.Item
                onClick={() => setSelectedOrderId(order.id)}
                style={{
                  padding: "12px 16px",
                  cursor: "pointer",
                  background: selectedOrderId === order.id ? "#F0EBE0" : "transparent",
                  borderBottom: "1px solid #E2E8F0",
                }}
              >
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600, fontSize: 14, color: "#1B2A4A" }}>{order.orderNo}</div>
                  <div style={{ fontSize: 13, color: "#5B6B8A", marginTop: 4 }}>
                    {order.customerName} · {order.itemName} · ¥{order.amount.toLocaleString()}
                  </div>
                </div>
                <Tag color={STATUS_MAP[order.status]?.color}>{STATUS_MAP[order.status]?.label}</Tag>
              </List.Item>
            )}
          />
        </Card>

        <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 16 }}>
          <Card
            title="订单修正"
            styles={{ header: { background: "#1B2A4A", color: "#fff", fontWeight: 600 } }}
          >
            {selectedOrder ? (
              <>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 20 }}>
                  <div><span style={{ color: "#5B6B8A", fontSize: 13 }}>订单号</span><div style={{ fontWeight: 600, color: "#1B2A4A" }}>{selectedOrder.orderNo}</div></div>
                  <div><span style={{ color: "#5B6B8A", fontSize: 13 }}>客户</span><div style={{ fontWeight: 600, color: "#1B2A4A" }}>{selectedOrder.customerName}</div></div>
                  <div><span style={{ color: "#5B6B8A", fontSize: 13 }}>品项</span><div style={{ fontWeight: 600, color: "#1B2A4A" }}>{selectedOrder.itemName}</div></div>
                  <div><span style={{ color: "#5B6B8A", fontSize: 13 }}>金额</span><div style={{ fontWeight: 600, color: "#1B2A4A" }}>¥{selectedOrder.amount.toLocaleString()}</div></div>
                </div>

                <div style={{ marginBottom: 20 }}>
                  <div style={{ fontWeight: 600, color: "#1B2A4A", marginBottom: 12, fontSize: 14 }}>
                    <UserCircle size={14} style={{ marginRight: 6, verticalAlign: "middle" }} />归属人选择
                  </div>
                  {assignees.map((a, i) => (
                    <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                      <Select
                        placeholder="选择顾问"
                        value={a.name || undefined}
                        onChange={(v) => handleAssigneeChange(i, "name", v)}
                        options={consultantNames.map((n) => ({ label: n, value: n }))}
                        style={{ width: 160 }}
                        showSearch
                      />
                      <Slider min={0} max={100} value={a.ratio} onChange={(v) => handleRatioChange(i, v)} style={{ flex: 1 }} />
                      <span style={{ width: 40, textAlign: "right", fontSize: 13, color: "#C9963B", fontWeight: 600 }}>{a.ratio}%</span>
                      {assignees.length > 1 && (
                        <Button type="text" danger icon={<Trash2 size={14} />} onClick={() => removeAssignee(i)} />
                      )}
                    </div>
                  ))}
                  <Button type="dashed" icon={<Plus size={14} />} onClick={addAssignee} style={{ marginTop: 4, borderColor: "#C9963B", color: "#C9963B" }}>
                    添加归属人
                  </Button>
                </div>

                <div style={{ marginBottom: 16 }}>
                  <div style={{ fontWeight: 600, color: "#1B2A4A", marginBottom: 8, fontSize: 14 }}>
                    <FileText size={14} style={{ marginRight: 6, verticalAlign: "middle" }} />修正原因
                  </div>
                  <Input.TextArea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="请输入修正原因（必填）" />
                </div>

                <div style={{ marginBottom: 16 }}>
                  <div style={{ fontWeight: 600, color: "#1B2A4A", marginBottom: 8, fontSize: 14 }}>经办人</div>
                  <Input value={operator} onChange={(e) => setOperator(e.target.value)} placeholder="请输入经办人姓名（必填）" style={{ maxWidth: 280 }} />
                </div>

                <Button type="primary" onClick={handleSubmitCorrection} style={{ background: "#C9963B", borderColor: "#C9963B", fontWeight: 600 }}>
                  提交修正
                </Button>
              </>
            ) : (
              <div style={{ textAlign: "center", color: "#5B6B8A", padding: 40 }}>请从左侧选择待处理订单</div>
            )}
          </Card>

          <Card
            title="批量提成比例调整"
            styles={{ header: { background: "#1B2A4A", color: "#fff", fontWeight: 600 } }}
          >
            <Table
              size="small"
              dataSource={uniqueItems}
              rowKey="itemName"
              pagination={false}
              columns={[
                { title: "", dataIndex: "itemName", width: 40, render: (_, r) => <Checkbox checked={selectedItems.includes(r.itemName)} onChange={(e) => setSelectedItems(e.target.checked ? [...selectedItems, r.itemName] : selectedItems.filter((n) => n !== r.itemName))} /> },
                { title: "品项名称", dataIndex: "itemName" },
                { title: "当前提成比例", dataIndex: "rate", render: (v: number) => `${(v * 100).toFixed(1)}%` },
              ]}
            />
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 16 }}>
              <span style={{ fontSize: 13, color: "#1B2A4A", fontWeight: 600 }}>新比例(%)：</span>
              <InputNumber min={0} max={100} value={newRate} onChange={(v) => setNewRate(v)} style={{ width: 120 }} />
              <Button type="primary" onClick={handleBatchApply} style={{ background: "#C9963B", borderColor: "#C9963B", fontWeight: 600 }}>批量应用</Button>
            </div>
          </Card>
        </div>
      </div>

      <Card
        title="修正记录"
        styles={{ header: { background: "#1B2A4A", color: "#fff", fontWeight: 600 } }}
      >
        {correctionTimeline.length > 0 ? (
          <Timeline
            items={correctionTimeline.map((c) => ({
              color: "#C9963B",
              children: (
                <div>
                  <div style={{ fontSize: 13, color: "#5B6B8A" }}>
                    {new Date(c.timestamp).toLocaleString("zh-CN")} · {c.operator}
                  </div>
                  <div style={{ fontSize: 14, color: "#1B2A4A", marginTop: 2 }}>
                    订单 <b>{c.orderNo}</b> 【{c.field}】{c.oldValue} → {c.newValue}
                  </div>
                  <div style={{ fontSize: 12, color: "#5B6B8A", marginTop: 2 }}>原因：{c.reason}</div>
                </div>
              ),
            }))}
          />
        ) : (
          <div style={{ textAlign: "center", color: "#5B6B8A", padding: 24 }}>
            <Clock size={32} style={{ marginBottom: 8, opacity: 0.4 }} />
            <div>暂无修正记录</div>
          </div>
        )}
      </Card>
    </div>
  )
}
