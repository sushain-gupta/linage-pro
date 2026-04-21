import { useState, useEffect, useCallback, useRef } from 'react'
import { createPortal } from 'react-dom'
import { motion } from 'framer-motion'
import { HexColorPicker } from 'react-colorful'

const PRESET_COLORS = [
  { name: 'Blue', value: '#3b82f6' },
  { name: 'Green', value: '#2a9d8f' },
  { name: 'Red', value: '#e63946' },
  { name: 'Amber', value: '#f59e0b' },
  { name: 'Purple', value: '#8b5cf6' },
  { name: 'Teal', value: '#14b8a6' },
  { name: 'Pink', value: '#ec4899' },
  { name: 'Slate', value: '#64748b' },
]

const PRESET_SET = new Set(PRESET_COLORS.map((c) => c.value.toLowerCase()))
const STORAGE_KEY = 'lineage-recent-colors'
const MAX_RECENT = 8

function loadRecent() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const arr = JSON.parse(raw)
    return Array.isArray(arr) ? arr.slice(0, MAX_RECENT) : []
  } catch {
    return []
  }
}

function saveRecent(colors) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(colors))
  } catch { /* ignore */ }
}

export function addRecentColor(hex) {
  const normalized = hex.toLowerCase()
  if (PRESET_SET.has(normalized)) return
  const recent = loadRecent().filter((c) => c.toLowerCase() !== normalized)
  recent.unshift(hex)
  saveRecent(recent.slice(0, MAX_RECENT))
}

export default function NodeColorPicker({ onSelect, onClose, anchorRef }) {
  const [pickerColor, setPickerColor] = useState('#3b82f6')
  const [hexInput, setHexInput] = useState('#3b82f6')
  const [recentColors, setRecentColors] = useState([])
  const [pos, setPos] = useState({ left: 0, top: 0 })
  const panelRef = useRef(null)

  // Load recent colors on mount
  useEffect(() => {
    setRecentColors(loadRecent())
  }, [])

  // Position below the anchor button
  useEffect(() => {
    if (anchorRef?.current) {
      const rect = anchorRef.current.getBoundingClientRect()
      setPos({ left: rect.left + rect.width / 2, top: rect.bottom + 8 })
    }
  }, [anchorRef])

  // Close on outside click
  useEffect(() => {
    const handler = (e) => {
      if (panelRef.current && !panelRef.current.contains(e.target)) {
        onClose()
      }
    }
    document.addEventListener('pointerdown', handler)
    return () => document.removeEventListener('pointerdown', handler)
  }, [onClose])

  const handlePickerChange = useCallback((color) => {
    setPickerColor(color)
    setHexInput(color)
  }, [])

  const handleHexInput = useCallback((e) => {
    let val = e.target.value
    if (!val.startsWith('#')) val = '#' + val
    setHexInput(val)
    if (/^#[0-9a-fA-F]{6}$/.test(val)) {
      setPickerColor(val)
    }
  }, [])

  const applyColor = useCallback((color) => {
    onSelect(color)
    addRecentColor(color)
    setRecentColors(loadRecent())
  }, [onSelect])

  const applyPickerColor = useCallback(() => {
    applyColor(pickerColor)
    onClose()
  }, [pickerColor, applyColor, onClose])

  const handleSwatchClick = useCallback((color) => {
    setPickerColor(color)
    setHexInput(color)
    applyColor(color)
    onClose()
  }, [applyColor, onClose])

  const stopProp = (e) => e.stopPropagation()

  return createPortal(
    <motion.div
      ref={panelRef}
      initial={{ opacity: 0, scale: 0.9, y: 8 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.9, y: 8 }}
      transition={{ duration: 0.15 }}
      style={{
        position: 'fixed',
        left: pos.left,
        top: pos.top,
        transform: 'translateX(-50%)',
        zIndex: 9999,
      }}
      data-color-picker
      onPointerDown={stopProp}
      onWheel={(e) => e.stopPropagation()}
      className="w-[248px] p-3 rounded-xl
        dark:bg-slate-800/95 bg-white/95
        border dark:border-slate-700/80 border-slate-200/80
        backdrop-blur-xl shadow-2xl
        flex flex-col gap-2.5"
    >
      {/* Color area picker */}
      <HexColorPicker
        color={pickerColor}
        onChange={handlePickerChange}
        style={{ width: '100%', height: 150 }}
      />

      {/* Hex input + apply */}
      <div className="flex items-center gap-1.5">
        <div className="flex-1 flex items-center gap-1 px-2 py-1 rounded-lg
          dark:bg-slate-700/60 bg-slate-100/80 border dark:border-slate-600/50 border-slate-200/60">
          <span className="text-[10px] font-mono text-slate-400">HEX</span>
          <input
            type="text"
            value={hexInput}
            onChange={handleHexInput}
            maxLength={7}
            className="flex-1 bg-transparent outline-none text-[11px] font-mono
              dark:text-slate-200 text-slate-700 w-0"
          />
        </div>
        <button
          onClick={applyPickerColor}
          className="px-2.5 py-1 rounded-lg text-[10px] font-semibold
            bg-brand-500 text-white hover:bg-brand-600
            transition-colors"
        >
          Apply
        </button>
      </div>

      {/* Preset swatches */}
      <div className="flex flex-col gap-1">
        <span className="text-[9px] font-medium uppercase tracking-wider text-slate-400">
          Presets
        </span>
        <div className="flex gap-1.5 flex-wrap">
          {PRESET_COLORS.map((c) => (
            <motion.button
              key={c.value}
              onClick={() => handleSwatchClick(c.value)}
              title={c.name}
              whileHover={{ scale: 1.2 }}
              whileTap={{ scale: 0.9 }}
              className="w-5.5 h-5.5 rounded-full border-2
                dark:border-slate-600/60 border-slate-300/60
                cursor-pointer"
              style={{ backgroundColor: c.value, width: 22, height: 22 }}
            />
          ))}
        </div>
      </div>

      {/* Recent colors */}
      {recentColors.length > 0 && (
        <div className="flex flex-col gap-1">
          <span className="text-[9px] font-medium uppercase tracking-wider text-slate-400">
            Recent
          </span>
          <div className="flex gap-1.5 flex-wrap">
            {recentColors.map((c, i) => (
              <motion.button
                key={`${c}-${i}`}
                onClick={() => handleSwatchClick(c)}
                title={c}
                whileHover={{ scale: 1.2 }}
                whileTap={{ scale: 0.9 }}
                className="w-5.5 h-5.5 rounded-full border-2
                  dark:border-slate-600/60 border-slate-300/60
                  cursor-pointer"
                style={{ backgroundColor: c, width: 22, height: 22 }}
              />
            ))}
          </div>
        </div>
      )}
    </motion.div>,
    document.body,
  )
}
