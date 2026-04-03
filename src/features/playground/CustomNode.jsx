import { memo, useState, useCallback, useRef, useEffect } from 'react'
import { Handle, Position } from 'reactflow'
import usePlaygroundStore from '../../store/usePlaygroundStore'

function CustomNode({ id, data, selected }) {
  const [editing, setEditing] = useState(false)
  const [labelValue, setLabelValue] = useState(data.label)
  const inputRef = useRef(null)
  const updateNodeLabel = usePlaygroundStore((s) => s.updateNodeLabel)
  const previewMode = usePlaygroundStore((s) => s.previewMode)

  const color = data.color || '#64748b'
  const dimmed = data.dimmed
  const highlighted = data.highlighted
  const previewSelected = data.previewSelected

  // Compute styles based on state
  let borderStyle, shadowStyle, bgStyle

  if (previewSelected) {
    // Clicked node in preview mode: strong shadow, solid border, tinted bg
    borderStyle = `2px solid ${color}`
    shadowStyle = `0 0 20px ${color}50, 0 8px 24px rgba(0,0,0,0.25)`
    bgStyle = `${color}12`
  } else if (highlighted) {
    // Connected nodes in preview: visible border, light tinted bg
    borderStyle = `1.5px solid ${color}bb`
    shadowStyle = `0 2px 8px ${color}20`
    bgStyle = `${color}0a`
  } else if (selected) {
    borderStyle = `2px solid ${color}`
    shadowStyle = `0 0 12px ${color}40, 0 4px 12px rgba(0,0,0,0.15)`
    bgStyle = undefined
  } else {
    borderStyle = `1px solid ${color}50`
    shadowStyle = '0 1px 3px rgba(0,0,0,0.1)'
    bgStyle = undefined
  }

  useEffect(() => {
    setLabelValue(data.label)
  }, [data.label])

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus()
      inputRef.current.select()
    }
  }, [editing])

  const handleDoubleClick = useCallback((e) => {
    if (previewMode) return
    e.stopPropagation()
    setEditing(true)
  }, [previewMode])

  const handleBlur = useCallback(() => {
    setEditing(false)
    if (labelValue.trim() && labelValue !== data.label) {
      updateNodeLabel(id, labelValue.trim())
    } else {
      setLabelValue(data.label)
    }
  }, [id, labelValue, data.label, updateNodeLabel])

  const handleKeyDown = useCallback((e) => {
    if (e.key === 'Enter') {
      e.target.blur()
    } else if (e.key === 'Escape') {
      setLabelValue(data.label)
      setEditing(false)
    }
  }, [data.label])

  return (
    <div
      className={`relative min-w-35 max-w-55 rounded-xl
        dark:bg-slate-900/90 bg-white/90
        backdrop-blur-sm
        ${dimmed ? 'transition-opacity duration-200 opacity-15' : 'transition-all duration-200'}`}
      style={{
        border: borderStyle,
        boxShadow: shadowStyle,
        backgroundColor: bgStyle,
      }}
    >
      {/* Node content */}
      <div className="px-3 py-2.5" onDoubleClick={handleDoubleClick}>
        {editing ? (
          <input
            ref={inputRef}
            value={labelValue}
            onChange={(e) => setLabelValue(e.target.value)}
            onBlur={handleBlur}
            onKeyDown={handleKeyDown}
            className="w-full text-xs font-medium bg-transparent outline-none
              dark:text-slate-200 text-slate-800 cursor-text"
          />
        ) : (
          <span className="text-xs font-medium dark:text-slate-200 text-slate-800 block truncate">
            {data.label}
          </span>
        )}
      </div>

      {/* Handles */}
      <Handle
        type="target"
        position={Position.Left}
        className="!w-2.5 !h-2.5 !rounded-full !border-2
          dark:!border-slate-600 !border-slate-300
          dark:!bg-slate-900 !bg-white
          hover:!border-brand-500 !transition-colors"
      />
      <Handle
        type="source"
        position={Position.Right}
        className="!w-2.5 !h-2.5 !rounded-full !border-2
          dark:!border-slate-600 !border-slate-300
          dark:!bg-slate-900 !bg-white
          hover:!border-brand-500 !transition-colors"
      />
    </div>
  )
}

export default memo(CustomNode)
