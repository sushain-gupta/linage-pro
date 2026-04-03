import { useState, useCallback, useEffect } from 'react'
import { useReactFlow } from 'reactflow'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Plus,
  Copy,
  Trash2,
  Palette,
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  Maximize,
  Upload,
  Download,
  FileJson,
  FileSpreadsheet,
  Image,
  Play,
  Eye,
  ArrowRight,
  ArrowLeft,
  GitFork,
  Minus,
  Activity,
  Spline,
} from 'lucide-react'
import usePlaygroundStore from '../../store/usePlaygroundStore'
import NodeColorPicker from './NodeColorPicker'

function ToolbarButton({ icon: Icon, label, onClick, active, disabled }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={label}
      className={`p-2 rounded-lg transition-all duration-150 relative group
        ${active
          ? 'dark:bg-brand-500/20 bg-brand-500/10 dark:text-brand-400 text-brand-600'
          : 'dark:text-slate-400 text-slate-500 hover:dark:text-slate-200 hover:text-slate-800 hover:dark:bg-slate-700/50 hover:bg-slate-200/50'
        }
        ${disabled ? 'opacity-30 cursor-not-allowed' : 'cursor-pointer'}`}
    >
      <Icon size={16} />
      <span className="absolute -top-8 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded text-[10px]
        dark:bg-slate-700 bg-slate-800 text-white whitespace-nowrap
        opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity">
        {label}
      </span>
    </button>
  )
}

function Divider() {
  return <div className="w-px h-6 dark:bg-slate-700 bg-slate-300 mx-1" />
}

export default function Toolbar({ onImport, onExportJson, onExportCsv, onExportImage }) {
  const [showColorPicker, setShowColorPicker] = useState(false)
  const [showImportMenu, setShowImportMenu] = useState(false)
  const [showExportMenu, setShowExportMenu] = useState(false)
  const reactFlowInstance = useReactFlow()

  const addNode = usePlaygroundStore((s) => s.addNode)
  const duplicateNode = usePlaygroundStore((s) => s.duplicateNode)
  const deleteSelected = usePlaygroundStore((s) => s.deleteSelected)
  const selectedNodeId = usePlaygroundStore((s) => s.selectedNodeId)
  const selectedEdgeId = usePlaygroundStore((s) => s.selectedEdgeId)
  const updateNodeColor = usePlaygroundStore((s) => s.updateNodeColor)
  const undo = usePlaygroundStore((s) => s.undo)
  const redo = usePlaygroundStore((s) => s.redo)
  const undoStack = usePlaygroundStore((s) => s.undoStack)
  const redoStack = usePlaygroundStore((s) => s.redoStack)
  const previewMode = usePlaygroundStore((s) => s.previewMode)
  const previewDirection = usePlaygroundStore((s) => s.previewDirection)
  const togglePreviewMode = usePlaygroundStore((s) => s.togglePreviewMode)
  const setPreviewDirection = usePlaygroundStore((s) => s.setPreviewDirection)
  const edgeDotted = usePlaygroundStore((s) => s.edgeDotted)
  const edgeAnimated = usePlaygroundStore((s) => s.edgeAnimated)
  const toggleEdgeDotted = usePlaygroundStore((s) => s.toggleEdgeDotted)
  const toggleEdgeAnimated = usePlaygroundStore((s) => s.toggleEdgeAnimated)
  const edgeType = usePlaygroundStore((s) => s.edgeType)
  const toggleEdgeType = usePlaygroundStore((s) => s.toggleEdgeType)

  const handleAddNode = useCallback(() => {
    const viewport = reactFlowInstance.getViewport()
    const center = reactFlowInstance.screenToFlowPosition({
      x: window.innerWidth / 2,
      y: window.innerHeight / 2,
    })
    addNode(center)
  }, [reactFlowInstance, addNode])

  const handleColorSelect = useCallback(
    (color) => {
      if (selectedNodeId) updateNodeColor(selectedNodeId, color)
    },
    [selectedNodeId, updateNodeColor]
  )

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Skip if typing in an input
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return

      const isMod = e.metaKey || e.ctrlKey

      if (e.key === 'a' && !isMod) {
        e.preventDefault()
        handleAddNode()
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (!isMod) {
          e.preventDefault()
          deleteSelected()
        }
      } else if (e.key === 'z' && isMod && !e.shiftKey) {
        e.preventDefault()
        undo()
      } else if ((e.key === 'z' && isMod && e.shiftKey) || (e.key === 'y' && isMod)) {
        e.preventDefault()
        redo()
      } else if (e.key === 'd' && isMod) {
        e.preventDefault()
        duplicateNode()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
    }, [handleAddNode, deleteSelected, undo, redo, duplicateNode])

  const hasSelection = selectedNodeId || selectedEdgeId

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: 0.2 }}
      className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40
        flex items-center gap-0.5 px-2 py-1.5 rounded-2xl
        dark:bg-slate-800/90 bg-white/90
        border dark:border-slate-700/60 border-slate-200/80
        backdrop-blur-xl shadow-xl"
    >
      <ToolbarButton icon={Plus} label="Add Node (A)" onClick={handleAddNode} disabled={previewMode} />
      <ToolbarButton icon={Copy} label="Duplicate (Cmd+D)" onClick={() => duplicateNode()} disabled={!selectedNodeId || previewMode} />
      <ToolbarButton icon={Trash2} label="Delete (Del)" onClick={deleteSelected} disabled={!hasSelection || previewMode} />

      <div className="relative">
        <ToolbarButton
          icon={Palette}
          label="Color"
          onClick={() => setShowColorPicker(!showColorPicker)}
          disabled={!selectedNodeId || previewMode}
        />
        <AnimatePresence>
          {showColorPicker && selectedNodeId && (
            <motion.div
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 5 }}
              transition={{ duration: 0.15 }}
            >
              <NodeColorPicker
                onSelect={handleColorSelect}
                onClose={() => setShowColorPicker(false)}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <Divider />

      <ToolbarButton icon={Undo2} label="Undo (Cmd+Z)" onClick={undo} disabled={undoStack.length === 0} />
      <ToolbarButton icon={Redo2} label="Redo (Cmd+Shift+Z)" onClick={redo} disabled={redoStack.length === 0} />

      <Divider />

      <ToolbarButton icon={ZoomIn} label="Zoom In" onClick={() => reactFlowInstance.zoomIn()} />
      <ToolbarButton icon={ZoomOut} label="Zoom Out" onClick={() => reactFlowInstance.zoomOut()} />
      <ToolbarButton icon={Maximize} label="Fit View" onClick={() => reactFlowInstance.fitView({ padding: 0.3 })} />

      <Divider />

      <ToolbarButton icon={Minus} label="Dotted Lines" onClick={toggleEdgeDotted} active={edgeDotted} />
      <ToolbarButton icon={Activity} label="Animated Flow" onClick={toggleEdgeAnimated} active={edgeAnimated} />
      <ToolbarButton icon={Spline} label="Angled Lines" onClick={toggleEdgeType} active={edgeType === 'smoothstep'} />

      <Divider />

      <ToolbarButton
        icon={previewMode ? Eye : Play}
        label={previewMode ? 'Exit Preview' : 'Preview Mode'}
        onClick={togglePreviewMode}
        active={previewMode}
      />

      {previewMode && (
        <div className="flex items-center gap-0.5 ml-0.5 px-1 py-0.5 rounded-lg
          dark:bg-slate-900/60 bg-slate-100/80">
          {[
            { value: 'downstream', icon: ArrowRight, tip: 'Downstream' },
            { value: 'upstream', icon: ArrowLeft, tip: 'Upstream' },
            { value: 'all', icon: GitFork, tip: 'All' },
          ].map(({ value, icon: Icon, tip }) => (
            <button
              key={value}
              title={tip}
              onClick={() => setPreviewDirection(value)}
              className={`p-1.5 rounded-md transition-all duration-150 cursor-pointer
                ${previewDirection === value
                  ? 'dark:bg-brand-500/20 bg-brand-500/10 dark:text-brand-400 text-brand-600'
                  : 'dark:text-slate-500 text-slate-400 hover:dark:text-slate-300 hover:text-slate-600'
                }`}
            >
              <Icon size={13} />
            </button>
          ))}
        </div>
      )}

      <Divider />

      {/* Import dropdown */}
      <div className="relative">
        <ToolbarButton
          icon={Upload}
          label="Import"
          onClick={() => { setShowImportMenu(!showImportMenu); setShowExportMenu(false) }}
        />
        <AnimatePresence>
          {showImportMenu && (
            <motion.div
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 5 }}
              transition={{ duration: 0.15 }}
              className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2
                min-w-[130px] py-1 rounded-xl
                dark:bg-slate-800 bg-white
                border dark:border-slate-700 border-slate-200
                shadow-xl backdrop-blur-xl"
            >
              {[
                { icon: FileJson, label: 'JSON', format: 'json' },
                { icon: FileSpreadsheet, label: 'CSV', format: 'csv' },
              ].map((item) => (
                <button
                  key={item.format}
                  onClick={() => { onImport(item.format); setShowImportMenu(false) }}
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

      {/* Export dropdown */}
      <div className="relative">
        <ToolbarButton
          icon={Download}
          label="Export"
          onClick={() => { setShowExportMenu(!showExportMenu); setShowImportMenu(false) }}
        />
        <AnimatePresence>
          {showExportMenu && (
            <motion.div
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 5 }}
              transition={{ duration: 0.15 }}
              className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2
                min-w-[130px] py-1 rounded-xl
                dark:bg-slate-800 bg-white
                border dark:border-slate-700 border-slate-200
                shadow-xl backdrop-blur-xl"
            >
              {[
                { icon: FileJson, label: 'JSON', action: onExportJson },
                { icon: FileSpreadsheet, label: 'CSV', action: onExportCsv },
                { icon: Image, label: 'Image', action: onExportImage },
              ].map((item) => (
                <button
                  key={item.label}
                  onClick={() => { item.action(); setShowExportMenu(false) }}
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
    </motion.div>
  )
}
