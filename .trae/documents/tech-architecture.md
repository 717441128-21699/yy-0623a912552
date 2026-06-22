## 1. 架构设计

```mermaid
flowchart TB
    subgraph "前端层 (React + Vite)"
        "A[文件导入窗口]"
        "B[规则匹配窗口]"
        "C[差异检查窗口]"
        "D[人工修正窗口]"
        "E[提成试算窗口]"
        "F[归档打印窗口]"
    end
    subgraph "数据层 (IndexedDB + localStorage)"
        "G[订单数据存储]"
        "H[排班数据存储]"
        "I[跟进数据存储]"
        "J[规则配置存储]"
        "K[修正记录存储]"
        "L[归档批次存储]"
    end
    subgraph "业务逻辑层 (纯前端计算)"
        "M[规则匹配引擎]"
        "N[差异检查引擎]"
        "O[提成试算引擎]"
    end
    "A" --> "G"
    "A" --> "H"
    "A" --> "I"
    "B" --> "M"
    "M" --> "J"
    "C" --> "N"
    "D" --> "K"
    "E" --> "O"
    "F" --> "L"
```

## 2. 技术说明

- **前端框架**：React@18 + TypeScript + Vite
- **UI 组件库**：Ant Design@5（专业企业级组件，表格/表单/步骤条等场景适配度高）
- **样式方案**：Tailwind CSS@3 + CSS Variables 主题定制
- **状态管理**：Zustand（轻量级，适合中小型应用）
- **数据持久化**：Dexie.js（IndexedDB 封装，支持离线大数据量存储）
- **文件解析**：SheetJS (xlsx) 解析 Excel/CSV
- **打印方案**：react-to-print + CSS @media print
- **日期处理**：dayjs
- **图标**：Lucide React（线性图标风格统一）
- **无后端服务**：所有计算和存储均在浏览器本地完成，满足离线使用需求

## 3. 路由定义

| 路由 | 用途 |
|------|------|
| / | 重定向到 /import |
| /import | 文件导入窗口 |
| /match | 规则匹配窗口 |
| /check | 差异检查窗口 |
| /correct | 人工修正窗口 |
| /calculate | 提成试算窗口 |
| /archive | 归档打印窗口 |

## 4. API 定义

无后端 API，所有数据交互通过 IndexedDB 和 Zustand Store 完成。

### 4.1 核心 TypeScript 类型定义

```typescript
interface OrderRecord {
  id: string
  orderNo: string
  customerName: string
  customerPhone: string
  itemName: string
  amount: number
  orderDate: string
  orderType: "normal" | "refund" | "supplement"
  relatedOrderNo?: string
  status: "matched" | "pending" | "unmatched"
  assignedTo?: string[]
  splitRatio?: number[]
}

interface ScheduleRecord {
  id: string
  consultantName: string
  date: string
  shift: "morning" | "afternoon" | "evening" | "full"
}

interface FollowUpRecord {
  id: string
  customerName: string
  customerPhone: string
  consultantName: string
  followUpDate: string
  followUpType: "first_visit" | "return_visit" | "referral"
  referredBy?: string
}

interface MatchRule {
  firstVisitProtectionDays: number
  repurchaseAttributionDays: number
  referralRewardRate: number
}

interface AnomalyItem {
  id: string
  type: "multi_claim" | "refund_counted" | "supplement_unmerged"
  severity: "critical" | "warning" | "info"
  orderIds: string[]
  description: string
  resolved: boolean
}

interface CorrectionRecord {
  id: string
  orderNo: string
  field: string
  oldValue: string
  newValue: string
  reason: string
  operator: string
  timestamp: string
}

interface CommissionItem {
  consultantName: string
  itemName: string
  amount: number
  rate: number
  commission: number
}

interface ArchiveBatch {
  id: string
  month: string
  createdAt: string
  locked: boolean
  consultantSummaries: ConsultantSummary[]
  correctionCount: number
  totalCommission: number
}

interface ConsultantSummary {
  name: string
  totalRevenue: number
  totalCommission: number
  orderCount: number
}
```

## 5. 服务器架构图

无后端服务器，纯前端应用。

## 6. 数据模型

### 6.1 数据模型定义

```mermaid
erDiagram
    "OrderRecord" {
        string id PK
        string orderNo
        string customerName
        string customerPhone
        string itemName
        number amount
        string orderDate
        string orderType
        string status
    }
    "ScheduleRecord" {
        string id PK
        string consultantName
        string date
        string shift
    }
    "FollowUpRecord" {
        string id PK
        string customerName
        string customerPhone
        string consultantName
        string followUpDate
        string followUpType
        string referredBy
    }
    "MatchRule" {
        number firstVisitProtectionDays
        number repurchaseAttributionDays
        number referralRewardRate
    }
    "AnomalyItem" {
        string id PK
        string type
        string severity
        string description
        boolean resolved
    }
    "CorrectionRecord" {
        string id PK
        string orderNo
        string field
        string oldValue
        string newValue
        string reason
        string operator
        string timestamp
    }
    "CommissionItem" {
        string consultantName
        string itemName
        number amount
        number rate
        number commission
    }
    "ArchiveBatch" {
        string id PK
        string month
        string createdAt
        boolean locked
    }
    "OrderRecord" ||--o{ "AnomalyItem" : "triggers"
    "OrderRecord" ||--o{ "CorrectionRecord" : "has"
    "OrderRecord" ||--o{ "CommissionItem" : "generates"
    "ArchiveBatch" ||--o{ "CommissionItem" : "contains"
```

### 6.2 数据存储方案

使用 Dexie.js 封装 IndexedDB，定义以下数据表：

- `orders`：收银订单记录，索引 [orderNo, customerPhone, status, orderDate]
- `schedules`：排班记录，索引 [consultantName, date]
- `followups`：跟进记录，索引 [customerPhone, consultantName, followUpDate]
- `rules`：匹配规则配置，单条记录
- `anomalies`：异常项，索引 [type, severity, resolved]
- `corrections`：修正记录，索引 [orderNo, timestamp]
- `commissions`：提成明细，索引 [consultantName]
- `archives`：归档批次，索引 [month, locked]
