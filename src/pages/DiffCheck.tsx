import { useState, useMemo } from "react"
import { Tag, Button, Drawer, Table, Badge, Card } from "antd"
import {
  ShieldAlert,
  AlertTriangle,
  Info,
  CheckCircle2,
  ChevronRight,
} from "lucide-react"
import { useAppStore } from "@/store"
import type { AnomalyItem } from "@/types"

const TYPE_MAP: Record<AnomalyItem["type"], { label: string; color: string }> = {
  multi_claim: { label: "多人认领", color: "#1B2A4A" },
  refund_counted: { label: "退单计业绩", color: "#C9963B" },
  supplement_unmerged: { label: "补款未合并", color: "#5B6B8A" },
}

const SEVERITY_MAP: Record<
  AnomalyItem["severity"],
  { label: string; color: string; bg: string; icon: React.ReactNode }
> = {
  critical: {
    label: "严重",
    color: "#E53E3E",
    bg: "#FFF5F5",
    icon: <ShieldAlert size={14} />,
  },
  warning: {
    label: "警告",
    color: "#ED8936",
    bg: "#FFFAF0",
    icon: <AlertTriangle size={14} />,
  },
  info: {
    label: "提示",
    color: "#D69E2E",
    bg: "#FFFFF0",
    icon: <Info size={14} />,
  },
}

export default function DiffCheck() {
  const { anomalies, orders, resolveAnomaly } = useAppStore()
  const [typeFilter, setTypeFilter] = useState<string>("all")
  const [severityFilter, setSeverityFilter] = useState<string>("all")
  const [detailItem, setDetailItem] = useState<AnomalyItem | null>(null)

  const filtered = useMemo(() => {
    return anomalies.filter((a) => {
      if (typeFilter !== "all" && a.type !== typeFilter) return false
      if (severityFilter !== "all" && a.severity !== severityFilter) return false
      return true
    })
  }, [anomalies, typeFilter, severityFilter])

  const stats = useMemo(() => {
    const total = anomalies.length
    const critical = anomalies.filter((a) => a.severity === "critical").length
    const warning = anomalies.filter((a) => a.severity === "warning").length
    const resolved = anomalies.filter((a) => a.resolved).length
    return { total, critical, warning, resolved }
  }, [anomalies])

  const detailOrders = useMemo(() => {
    if (!detailItem) return []
    return orders.filter((o) => detailItem.orderIds.includes(o.id))
  }, [detailItem, orders])

  const typeOptions = [
    { key: "all", label: "全部" },
    { key: "multi_claim", label: "多人认领" },
    { key: "refund_counted", label: "退单计业绩" },
    { key: "supplement_unmerged", label: "补款未合并" },
  ]

  const severityOptions = [
    { key: "all", label: "全部", color: "#1B2A4A" },
    { key: "critical", label: "严重", color: "#E53E3E" },
    { key: "warning", label: "警告", color: "#ED8936" },
    { key: "info", label: "提示", color: "#D69E2E" },
  ]

  return (
    <div style={{ background: "#F5F6FA", minHeight: "100vh", padding: 24 }}>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 24, fontWeight: 700, color: "#1B2A4A", margin: 0 }}>
          差异检查
        </h1>
        <p style={{ fontSize: 14, color: "#6B7A99", margin: "4px 0 0" }}>
          扫描业绩归属异常，按严重程度分级展示
        </p>
      </div>

      <div style={{ display: "flex", gap: 16, marginBottom: 24 }}>
        {[
          { label: "异常总数", value: stats.total, color: "#1B2A4A" },
          { label: "严重", value: stats.critical, color: "#E53E3E" },
          { label: "警告", value: stats.warning, color: "#ED8936" },
          { label: "已解决", value: stats.resolved, color: "#38A169" },
        ].map((s) => (
          <Card
            key={s.label}
            size="small"
            style={{ flex: 1, borderRadius: 8, borderLeft: `3px solid ${s.color}` }}
          >
            <div style={{ fontSize: 12, color: "#6B7A99" }}>{s.label}</div>
            <div style={{ fontSize: 28, fontWeight: 700, color: s.color, fontFamily: "JetBrains Mono, monospace" }}>
              {s.value}
            </div>
          </Card>
        ))}
      </div>

      <div style={{ display: "flex", gap: 20 }}>
        <div style={{ width: 220, flexShrink: 0 }}>
          <Card size="small" style={{ borderRadius: 8, marginBottom: 16 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: "#1B2A4A", marginBottom: 12 }}>
              异常类型
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {typeOptions.map((opt) => (
                <Tag
                  key={opt.key}
                  style={{
                    cursor: "pointer",
                    textAlign: "center",
                    padding: "4px 0",
                    borderRadius: 6,
                    background: typeFilter === opt.key ? "#1B2A4A" : "#F0F1F5",
                    color: typeFilter === opt.key ? "#fff" : "#1B2A4A",
                    border: "none",
                    fontWeight: typeFilter === opt.key ? 600 : 400,
                  }}
                  onClick={() => setTypeFilter(opt.key)}
                >
                  {opt.label}
                </Tag>
              ))}
            </div>
          </Card>

          <Card size="small" style={{ borderRadius: 8 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: "#1B2A4A", marginBottom: 12 }}>
              严重程度
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {severityOptions.map((opt) => (
                <Tag
                  key={opt.key}
                  style={{
                    cursor: "pointer",
                    textAlign: "center",
                    padding: "4px 0",
                    borderRadius: 6,
                    background: severityFilter === opt.key ? opt.color : "#F0F1F5",
                    color: severityFilter === opt.key ? "#fff" : opt.color,
                    border: "none",
                    fontWeight: severityFilter === opt.key ? 600 : 400,
                  }}
                  onClick={() => setSeverityFilter(opt.key)}
                >
                  {opt.label}
                </Tag>
              ))}
            </div>
          </Card>
        </div>

        <div style={{ flex: 1 }}>
          {filtered.length === 0 ? (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                padding: "64px 0",
                color: "#6B7A99",
              }}
            >
              <CheckCircle2 size={48} strokeWidth={1.5} style={{ color: "#38A169", marginBottom: 16 }} />
              <div style={{ fontSize: 16, fontWeight: 500 }}>未检测到异常，数据匹配正常</div>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {filtered.map((item) => {
                const sev = SEVERITY_MAP[item.severity]
                const tp = TYPE_MAP[item.type]
                return (
                  <Card
                    key={item.id}
                    size="small"
                    style={{
                      borderRadius: 8,
                      borderLeft: `4px solid ${sev.color}`,
                      background: item.resolved ? "#FAFAFA" : "#fff",
                      opacity: item.resolved ? 0.7 : 1,
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
                      <div style={{ flex: 1 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                          <Badge
                            count={sev.icon}
                            style={{ backgroundColor: sev.bg, color: sev.color }}
                          />
                          <Tag
                            style={{
                              background: sev.bg,
                              color: sev.color,
                              border: "none",
                              fontWeight: 600,
                              borderRadius: 4,
                            }}
                          >
                            {sev.label}
                          </Tag>
                          <Tag
                            style={{
                              background: "#F0F1F5",
                              color: tp.color,
                              border: "none",
                              borderRadius: 4,
                            }}
                          >
                            {tp.label}
                          </Tag>
                          {item.resolved && (
                            <Tag
                              style={{
                                background: "#F0FFF4",
                                color: "#38A169",
                                border: "none",
                                borderRadius: 4,
                              }}
                            >
                              已解决
                            </Tag>
                          )}
                          {!item.resolved && (
                            <Tag
                              style={{
                                background: "#FFF5F5",
                                color: "#E53E3E",
                                border: "none",
                                borderRadius: 4,
                              }}
                            >
                              待处理
                            </Tag>
                          )}
                        </div>
                        <div style={{ fontSize: 14, color: "#2D3748", marginBottom: 8 }}>
                          {item.description}
                        </div>
                        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                          {item.orderIds.map((oid) => (
                            <Tag
                              key={oid}
                              style={{
                                background: "#EDF2F7",
                                color: "#4A5568",
                                border: "none",
                                borderRadius: 4,
                                fontSize: 12,
                              }}
                            >
                              {oid}
                            </Tag>
                          ))}
                        </div>
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", gap: 8, alignItems: "flex-end" }}>
                        <Button
                          type="link"
                          size="small"
                          style={{ color: "#1B2A4A", padding: 0, height: "auto" }}
                          onClick={() => setDetailItem(item)}
                        >
                          详情 <ChevronRight size={12} style={{ verticalAlign: "middle" }} />
                        </Button>
                        {!item.resolved && (
                          <Button
                            size="small"
                            style={{
                              borderRadius: 6,
                              background: "#1B2A4A",
                              color: "#fff",
                              border: "none",
                              fontWeight: 500,
                            }}
                            onClick={() => resolveAnomaly(item.id)}
                          >
                            标记已解决
                          </Button>
                        )}
                      </div>
                    </div>
                  </Card>
                )
              })}
            </div>
          )}
        </div>
      </div>

      <Drawer
        title={
          detailItem
            ? `${TYPE_MAP[detailItem.type].label} - 异常详情`
            : "异常详情"
        }
        placement="right"
        width={520}
        open={!!detailItem}
        onClose={() => setDetailItem(null)}
        styles={{ header: { borderBottom: "1px solid #E2E8F0" } }}
      >
        {detailItem && (
          <>
            <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
              <Tag
                style={{
                  background: SEVERITY_MAP[detailItem.severity].bg,
                  color: SEVERITY_MAP[detailItem.severity].color,
                  border: "none",
                  fontWeight: 600,
                }}
              >
                {SEVERITY_MAP[detailItem.severity].label}
              </Tag>
              <Tag style={{ background: "#F0F1F5", color: TYPE_MAP[detailItem.type].color, border: "none" }}>
                {TYPE_MAP[detailItem.type].label}
              </Tag>
            </div>
            <div style={{ fontSize: 14, color: "#2D3748", marginBottom: 20 }}>
              {detailItem.description}
            </div>
            <div style={{ fontSize: 13, fontWeight: 600, color: "#1B2A4A", marginBottom: 8 }}>
              关联订单
            </div>
            <Table
              size="small"
              dataSource={detailOrders}
              rowKey="id"
              pagination={false}
              columns={[
                { title: "订单号", dataIndex: "orderNo", key: "orderNo", width: 120 },
                { title: "客户", dataIndex: "customerName", key: "customerName", width: 80 },
                { title: "项目", dataIndex: "itemName", key: "itemName", width: 100 },
                {
                  title: "金额",
                  dataIndex: "amount",
                  key: "amount",
                  width: 90,
                  render: (v: number) => (
                    <span style={{ fontFamily: "JetBrains Mono, monospace" }}>
                      ¥{v.toFixed(2)}
                    </span>
                  ),
                },
                {
                  title: "状态",
                  dataIndex: "status",
                  key: "status",
                  width: 80,
                  render: (v: string) => {
                    const map: Record<string, { label: string; color: string }> = {
                      matched: { label: "已匹配", color: "#38A169" },
                      pending: { label: "待处理", color: "#ED8936" },
                      unmatched: { label: "未匹配", color: "#E53E3E" },
                    }
                    const s = map[v] || { label: v, color: "#999" }
                    return <span style={{ color: s.color, fontSize: 12 }}>{s.label}</span>
                  },
                },
              ]}
            />
          </>
        )}
      </Drawer>
    </div>
  )
}
