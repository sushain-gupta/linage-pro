import { useState, useCallback, useRef, useEffect } from 'react'
import { useDispatch } from 'react-redux'
import { updateNodeData } from '../../../store/playgroundSlice'

export default function TagPills({ tags, activeTagTrace, onTagClick, nodeId, previewMode, upstreamTags, allUpstreamLabels, autoManagedTags }) {
  const [open, setOpen] = useState(false)
  const dropdownRef = useRef(null)
  const buttonRef = useRef(null)
  const dispatch = useDispatch()

  // Close on any pointer-down outside the dropdown (capture phase so stopPropagation can't block it)
  useEffect(() => {
    if (!open) return
    const handler = (e) => {
      if (
        dropdownRef.current && !dropdownRef.current.contains(e.target) &&
        buttonRef.current && !buttonRef.current.contains(e.target)
      ) {
        setOpen(false)
      }
    }
    document.addEventListener('pointerdown', handler, true)
    return () => document.removeEventListener('pointerdown', handler, true)
  }, [open])

  // Also close on Escape
  useEffect(() => {
    if (!open) return
    const handler = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [open])

  const handleRemoveTag = useCallback((e, tag) => {
    e.stopPropagation()
    dispatch(updateNodeData({ nodeId, data: { tags: (tags || []).filter((t) => t !== tag) } }))
  }, [tags, nodeId, dispatch])

  const handleToggleSuggestion = useCallback((e, suggestion) => {
    e.stopPropagation()
    const current = tags || []
    if (current.includes(suggestion)) {
      dispatch(updateNodeData({ nodeId, data: { tags: current.filter((t) => t !== suggestion) } }))
    } else {
      dispatch(updateNodeData({ nodeId, data: { tags: [...current, suggestion] } }))
    }
  }, [tags, nodeId, dispatch])

  // No upstream and no auto-managed tags = root node with no tags possible
  if (!allUpstreamLabels && !autoManagedTags) return null

  return (
    <div className="flex flex-wrap items-center gap-1">
      {(tags || []).map((tag) => {
        const isTraced = activeTagTrace?.tag === tag
        const isDimmedTag = activeTagTrace && !isTraced
        return (
          <span
            key={tag}
            onClick={(e) => { e.stopPropagation(); onTagClick?.(tag, nodeId) }}
            className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] leading-tight
              cursor-pointer hover:ring-1 hover:ring-sky-400
              ${isTraced
                ? 'bg-sky-100 dark:bg-sky-900/40 text-sky-700 dark:text-sky-300 ring-1 ring-sky-400 dark:ring-sky-500'
                : isDimmedTag
                  ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-600 opacity-50'
                  : 'bg-sky-50 dark:bg-sky-900/20 text-sky-700 dark:text-sky-300'
              }`}
          >
            {tag}
            {!previewMode && !autoManagedTags && (
              <button
                onClick={(e) => handleRemoveTag(e, tag)}
                className="ml-0.5 text-[9px] opacity-50 hover:opacity-100"
              >
                ×
              </button>
            )}
          </span>
        )
      })}
      {!previewMode && !autoManagedTags && (
        <div className="relative">
          <button
            ref={buttonRef}
            onClick={(e) => { e.stopPropagation(); setOpen((v) => !v) }}
            className="inline-flex items-center px-1 py-0.5 rounded-full text-[10px] leading-tight
              bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500
              cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-700 hover:text-slate-600 dark:hover:text-slate-300"
          >
            + tag
          </button>
          {open && (
            <div
              ref={dropdownRef}
              onClick={(e) => e.stopPropagation()}
              className="absolute z-50 left-0 mt-1 min-w-[140px] rounded-lg border border-slate-200 dark:border-slate-600
                bg-white dark:bg-slate-800 shadow-xl shadow-slate-200/50 dark:shadow-black/30
                overflow-hidden"
            >
              <div className="px-2 py-1.5 border-b border-slate-100 dark:border-slate-700">
                <span className="text-[9px] font-medium uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  Upstream nodes
                </span>
              </div>
              <div className="py-1 max-h-[180px] overflow-y-auto">
                {allUpstreamLabels.map((label) => {
                  const isSelected = (tags || []).includes(label)
                  return (
                    <button
                      key={label}
                      onClick={(e) => handleToggleSuggestion(e, label)}
                      className={`flex items-center gap-2 w-full px-2 py-1 text-[11px] leading-tight text-left transition-colors
                        ${isSelected
                          ? 'bg-sky-50 dark:bg-sky-900/20 text-sky-700 dark:text-sky-300'
                          : 'text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700/50 hover:text-slate-700 dark:hover:text-slate-200'
                        }`}
                    >
                      <span className={`flex-shrink-0 w-3.5 h-3.5 rounded border flex items-center justify-center transition-colors
                        ${isSelected
                          ? 'border-sky-400 dark:border-sky-500 bg-sky-500 dark:bg-sky-600 text-white'
                          : 'border-slate-300 dark:border-slate-600'
                        }`}
                      >
                        {isSelected && (
                          <svg width="8" height="8" viewBox="0 0 8 8" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="1.5 4 3.2 5.8 6.5 2.2" />
                          </svg>
                        )}
                      </span>
                      <span className="truncate">{label}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
