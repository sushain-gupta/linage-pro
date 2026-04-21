import { useState, useRef, useCallback, useEffect } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, ClipboardList, GitBranch, Wind } from 'lucide-react'
import { motion } from 'framer-motion'
import ThemeToggle from './ThemeToggle'
import { getDialectConfig, isSqlDialect } from '../config/sqlDialects'

export default function Navbar({ boardName, onRename, onShowShortcuts, boardType, toolbarContent }) {
  const location = useLocation()
  const navigate = useNavigate()
  const isPlayground = location.pathname.startsWith('/playground')

  const [editing, setEditing] = useState(false)
  const [nameValue, setNameValue] = useState(boardName || '')
  const inputRef = useRef(null)

  useEffect(() => {
    setNameValue(boardName || '')
  }, [boardName])

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus()
      inputRef.current.select()
    }
  }, [editing])

  const handleBlur = useCallback(() => {
    setEditing(false)
    if (nameValue.trim() && nameValue !== boardName && onRename) {
      onRename(nameValue.trim())
    } else {
      setNameValue(boardName || '')
    }
  }, [nameValue, boardName, onRename])

  const handleKeyDown = useCallback((e) => {
    if (e.key === 'Enter') {
      e.target.blur()
    } else if (e.key === 'Escape') {
      setNameValue(boardName || '')
      setEditing(false)
    }
  }, [boardName])

  return (
    <motion.nav
      initial={{ y: -56, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ type: 'spring', damping: 28, stiffness: 300 }}
      className="fixed top-0 left-0 right-0 z-50 h-14 flex items-center justify-between px-4
      dark:bg-[var(--color-glass-dark)] bg-[var(--color-glass-light)]
      border-b dark:border-[var(--color-glass-border-dark)] border-[var(--color-glass-border-light)]
      backdrop-blur-xl shadow-sm shadow-slate-300/30 dark:shadow-none">

      <div className="flex items-center gap-3 shrink-0">
        {isPlayground ? (
          <motion.button
            onClick={() => navigate('/')}
            whileHover={{ x: -2 }}
            whileTap={{ scale: 0.95 }}
            className="flex items-center gap-1.5 text-sm dark:text-slate-400 text-slate-500
              hover:dark:text-slate-200 hover:text-slate-900 transition-colors"
          >
            <ArrowLeft size={16} />
            Back
          </motion.button>
        ) : (
          <Link to="/" className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-brand-500 to-brand-700 flex items-center justify-center">
              <GitBranch size={14} className="text-white" />
            </div>
            <span className="text-sm font-semibold dark:text-slate-200 text-slate-800">
              Lineage Pro
            </span>
          </Link>
        )}

        {isPlayground && boardName && (
          <div className="flex items-center gap-2 ml-2">
            <div className="w-px h-5 dark:bg-slate-700 bg-slate-300" />
            {boardType && (() => {
              const TypeIcon = boardType === 'task' ? ClipboardList
                : boardType === 'airflow' ? Wind
                : isSqlDialect(boardType) ? getDialectConfig(boardType).icon
                : null
              const iconColor = boardType === 'task' ? 'dark:text-slate-400 text-slate-500'
                : boardType === 'airflow' ? 'dark:text-sky-400 text-sky-600'
                : isSqlDialect(boardType) ? getDialectConfig(boardType).iconColor
                : ''
              return TypeIcon ? <TypeIcon size={14} className={`shrink-0 ${iconColor}`} /> : null
            })()}
            {editing ? (
              <input
                ref={inputRef}
                value={nameValue}
                onChange={(e) => setNameValue(e.target.value)}
                onBlur={handleBlur}
                onKeyDown={handleKeyDown}
                className="text-sm font-medium bg-transparent outline-none
                  dark:text-slate-200 text-slate-800 cursor-text max-w-[200px]"
              />
            ) : (
              <span
                onClick={() => onRename && setEditing(true)}
                className="text-sm font-medium dark:text-slate-300 text-slate-700
                  truncate max-w-[200px] cursor-text"
              >
                {boardName}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Center — toolbar content */}
      {toolbarContent && (
        <div className="flex-1 flex justify-center items-center min-w-0 mx-2">
          {toolbarContent}
        </div>
      )}

      <div className="flex items-center gap-3 shrink-0">
        {isPlayground && onShowShortcuts && (
          <motion.button
            onClick={onShowShortcuts}
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            className="flex items-center gap-1.5 text-xs font-medium dark:text-slate-400 text-slate-500
              hover:dark:text-slate-200 hover:text-slate-900 transition-colors cursor-pointer"
          >
            Shortcuts
            <kbd className="px-1.5 py-0.5 rounded text-[10px] font-mono
              bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400
              border border-slate-200 dark:border-slate-700">?</kbd>
          </motion.button>
        )}
        <a
          href="/docs"
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs font-medium dark:text-slate-400 text-slate-500
            hover:dark:text-slate-200 hover:text-slate-900 transition-colors"
        >
          Docs
        </a>
        <ThemeToggle />
      </div>
    </motion.nav>
  )
}
