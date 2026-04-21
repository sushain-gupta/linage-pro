/**
 * Consolidated status options and color maps.
 * Single source of truth — used by CustomNode, PlaygroundCanvas, NodeInspectorPanel.
 */

export const STATUS_OPTIONS = [
  { value: 'not_started', label: 'Not Started', color: '#64748b' },
  { value: 'in_progress', label: 'In Progress', color: '#f59e0b' },
  { value: 'review', label: 'Review', color: '#8b5cf6' },
  { value: 'blocked', label: 'Blocked', color: '#ef4444' },
  { value: 'completed', label: 'Completed', color: '#10b981' },
]

export const STATUS_COLOR_MAP = {
  completed: '#10b981',
  in_progress: '#f59e0b',
  blocked: '#ef4444',
  review: '#8b5cf6',
  not_started: '#64748b',
}

export const OVERDUE_COLOR = '#f97316'

export const PRIORITY_OPTIONS = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'critical', label: 'Critical' },
]
