import { useState } from "react"
import { Card, InputNumber, Button, Table, Tag, Tabs, message, Row, Col, Statistic } from "antd"
import { GitMerge, CheckCircle, Clock, XCircle, Save } from "lucide-react"
import { useAppStore } from "@/store"
import { runMatch } from "@/utils/engine"
import { db } from "@/db"

const STATUS_MAP: Record<string, { label: string; color: string }> = {
  matched: { label: "已匹配", color: "green" },
  pending: { label: "待确认", color: "orange" },
  unmatched: { label: "无法匹配", color: "red" },
}

export default function RuleMatch() {
  const orders = useAppStore((s) => s.orders)
  const schedules = useAppStore((s) => s.schedules)
  const followups = useAppStore((s) => s.followups)
  const rules = useAppStore((s) => s.rules)
  const setOrders = useAppStore((s) => s.setOrders)
  const setRules = useAppStore((s) => s.setRules)
  const setAnomalies = useAppStore((s) => s.setAnomalies)

  const [localRules, setLocalRules] = useState({ ...rules })
  const [activeTab, setActiveTab] = useState("all")
  const [loading, setLoading] = useState(false)

  const matchedCount = orders.filter((o) => o.status === "matched").length
  const pendingCount = orders.filter((o) => o.status === "pending").length
  const unmatchedCount = orders.filter((o) => o.status === "unmatched").length

  const filteredOrders = activeTab === "all" ? orders : orders.filter((o) => o.status === activeTab)

  const handleSaveRules = () => {
    setRules(localRules)
    localStorage.setItem("matchRules", JSON.stringify(localRules))
    message.success("规则已保存")
  }

  const handleMatch = async () => {
    setLoading(true)
    const result = runMatch(orders, schedules, followups, localRules)
    setOrders(result.orders)
    setAnomalies(result.anomalies)
    setRules(localRules)
    localStorage.setItem("matchRules", JSON.stringify(localRules))

    await db.orders.clear()
    await db.orders.bulkAdd(result.orders)
    await db.anomalies.clear()
    await db.anomalies.bulkAdd(result.anomalies)

    setLoading(false)
    message.success(`匹配完成：${result.orders.filter((o) => o.status === "matched").length} 条已匹配，${result.anomalies.length} 条异常`)
  }

  const columns = [
    { title: "订单编号", dataIndex: "orderNo", key: "orderNo", width: 140 },
    { title: "客户", dataIndex: "customerName", key: "customerName", width: 100 },
    { title: "品项", dataIndex: "itemName", key: "itemName", width: 120 },
    {
      title: "金额",
      dataIndex: "amount",
      key: "amount",
      width: 100,
      render: (v: number) => `¥${v.toLocaleString()}`,
    },
    {
      title: "匹配状态",
      dataIndex: "status",
      key: "status",
      width: 100,
      render: (status: string) => {
        const cfg = STATUS_MAP[status]
        return cfg ? <Tag color={cfg.color}>{cfg.label}</Tag> : status
      },
    },
    {
      title: "归属人",
      dataIndex: "assignedTo",
      key: "assignedTo",
      width: 140,
      render: (v?: string[]) => v?.join("、") || "-",
    },
    {
      title: "拆分比例",
      dataIndex: "splitRatio",
      key: "splitRatio",
      width: 120,
      render: (v?: number[]) => v?.map((r) => `${(r * 100).toFixed(0)}%`).join(" / ") || "-",
    },
  ]

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#1B2A4A]">规则匹配</h2>
        <p className="text-sm text-gray-400 mt-1">配置业绩归属规则并执行自动匹配</p>
      </div>

      <Card
        title={<span className="text-[#1B2A4A] font-semibold">规则配置</span>}
        className="shadow-sm border-0"
        styles={{ header: { borderBottom: "1px solid #f0f0f0" } }}
      >
        <Row gutter={24} align="middle">
          <Col>
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-600 whitespace-nowrap">首诊保护期</span>
              <InputNumber
                min={1}
                value={localRules.firstVisitProtectionDays}
                onChange={(v) => setLocalRules({ ...localRules, firstVisitProtectionDays: v ?? 30 })}
                addonAfter="天"
                className="w-36"
              />
            </div>
          </Col>
          <Col>
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-600 whitespace-nowrap">复购归属期</span>
              <InputNumber
                min={1}
                value={localRules.repurchaseAttributionDays}
                onChange={(v) => setLocalRules({ ...localRules, repurchaseAttributionDays: v ?? 90 })}
                addonAfter="天"
                className="w-36"
              />
            </div>
          </Col>
          <Col>
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-600 whitespace-nowrap">老带新奖励比例</span>
              <InputNumber
                min={0}
                max={100}
                value={Math.round(localRules.referralRewardRate * 100)}
                onChange={(v) => setLocalRules({ ...localRules, referralRewardRate: (v ?? 10) / 100 })}
                addonAfter="%"
                className="w-36"
              />
            </div>
          </Col>
          <Col>
            <Button
              type="default"
              icon={<Save size={14} />}
              onClick={handleSaveRules}
              className="border-[#C9963B] text-[#C9963B] hover:bg-[#C9963B]/10"
            >
              保存规则
            </Button>
          </Col>
        </Row>
      </Card>

      <Row gutter={16}>
        <Col span={8}>
          <Card className="shadow-sm border-0" styles={{ body: { padding: "20px 24px" } }}>
            <Statistic
              title={<span className="text-gray-500">已匹配</span>}
              value={matchedCount}
              prefix={<CheckCircle size={18} className="text-green-500" />}
              valueStyle={{ color: "#52c41a", fontSize: 28 }}
            />
          </Card>
        </Col>
        <Col span={8}>
          <Card className="shadow-sm border-0" styles={{ body: { padding: "20px 24px" } }}>
            <Statistic
              title={<span className="text-gray-500">待确认</span>}
              value={pendingCount}
              prefix={<Clock size={18} className="text-orange-500" />}
              valueStyle={{ color: "#fa8c16", fontSize: 28 }}
            />
          </Card>
        </Col>
        <Col span={8}>
          <Card className="shadow-sm border-0" styles={{ body: { padding: "20px 24px" } }}>
            <Statistic
              title={<span className="text-gray-500">无法匹配</span>}
              value={unmatchedCount}
              prefix={<XCircle size={18} className="text-red-500" />}
              valueStyle={{ color: "#f5222d", fontSize: 28 }}
            />
          </Card>
        </Col>
      </Row>

      <Card className="shadow-sm border-0" styles={{ body: { padding: 0 } }}>
        <div className="flex items-center justify-between px-5 pt-4 pb-2">
          <Tabs
            activeKey={activeTab}
            onChange={setActiveTab}
            items={[
              { key: "all", label: "全部" },
              { key: "matched", label: "已匹配" },
              { key: "pending", label: "待确认" },
              { key: "unmatched", label: "无法匹配" },
            ]}
          />
          <Button
            type="primary"
            icon={<GitMerge size={14} />}
            loading={loading}
            onClick={handleMatch}
            style={{ background: "#1B2A4A", borderColor: "#1B2A4A" }}
          >
            执行匹配
          </Button>
        </div>
        <Table
          columns={columns}
          dataSource={filteredOrders}
          rowKey="id"
          size="middle"
          pagination={{ pageSize: 10, showSizeChanger: false }}
          className="px-2"
        />
      </Card>
    </div>
  )
}
