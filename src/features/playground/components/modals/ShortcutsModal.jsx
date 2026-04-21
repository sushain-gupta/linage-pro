import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'

const isMac = typeof navigator !== 'undefined' && /Mac|iPod|iPhone|iPad/.test(navigator.platform)
const mod = isMac ? 'Cmd' : 'Ctrl'

const SHORTCUTS = [
  { section: 'Editing', items: [
    [['A'], 'Add node'],
    [isMac ? ['Del', '/', 'Backspace'] : ['Del', '/', 'Backspace'], 'Delete selected'],
    [[mod, 'D'], 'Duplicate node'],
    [[mod, 'Z'], 'Undo'],
    [isMac ? [mod, 'Shift', 'Z'] : [mod, 'Shift', 'R'], 'Redo'],
  ]},
  { section: 'Selection', items: [
    [[mod, 'A'], 'Select all on canvas'],
    [[mod, 'K'], 'Search nodes'],
    [['Shift', 'Click'], 'Multi-select'],
    [['Shift', 'D'], 'Select downstream'],
    [['Shift', 'U'], 'Select upstream'],
    [['Shift', 'A'], 'Select upstream + downstream'],
  ]},
  { section: 'Other', items: [
    [['Right-click'], 'AI explain node'],
    [['?'], 'Show shortcuts'],
  ]},
]

export default function ShortcutsModal({ open, onClose }) {
  const panelRef = useRef(null)

  useEffect(() => {
    if (!open) return
    const handler = (e) => {
      if (e.key === 'Escape' || e.key === '?') {
        e.preventDefault()
        onClose()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [open, onClose])

  useEffect(() => {
    if (!open) return
    const handler = (e) => {
      if (panelRef.current && !panelRef.current.contains(e.target)) onClose()
    }
    window.addEventListener('pointerdown', handler)
    return () => window.removeEventListener('pointerdown', handler)
  }, [open, onClose])

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-[200] flex items-center justify-center bg-black/40 backdrop-blur-sm"
        >
          <motion.div
            ref={panelRef}
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ duration: 0.2 }}
            className="w-[480px] rounded-2xl overflow-hidden
              bg-white/95 dark:bg-slate-900/95
              border border-slate-200 dark:border-slate-700
              shadow-2xl backdrop-blur-xl"
          >
            {/* Header */}
            <div className="px-5 pt-4 pb-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-base">⌨️</span>
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">Keyboard Shortcuts</h3>
              </div>
              <button
                onClick={onClose}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors cursor-pointer"
              >
                <svg className="w-4 h-4" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M4 4l8 8M12 4l-8 8" />
                </svg>
              </button>
            </div>

            {/* Body */}
            <div className="px-5 py-4 flex flex-col gap-5">
              {SHORTCUTS.map(({ section, items }) => (
                <div key={section}>
                  <h4 className="text-[10px] uppercase tracking-wider font-semibold text-slate-400 dark:text-slate-500 mb-2">
                    {section}
                  </h4>
                  <div className="flex flex-col gap-2">
                    {items.map(([keys, desc], i) => (
                      <div key={i} className="flex items-center gap-3">
                        <div className="min-w-[140px] flex items-center gap-1 shrink-0">
                          {keys.map((k, j) =>
                            k === '/' ? (
                              <span key={j} className="text-[11px] text-slate-400 dark:text-slate-500 mx-0.5">/</span>
                            ) : (
                              <kbd key={j} className="px-2 py-1 rounded text-[11px] font-medium text-center
                                bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300
                                border border-slate-200 dark:border-slate-700">
                                {k}
                              </kbd>
                            )
                          )}
                        </div>
                        <span className="text-xs text-slate-500 dark:text-slate-400">{desc}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
