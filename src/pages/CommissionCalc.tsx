import { useState, useMemo } from "react"
import { Card, Table, Button, Statistic, Row, Col, message } from "antd"
import { Calculator, DollarSign, Receipt, Users, CheckCircle } from "lucide-react"
import { useNavigate } from "react-router-dom"
import { useAppStore } from "@/store"
import { calculateCommissions } from "@/utils/engine"
import { db } from "@/db"
import type { CommissionItem } from "@/types"

interface GroupRow {
  key: string
  itemName: string
  amount: number
  commission: number
  count: number
  children: CommissionItem[]
}

const STAT_CARDS = [
  { key: "revenue", label: "总业绩", icon: <DollarSign size={20} color="#1B2A4A" />, color: "#1B2A4A" },
  { key: "commission", label: "总提成", icon: <Calculator size={20} color="#C9963B" />, color: "#C9963B" },
  { key: "orders", label: "订单数", icon: <Receipt size={20} color="#5B6B8A" />, color: "#5B6B8A" },
  { key: "consultants", label: "咨询师数", icon: <Users size={20} color="#1B2A4A" />, color: "#1B2A4A" },
]

export default function CommissionCalc() {
  const navigate = useNavigate()
  const orders = useAppStore((s) => s.orders)
  const itemRates = useAppStore((s) => s.itemRates)
  const commissions = useAppStore((s) => s.commissions)
  const setCommissions = useAppStore((s) => s.setCommissions)

  const [selectedConsultant, setSelectedConsultant] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const stats = useMemo(() => {
    const totalRevenue = commissions.reduce((s, c) => s + c.amount, 0)
    const totalCommission = commissions.reduce((s, c) => s + c.commission, 0)
    const orderCount = new Set(commissions.map((c) => c.orderNo)).size
    const consultantCount = new Set(commissions.map((c) => c.consultantName)).size
    return { totalRevenue, totalCommission, orderCount, consultantCount }
  }, [commissions])

  const consultants = useMemo(() => {
    const map = new Map<string, number>()
    commissions.forEach((c) => {
      map.set(c.consultantName, (map.get(c.consultantName) ?? 0) + c.commission)
    })
    return Array.from(map.entries())
      .map(([name, total]) => ({ name, total }))
      .sort((a, b) => b.total - a.total)
  }, [commissions])

  const filteredCommissions = useMemo(() => {
    if (!selectedConsultant) return []
    return commissions.filter((c) => c.consultantName === selectedConsultant)
  }, [commissions, selectedConsultant])

  const groupedData: GroupRow[] = useMemo(() => {
    const map = new Map<string, GroupRow>()
    filteredCommissions.forEach((c, idx) => {
      const group = map.get(c.itemName)
      if (group) {
        group.amount += c.amount
        group.commission += c.commission
        group.count += 1
        group.children.push({ ...c, orderNo: c.orderNo || `${c.itemName}-${idx}` })
      } else {
        map.set(c.itemName, {
          key: c.itemName,
          itemName: c.itemName,
          amount: c.amount,
          commission: c.commission,
          count: 1,
          children: [{ ...c, orderNo: c.orderNo || `${c.itemName}-${idx}` }],
        })
      }
    })
    return Array.from(map.values()).map((g) => ({
      ...g,
      children: g.children.map((child, i) => ({ ...child, key: `${g.key}-${i}` })),
    }))
  }, [filteredCommissions])

  const selectedTotal = useMemo(() => {
    return filteredCommissions.reduce((s, c) => s + c.commission, 0)
  }, [filteredCommissions])

  const handleGenerate = async () => {
    setLoading(true)
    const result = calculateCommissions(orders, itemRates)
    setCommissions(result)
    await db.commissions.clear()
    await db.commissions.bulkAdd(result)
    setLoading(false)
    if (result.length === 0) {
      message.warning("未生成提成数据，请确认订单已匹配")
    } else {
      message.success(`试算完成，共 ${result.length} 条提成记录`)
    }
  }

  const handleConfirm = () => {
    navigate("/archive")
  }

  const columns = [
    { title: "订单编号", dataIndex: "orderNo", key: "orderNo", width: 140 },
    { title: "品项", dataIndex: "itemName", key: "itemName", width: 120 },
    {
      title: "业绩金额",
      dataIndex: "amount",
      key: "amount",
      width: 120,
      render: (v: number) => <span style={{ fontFamily: "JetBrains Mono, monospace" }}>¥{v.toLocaleString()}</span>,
    },
    {
      title: "提成比例",
      dataIndex: "rate",
      key: "rate",
      width: 100,
      render: (v: number) => <span style={{ fontFamily: "JetBrains Mono, monospace" }}>{(v * 100).toFixed(1)}%</span>,
    },
    {
      title: "提成金额",
      dataIndex: "commission",
      key: "commission",
      width: 120,
      render: (v: number) => <span style={{ fontFamily: "JetBrains Mono, monospace", color: "#C9963B", fontWeight: 600 }}>¥{v.toLocaleString()}</span>,
    },
  ]

  const statValues: Record<string, number> = {
    revenue: stats.totalRevenue,
    commission: stats.totalCommission,
    orders: stats.orderCount,
    consultants: stats.consultantCount,
  }

  return (
    <div className="space-y-5" style={{ background: "#F5F6FA", minHeight: "100vh", padding: 24 }}>
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-[#1B2A4A]">提成试算</h2>
          <p className="text-sm text-gray-400 mt-1">生成咨询师个人提成试算单</p>
        </div>
        <div className="flex gap-3">
          <Button
            type="primary"
            icon={<Calculator size={14} />}
            loading={loading}
            onClick={handleGenerate}
            style={{ background: "#1B2A4A", borderColor: "#1B2A4A" }}
          >
            生成试算单
          </Button>
          <Button
            icon={<CheckCircle size={14} />}
            onClick={handleConfirm}
            disabled={commissions.length === 0}
            style={{ borderColor: "#C9963B", color: "#C9963B" }}
          >
            确认无误
          </Button>
        </div>
      </div>

      <Row gutter={16}>
        {STAT_CARDS.map((card) => (
          <Col span={6} key={card.key}>
            <Card className="shadow-sm border-0" bodyStyle={{ padding: "20px 24px" }}>
              <div className="flex items-center gap-3">
                <div
                  className="flex items-center justify-center rounded-lg"
                  style={{ width: 44, height: 44, background: "#F0F1F5" }}
                >
                  {card.icon}
                </div>
                <div>
                  <Statistic
                    value={statValues[card.key]}
                    prefix={card.key === "revenue" || card.key === "commission" ? "¥" : ""}
                    valueStyle={{ fontFamily: "JetBrains Mono, monospace", fontSize: 22, color: card.color, fontWeight: 700 }}
                  />
                  <div className="text-xs text-gray-400 mt-0.5">{card.label}</div>
                </div>
              </div>
            </Card>
          </Col>
        ))}
      </Row>

      <div className="flex gap-5">
        <Card className="shadow-sm border-0" style={{ width: 280, flexShrink: 0 }} bodyStyle={{ padding: 0 }}>
          <div className="px-4 py-3 border-b font-semibold text-[#1B2A4A] text-sm">咨询师列表</div>
          <div style={{ maxHeight: 520, overflowY: "auto" }}>
            {consultants.length === 0 && (
              <div className="text-center text-gray-300 py-10 text-sm">暂无数据</div>
            )}
            {consultants.map((c) => (
              <div
                key={c.name}
                className="flex items-center gap-3 px-4 py-3 cursor-pointer transition-colors hover:bg-gray-50"
                style={{
                  borderLeft: selectedConsultant === c.name ? "3px solid #C9963B" : "3px solid transparent",
                  background: selectedConsultant === c.name ? "#FFFBF0" : undefined,
                }}
                onClick={() => setSelectedConsultant(c.name)}
              >
                <div
                  className="flex items-center justify-center rounded-full text-white text-sm font-semibold"
                  style={{
                    width: 36,
                    height: 36,
                    background: selectedConsultant === c.name ? "#C9963B" : "#1B2A4A",
                  }}
                >
                  {c.name.charAt(0)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-[#1B2A4A] truncate">{c.name}</div>
                  <div className="text-xs text-gray-400" style={{ fontFamily: "JetBrains Mono, monospace" }}>
                    ¥{c.total.toLocaleString()}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card className="shadow-sm border-0 flex-1" bodyStyle={{ padding: 0 }}>
          <div className="px-4 py-3 border-b font-semibold text-[#1B2A4A] text-sm">
            {selectedConsultant ? `${selectedConsultant} - 提成明细` : "请选择咨询师"}
          </div>
          {selectedConsultant ? (
            <Table
              dataSource={groupedData}
              columns={columns}
              rowKey="key"
              size="small"
              pagination={false}
              expandable={{
                defaultExpandAllRows: true,
                rowExpandable: (record) => "children" in record && (record as GroupRow).children.length > 0,
              }}
              summary={() => (
                <Table.Summary fixed>
                  <Table.Summary.Row>
                    <Table.Summary.Cell index={0} colSpan={4}>
                      <span className="font-semibold text-[#1B2A4A]">合计</span>
                    </Table.Summary.Cell>
                    <Table.Summary.Cell index={4}>
                      <span style={{ fontFamily: "JetBrains Mono, monospace", color: "#C9963B", fontWeight: 700 }}>
                        ¥{selectedTotal.toLocaleString()}
                      </span>
                    </Table.Summary.Cell>
                  </Table.Summary.Row>
                </Table.Summary>
              )}
            />
          ) : (
            <div className="flex items-center justify-center text-gray-300" style={{ height: 300 }}>
              点击左侧咨询师查看提成明细
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}
