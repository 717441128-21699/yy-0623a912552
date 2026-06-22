import { useState, useCallback } from "react"
import { Upload, Table, Button, Card, Tag, message, Alert } from "antd"
import { InboxOutlined } from "@ant-design/icons"
import { FileUp, FileSpreadsheet, Users, CheckCircle, XCircle } from "lucide-react"
import { useAppStore } from "@/store"
import { parseExcelFile, mapToOrders, mapToSchedules, mapToFollowups, validateOrders } from "@/utils/parser"
import { db } from "@/db"
import type { OrderRecord, ScheduleRecord, FollowUpRecord } from "@/types"

type UploadStatus = "pending" | "uploading" | "success" | "error"

interface FileState {
  status: UploadStatus
  fileName: string
  count: number
  data: OrderRecord[] | ScheduleRecord[] | FollowUpRecord[]
}

const INITIAL_FILE_STATE: FileState = { status: "pending", fileName: "", count: 0, data: [] }

const STATUS_ICON: Record<UploadStatus, React.ReactNode> = {
  pending: <FileUp size={40} color="#1B2A4A" />,
  uploading: <FileUp size={40} color="#C9963B" />,
  success: <CheckCircle size={40} color="#52c41a" />,
  error: <XCircle size={40} color="#ff4d4f" />,
}

const CARD_CONFIG = [
  { key: "orders" as const, title: "收银订单表", icon: <FileSpreadsheet size={20} />, accept: ".xlsx,.xls,.csv" },
  { key: "schedules" as const, title: "咨询师排班表", icon: <Users size={20} />, accept: ".xlsx,.xls,.csv" },
  { key: "followups" as const, title: "客户跟进表", icon: <FileUp size={20} />, accept: ".xlsx,.xls,.csv" },
]

const ORDER_COLUMNS = [
  { title: "订单编号", dataIndex: "orderNo", key: "orderNo" },
  { title: "客户姓名", dataIndex: "customerName", key: "customerName" },
  { title: "客户电话", dataIndex: "customerPhone", key: "customerPhone" },
  { title: "品项", dataIndex: "itemName", key: "itemName" },
  { title: "金额", dataIndex: "amount", key: "amount" },
  { title: "订单日期", dataIndex: "orderDate", key: "orderDate" },
  { title: "订单类型", dataIndex: "orderType", key: "orderType", render: (v: string) => ({ normal: "正常", refund: "退单", supplement: "补款" }[v] ?? v) },
]

export default function FileImport() {
  const [fileStates, setFileStates] = useState<Record<string, FileState>>({
    orders: { ...INITIAL_FILE_STATE },
    schedules: { ...INITIAL_FILE_STATE },
    followups: { ...INITIAL_FILE_STATE },
  })

  const { setOrders, setSchedules, setFollowups, resetAll, orders } = useAppStore()

  const validationResults = validateOrders(fileStates.orders.data as OrderRecord[])
  const errorRows = new Set(validationResults.errors.map((e) => e.row))

  const handleUpload = useCallback((key: string, mapper: (raw: any[]) => any[]) => async (file: File) => {
    setFileStates((prev) => ({ ...prev, [key]: { ...prev[key], status: "uploading", fileName: file.name } }))
    try {
      const raw = await parseExcelFile(file)
      const mapped = mapper(raw)
      setFileStates((prev) => ({ ...prev, [key]: { status: "success", fileName: file.name, count: mapped.length, data: mapped } }))
      message.success(`${file.name} 解析成功，共 ${mapped.length} 条`)
    } catch {
      setFileStates((prev) => ({ ...prev, [key]: { ...prev[key], status: "error" } }))
      message.error(`${file.name} 解析失败`)
    }
    return false
  }, [])

  const MAPPER_FN = {
    orders: mapToOrders,
    schedules: mapToSchedules,
    followups: mapToFollowups,
  }

  const handleSave = async () => {
    try {
      const orderData = fileStates.orders.data as OrderRecord[]
      const scheduleData = fileStates.schedules.data as ScheduleRecord[]
      const followupData = fileStates.followups.data as FollowUpRecord[]

      setOrders(orderData)
      setSchedules(scheduleData)
      setFollowups(followupData)

      await Promise.all([
        db.orders.bulkPut(orderData),
        db.schedules.bulkPut(scheduleData),
        db.followups.bulkPut(followupData),
      ])
      message.success("数据保存成功")
    } catch {
      message.error("数据保存失败")
    }
  }

  const handleReset = async () => {
    await resetAll()
    setFileStates({
      orders: { ...INITIAL_FILE_STATE },
      schedules: { ...INITIAL_FILE_STATE },
      followups: { ...INITIAL_FILE_STATE },
    })
    message.info("数据已重置")
  }

  const previewData = (fileStates.orders.data as OrderRecord[]).slice(0, 20)

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 24, fontWeight: 700, color: "#1B2A4A", margin: 0 }}>文件导入</h1>
        <p style={{ fontSize: 14, color: "#8c8c8c", marginTop: 4 }}>上传收银订单、排班和跟进数据</p>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16, marginBottom: 24 }}>
        {CARD_CONFIG.map((cfg) => {
          const state = fileStates[cfg.key]
          return (
            <Card
              key={cfg.key}
              title={<span style={{ display: "inline-flex", alignItems: "center", gap: 6, color: "#1B2A4A" }}>{cfg.icon}{cfg.title}</span>}
              extra={state.count > 0 && <Tag color="#C9963B">{state.count} 条</Tag>}
              style={{ borderColor: state.status === "success" ? "#52c41a" : state.status === "error" ? "#ff4d4f" : "#d9d9d9" }}
            >
              <div style={{ textAlign: "center", padding: "12px 0" }}>
                <div style={{ marginBottom: 12 }}>{STATUS_ICON[state.status]}</div>
                <Upload.Dragger
                  accept={cfg.accept}
                  showUploadList={false}
                  beforeUpload={handleUpload(cfg.key, MAPPER_FN[cfg.key])}
                  style={{ background: state.status === "success" ? "#f6ffed" : undefined }}
                >
                  <p style={{ color: "#8c8c8c", fontSize: 13 }}>
                    {state.status === "pending" && "点击或拖拽文件上传"}
                    {state.status === "uploading" && "正在解析..."}
                    {state.status === "success" && `${state.fileName}`}
                    {state.status === "error" && "解析失败，请重新上传"}
                  </p>
                </Upload.Dragger>
              </div>
            </Card>
          )
        })}
      </div>

      {validationResults.errors.length > 0 && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
          message={`数据校验发现 ${validationResults.errors.length} 个问题`}
          description={validationResults.errors.slice(0, 5).map((e, i) => (
            <div key={i}>第 {e.row} 行 - {e.field}：{e.message}</div>
          ))}
        />
      )}

      {previewData.length > 0 && (
        <Card title={<span style={{ color: "#1B2A4A" }}>订单数据预览</span>} style={{ marginBottom: 24 }}>
          <Table
            dataSource={previewData}
            columns={ORDER_COLUMNS}
            rowKey="id"
            size="small"
            pagination={false}
            rowClassName={(_, idx) => {
              const rowNum = idx + 1
              let cls = idx % 2 === 0 ? "row-even" : "row-odd"
              if (errorRows.has(rowNum)) cls += " row-error"
              return cls
            }}
          />
        </Card>
      )}

      <div style={{ display: "flex", justifyContent: "flex-end", gap: 12 }}>
        <Button onClick={handleReset}>重置</Button>
        <Button
          type="primary"
          onClick={handleSave}
          disabled={fileStates.orders.status !== "success" && fileStates.schedules.status !== "success" && fileStates.followups.status !== "success"}
          style={{ background: "#1B2A4A", borderColor: "#1B2A4A" }}
        >
          保存数据
        </Button>
      </div>

      <style>{`
        .row-even { background: #fafafa; }
        .row-odd { background: #ffffff; }
        .row-error { background: #fff2f0 !important; }
        .row-error td { color: #ff4d4f; }
      `}</style>
    </div>
  )
}
