import { useState, useRef, useMemo } from "react"
import { DatePicker, Tabs, Table, Button, Modal, Tag, Card, Timeline, message, Tooltip } from "antd"
import { Printer, Archive, Lock, Eye } from "lucide-react"
import dayjs, { type Dayjs } from "dayjs"
import { useReactToPrint } from "react-to-print"
import { useAppStore } from "@/store"
import { generateId } from "@/utils/engine"
import { db } from "@/db"
import type { ArchiveBatch, ConsultantSummary } from "@/types"

const SUMMARY_COLS = [
  { title: "姓名", dataIndex: "name", key: "name" },
  { title: "总业绩", dataIndex: "totalRevenue", key: "totalRevenue", render: (v: number) => `¥${v.toFixed(2)}` },
  { title: "总提成", dataIndex: "totalCommission", key: "totalCommission", render: (v: number) => `¥${v.toFixed(2)}` },
  { title: "订单数", dataIndex: "orderCount", key: "orderCount" },
]

function ConfirmationDoc({ month, summaries, correctionCount, totalCommission }: {
  month: string
  summaries: ConsultantSummary[]
  correctionCount: number
  totalCommission: number
}) {
  return (
    <div style={{ background: "#fff", width: 794, minHeight: 1123, margin: "0 auto", padding: "60px 72px", boxShadow: "0 2px 12px rgba(0,0,0,0.1)", borderRadius: 4, fontFamily: "serif" }}>
      <div style={{ textAlign: "center", marginBottom: 32 }}>
        <div style={{ fontSize: 22, fontWeight: 700, color: "#1B2A4A", letterSpacing: 4 }}>医美机构业绩提成确认单</div>
        <div style={{ fontSize: 14, color: "#6B7A99", marginTop: 8 }}>归属月份：{month}</div>
      </div>
      <Table
        dataSource={summaries}
        rowKey="name"
        columns={SUMMARY_COLS}
        pagination={false}
        size="middle"
        bordered
        style={{ marginBottom: 24 }}
      />
      <div style={{ display: "flex", gap: 40, marginBottom: 24, fontSize: 14, color: "#2D3748" }}>
        <span>提成合计：<b style={{ color: "#C9963B" }}>¥{totalCommission.toFixed(2)}</b></span>
        <span>修正记录数：<b>{correctionCount}</b></span>
      </div>
      <div style={{ borderTop: "1px solid #E2E8F0", paddingTop: 40, display: "flex", justifyContent: "space-between", fontSize: 14, color: "#2D3748" }}>
        <span>财务签字：______________</span>
        <span>运营签字：______________</span>
        <span>日期：______________</span>
      </div>
    </div>
  )
}

export default function ArchivePrint() {
  const { commissions, corrections, archives, setArchives, orders } = useAppStore()
  const [activeTab, setActiveTab] = useState("current")
  const [selectedMonth, setSelectedMonth] = useState<Dayjs>(dayjs())
  const [previewBatch, setPreviewBatch] = useState<ArchiveBatch | null>(null)
  const printRef = useRef<HTMLDivElement>(null)
  const modalPrintRef = useRef<HTMLDivElement>(null)

  const handlePrint = useReactToPrint({ content: () => printRef.current! })
  const handleModalPrint = useReactToPrint({ content: () => modalPrintRef.current! })

  const monthStr = selectedMonth.format("YYYY-MM")

  const currentSummary = useMemo(() => {
    const map = new Map<string, { revenue: number; commission: number; orders: Set<string> }>()
    commissions.forEach((c) => {
      const existing = map.get(c.consultantName)
      if (existing) {
        existing.revenue += c.amount
        existing.commission += c.commission
        existing.orders.add(c.orderNo)
      } else {
        map.set(c.consultantName, { revenue: c.amount, commission: c.commission, orders: new Set([c.orderNo]) })
      }
    })
    const summaries: ConsultantSummary[] = []
    map.forEach((val, name) => {
      summaries.push({ name, totalRevenue: val.revenue, totalCommission: val.commission, orderCount: val.orders.size })
    })
    return summaries
  }, [commissions])

  const currentTotalCommission = useMemo(
    () => currentSummary.reduce((sum, s) => sum + s.totalCommission, 0),
    [currentSummary]
  )

  const currentCorrectionCount = corrections.length

  const isMonthLocked = useMemo(
    () => archives.some((a) => a.month === monthStr && a.locked),
    [archives, monthStr]
  )

  const handleArchive = () => {
    if (isMonthLocked) {
      message.warning("该月份已归档锁定，无法重复归档")
      return
    }
    const batch: ArchiveBatch = {
      id: generateId(),
      month: monthStr,
      createdAt: dayjs().toISOString(),
      locked: true,
      consultantSummaries: currentSummary,
      correctionCount: currentCorrectionCount,
      totalCommission: currentTotalCommission,
    }
    const updated = [...archives, batch]
    setArchives(updated)
    db.archives.add(batch)
    message.success("归档成功")
  }

  const sortedArchives = useMemo(
    () => [...archives].sort((a, b) => dayjs(b.createdAt).valueOf() - dayjs(a.createdAt).valueOf()),
    [archives]
  )

  return (
    <div style={{ background: "#F5F6FA", minHeight: "100vh", padding: 24 }}>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 24, fontWeight: 700, color: "#1B2A4A", margin: 0 }}>归档打印</h1>
        <p style={{ fontSize: 14, color: "#6B7A99", margin: "4px 0 0" }}>归档确认单并打印签字版</p>
      </div>

      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        items={[
          {
            key: "current",
            label: "当月归档",
            children: (
              <div>
                <div style={{ marginBottom: 16, display: "flex", alignItems: "center", gap: 12 }}>
                  <span style={{ fontSize: 14, color: "#1B2A4A", fontWeight: 500 }}>选择月份</span>
                  <DatePicker
                    picker="month"
                    value={selectedMonth}
                    onChange={(v) => v && setSelectedMonth(v)}
                    allowClear={false}
                  />
                  {isMonthLocked && (
                    <Tag icon={<Lock size={12} />} color="warning" style={{ marginLeft: 8 }}>已锁定</Tag>
                  )}
                </div>

                <div style={{ overflow: "auto", marginBottom: 16 }}>
                  <div ref={printRef}>
                    <ConfirmationDoc
                      month={monthStr}
                      summaries={currentSummary}
                      correctionCount={currentCorrectionCount}
                      totalCommission={currentTotalCommission}
                    />
                  </div>
                </div>

                <div style={{ display: "flex", gap: 12 }}>
                  <Button
                    icon={<Printer size={14} />}
                    onClick={() => handlePrint()}
                    style={{ borderRadius: 6, background: "#1B2A4A", color: "#fff", border: "none", fontWeight: 500 }}
                  >
                    打印确认单
                  </Button>
                  <Button
                    icon={<Archive size={14} />}
                    onClick={handleArchive}
                    disabled={isMonthLocked || currentSummary.length === 0}
                    style={{
                      borderRadius: 6,
                      background: isMonthLocked || currentSummary.length === 0 ? "#E2E8F0" : "#C9963B",
                      color: isMonthLocked || currentSummary.length === 0 ? "#999" : "#fff",
                      border: "none",
                      fontWeight: 500,
                    }}
                  >
                    确认归档
                  </Button>
                </div>
              </div>
            ),
          },
          {
            key: "history",
            label: "历史批次",
            children: (
              <div>
                {sortedArchives.length === 0 ? (
                  <div style={{ textAlign: "center", padding: 64, color: "#6B7A99", fontSize: 14 }}>
                    暂无归档批次
                  </div>
                ) : (
                  <Timeline
                    items={sortedArchives.map((batch) => ({
                      color: "#1B2A4A",
                      children: (
                        <Card
                          size="small"
                          style={{ borderRadius: 8, borderLeft: `3px solid ${batch.locked ? "#C9963B" : "#1B2A4A"}` }}
                        >
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                            <div>
                              <div style={{ fontSize: 15, fontWeight: 600, color: "#1B2A4A" }}>
                                {batch.month}
                                {batch.locked && (
                                  <Tooltip title="已锁定">
                                    <Lock size={14} style={{ marginLeft: 8, color: "#C9963B", verticalAlign: "middle" }} />
                                  </Tooltip>
                                )}
                              </div>
                              <div style={{ fontSize: 12, color: "#6B7A99", marginTop: 4 }}>
                                归档时间：{dayjs(batch.createdAt).format("YYYY-MM-DD HH:mm")} &nbsp;|&nbsp;
                                提成合计：¥{batch.totalCommission.toFixed(2)} &nbsp;|&nbsp;
                                修正记录：{batch.correctionCount}条
                              </div>
                            </div>
                            <div style={{ display: "flex", gap: 8 }}>
                              <Button
                                size="small"
                                icon={<Eye size={12} />}
                                onClick={() => setPreviewBatch(batch)}
                                style={{ borderRadius: 6 }}
                              >
                                查看
                              </Button>
                              <Button
                                size="small"
                                icon={<Printer size={12} />}
                                onClick={() => {
                                  setPreviewBatch(batch)
                                  setTimeout(() => handleModalPrint(), 300)
                                }}
                                style={{ borderRadius: 6, borderColor: "#1B2A4A", color: "#1B2A4A" }}
                              >
                                打印
                              </Button>
                            </div>
                          </div>
                        </Card>
                      ),
                    }))}
                  />
                )}
              </div>
            ),
          },
        ]}
      />

      <Modal
        title={previewBatch ? `${previewBatch.month} 归档确认单` : "归档确认单"}
        open={!!previewBatch}
        onCancel={() => setPreviewBatch(null)}
        width={880}
        footer={null}
      >
        {previewBatch && (
          <div style={{ maxHeight: 600, overflow: "auto" }}>
            <div ref={modalPrintRef}>
              <ConfirmationDoc
                month={previewBatch.month}
                summaries={previewBatch.consultantSummaries}
                correctionCount={previewBatch.correctionCount}
                totalCommission={previewBatch.totalCommission}
              />
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
