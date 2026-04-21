import { useState, useRef, useEffect } from 'react'
import { motion } from 'framer-motion'
import Markdown from 'react-markdown'
import { Copy, Check, Square } from 'lucide-react'

/* ── CopyButton ────────────────────────────────────────────────── */

export function CopyButton({ text, size = 13 }) {
  const [copied, setCopied] = useState(false)
  const handleCopy = async () => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text)
      } else {
        // Fallback for non-secure contexts (http localhost)
        const textarea = document.createElement('textarea')
        textarea.value = text
        textarea.style.position = 'fixed'
        textarea.style.opacity = '0'
        document.body.appendChild(textarea)
        textarea.select()
        document.execCommand('copy')
        document.body.removeChild(textarea)
      }
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      // silent fail
    }
  }
  return (
    <button
      onClick={handleCopy}
      title="Copy"
      className="p-1 rounded-md dark:text-slate-400 text-slate-500
        hover:dark:bg-slate-600 hover:bg-slate-200 transition-colors"
    >
      {copied ? <Check size={size} className="text-emerald-500" /> : <Copy size={size} />}
    </button>
  )
}

/* ── Markdown components config ────────────────────────────────── */

export const mdComponents = {
  h2: ({ children }) => (
    <h2 className="text-[13px] font-semibold mt-3 mb-1.5 dark:text-slate-100 text-slate-900">{children}</h2>
  ),
  h3: ({ children }) => (
    <h3 className="text-xs font-semibold mt-2.5 mb-1 dark:text-slate-200 text-slate-800">{children}</h3>
  ),
  p: ({ children }) => <p className="mb-2 leading-[1.65]">{children}</p>,
  ul: ({ children }) => <ul className="list-disc pl-4 mb-2 space-y-0.5">{children}</ul>,
  ol: ({ children }) => <ol className="list-decimal pl-4 mb-2 space-y-0.5">{children}</ol>,
  li: ({ children }) => <li className="leading-[1.6]">{children}</li>,
  code: ({ children, className }) => {
    if (className) {
      return (
        <div className="group relative my-2.5">
          <pre className="p-3 rounded-lg dark:bg-slate-900/80 bg-slate-100 overflow-x-auto
            text-[11px] font-mono leading-relaxed
            border dark:border-slate-800 border-slate-200">
            <code>{children}</code>
          </pre>
        </div>
      )
    }
    return (
      <code className="px-1 py-0.5 rounded dark:bg-slate-700/70 bg-slate-200/80 text-[11px] font-mono
        dark:text-brand-300 text-brand-600">
        {children}
      </code>
    )
  },
  strong: ({ children }) => <strong className="font-semibold dark:text-slate-100 text-slate-900">{children}</strong>,
}

/* ── TypingIndicator ───────────────────────────────────────────── */

export function TypingIndicator() {
  return (
    <div className="flex items-center gap-1 px-2 py-1.5">
      {[0, 1, 2].map((i) => (
        <motion.div
          key={i}
          className="w-1.5 h-1.5 rounded-full dark:bg-brand-400 bg-brand-500"
          animate={{ y: [0, -4, 0] }}
          transition={{ duration: 0.5, repeat: Infinity, delay: i * 0.15 }}
        />
      ))}
    </div>
  )
}

/* ── StreamingText — typewriter char-by-char reveal ──────────────── */

export function StreamingText({ text, loading }) {
  const [displayed, setDisplayed] = useState('')
  const targetRef = useRef('')
  const idxRef = useRef(0)
  const rafRef = useRef(null)

  useEffect(() => {
    targetRef.current = text
  }, [text])

  useEffect(() => {
    if (!loading) {
      // Stream finished — show full text immediately, stop loop
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
      idxRef.current = 0
      setDisplayed(text)
      return
    }

    // Already running
    if (rafRef.current) return

    let last = 0
    const CHAR_INTERVAL = 12 // ms per character

    function tick(ts) {
      if (!ts) ts = 0
      const elapsed = ts - last
      if (elapsed >= CHAR_INTERVAL) {
        const target = targetRef.current
        if (idxRef.current < target.length) {
          // Drip multiple chars if we fell behind
          const chars = Math.max(1, Math.floor(elapsed / CHAR_INTERVAL))
          idxRef.current = Math.min(idxRef.current + chars, target.length)
          setDisplayed(target.slice(0, idxRef.current))
        }
        last = ts
      }
      rafRef.current = requestAnimationFrame(tick)
    }

    rafRef.current = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
  }, [loading]) // eslint-disable-line react-hooks/exhaustive-deps

  if (loading && displayed) {
    return (
      <div className="streaming-content">
        <Markdown components={mdComponents}>{displayed}</Markdown>
        <span className="typing-cursor" />
      </div>
    )
  }

  if (displayed || text) {
    return <Markdown components={mdComponents}>{displayed || text}</Markdown>
  }

  if (loading) {
    return <TypingIndicator />
  }

  return null
}

/* ── ResponseArea (used by Summary, Optimize, Docs) ─────────────── */

export function ResponseArea({ text, loading, placeholder, icon: PlaceholderIcon }) {
  const endRef = useRef(null)

  // Scroll to bottom only on mount (panel open / tab switch)
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'instant' })
  }, [])

  if (!text && !loading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-3 px-6">
        {PlaceholderIcon && (
          <div className="w-10 h-10 rounded-xl dark:bg-slate-800 bg-slate-100
            flex items-center justify-center
            dark:text-slate-600 text-slate-300">
            <PlaceholderIcon size={20} />
          </div>
        )}
        <p className="text-xs dark:text-slate-500 text-slate-500 text-center leading-relaxed">
          {placeholder}
        </p>
      </div>
    )
  }

  return (
    <div
      className={`flex-1 overflow-y-auto px-4 py-3 text-sm dark:text-slate-300 text-slate-700 leading-relaxed break-words overflow-wrap-anywhere
        ${loading ? 'bubble-shimmer bubble-glow' : ''}`}
    >
      <StreamingText text={text} loading={loading} />
      <div ref={endRef} />
    </div>
  )
}

/* ── ActionButton (shared across tabs) ─────────────────────────── */

export function ActionButton({ onClick, loading, onCancel, disabled, icon: Icon, label, loadingLabel, color = 'brand' }) {
  const colorMap = {
    brand: 'dark:bg-brand-500/15 bg-brand-50 dark:text-brand-400 text-brand-600 hover:dark:bg-brand-500/25 hover:bg-brand-100',
    amber: 'dark:bg-amber-500/15 bg-amber-50 dark:text-amber-400 text-amber-600 hover:dark:bg-amber-500/25 hover:bg-amber-100',
    emerald: 'dark:bg-emerald-500/15 bg-emerald-50 dark:text-emerald-400 text-emerald-600 hover:dark:bg-emerald-500/25 hover:bg-emerald-100',
    violet: 'dark:bg-violet-500/15 bg-violet-50 dark:text-violet-400 text-violet-600 hover:dark:bg-violet-500/25 hover:bg-violet-100',
  }

  return (
    <button
      onClick={loading ? onCancel : onClick}
      disabled={disabled}
      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-medium
        transition-all duration-150
        disabled:opacity-40 disabled:cursor-not-allowed
        ${colorMap[color] || colorMap.brand}`}
    >
      {loading ? (
        <>
          <Square size={10} className="fill-current" />
          {loadingLabel || 'Stop'}
        </>
      ) : (
        <>
          <Icon size={12} />
          {label}
        </>
      )}
    </button>
  )
}
