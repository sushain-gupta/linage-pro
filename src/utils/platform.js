/**
 * Platform detection helpers.
 */

export const isMac = typeof navigator !== 'undefined' && /Mac|iPod|iPhone|iPad/.test(navigator.platform)
export const mod = isMac ? 'Cmd' : 'Ctrl'
