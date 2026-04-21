import { useState, useCallback, useRef, useEffect } from 'react'
import ReactDOM from 'react-dom'
import { useDispatch } from 'react-redux'
import { updateNodeData } from '../../../store/playgroundSlice'
import { TYPE_BADGES } from '../../../constants/typeBadges'

const ROLE_OPTIONS = [
  { value: 'task', label: 'TASK', badge: TYPE_BADGES.taskNode },
  { value: 'person', label: 'TEAM MEMBER', badge: TYPE_BADGES.person },
]

export default function RoleToggle({ nodeId, taskRole }) {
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

  const current = ROLE_OPTIONS.find((o) => o.value === taskRole) || ROLE_OPTIONS[0]

  return (
    <div className="relative">
      <button
        ref={buttonRef}
        onClick={handleToggle}
        className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded
          cursor-pointer hover:ring-1 hover:ring-slate-400 transition-colors ${current.badge.bg}`}
      >
        {current.badge.label}
        <svg className="w-2 h-2 inline-block ml-0.5 opacity-60" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
      </button>
      {open && pos && ReactDOM.createPortal(
        <div
          ref={panelRef}
          className="fixed w-36 rounded-lg shadow-lg border
            dark:bg-slate-800 bg-white dark:border-slate-700 border-slate-200
            py-1 overflow-hidden"
          style={{ top: pos.top, left: pos.left, zIndex: 99999 }}
          onClick={(e) => e.stopPropagation()}
        >
          {ROLE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={(e) => {
                e.stopPropagation()
                dispatch(updateNodeData({ nodeId, data: { taskRole: opt.value } }))
                setOpen(false)
              }}
              className={`w-full px-2 py-1 text-left text-[10px] flex items-center gap-1.5
                hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors
                ${taskRole === opt.value ? 'font-semibold' : ''}`}
            >
              <span className={`px-1 py-0.5 rounded text-[8px] font-bold ${opt.badge.bg}`}>{opt.badge.label}</span>
              <span className="dark:text-slate-200 text-slate-700">{opt.label}</span>
            </button>
          ))}
        </div>,
        document.body
      )}
    </div>
  )
}
