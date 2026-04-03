import { useState, useCallback, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Upload, X, FileText, Download } from 'lucide-react'
import { parseCsv } from '../../utils/csvParser'
import { autoLayout } from '../../utils/autoLayout'
import usePlaygroundStore from '../../store/usePlaygroundStore'

export default function ImportModal({ format, onClose }) {
  const [dragOver, setDragOver] = useState(false)
  const [error, setError] = useState(null)
  const fileInputRef = useRef(null)
  const replaceGraph = usePlaygroundStore((s) => s.replaceGraph)

  const isCsv = format === 'csv'
  const accept = isCsv ? '.csv' : '.json'
  const label = isCsv ? 'CSV' : 'JSON'

  const processFile = useCallback(
    (file) => {
      setError(null)
      const reader = new FileReader()
      reader.onload = (e) => {
        try {
          if (isCsv) {
            const { nodes, edges, hasPositions } = parseCsv(e.target.result)
            if (nodes.length === 0) {
              setError('No valid data found in CSV')
              return
            }
            const finalNodes = hasPositions ? nodes : autoLayout(nodes, edges)
            replaceGraph(finalNodes, edges)
          } else {
            const data = JSON.parse(e.target.result)
            if (!data.nodes || !data.edges) {
              setError('JSON must contain "nodes" and "edges" arrays')
              return
            }
            const nodes = data.nodes.map((n) => ({
              id: n.id,
              type: 'custom',
              position: n.position || { x: 0, y: 0 },
              data: { label: n.label, color: n.color || '#64748b' },
            }))
            const edges = data.edges.map((e) => ({
              id: e.id,
              source: e.source,
              target: e.target,
              type: 'default',
              style: { strokeWidth: 2 },
            }))
            if (nodes.length === 0) {
              setError('No valid nodes found in JSON')
              return
            }
            const hasPositions = nodes.some((n) => n.position.x !== 0 || n.position.y !== 0)
            const finalNodes = hasPositions ? nodes : autoLayout(nodes, edges)
            replaceGraph(finalNodes, edges)
          }
          onClose()
        } catch (err) {
          setError(err.message)
        }
      }
      reader.readAsText(file)
    },
    [isCsv, replaceGraph, onClose]
  )

  const handleDrop = useCallback(
    (e) => {
      e.preventDefault()
      setDragOver(false)
      const file = e.dataTransfer.files?.[0]
      if (file && file.name.endsWith(accept)) {
        processFile(file)
      } else {
        setError(`Please upload a ${accept} file`)
      }
    },
    [processFile, accept]
  )

  const handleFileChange = useCallback(
    (e) => {
      const file = e.target.files?.[0]
      if (file) processFile(file)
    },
    [processFile]
  )

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center
          bg-black/40 backdrop-blur-sm"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          transition={{ duration: 0.2 }}
          className="w-full max-w-md mx-4 rounded-2xl
            dark:bg-slate-800 bg-white
            border dark:border-slate-700 border-slate-200
            shadow-2xl overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b dark:border-slate-700 border-slate-200">
            <h3 className="text-sm font-semibold dark:text-slate-200 text-slate-800">
              Import {label}
            </h3>
            <button
              onClick={onClose}
              className="p-1 rounded-lg dark:text-slate-400 text-slate-500
                hover:dark:bg-slate-700 hover:bg-slate-100 transition-colors"
            >
              <X size={16} />
            </button>
          </div>

          {/* Drop zone */}
          <div className="p-5">
            <div
              onDragOver={(e) => {
                e.preventDefault()
                setDragOver(true)
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`flex flex-col items-center justify-center py-10 px-4 rounded-xl
                border-2 border-dashed cursor-pointer transition-all duration-200
                ${dragOver
                  ? 'dark:border-brand-400 border-brand-500 dark:bg-brand-500/5 bg-brand-50'
                  : 'dark:border-slate-700 border-slate-300 hover:dark:border-slate-600 hover:border-slate-400'
                }`}
            >
              <Upload
                size={28}
                className={`mb-3 ${
                  dragOver ? 'dark:text-brand-400 text-brand-500' : 'dark:text-slate-500 text-slate-400'
                }`}
              />
              <p className="text-sm font-medium dark:text-slate-300 text-slate-600 mb-1">
                Drop a {label} file here
              </p>
              <p className="text-xs dark:text-slate-500 text-slate-400">
                or click to browse
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept={accept}
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            {error && (
              <p className="mt-3 text-xs text-red-500 dark:text-red-400">{error}</p>
            )}

            {/* Format guide */}
            <div className="mt-4 p-3 rounded-xl dark:bg-slate-900/50 bg-slate-50 border dark:border-slate-700/50 border-slate-200">
              <div className="flex items-center gap-2 mb-2">
                <FileText size={14} className="dark:text-slate-400 text-slate-500" />
                <span className="text-xs font-medium dark:text-slate-300 text-slate-600">
                  Expected {label} format
                </span>
              </div>
              {isCsv ? (
                <pre className="text-[11px] dark:text-slate-400 text-slate-500 font-mono leading-relaxed">
{`source_node,target_node,node_color
raw_data,staging,#3b82f6
staging,transform,#2a9d8f
transform,warehouse,#8b5cf6

Position columns (optional):
source_x,source_y,target_x,target_y`}
                </pre>
              ) : (
                <pre className="text-[11px] dark:text-slate-400 text-slate-500 font-mono leading-relaxed">
{`{
  "nodes": [
    { "id": "1", "label": "raw",
      "color": "#3b82f6",
      "position": { "x": 0, "y": 0 } }
  ],
  "edges": [
    { "id": "e1", "source": "1",
      "target": "2" }
  ]
}`}
                </pre>
              )}
            </div>

            {isCsv && (
              <a
                href="/sample-lineage.csv"
                download
                className="mt-3 flex items-center gap-1.5 text-xs dark:text-brand-400 text-brand-600
                  hover:underline"
              >
                <Download size={12} />
                Download sample CSV
              </a>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  )
}
