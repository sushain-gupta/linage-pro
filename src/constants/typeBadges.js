/**
 * Unified type badge definitions for all board types.
 * Single source of truth — used by CustomNode and NodeInspectorPanel.
 */

export const TYPE_BADGES = {
  table: { label: 'TABLE', bg: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' },
  cte: { label: 'CTE', bg: 'bg-violet-500/15 text-violet-600 dark:text-violet-400' },
  aggregate: { label: 'AGG', bg: 'bg-amber-500/15 text-amber-600 dark:text-amber-400' },
  join: { label: 'JOIN', bg: 'bg-sky-500/15 text-sky-600 dark:text-sky-400' },
  select: { label: 'SELECT', bg: 'bg-slate-500/15 text-slate-600 dark:text-slate-400' },
  contribution: { label: 'CONTRIB', bg: 'bg-teal-500/15 text-teal-600 dark:text-teal-400' },
  // Statement-level operation badges (used for contribution nodes)
  INSERT: { label: 'INSERT', bg: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400' },
  UPDATE: { label: 'UPDATE', bg: 'bg-orange-500/15 text-orange-600 dark:text-orange-400' },
  CREATE: { label: 'CREATE', bg: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' },
  TRUNCATE: { label: 'TRUNCATE', bg: 'bg-rose-500/15 text-rose-600 dark:text-rose-400' },
  // SQL object types
  VIEW: { label: 'VIEW', bg: 'bg-blue-500/15 text-blue-600 dark:text-blue-400' },
  MATERIALIZED_VIEW: { label: 'MVIEW', bg: 'bg-purple-500/15 text-purple-600 dark:text-purple-400' },
  ICEBERG: { label: 'ICEBERG', bg: 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-400' },
  EXTERNAL_TABLE: { label: 'EXTERNAL', bg: 'bg-orange-500/15 text-orange-600 dark:text-orange-400' },
  DYNAMIC_TABLE: { label: 'DYNAMIC', bg: 'bg-pink-500/15 text-pink-600 dark:text-pink-400' },
  MERGE: { label: 'MERGE', bg: 'bg-red-500/15 text-red-600 dark:text-red-400' },
  CTE: { label: 'CTE', bg: 'bg-violet-500/15 text-violet-600 dark:text-violet-400' },
  // Airflow task types
  task: { label: 'TASK', bg: 'bg-blue-500/15 text-blue-600 dark:text-blue-400' },
  sensor: { label: 'SENSOR', bg: 'bg-amber-500/15 text-amber-600 dark:text-amber-400' },
  branch: { label: 'BRANCH', bg: 'bg-violet-500/15 text-violet-600 dark:text-violet-400' },
  trigger: { label: 'TRIGGER', bg: 'bg-pink-500/15 text-pink-600 dark:text-pink-400' },
  sql: { label: 'SQL', bg: 'bg-teal-500/15 text-teal-600 dark:text-teal-400' },
  aws: { label: 'AWS', bg: 'bg-orange-500/15 text-orange-600 dark:text-orange-400' },
  gcp: { label: 'GCP', bg: 'bg-blue-600/15 text-blue-700 dark:text-blue-300' },
  azure: { label: 'AZURE', bg: 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-400' },
  k8s: { label: 'K8S', bg: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400' },
  databricks: { label: 'DBRICKS', bg: 'bg-red-500/15 text-red-600 dark:text-red-400' },
  transfer: { label: 'TRANSFER', bg: 'bg-rose-500/15 text-rose-600 dark:text-rose-400' },
  notification: { label: 'NOTIFY', bg: 'bg-yellow-500/15 text-yellow-600 dark:text-yellow-400' },
  empty: { label: 'EMPTY', bg: 'bg-slate-400/15 text-slate-500 dark:text-slate-400' },
  // Task lineage role badges
  person: { label: 'MEMBER', bg: 'bg-sky-500/15 text-sky-600 dark:text-sky-400' },
  taskNode: { label: 'TASK', bg: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400' },
}

export function getBadge(data) {
  // SQL nodes: use objectType if set (VIEW, MVIEW, ICEBERG, etc.), fallback to TABLE
  if (data.nodeType === 'table') {
    if (data.objectType && TYPE_BADGES[data.objectType]) return TYPE_BADGES[data.objectType]
    return TYPE_BADGES.table
  }
  if (data.nodeType === 'airflow') return TYPE_BADGES[data.subtype] || TYPE_BADGES.task
  // Contribution nodes: show statement type (INSERT, MERGE, UPDATE, CREATE) instead of generic CONTRIB
  if (data.subtype === 'contribution' && data.stmtType && TYPE_BADGES[data.stmtType]) {
    return TYPE_BADGES[data.stmtType]
  }
  if (data.subtype && TYPE_BADGES[data.subtype]) return TYPE_BADGES[data.subtype]
  if (data.nodeType === 'operation') return TYPE_BADGES.select
  // Generic (task lineage) nodes: show role badge
  if (!data.nodeType && data.taskRole === 'person') return TYPE_BADGES.person
  if (!data.nodeType && data.taskRole === 'task') return TYPE_BADGES.taskNode
  return null
}
