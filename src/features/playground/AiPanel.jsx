import { useState, useRef, useCallback, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  X,
  Sparkles,
  MessageSquare,
  Zap,
  BookOpen,
  GripVertical,
} from 'lucide-react'
import SummaryTab from './components/ai/SummaryTab'
import ChatTab from './components/ai/ChatTab'
import OptimizeTab from './components/ai/OptimizeTab'
import DocsTab from './components/ai/DocsTab'

// Re-export for PlaygroundCanvas which imports { NodeExplainPopover } from './AiPanel'
export { default as NodeExplainPopover } from './components/ai/NodeExplainPopover'

const TABS = [
  { id: 'summary', label: 'Summary', icon: Sparkles, color: 'brand' },
  { id: 'chat', label: 'Chat', icon: MessageSquare, color: 'brand' },
  { id: 'optimize', label: 'Optimize', icon: Zap, color: 'amber' },
  { id: 'docs', label: 'Docs', icon: BookOpen, color: 'emerald' },
]

export default function AiPanel({ open, onClose, sql, lineage, onImportSql, boardId, fixRequest, onFixRequestConsumed, panelWidth, setPanelWidth, boardType = 'task' }) {
  const [activeTab, setActiveTab] = useState('summary')
  const isDragging = useRef(false)

  // Auto-switch to Chat tab when a fix request comes in
  useEffect(() => {
    if (fixRequest && open) {
      setActiveTab('chat')
    }
  }, [fixRequest, open])

  const handleDragStart = useCallback((e) => {
    e.preventDefault()
    isDragging.current = true
    const onMouseMove = (e) => {
      if (!isDragging.current) return
      const newWidth = Math.min(700, Math.max(320, window.innerWidth - e.clientX))
      setPanelWidth(newWidth)
    }
    const onMouseUp = () => {
      isDragging.current = false
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onMouseUp)
  }, [])

  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Backdrop for mobile / click-outside */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-[39] dark:bg-black/20 bg-black/5 backdrop-blur-[2px] lg:hidden"
          />
          <motion.div
            initial={{ x: '100%', opacity: 0.5 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '100%', opacity: 0 }}
            transition={{ type: 'spring', damping: 28, stiffness: 300 }}
            style={{ width: panelWidth }}
            className="fixed top-14 right-0 bottom-0 min-w-[320px] max-w-[700px] z-40 flex flex-col
              glass-poly
              border-l dark:border-slate-700/50 border-slate-300/70
              backdrop-blur-xl shadow-2xl shadow-slate-300/40 dark:shadow-2xl dark:shadow-black/30"
          >
            {/* Resize drag handle */}
            <div
              onMouseDown={handleDragStart}
              className="absolute left-0 top-0 bottom-0 w-1.5 cursor-col-resize z-50
                group hover:bg-brand-500/20 active:bg-brand-500/30 transition-colors"
            >
              <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1.5 h-8 flex items-center justify-center
                opacity-0 group-hover:opacity-100 transition-opacity">
                <GripVertical size={10} className="dark:text-slate-500 text-slate-500" />
              </div>
            </div>
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3
              border-b dark:border-slate-700/40 border-slate-200/80">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-xl bg-linear-to-br from-brand-500 to-violet-600
                  flex items-center justify-center shadow-md shadow-brand-500/20">
                  <Sparkles size={13} className="text-white" />
                </div>
                <div>
                  <span className="text-sm font-semibold dark:text-slate-200 text-slate-800 block leading-tight">AI Assistant</span>
                  <span className="text-[10px] dark:text-slate-500 text-slate-500 leading-none">
                    Powered by Ollama
                  </span>
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg dark:text-slate-500 text-slate-500
                  hover:dark:bg-slate-700 hover:bg-slate-100
                  hover:dark:text-slate-300 hover:text-slate-600
                  transition-colors"
              >
                <X size={14} />
              </button>
            </div>

            {/* Tabs */}
            <div className="relative flex items-center gap-0.5 px-3 py-2
              border-b dark:border-slate-700/40 border-slate-200/80
              overflow-x-auto no-scrollbar">
              {TABS.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  onClick={() => setActiveTab(id)}
                  className={`relative flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg
                    text-[11px] font-medium whitespace-nowrap transition-all duration-150
                    ${activeTab === id
                      ? 'dark:bg-slate-700/70 bg-slate-100 dark:text-slate-100 text-slate-800 shadow-sm'
                      : 'dark:text-slate-500 text-slate-500 hover:dark:text-slate-300 hover:text-slate-600 hover:dark:bg-slate-800/50 hover:bg-slate-50'
                    }`}
                >
                  <Icon size={12} />
                  {label}
                  {activeTab === id && (
                    <motion.div
                      layoutId="ai-tab-indicator"
                      className="absolute -bottom-2.5 left-2 right-2 h-[2px] rounded-full
                        bg-linear-to-r from-brand-500 to-violet-500"
                      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                    />
                  )}
                </button>
              ))}
            </div>

            {/* Tab content */}
            <div className="flex-1 flex flex-col min-h-0">
              {activeTab === 'summary' && <SummaryTab sql={sql} lineage={lineage} boardType={boardType} />}
              {activeTab === 'chat' && <ChatTab sql={sql} lineage={lineage} boardId={boardId} fixRequest={fixRequest} onFixRequestConsumed={onFixRequestConsumed} onImportSql={onImportSql} boardType={boardType} />}
              {activeTab === 'optimize' && <OptimizeTab sql={sql} lineage={lineage} boardType={boardType} />}
              {activeTab === 'docs' && <DocsTab sql={sql} lineage={lineage} boardType={boardType} />}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
