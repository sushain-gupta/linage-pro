import { useState, useCallback, useRef, useEffect } from 'react'
import { useDispatch } from 'react-redux'
import { updateNodeData } from '../../../store/playgroundSlice'

export default function AiDescription({ id, description, previewMode }) {
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState(description)
  const inputRef = useRef(null)
  const wrapperRef = useRef(null)
  const dispatch = useDispatch()

  useEffect(() => { setValue(description) }, [description])
  useEffect(() => {
    if (editing && inputRef.current) {
      const el = inputRef.current
      el.focus()
      el.setSelectionRange(el.value.length, el.value.length)
    }
  }, [editing])

  const autoResize = useCallback((el) => {
    if (!el) return
    el.style.height = '0'
    el.style.height = el.scrollHeight + 'px'
  }, [])

  const save = useCallback(() => {
    setEditing(false)
    if (value.trim() !== description) {
      dispatch(updateNodeData({ nodeId: id, data: { aiDescription: value.trim() } }))
    }
  }, [id, value, description, dispatch])

  const handleKeyDown = useCallback((e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); save() }
    if (e.key === 'Escape') { setValue(description); setEditing(false) }
  }, [save, description])

  const startEditing = useCallback((e) => {
    if (previewMode) return
    e.stopPropagation()
    setEditing(true)
  }, [previewMode])

  if (editing) {
    const stopProp = (e) => { e.stopPropagation() }
    return (
      <div
        className="px-3 pb-1.5 -mt-0.5 cursor-text"
        onMouseDown={(e) => {
          e.stopPropagation()
          if (e.target !== inputRef.current) {
            e.preventDefault()
            const el = inputRef.current
            if (el) {
              el.focus()
              el.setSelectionRange(el.value.length, el.value.length)
            }
          }
        }}
        onPointerDown={stopProp}
        onClick={stopProp}
      >
        <textarea
          ref={inputRef}
          value={value}
          onChange={(e) => { setValue(e.target.value); autoResize(e.target) }}
          onBlur={save}
          onKeyDown={handleKeyDown}
          onMouseDown={stopProp}
          onPointerDown={stopProp}
          onClick={stopProp}
          style={{ padding: 0, margin: 0, border: 'none' }}
          className="w-full text-[10px] leading-tight bg-transparent outline-none resize-none overflow-hidden text-slate-500 dark:text-slate-400 italic cursor-text break-all whitespace-pre-wrap"
        />
      </div>
    )
  }

  return (
    <div
      ref={wrapperRef}
      className="px-3 pb-1.5 -mt-0.5"
    >
      <p
        onClick={startEditing}
        className={`text-[10px] leading-tight italic whitespace-pre-wrap break-all transition-colors inline
        ${!previewMode ? 'cursor-pointer' : ''}
        ${description
          ? 'text-slate-500 dark:text-slate-400 hover:text-slate-600 dark:hover:text-slate-300'
          : 'text-slate-400/60 dark:text-slate-500/60 hover:text-slate-400 dark:hover:text-slate-400'
        }`}>
        {description || 'Click to add description'}
      </p>
    </div>
  )
}
