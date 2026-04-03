import { useState, useRef, useCallback, useEffect } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, GitBranch } from 'lucide-react'
import ThemeToggle from './ThemeToggle'

export default function Navbar({ boardName, onRename }) {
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
    <nav className="fixed top-0 left-0 right-0 z-50 h-14 flex items-center justify-between px-4
      dark:bg-[var(--color-glass-dark)] bg-[var(--color-glass-light)]
      border-b dark:border-[var(--color-glass-border-dark)] border-[var(--color-glass-border-light)]
      backdrop-blur-xl">

      <div className="flex items-center gap-3">
        {isPlayground ? (
          <button
            onClick={() => navigate('/')}
            className="flex items-center gap-1.5 text-sm dark:text-slate-400 text-slate-500
              hover:dark:text-slate-200 hover:text-slate-900 transition-colors"
          >
            <ArrowLeft size={16} />
            Back
          </button>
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

      <div className="flex items-center gap-2">
        <ThemeToggle />
      </div>
    </nav>
  )
}
