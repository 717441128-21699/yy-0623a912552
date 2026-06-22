import { Steps } from "antd"
import { useNavigate, useLocation } from "react-router-dom"
import type { StepKey } from "@/types"
import {
  FileUp,
  GitMerge,
  AlertTriangle,
  PenTool,
  Calculator,
  Archive,
} from "lucide-react"

const STEPS: { key: StepKey; title: string; icon: React.ReactNode; path: string }[] = [
  { key: "import", title: "文件导入", icon: <FileUp size={18} />, path: "/import" },
  { key: "match", title: "规则匹配", icon: <GitMerge size={18} />, path: "/match" },
  { key: "check", title: "差异检查", icon: <AlertTriangle size={18} />, path: "/check" },
  { key: "correct", title: "人工修正", icon: <PenTool size={18} />, path: "/correct" },
  { key: "calculate", title: "提成试算", icon: <Calculator size={18} />, path: "/calculate" },
  { key: "archive", title: "归档打印", icon: <Archive size={18} />, path: "/archive" },
]

export default function StepNav() {
  const navigate = useNavigate()
  const location = useLocation()
  const currentPath = location.pathname
  const currentIndex = STEPS.findIndex((s) => s.path === currentPath)

  return (
    <div className="w-[220px] min-w-[220px] bg-[#1B2A4A] flex flex-col">
      <div className="px-5 py-6 border-b border-white/10">
        <h1 className="text-white font-bold text-lg tracking-wide">业绩拆单复核</h1>
        <p className="text-white/50 text-xs mt-1">医美机构提成审核工具</p>
      </div>
      <div className="flex-1 py-4 px-3">
        <Steps
          direction="vertical"
          current={currentIndex}
          size="small"
          items={STEPS.map((step) => ({
            title: (
              <span className="text-sm cursor-pointer hover:text-[#C9963B] transition-colors" onClick={() => navigate(step.path)}>
                {step.title}
              </span>
            ),
            icon: (
              <span
                className={`inline-flex items-center justify-center w-6 h-6 rounded-full cursor-pointer transition-colors ${
                  STEPS.findIndex((s) => s.path === currentPath) >= STEPS.indexOf(step)
                    ? "bg-[#C9963B] text-white"
                    : "bg-white/10 text-white/50"
                }`}
                onClick={() => navigate(step.path)}
              >
                {step.icon}
              </span>
            ),
          }))}
        />
      </div>
      <div className="px-5 py-4 border-t border-white/10">
        <p className="text-white/30 text-xs">v1.0 · 离线可用</p>
      </div>
    </div>
  )
}
