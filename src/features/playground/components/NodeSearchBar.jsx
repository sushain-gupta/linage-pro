import { useState, useCallback, useRef, useEffect, useMemo } from 'react'
import { createPortal } from 'react-dom'
import { motion } from 'framer-motion'
import { useReactFlow } from 'reactflow'
import { useSelector, useDispatch } from 'react-redux'
import { selectNodes, setSelectedNode } from '../../../store/playgroundSlice'
import Fuse from 'fuse.js'

const IconSearch = () => (
  <svg className="w-4 h-4 shrink-0 text-slate-400" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
    <circle cx="7" cy="7" r="4.5" />
    <path d="M10.5 10.5L14 14" />
  </svg>
)

export default function NodeSearchBar({ onClose }) {
  const [search, setSearch] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const inputRef = useRef(null)
  const listRef = useRef(null)
  const dispatch = useDispatch()
  const reactFlow = useReactFlow()
  const nodes = useSelector(selectNodes)

  useEffect(() => {
    if (inputRef.current) inputRef.current.focus()
  }, [])

  // Close on Escape
  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  const fuse = useMemo(() => new Fuse(nodes, {
    keys: ['data.label', 'data.operatorType'],
    threshold: 0.4,
    distance: 100,
    includeScore: true,
    minMatchCharLength: 2,
  }), [nodes])

  const { results: filtered, hasExact } = useMemo(() => {
    if (!search.trim()) return { results: nodes.slice(0, 20), hasExact: true }
    const hits = fuse.search(search.trim()).slice(0, 20)
    if (hits.length === 0) return { results: [], hasExact: false }
    // score 0 = perfect match; treat anything below 0.1 as "exact enough"
    const hasExact = hits.some((h) => h.score < 0.1)
    return { results: hits.map((h) => h.item), hasExact }
  }, [search, nodes, fuse])

  // Reset active index when results change
  useEffect(() => { setActiveIndex(0) }, [filtered])

  // Scroll active item into view
  useEffect(() => {
    if (!listRef.current) return
    const item = listRef.current.children[activeIndex]
    if (item) item.scrollIntoView({ block: 'nearest' })
  }, [activeIndex])

  const focusNode = useCallback((node) => {
    if (!node) return
    onClose()
    dispatch(setSelectedNode(node.id))
    // Center viewport on the node
    const x = node.position.x + (node.width || 200) / 2
    const y = node.position.y + (node.height || 100) / 2
    reactFlow.setCenter(x, y, { zoom: 1.2, duration: 400 })
  }, [dispatch, reactFlow, onClose])

  const handleKeyDown = useCallback((e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIndex((i) => Math.min(i + 1, filtered.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIndex((i) => Math.max(i - 1, 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (filtered[activeIndex]) focusNode(filtered[activeIndex])
    }
  }, [filtered, activeIndex, focusNode])

  const handleBackdrop = useCallback((e) => {
    if (e.target === e.currentTarget) onClose()
  }, [onClose])

  return createPortal(
    <motion.div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] bg-black/30 backdrop-blur-sm"
      onPointerDown={handleBackdrop}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
    >
      <motion.div
        className="w-full max-w-md rounded-2xl overflow-hidden
          bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700
          shadow-2xl"
        onPointerDown={(e) => e.stopPropagation()}
        initial={{ opacity: 0, scale: 0.95, y: -20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: -20 }}
        transition={{ type: 'spring', damping: 25, stiffness: 350 }}
      >
        {/* Search input */}
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-slate-200 dark:border-slate-700/80">
          <IconSearch />
          <input
            ref={inputRef}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search nodes..."
            className="flex-1 text-sm bg-transparent outline-none
              text-slate-800 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500"
          />
          <kbd className="px-1.5 py-0.5 rounded text-[10px] font-mono
            bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 border border-slate-200 dark:border-slate-700">
            Esc
          </kbd>
        </div>

        {/* Results list */}
        <div className="max-h-[40vh] overflow-y-auto py-1">
          {filtered.length === 0 && search.trim() && (
            <div className="px-4 py-6 text-center text-sm text-slate-400 dark:text-slate-500">
              No nodes found
            </div>
          )}
          {filtered.length > 0 && search.trim() && !hasExact && (
            <div className="px-4 py-1.5 text-[10px] font-medium uppercase tracking-wider
              text-slate-400 dark:text-slate-500">
              Similar results
            </div>
          )}
          <div ref={listRef}>
            {filtered.map((node, i) => (
            <motion.button
              key={node.id}
              onClick={() => focusNode(node)}
              onMouseEnter={() => setActiveIndex(i)}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.12, delay: Math.min(i * 0.025, 0.3) }}
              className={`w-full flex items-center gap-3 px-4 py-2 text-left cursor-pointer transition-colors
                ${i === activeIndex
                  ? 'bg-blue-50 dark:bg-blue-900/25'
                  : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
            >
              {/* Color dot */}
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: node.data?.color || '#64748b' }}
              />
              {/* Label + operator */}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">
                  {node.data?.label || node.id}
                </p>
                {node.data?.operatorType && (
                  <p className="text-[10px] font-mono text-slate-400 dark:text-slate-500 truncate">
                    {node.data.operatorType}
                  </p>
                )}
              </div>
              {/* Type badge */}
              {node.data?.nodeType && (
                <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded
                  bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 shrink-0">
                  {node.data.nodeType}
                </span>
              )}
            </motion.button>
          ))}
          </div>
        </div>

        {/* Footer hint */}
        <div className="px-4 py-2 border-t border-slate-100 dark:border-slate-800
          text-[10px] text-slate-400 dark:text-slate-500 flex items-center gap-3">
          <span><kbd className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[9px]">↑↓</kbd> navigate</span>
          <span><kbd className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[9px]">Enter</kbd> focus</span>
          <span><kbd className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[9px]">Esc</kbd> close</span>
        </div>
      </motion.div>
    </motion.div>,
    document.body,
  )
}
