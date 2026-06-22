import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom"
import AppLayout from "@/components/Layout"
import FileImport from "@/pages/FileImport"
import RuleMatch from "@/pages/RuleMatch"
import DiffCheck from "@/pages/DiffCheck"
import ManualCorrect from "@/pages/ManualCorrect"
import CommissionCalc from "@/pages/CommissionCalc"
import ArchivePrint from "@/pages/ArchivePrint"

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<AppLayout />}>
          <Route index element={<Navigate to="/import" replace />} />
          <Route path="import" element={<FileImport />} />
          <Route path="match" element={<RuleMatch />} />
          <Route path="check" element={<DiffCheck />} />
          <Route path="correct" element={<ManualCorrect />} />
          <Route path="calculate" element={<CommissionCalc />} />
          <Route path="archive" element={<ArchivePrint />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
