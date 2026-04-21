/**
 * Unified Section component used in CustomNode and NodeInspectorPanel.
 *
 * @param {Object} props
 * @param {React.ReactNode} props.icon
 * @param {string} props.label
 * @param {React.ReactNode} props.children
 * @param {React.ReactNode} [props.extra]
 * @param {boolean} [props.compact] - Use tighter spacing (for node cards vs. inspector)
 */
export default function Section({ icon, label, children, extra, compact }) {
  return (
    <div className={compact ? 'space-y-0.5 group/section' : 'space-y-1.5 group/section'}>
      <div className={compact ? 'flex items-center gap-1' : 'flex items-center gap-1.5'}>
        <span className="text-slate-500 dark:text-slate-500">{icon}</span>
        <span className={`${compact ? 'text-[9px]' : 'text-[10px]'} uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-500`}>
          {label}
        </span>
        {extra}
      </div>
      <div className={compact ? 'pl-4 min-w-0' : 'pl-5 min-w-0'}>{children}</div>
    </div>
  )
}
