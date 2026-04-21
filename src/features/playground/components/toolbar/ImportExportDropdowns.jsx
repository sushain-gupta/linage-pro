import { motion, AnimatePresence } from 'framer-motion'
import {
  Upload,
  Download,
  FileJson,
  FileSpreadsheet,
  Image,
  Wind,
  Database,
  FolderArchive,
} from 'lucide-react'

export function ImportDropdown({ open, onToggle, onImport, onClose, ToolbarButton }) {
  return (
    <div className="relative">
      <ToolbarButton
        icon={Upload}
        label="Import"
        onClick={onToggle}
      />
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 5 }}
            transition={{ duration: 0.15 }}
            className="absolute top-full mt-2 left-0
              min-w-[130px] py-1 rounded-xl
              dark:bg-slate-800 bg-white
              border dark:border-slate-700 border-slate-300/70
              shadow-xl shadow-slate-300/30 dark:shadow-xl dark:shadow-black/30 backdrop-blur-xl"
          >
            {[
              { icon: FileJson, label: 'JSON', action: () => { onImport('json'); onClose() } },
              { icon: FileSpreadsheet, label: 'CSV', action: () => { onImport('csv'); onClose() } },
            ].map((item) => (
              <button
                key={item.label}
                onClick={item.action}
                className="w-full flex items-center gap-2 px-3 py-1.5 text-xs
                  dark:text-slate-300 text-slate-600
                  hover:dark:bg-slate-700/50 hover:bg-slate-100
                  transition-colors cursor-pointer"
              >
                <item.icon size={14} />
                {item.label}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export function ExportDropdown({ open, onToggle, onClose, onExportJson, onExportCsv, onExportImage, onExportAirflow, onExportSql, onExportWorkspaceZip, boardType, ToolbarButton }) {
  const items = [
    { icon: FileJson, label: 'JSON', action: onExportJson },
    { icon: FileSpreadsheet, label: 'CSV', action: onExportCsv },
    { icon: Image, label: 'Image', action: onExportImage },
    { icon: Wind, label: 'Airflow DAG', action: onExportAirflow, types: ['airflow'] },
    { icon: Database, label: 'SQL (CREATE)', action: () => onExportSql('create'), types: ['sql'] },
    { icon: Database, label: 'SQL (SELECT)', action: () => onExportSql('select'), types: ['sql'] },
    ...(onExportWorkspaceZip ? [{ icon: FolderArchive, label: 'Workspace (.zip)', action: onExportWorkspaceZip }] : []),
  ].filter((item) => !item.types || item.types.includes(boardType))

  return (
    <div className="relative">
      <ToolbarButton
        icon={Download}
        label="Export"
        onClick={onToggle}
      />
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 5 }}
            transition={{ duration: 0.15 }}
            className="absolute top-full mt-2 left-0
              min-w-[130px] py-1 rounded-xl
              dark:bg-slate-800 bg-white
              border dark:border-slate-700 border-slate-300/70
              shadow-xl shadow-slate-300/30 dark:shadow-xl dark:shadow-black/30 backdrop-blur-xl"
          >
            {items.map((item) => (
              <button
                key={item.label}
                onClick={() => { item.action(); onClose() }}
                className="w-full flex items-center gap-2 px-3 py-1.5 text-xs
                  dark:text-slate-300 text-slate-600
                  hover:dark:bg-slate-700/50 hover:bg-slate-100
                  transition-colors cursor-pointer"
              >
                <item.icon size={14} />
                {item.label}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
