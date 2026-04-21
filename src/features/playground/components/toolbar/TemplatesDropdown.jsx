import { useState, useCallback } from 'react'
import { useSelector, useDispatch } from 'react-redux'
import { motion, AnimatePresence } from 'framer-motion'
import { Layers, Bookmark, Save, X } from 'lucide-react'
import toast from 'react-hot-toast'
import {
  selectNodes,
  selectEdges,
  selectSelectedNodeIds,
  addTemplateNodes,
  saveCustomTemplate,
  deleteCustomTemplate,
  selectCustomTemplates,
} from '../../../../store/playgroundSlice'
import { selectFile } from '../../../../store/workspaceSlice'
import { sqlTemplates } from '../../../../config/sqlTemplates'

export default function TemplatesDropdown({
  open,
  onToggle,
  onClose,
  getPlacementPosition,
  previewMode,
  ToolbarButton,
}) {
  const dispatch = useDispatch()
  const nodes = useSelector(selectNodes)
  const edges = useSelector(selectEdges)
  const selectedNodeIds = useSelector(selectSelectedNodeIds)
  const customTemplates = useSelector(selectCustomTemplates)
  const hasNodeSelection = selectedNodeIds.length > 0

  const [showSaveDialog, setShowSaveDialog] = useState(false)
  const [saveName, setSaveName] = useState('')
  const [saveDesc, setSaveDesc] = useState('')

  const handleAddTemplate = useCallback((template) => {
    const pos = getPlacementPosition()
    const { nodes: tplNodes, edges: tplEdges } = template.build(pos.x, pos.y)
    dispatch(selectFile(null))
    dispatch(addTemplateNodes({ nodes: tplNodes, edges: tplEdges }))
    onClose()
  }, [dispatch, getPlacementPosition, onClose])

  const handleAddCustomTemplate = useCallback((tpl) => {
    const pos = getPlacementPosition()
    const ts = Date.now()
    const idMap = {}
    const tplNodes = tpl.nodes.map((n, i) => {
      const newId = `${tpl.id}_${ts}_${i}`
      idMap[n.id] = newId
      return { ...n, id: newId, position: { x: pos.x + n.position.x, y: pos.y + n.position.y } }
    })
    const tplEdges = tpl.edges.map((e) => ({
      ...e,
      id: `e-${idMap[e.source]}-${idMap[e.target]}`,
      source: idMap[e.source] ?? e.source,
      target: idMap[e.target] ?? e.target,
    }))
    dispatch(selectFile(null))
    dispatch(addTemplateNodes({ nodes: tplNodes, edges: tplEdges }))
    onClose()
  }, [dispatch, getPlacementPosition, onClose])

  const handleSaveAsTemplate = useCallback(() => {
    if (!saveName.trim()) return
    const selNodeSet = new Set(selectedNodeIds)
    const selNodes = nodes.filter((n) => selNodeSet.has(n.id))
    const selEdges = edges.filter((e) => selNodeSet.has(e.source) && selNodeSet.has(e.target))
    const originX = selNodes[0]?.position?.x ?? 0
    const originY = selNodes[0]?.position?.y ?? 0
    const tplNodes = selNodes.map((n) => ({
      ...n,
      position: { x: n.position.x - originX, y: n.position.y - originY },
    }))
    dispatch(saveCustomTemplate({
      id: `custom_${Date.now()}`,
      label: saveName.trim(),
      desc: saveDesc.trim() || 'Custom template',
      nodes: tplNodes,
      edges: selEdges,
    }))
    setSaveName('')
    setSaveDesc('')
    setShowSaveDialog(false)
    toast.success(`Template "${saveName.trim()}" saved`)
  }, [saveName, saveDesc, selectedNodeIds, nodes, edges, dispatch])

  return (
    <div data-tour="templates" className="relative">
      <ToolbarButton
        icon={Layers}
        label="Templates"
        onClick={onToggle}
        disabled={previewMode}
      />
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 5 }}
            transition={{ duration: 0.15 }}
            className="absolute top-full mt-2 left-0
              min-w-[220px] max-h-[400px] overflow-y-auto py-1 rounded-xl
              dark:bg-slate-800 bg-white
              border dark:border-slate-700 border-slate-300/70
              shadow-xl shadow-slate-300/30 dark:shadow-xl dark:shadow-black/30 backdrop-blur-xl"
          >
            {sqlTemplates.map((tpl) => (
              <button
                key={tpl.label}
                onClick={() => handleAddTemplate(tpl)}
                className="w-full flex flex-col items-start text-left px-3 py-1.5 text-xs
                  dark:text-slate-300 text-slate-600
                  hover:dark:bg-slate-700/50 hover:bg-slate-100
                  transition-colors cursor-pointer"
              >
                <span className="font-medium">{tpl.label}</span>
                <span className="text-[10px] dark:text-slate-500 text-slate-500">{tpl.desc}</span>
              </button>
            ))}

            {/* Custom templates */}
            {customTemplates.length > 0 && (
              <>
                <div className="mx-2 my-1 border-t dark:border-slate-700 border-slate-200" />
                <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider dark:text-slate-500 text-slate-400">
                  Saved
                </div>
                {customTemplates.map((tpl) => (
                  <div key={tpl.id} className="group flex items-center px-3 py-1.5 text-xs
                    dark:text-slate-300 text-slate-600
                    hover:dark:bg-slate-700/50 hover:bg-slate-100 transition-colors">
                    <button
                      onClick={() => handleAddCustomTemplate(tpl)}
                      className="flex-1 flex flex-col items-start cursor-pointer"
                    >
                      <span className="font-medium flex items-center gap-1">
                        <Bookmark size={10} className="dark:text-brand-400 text-brand-500" />
                        {tpl.label}
                      </span>
                      <span className="text-[10px] dark:text-slate-500 text-slate-500">{tpl.desc}</span>
                    </button>
                    <button
                      onClick={() => dispatch(deleteCustomTemplate(tpl.id))}
                      className="opacity-0 group-hover:opacity-100 p-0.5 rounded
                        dark:text-slate-500 text-slate-400
                        hover:dark:text-red-400 hover:text-red-500 transition-all cursor-pointer"
                      title="Delete template"
                    >
                      <X size={12} />
                    </button>
                  </div>
                ))}
              </>
            )}

            {/* Save selection as template */}
            <div className="mx-2 my-1 border-t dark:border-slate-700 border-slate-200" />
            {!showSaveDialog ? (
              <button
                onClick={() => { if (hasNodeSelection) setShowSaveDialog(true) }}
                disabled={!hasNodeSelection}
                className={`w-full flex items-center gap-2 px-3 py-1.5 text-xs transition-colors
                  ${hasNodeSelection
                    ? 'dark:text-brand-400 text-brand-600 hover:dark:bg-slate-700/50 hover:bg-slate-100 cursor-pointer'
                    : 'dark:text-slate-600 text-slate-400 cursor-not-allowed'
                  }`}
              >
                <Save size={12} />
                <span className="font-medium">Save Selection as Template</span>
              </button>
            ) : (
              <div className="px-3 py-2 flex flex-col gap-1.5">
                <input
                  type="text"
                  placeholder="Template name"
                  value={saveName}
                  onChange={(e) => setSaveName(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') handleSaveAsTemplate(); if (e.key === 'Escape') setShowSaveDialog(false) }}
                  autoFocus
                  className="w-full px-2 py-1 text-xs rounded-md border
                    dark:bg-slate-900 dark:border-slate-600 dark:text-slate-200
                    bg-slate-50 border-slate-300 text-slate-700
                    focus:outline-none focus:ring-1 focus:ring-brand-500"
                />
                <input
                  type="text"
                  placeholder="Description (optional)"
                  value={saveDesc}
                  onChange={(e) => setSaveDesc(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') handleSaveAsTemplate(); if (e.key === 'Escape') setShowSaveDialog(false) }}
                  className="w-full px-2 py-1 text-xs rounded-md border
                    dark:bg-slate-900 dark:border-slate-600 dark:text-slate-200
                    bg-slate-50 border-slate-300 text-slate-700
                    focus:outline-none focus:ring-1 focus:ring-brand-500"
                />
                <div className="flex gap-1.5 justify-end">
                  <button
                    onClick={() => { setShowSaveDialog(false); setSaveName(''); setSaveDesc('') }}
                    className="px-2 py-0.5 text-[10px] rounded dark:text-slate-400 text-slate-500
                      hover:dark:bg-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSaveAsTemplate}
                    disabled={!saveName.trim()}
                    className={`px-2 py-0.5 text-[10px] rounded font-medium transition-colors
                      ${saveName.trim()
                        ? 'dark:bg-brand-500/20 bg-brand-500/10 dark:text-brand-400 text-brand-600 hover:dark:bg-brand-500/30 hover:bg-brand-500/20 cursor-pointer'
                        : 'dark:text-slate-600 text-slate-400 cursor-not-allowed'
                      }`}
                  >
                    Save
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
