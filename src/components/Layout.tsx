import { Layout } from "antd"
import { Outlet } from "react-router-dom"
import StepNav from "@/components/StepNav"

const { Content } = Layout

export default function AppLayout() {
  return (
    <div className="flex h-screen bg-[#F5F6FA] overflow-hidden">
      <StepNav />
      <main className="flex-1 overflow-auto">
        <div className="p-6 max-w-[1400px] mx-auto">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
