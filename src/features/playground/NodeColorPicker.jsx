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

export default function NodeColorPicker({ onSelect, onClose }) {
  return (
    <div
      className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2
        p-2 rounded-xl
        dark:bg-slate-800/95 bg-white/95
        border dark:border-slate-700 border-slate-200
        backdrop-blur-xl shadow-xl
        flex gap-1.5"
      onClick={(e) => e.stopPropagation()}
    >
      {PRESET_COLORS.map((c) => (
        <button
          key={c.value}
          onClick={() => {
            onSelect(c.value)
            onClose()
          }}
          title={c.name}
          className="w-6 h-6 rounded-full border-2 dark:border-slate-600 border-slate-300
            hover:scale-110 transition-transform duration-150"
          style={{ backgroundColor: c.value }}
        />
      ))}
    </div>
  )
}
