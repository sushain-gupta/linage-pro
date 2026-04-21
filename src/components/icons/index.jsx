/**
 * Unified SVG icons used across CustomNode and NodeInspectorPanel.
 *
 * Each icon accepts an optional `size` prop (CSS class string, default varies).
 * Two size presets are provided: "sm" (w-3 h-3, for CustomNode) and "md" (w-3.5 h-3.5, for inspector).
 */

const sizeClass = (size) =>
  size === 'sm' ? 'w-3 h-3 shrink-0'
    : size === 'md' ? 'w-3.5 h-3.5 shrink-0'
    : size || 'w-3.5 h-3.5 shrink-0'

export const IconColumns = ({ size } = {}) => (
  <svg className={sizeClass(size)} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
    <rect x="2" y="2" width="12" height="12" rx="2" />
    <line x1="6" y1="2" x2="6" y2="14" />
    <line x1="10" y1="2" x2="10" y2="14" />
  </svg>
)

export const IconFilter = ({ size } = {}) => (
  <svg className={sizeClass(size)} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
    <path d="M2 3h12l-4.5 5v4l-3 1.5V8z" />
  </svg>
)

export const IconGroup = ({ size } = {}) => (
  <svg className={sizeClass(size)} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
    <rect x="2" y="2" width="12" height="4" rx="1" />
    <rect x="2" y="8" width="12" height="4" rx="1" />
    <line x1="8" y1="6" x2="8" y2="8" />
  </svg>
)

export const IconJoin = ({ size } = {}) => (
  <svg className={sizeClass(size)} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
    <circle cx="6" cy="8" r="4" />
    <circle cx="10" cy="8" r="4" />
  </svg>
)

export const IconGear = ({ size } = {}) => (
  <svg className={sizeClass(size)} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
    <circle cx="8" cy="8" r="3" />
    <path d="M8 1v2m0 10v2M1 8h2m10 0h2m-1.5-5-1.4 1.4M4.9 11.1 3.5 12.5m9-9L11.1 4.9M4.9 11.1 3.5 3.5" />
  </svg>
)

export const IconTag = ({ size } = {}) => (
  <svg className={sizeClass(size)} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
    <path d="M2 2h6l6 6-6 6-6-6V2z" />
    <circle cx="5.5" cy="5.5" r="1" fill="currentColor" stroke="none" />
  </svg>
)

export const IconExpression = ({ size } = {}) => (
  <svg className={sizeClass(size)} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
    <path d="M4 12l4-8 4 8" />
    <path d="M5.5 9h5" />
  </svg>
)

export const IconSort = ({ size } = {}) => (
  <svg className={sizeClass(size)} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
    <path d="M4 3v10M4 13l-2-2M4 13l2-2M12 13V3M12 3l-2 2M12 3l2 2" />
  </svg>
)

export const IconLimit = ({ size } = {}) => (
  <svg className={sizeClass(size)} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
    <path d="M3 8h10M3 4h10M3 12h10" />
    <path d="M13 6v4" strokeWidth="2" />
  </svg>
)

export const IconDatabase = ({ size } = {}) => (
  <svg className={sizeClass(size)} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
    <ellipse cx="8" cy="4" rx="5" ry="2" />
    <path d="M3 4v8c0 1.1 2.24 2 5 2s5-.9 5-2V4" />
    <path d="M3 8c0 1.1 2.24 2 5 2s5-.9 5-2" />
  </svg>
)

export const IconRetry = ({ size } = {}) => (
  <svg className={sizeClass(size)} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
    <path d="M2.5 8a5.5 5.5 0 0 1 9.3-4M13.5 8a5.5 5.5 0 0 1-9.3 4" />
    <path d="M11.8 1.5V4h-2.5M4.2 14.5V12h2.5" />
  </svg>
)

export const IconClock = ({ size } = {}) => (
  <svg className={sizeClass(size)} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
    <circle cx="8" cy="8" r="6" />
    <path d="M8 4.5V8l2.5 1.5" />
  </svg>
)

export const IconPool = ({ size } = {}) => (
  <svg className={sizeClass(size)} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
    <rect x="2" y="4" width="12" height="8" rx="2" />
    <path d="M2 8h12" />
  </svg>
)

export const IconChevron = ({ size } = {}) => (
  <svg className={size || 'w-2.5 h-2.5'} viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.5">
    <path d="M3 4l2 2 2-2" />
  </svg>
)

export const IconSearch = ({ size } = {}) => (
  <svg className={size || 'w-4 h-4 shrink-0 text-slate-400'} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
    <circle cx="7" cy="7" r="4.5" />
    <path d="M10.5 10.5L14 14" />
  </svg>
)

export const IconTable = ({ size } = {}) => (
  <svg className={sizeClass(size)} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
    <rect x="2" y="2" width="12" height="12" rx="2" />
    <line x1="2" y1="6" x2="14" y2="6" />
    <line x1="6" y1="6" x2="6" y2="14" />
  </svg>
)

export const IconLink = ({ size } = {}) => (
  <svg className={sizeClass(size)} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
    <path d="M6.5 9.5a3 3 0 0 0 4.2.3l2-2a3 3 0 0 0-4.2-4.3L7 4.8" />
    <path d="M9.5 6.5a3 3 0 0 0-4.2-.3l-2 2a3 3 0 0 0 4.2 4.3L9 11.2" />
  </svg>
)

export const IconText = ({ size } = {}) => (
  <svg className={sizeClass(size)} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
    <path d="M3 3h10M8 3v10M5.5 13h5" />
  </svg>
)

export const IconDesc = ({ size } = {}) => (
  <svg className={sizeClass(size)} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
    <path d="M3 4h10M3 7h10M3 10h7M3 13h4" />
  </svg>
)

export const IconDistinct = ({ size } = {}) => (
  <svg className={sizeClass(size)} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
    <circle cx="6" cy="6" r="3.5" />
    <circle cx="10" cy="10" r="3.5" />
    <line x1="11" y1="3" x2="3" y2="11" strokeWidth="2" />
  </svg>
)

export const IconMerge = ({ size } = {}) => (
  <svg className={sizeClass(size)} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
    <path d="M8 2v12M3 5l5-3 5 3M3 11l5 3 5-3" />
  </svg>
)

export const IconTruncate = ({ size } = {}) => (
  <svg className={sizeClass(size)} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
    <rect x="2" y="3" width="12" height="10" rx="1.5" />
    <line x1="2" y1="6" x2="14" y2="6" />
    <line x1="5" y1="9" x2="11" y2="9" strokeDasharray="2 1.5" />
  </svg>
)
