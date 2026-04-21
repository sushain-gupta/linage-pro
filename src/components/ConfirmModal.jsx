import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { ShieldAlert } from 'lucide-react'

/**
 * App-themed confirmation modal (replaces window.confirm).
 *
 * Props:
 *   open        – boolean, whether the modal is visible
 *   title       – heading text
 *   message     – body text (string or ReactNode)
 *   confirmText – label for the confirm button (default "Continue")
 *   cancelText  – label for the cancel button (default "Cancel")
 *   onConfirm   – called when user confirms
 *   onCancel    – called when user cancels (or clicks backdrop)
 */
export default function ConfirmModal({
  open,
  title = 'Are you sure?',
  message,
  confirmText = 'Continue',
  cancelText = 'Cancel',
  onConfirm,
  onCancel,
}) {
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          onClick={onCancel}
          className="fixed inset-0 z-[9999] flex items-center justify-center
            bg-black/50 dark:bg-black/70 backdrop-blur-sm"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 10 }}
            transition={{ duration: 0.15 }}
            onClick={(e) => e.stopPropagation()}
            className="flex flex-col items-center gap-4 px-8 py-6 rounded-2xl
              dark:bg-slate-800 bg-white
              border dark:border-slate-700 border-slate-200
              shadow-2xl w-[380px] max-w-[90vw]"
          >
            <div className="w-12 h-12 rounded-full flex items-center justify-center
              dark:bg-amber-500/15 bg-amber-50">
              <ShieldAlert size={24} className="dark:text-amber-400 text-amber-500" />
            </div>
            <div className="text-center">
              <h3 className="text-sm font-semibold dark:text-slate-200 text-slate-800 mb-1">
                {title}
              </h3>
              <p className="text-xs dark:text-slate-400 text-slate-500 leading-relaxed">
                {message}
              </p>
            </div>
            <div className="flex items-center gap-3 w-full">
              <button
                onClick={onCancel}
                className="flex-1 px-4 py-2 rounded-xl text-xs font-medium
                  dark:bg-slate-700 bg-slate-100
                  dark:text-slate-300 text-slate-600
                  hover:dark:bg-slate-600 hover:bg-slate-200
                  transition-colors"
              >
                {cancelText}
              </button>
              <button
                onClick={onConfirm}
                className="flex-1 px-4 py-2 rounded-xl text-xs font-medium
                  dark:bg-amber-500/20 bg-amber-50
                  dark:text-amber-400 text-amber-600
                  hover:dark:bg-amber-500/30 hover:bg-amber-100
                  border dark:border-amber-500/30 border-amber-200/80
                  transition-colors"
              >
                {confirmText}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
