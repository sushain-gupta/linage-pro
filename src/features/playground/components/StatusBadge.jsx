import { STATUS_OPTIONS } from '../../../constants/statusConfig'

export default function StatusBadge({ status, count, onClick, active }) {
  if (!status) return null
  const opt = STATUS_OPTIONS.find((o) => o.value === status)
  if (!opt) return null
  return (
    <span
      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] leading-tight${onClick ? ' cursor-pointer' : ''}`}
      style={{
        backgroundColor: active ? opt.color + '40' : opt.color + '20',
        color: opt.color,
        border: `1px solid ${active ? opt.color : opt.color + '40'}`,
        boxShadow: active ? `0 0 0 1px ${opt.color}` : 'none',
      }}
      onClick={onClick || undefined}
    >
      <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: opt.color }} />
      {opt.label}{count > 1 ? ` ×${count}` : ''}
    </span>
  )
}
