import { useState, useCallback, useRef, useEffect } from 'react'
import ReactDOM from 'react-dom'
import { useDispatch } from 'react-redux'
import { updateNodeData } from '../../../store/playgroundSlice'
import { STATUS_OPTIONS } from '../../../constants/statusConfig'

export default function StatusDropdown({ nodeId, status }) {
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState(null)
  const dispatch = useDispatch()
  const buttonRef = useRef(null)
  const panelRef = useRef(null)

  useEffect(() => {
    if (!open) return
    const handler = (e) => {
      if (panelRef.current?.contains(e.target) || buttonRef.current?.contains(e.target)) return
      setOpen(false)
    }
    document.addEventListener('pointerdown', handler, true)
    return () => document.removeEventListener('pointerdown', handler, true)
  }, [open])

  const handleToggle = useCallback((e) => {
    e.stopPropagation()
    if (!open && buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect()
      setPos({ top: rect.bottom + 4, left: rect.left })
    }
    setOpen((v) => !v)
  }, [open])

  const current = STATUS_OPTIONS.find((o) => o.value === status) || STATUS_OPTIONS[0]

  return (
    <div className="relative">
      <button
        ref={buttonRef}
        onClick={handleToggle}
        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] leading-tight
          cursor-pointer hover:ring-1 hover:ring-slate-400 transition-colors"
        style={{
          backgroundColor: current.color + '20',
          color: current.color,
          border: `1px solid ${current.color}40`,
        }}
      >
        <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: current.color }} />
        {current.label}
        <svg className="w-2.5 h-2.5 opacity-60" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
      </button>
      {open && pos && ReactDOM.createPortal(
        <div
          ref={panelRef}
          className="fixed w-32 rounded-lg shadow-lg border
            dark:bg-slate-800 bg-white dark:border-slate-700 border-slate-200
            py-1 overflow-hidden"
          style={{ top: pos.top, left: pos.left, zIndex: 99999 }}
          onClick={(e) => e.stopPropagation()}
        >
          {STATUS_OPTIONS.map((opt) => (
            <button
              key={opt.value ?? 'none'}
              onClick={(e) => {
                e.stopPropagation()
                dispatch(updateNodeData({ nodeId, data: { status: opt.value } }))
                setOpen(false)
              }}
              className={`w-full px-2 py-1 text-left text-[10px] flex items-center gap-1.5
                hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors
                ${status === opt.value ? 'font-semibold' : ''}`}
            >
              <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: opt.color }} />
              <span className="dark:text-slate-200 text-slate-700">{opt.label}</span>
            </button>
          ))}
        </div>,
        document.body
      )}
    </div>
  )
}
