import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { ConfigProvider } from "antd"
import zhCN from "antd/locale/zh_CN"
import App from "./App"
import "./index.css"

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ConfigProvider
      locale={zhCN}
      theme={{
        token: {
          colorPrimary: "#1B2A4A",
          colorWarning: "#F39C12",
          colorError: "#E74C3C",
          colorSuccess: "#27AE60",
          borderRadius: 6,
          fontFamily: '"Noto Sans SC", -apple-system, sans-serif',
        },
      }}
    >
      <App />
    </ConfigProvider>
  </StrictMode>
)
