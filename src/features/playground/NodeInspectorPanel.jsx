import { useSelector, useDispatch } from 'react-redux'
import { useParams } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  selectNodes, selectSelectedNodeIds, selectPreviewMode,
  clearSelection,
} from '../../store/playgroundSlice'
import { selectBoardById } from '../../store/boardSlice'
import { isSqlNode, getSqlPanelTitle } from './utils/inspectorHelpers'
import { IconDatabase, IconGear } from '../../components/icons'
import { ClipboardList } from 'lucide-react'
import AirflowInspectorContent from './components/inspector/AirflowInspectorContent'
import SqlInspectorContent from './components/inspector/SqlInspectorContent'
import TaskInspectorContent from './components/inspector/TaskInspectorContent'

export default function NodeInspectorPanel({ visible = true }) {
  const dispatch = useDispatch()
  const { id: boardId } = useParams()
  const board = useSelector(selectBoardById(boardId))
  const boardType = board?.type || 'task'
  const selectedNodeIds = useSelector(selectSelectedNodeIds)
  const nodes = useSelector(selectNodes)
  const previewMode = useSelector(selectPreviewMode)

  // Show for single airflow, SQL, or task/generic node selection
  const nodeId = selectedNodeIds.length === 1 ? selectedNodeIds[0] : null
  const node = nodeId ? nodes.find((n) => n.id === nodeId) : null
  const isAirflow = node?.data?.nodeType === 'airflow'
  const isSql = isSqlNode(node?.data)
  const isTask = !!node && !isAirflow && !isSql && !node.data?.nodeType
  const open = !!node && (isAirflow || isSql || isTask) && !previewMode && visible

  // Header info
  let panelTitle, headerLabel, headerIcon, headerColor
  if (open) {
    if (isAirflow) {
      panelTitle = 'Task Properties'
      headerLabel = node.data.label || 'Task'
      headerIcon = <IconGear className="text-white" />
      headerColor = node.data.color || '#3b82f6'
    } else if (isSql) {
      panelTitle = getSqlPanelTitle(node.data)
      headerLabel = node.data.label || node.data.cteName || 'Node'
      headerIcon = <IconDatabase className="text-white" />
      headerColor = node.data.color || '#3b82f6'
    } else {
      const role = node.data.taskRole === 'person' ? 'Team Member' : 'Task'
      panelTitle = `${role} Details`
      headerLabel = node.data.label || 'Node'
      headerIcon = <ClipboardList size={14} className="text-white" />
      headerColor = node.data.color || '#64748b'
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          data-tour="node-inspector"
          initial={{ x: '100%', opacity: 0.5 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: '100%', opacity: 0 }}
          transition={{ type: 'spring', damping: 28, stiffness: 300 }}
          className="fixed top-14 right-0 bottom-0 w-[320px] z-40 flex flex-col
            dark:bg-slate-900/95 bg-white/95
            border-l dark:border-slate-700/50 border-slate-300/70
            backdrop-blur-xl shadow-2xl shadow-slate-300/40 dark:shadow-2xl dark:shadow-black/30"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3
            border-b dark:border-slate-700/40 border-slate-200/80">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-xl flex items-center justify-center shadow-md shrink-0"
                style={{ backgroundColor: headerColor }}>
                {headerIcon}
              </div>
              <div className="min-w-0">
                <span className="text-sm font-semibold dark:text-slate-200 text-slate-800 block leading-tight truncate">
                  {headerLabel}
                </span>
                <span className="text-[10px] dark:text-slate-500 text-slate-500 leading-none">
                  {panelTitle}
                </span>
              </div>
            </div>
            <button
              onClick={() => dispatch(clearSelection())}
              className="p-1.5 rounded-lg dark:text-slate-500 text-slate-500
                hover:dark:bg-slate-700 hover:bg-slate-100
                hover:dark:text-slate-300 hover:text-slate-600
                transition-colors shrink-0"
            >
              <svg className="w-3.5 h-3.5" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M1 1l12 12M13 1L1 13" />
              </svg>
            </button>
          </div>

          {/* Scrollable content */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
            {isAirflow && <AirflowInspectorContent id={nodeId} data={node.data} previewMode={previewMode} />}
            {isSql && <SqlInspectorContent id={nodeId} data={node.data} previewMode={previewMode} boardType={boardType} />}
            {isTask && <TaskInspectorContent id={nodeId} data={node.data} taskRole={node.data?.taskRole} />}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
