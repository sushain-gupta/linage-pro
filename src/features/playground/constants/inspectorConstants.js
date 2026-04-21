/* ── Inspector panel constants ── */

export const OPTIONAL_AIRFLOW_FIELDS = [
  { key: 'pool', label: 'Pool' },
  { key: 'taskGroup', label: 'Task Group' },
  { key: 'params', label: 'Params' },
  { key: 'priorityWeight', label: 'Priority Weight' },
  { key: 'queue', label: 'Queue' },
  { key: 'dependsOnPast', label: 'Depends on Past' },
  { key: 'waitForDownstream', label: 'Wait for Downstream' },
]

export const OPTIONAL_SQL_FIELDS = [
  { key: 'schema', label: 'Schema' },
  { key: 'database', label: 'Database' },
  { key: 'alias', label: 'Alias' },
  { key: 'comment', label: 'Comment' },
  { key: 'cluster_by', label: 'Cluster By' },
  { key: 'copy_grants', label: 'Copy Grants' },
  { key: 'tags', label: 'Tags' },
]

export const SQL_OBJECT_TYPES = [
  { key: 'TABLE', label: 'Table' },
  { key: 'VIEW', label: 'View' },
  { key: 'MATERIALIZED_VIEW', label: 'Materialized View' },
  { key: 'ICEBERG', label: 'Iceberg Table' },
  { key: 'EXTERNAL_TABLE', label: 'External Table' },
  { key: 'DYNAMIC_TABLE', label: 'Dynamic Table' },
  { key: 'MERGE', label: 'Merge Statement' },
  { key: 'TRUNCATE', label: 'Truncate Statement' },
  { key: 'CTE', label: 'CTE (Common Table Expression)' },
]

export const JOIN_TYPES = [
  { key: '', label: '(none)' },
  { key: 'JOIN', label: 'JOIN' },
  { key: 'LEFT JOIN', label: 'LEFT JOIN' },
  { key: 'RIGHT JOIN', label: 'RIGHT JOIN' },
  { key: 'FULL JOIN', label: 'FULL JOIN' },
  { key: 'CROSS JOIN', label: 'CROSS JOIN' },
]

export const SET_OPERATIONS = [
  { key: 'UNION ALL', label: 'UNION ALL' },
  { key: 'UNION', label: 'UNION' },
  { key: 'INTERSECT', label: 'INTERSECT' },
  { key: 'EXCEPT', label: 'EXCEPT' },
]

export const EDGE_MODES = [
  { key: 'join', label: 'Join' },
  { key: 'set', label: 'Set Operation' },
]

export const SNOWFLAKE_TYPES = [
  'VARCHAR', 'STRING', 'TEXT', 'CHAR',
  'NUMBER', 'INT', 'INTEGER', 'BIGINT', 'SMALLINT', 'TINYINT', 'FLOAT', 'DOUBLE', 'DECIMAL', 'NUMERIC',
  'BOOLEAN',
  'DATE', 'TIME', 'TIMESTAMP', 'TIMESTAMP_LTZ', 'TIMESTAMP_NTZ', 'TIMESTAMP_TZ',
  'VARIANT', 'OBJECT', 'ARRAY',
  'BINARY', 'VARBINARY',
  'GEOGRAPHY', 'GEOMETRY',
]

export const SQL_FUNCTIONS = [
  { key: 'SUM', label: 'SUM', hint: 'Sum of values' },
  { key: 'AVG', label: 'AVG', hint: 'Average of values' },
  { key: 'COUNT', label: 'COUNT', hint: 'Count of rows' },
  { key: 'MIN', label: 'MIN', hint: 'Minimum value' },
  { key: 'MAX', label: 'MAX', hint: 'Maximum value' },
  { key: 'COUNT_DISTINCT', label: 'COUNT(DISTINCT)', hint: 'Count unique values' },
  { key: 'LISTAGG', label: 'LISTAGG', hint: 'Concatenate values' },
  { key: 'MEDIAN', label: 'MEDIAN', hint: 'Median value' },
  { key: 'STDDEV', label: 'STDDEV', hint: 'Standard deviation' },
  { key: 'VARIANCE', label: 'VARIANCE', hint: 'Variance of values' },
  // Window functions
  { key: 'ROW_NUMBER', label: 'ROW_NUMBER', hint: 'Row number in partition', window: true },
  { key: 'RANK', label: 'RANK', hint: 'Rank with gaps', window: true },
  { key: 'DENSE_RANK', label: 'DENSE_RANK', hint: 'Rank without gaps', window: true },
  { key: 'LAG', label: 'LAG', hint: 'Previous row value', window: true },
  { key: 'LEAD', label: 'LEAD', hint: 'Next row value', window: true },
  { key: 'NTILE', label: 'NTILE', hint: 'Divide into N buckets', window: true },
  { key: 'FIRST_VALUE', label: 'FIRST_VALUE', hint: 'First value in window', window: true },
  { key: 'LAST_VALUE', label: 'LAST_VALUE', hint: 'Last value in window', window: true },
  { key: 'SUM_OVER', label: 'SUM OVER', hint: 'Running sum window', window: true },
  { key: 'AVG_OVER', label: 'AVG OVER', hint: 'Running average window', window: true },
  { key: 'COUNT_OVER', label: 'COUNT OVER', hint: 'Running count window', window: true },
  // Conditional expressions
  { key: 'CASE', label: 'CASE', hint: 'CASE WHEN ... THEN ... END' },
  { key: 'IFF', label: 'IFF', hint: 'IFF(condition, true_val, false_val)' },
  { key: 'CUSTOM', label: 'Custom', hint: 'Write a custom expression' },
]

export const JOIN_OPERATORS = ['=', '!=', '<', '>', '<=', '>=', 'LIKE', 'IN']

export const SQL_NODE_TYPES = new Set(['table', 'operation'])
