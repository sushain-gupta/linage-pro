import { Snowflake, Database, Cylinder, Cloud } from 'lucide-react'

/* ────────────────────────────────────────────────────────────
 *  SQL Dialect Configuration Registry
 *  Central source of truth for all dialect-specific options,
 *  types, functions, validation rules, and DDL templates.
 * ──────────────────────────────────────────────────────────── */

/* ── Shared constants ── */

const COMMON_JOIN_TYPES = [
  { key: '', label: '(none)' },
  { key: 'JOIN', label: 'JOIN' },
  { key: 'LEFT JOIN', label: 'LEFT JOIN' },
  { key: 'RIGHT JOIN', label: 'RIGHT JOIN' },
  { key: 'FULL JOIN', label: 'FULL JOIN' },
  { key: 'CROSS JOIN', label: 'CROSS JOIN' },
]

const COMMON_SET_OPERATIONS = [
  { key: 'UNION ALL', label: 'UNION ALL' },
  { key: 'UNION', label: 'UNION' },
  { key: 'INTERSECT', label: 'INTERSECT' },
  { key: 'EXCEPT', label: 'EXCEPT' },
]

const COMMON_AGGREGATE_FUNCTIONS = [
  { key: 'SUM', label: 'SUM', hint: 'Sum of values' },
  { key: 'AVG', label: 'AVG', hint: 'Average of values' },
  { key: 'COUNT', label: 'COUNT', hint: 'Count of rows' },
  { key: 'MIN', label: 'MIN', hint: 'Minimum value' },
  { key: 'MAX', label: 'MAX', hint: 'Maximum value' },
  { key: 'COUNT_DISTINCT', label: 'COUNT(DISTINCT)', hint: 'Count unique values' },
  { key: 'STDDEV', label: 'STDDEV', hint: 'Standard deviation' },
  { key: 'VARIANCE', label: 'VARIANCE', hint: 'Variance of values' },
]

const COMMON_WINDOW_FUNCTIONS = [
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
]

const COMMON_CONDITIONAL = [
  { key: 'CASE', label: 'CASE', hint: 'CASE WHEN ... THEN ... END' },
  { key: 'CUSTOM', label: 'Custom', hint: 'Write a custom expression' },
]

const COMMON_OPTIONAL_FIELDS = [
  { key: 'schema', label: 'Schema' },
  { key: 'database', label: 'Database' },
  { key: 'alias', label: 'Alias' },
  { key: 'comment', label: 'Comment' },
]

/* ── Dialect configs ── */

const DIALECT_CONFIGS = {
  snowflake: {
    id: 'snowflake',
    label: 'Snowflake',
    icon: Snowflake,
    description: 'Snowflake Data Cloud — warehouses, stages, Iceberg, dynamic tables',
    gradient: 'from-sky-500 to-cyan-400',
    ring: 'ring-sky-400/50',
    iconColor: 'text-sky-400',
    sqlDialect: 'snowflake',

    objectTypes: [
      { key: 'TABLE', label: 'Table' },
      { key: 'VIEW', label: 'View' },
      { key: 'MATERIALIZED_VIEW', label: 'Materialized View' },
      { key: 'ICEBERG', label: 'Iceberg Table' },
      { key: 'EXTERNAL_TABLE', label: 'External Table' },
      { key: 'DYNAMIC_TABLE', label: 'Dynamic Table' },
      { key: 'MERGE', label: 'Merge Statement' },
      { key: 'TRUNCATE', label: 'Truncate Statement' },
      { key: 'CTE', label: 'CTE (Common Table Expression)' },
    ],

    dataTypes: [
      'VARCHAR', 'STRING', 'TEXT', 'CHAR',
      'NUMBER', 'INT', 'INTEGER', 'BIGINT', 'SMALLINT', 'TINYINT',
      'FLOAT', 'DOUBLE', 'DECIMAL', 'NUMERIC',
      'BOOLEAN',
      'DATE', 'TIME', 'TIMESTAMP', 'TIMESTAMP_LTZ', 'TIMESTAMP_NTZ', 'TIMESTAMP_TZ',
      'VARIANT', 'OBJECT', 'ARRAY',
      'BINARY', 'VARBINARY',
      'GEOGRAPHY', 'GEOMETRY',
    ],

    functions: [
      ...COMMON_AGGREGATE_FUNCTIONS,
      { key: 'LISTAGG', label: 'LISTAGG', hint: 'Concatenate values' },
      { key: 'MEDIAN', label: 'MEDIAN', hint: 'Median value' },
      ...COMMON_WINDOW_FUNCTIONS,
      ...COMMON_CONDITIONAL,
      { key: 'IFF', label: 'IFF', hint: 'IFF(condition, true_val, false_val)' },
    ],

    optionalFields: [
      { key: 'alias', label: 'Alias' },
      { key: 'comment', label: 'Comment' },
      { key: 'cluster_by', label: 'Cluster By' },
      { key: 'copy_grants', label: 'Copy Grants' },
      { key: 'tags', label: 'Tags' },
    ],

    joinTypes: COMMON_JOIN_TYPES,

    setOperations: COMMON_SET_OPERATIONS,

    validation: {
      allowSpacesInNames: true,
      maxIdentifierLength: 255,
      quoteChar: '"',
    },

    ddlTemplates: {
      TABLE: (name, cols) => `CREATE OR REPLACE TABLE ${name} (\n${cols}\n);`,
      VIEW: (name, body) => `CREATE OR REPLACE VIEW ${name} AS\n${body};`,
      MATERIALIZED_VIEW: (name, body) => `CREATE OR REPLACE MATERIALIZED VIEW ${name} AS\n${body};`,
      ICEBERG: (name, cols) => `CREATE OR REPLACE ICEBERG TABLE ${name} (\n${cols}\n);`,
      EXTERNAL_TABLE: (name, cols) => `CREATE OR REPLACE EXTERNAL TABLE ${name} (\n${cols}\n);`,
      DYNAMIC_TABLE: (name, body, opts) => `CREATE OR REPLACE DYNAMIC TABLE ${name}\n  TARGET_LAG = '${opts?.targetLag || '1 hour'}'\n  WAREHOUSE = ${opts?.warehouse || 'MY_WH'}\nAS\n${body};`,
    },

    connection: {
      label: 'Snowflake Connection',
      placeholder: 'DB.SCHEMA.TABLE',
      fetchLabel: 'Fetch',
      hint: 'Board-level connection coming soon',
    },
  },

  postgresql: {
    id: 'postgresql',
    label: 'PostgreSQL',
    icon: Database,
    description: 'PostgreSQL — extensions, foreign tables, inheritance, advanced types',
    gradient: 'from-indigo-500 to-blue-400',
    ring: 'ring-indigo-400/50',
    iconColor: 'text-indigo-400',
    sqlDialect: 'postgres',

    objectTypes: [
      { key: 'TABLE', label: 'Table' },
      { key: 'VIEW', label: 'View' },
      { key: 'MATERIALIZED_VIEW', label: 'Materialized View' },
      { key: 'FOREIGN_TABLE', label: 'Foreign Table' },
      { key: 'TRUNCATE', label: 'Truncate Statement' },
      { key: 'CTE', label: 'CTE (Common Table Expression)' },
    ],

    dataTypes: [
      'VARCHAR', 'TEXT', 'CHAR', 'CHARACTER VARYING',
      'INTEGER', 'INT', 'BIGINT', 'SMALLINT',
      'NUMERIC', 'DECIMAL', 'REAL', 'DOUBLE PRECISION',
      'BOOLEAN',
      'DATE', 'TIME', 'TIMESTAMP', 'TIMESTAMPTZ', 'INTERVAL',
      'JSON', 'JSONB',
      'UUID',
      'BYTEA',
      'INET', 'CIDR', 'MACADDR',
      'POINT', 'LINE', 'POLYGON', 'CIRCLE', 'BOX',
      'TSVECTOR', 'TSQUERY',
      'SERIAL', 'BIGSERIAL',
      'ARRAY',
    ],

    functions: [
      ...COMMON_AGGREGATE_FUNCTIONS,
      { key: 'STRING_AGG', label: 'STRING_AGG', hint: 'Concatenate values with separator' },
      { key: 'ARRAY_AGG', label: 'ARRAY_AGG', hint: 'Aggregate into array' },
      { key: 'BOOL_AND', label: 'BOOL_AND', hint: 'True if all true' },
      { key: 'BOOL_OR', label: 'BOOL_OR', hint: 'True if any true' },
      ...COMMON_WINDOW_FUNCTIONS,
      ...COMMON_CONDITIONAL,
      { key: 'COALESCE', label: 'COALESCE', hint: 'First non-null value' },
      { key: 'NULLIF', label: 'NULLIF', hint: 'Null if values equal' },
    ],

    optionalFields: [
      ...COMMON_OPTIONAL_FIELDS,
      { key: 'tablespace', label: 'Tablespace' },
      { key: 'inherits', label: 'Inherits' },
    ],

    joinTypes: [
      ...COMMON_JOIN_TYPES,
      { key: 'NATURAL JOIN', label: 'NATURAL JOIN' },
    ],

    setOperations: COMMON_SET_OPERATIONS,

    validation: {
      allowSpacesInNames: true,
      maxIdentifierLength: 63,
      quoteChar: '"',
    },

    ddlTemplates: {
      TABLE: (name, cols) => `CREATE TABLE ${name} (\n${cols}\n);`,
      VIEW: (name, body) => `CREATE OR REPLACE VIEW ${name} AS\n${body};`,
      MATERIALIZED_VIEW: (name, body) => `CREATE MATERIALIZED VIEW ${name} AS\n${body};`,
      FOREIGN_TABLE: (name, cols) => `CREATE FOREIGN TABLE ${name} (\n${cols}\n)\nSERVER server_name;`,
    },

    connection: {
      label: 'PostgreSQL Connection',
      placeholder: 'host:5432/dbname',
      fetchLabel: 'Fetch',
      hint: 'Board-level connection coming soon',
    },
  },

  mysql: {
    id: 'mysql',
    label: 'MySQL',
    icon: Cylinder,
    description: 'MySQL — engines, charsets, partitions, replication-friendly schemas',
    gradient: 'from-orange-500 to-amber-400',
    ring: 'ring-orange-400/50',
    iconColor: 'text-orange-400',
    sqlDialect: 'mysql',

    objectTypes: [
      { key: 'TABLE', label: 'Table' },
      { key: 'VIEW', label: 'View' },
      { key: 'TRUNCATE', label: 'Truncate Statement' },
      { key: 'CTE', label: 'CTE (Common Table Expression)' },
    ],

    dataTypes: [
      'VARCHAR', 'CHAR', 'TEXT', 'TINYTEXT', 'MEDIUMTEXT', 'LONGTEXT',
      'INT', 'INTEGER', 'BIGINT', 'SMALLINT', 'TINYINT', 'MEDIUMINT',
      'FLOAT', 'DOUBLE', 'DECIMAL', 'NUMERIC',
      'BOOLEAN', 'BOOL',
      'DATE', 'TIME', 'DATETIME', 'TIMESTAMP', 'YEAR',
      'JSON',
      'BLOB', 'TINYBLOB', 'MEDIUMBLOB', 'LONGBLOB',
      'BINARY', 'VARBINARY',
      'ENUM', 'SET',
      'GEOMETRY', 'POINT', 'LINESTRING', 'POLYGON',
    ],

    functions: [
      ...COMMON_AGGREGATE_FUNCTIONS,
      { key: 'GROUP_CONCAT', label: 'GROUP_CONCAT', hint: 'Concatenate values in group' },
      ...COMMON_WINDOW_FUNCTIONS,
      ...COMMON_CONDITIONAL,
      { key: 'IF', label: 'IF', hint: 'IF(condition, true_val, false_val)' },
      { key: 'IFNULL', label: 'IFNULL', hint: 'Return value if not null' },
    ],

    optionalFields: [
      ...COMMON_OPTIONAL_FIELDS,
      { key: 'engine', label: 'Engine' },
      { key: 'charset', label: 'Character Set' },
      { key: 'collation', label: 'Collation' },
    ],

    joinTypes: [
      ...COMMON_JOIN_TYPES,
      { key: 'STRAIGHT_JOIN', label: 'STRAIGHT_JOIN' },
    ],

    setOperations: [
      { key: 'UNION ALL', label: 'UNION ALL' },
      { key: 'UNION', label: 'UNION' },
      { key: 'INTERSECT', label: 'INTERSECT' },
      { key: 'EXCEPT', label: 'EXCEPT' },
    ],

    validation: {
      allowSpacesInNames: false,
      maxIdentifierLength: 64,
      quoteChar: '`',
    },

    ddlTemplates: {
      TABLE: (name, cols, opts) =>
        `CREATE TABLE ${name} (\n${cols}\n)${opts?.engine ? ` ENGINE=${opts.engine}` : ''}${opts?.charset ? ` DEFAULT CHARSET=${opts.charset}` : ''};`,
      VIEW: (name, body) => `CREATE OR REPLACE VIEW ${name} AS\n${body};`,
    },

    connection: {
      label: 'MySQL Connection',
      placeholder: 'host:3306/dbname',
      fetchLabel: 'Fetch',
      hint: 'Board-level connection coming soon',
    },
  },

  bigquery: {
    id: 'bigquery',
    label: 'BigQuery',
    icon: Cloud,
    description: 'Google BigQuery — datasets, partitioned tables, nested structs, ML',
    gradient: 'from-emerald-500 to-teal-400',
    ring: 'ring-emerald-400/50',
    iconColor: 'text-emerald-400',
    sqlDialect: 'bigquery',

    objectTypes: [
      { key: 'TABLE', label: 'Table' },
      { key: 'VIEW', label: 'View' },
      { key: 'MATERIALIZED_VIEW', label: 'Materialized View' },
      { key: 'EXTERNAL_TABLE', label: 'External Table' },
      { key: 'TRUNCATE', label: 'Truncate Statement' },
      { key: 'CTE', label: 'CTE (Common Table Expression)' },
    ],

    dataTypes: [
      'STRING',
      'INT64', 'FLOAT64', 'NUMERIC', 'BIGNUMERIC',
      'BOOL',
      'DATE', 'TIME', 'DATETIME', 'TIMESTAMP',
      'BYTES',
      'GEOGRAPHY',
      'JSON',
      'STRUCT', 'ARRAY',
      'INTERVAL',
    ],

    functions: [
      ...COMMON_AGGREGATE_FUNCTIONS,
      { key: 'STRING_AGG', label: 'STRING_AGG', hint: 'Concatenate values with separator' },
      { key: 'ARRAY_AGG', label: 'ARRAY_AGG', hint: 'Aggregate into array' },
      { key: 'COUNTIF', label: 'COUNTIF', hint: 'Count rows matching condition' },
      { key: 'SAFE_DIVIDE', label: 'SAFE_DIVIDE', hint: 'Division returning null on zero' },
      { key: 'APPROX_COUNT_DISTINCT', label: 'APPROX_COUNT_DISTINCT', hint: 'Approximate distinct count' },
      ...COMMON_WINDOW_FUNCTIONS,
      ...COMMON_CONDITIONAL,
      { key: 'IF', label: 'IF', hint: 'IF(condition, true_val, false_val)' },
      { key: 'COALESCE', label: 'COALESCE', hint: 'First non-null value' },
    ],

    optionalFields: [
      ...COMMON_OPTIONAL_FIELDS,
      { key: 'partition_by', label: 'Partition By' },
      { key: 'cluster_by', label: 'Cluster By' },
      { key: 'options', label: 'Options' },
    ],

    joinTypes: COMMON_JOIN_TYPES,

    setOperations: COMMON_SET_OPERATIONS,

    validation: {
      allowSpacesInNames: false,
      maxIdentifierLength: 1024,
      quoteChar: '`',
    },

    ddlTemplates: {
      TABLE: (name, cols, opts) => {
        let ddl = `CREATE OR REPLACE TABLE ${name} (\n${cols}\n)`
        if (opts?.partition_by) ddl += `\nPARTITION BY ${opts.partition_by}`
        if (opts?.cluster_by) ddl += `\nCLUSTER BY ${opts.cluster_by}`
        return ddl + ';'
      },
      VIEW: (name, body) => `CREATE OR REPLACE VIEW ${name} AS\n${body};`,
      MATERIALIZED_VIEW: (name, body) => `CREATE MATERIALIZED VIEW ${name} AS\n${body};`,
      EXTERNAL_TABLE: (name, cols) => `CREATE OR REPLACE EXTERNAL TABLE ${name} (\n${cols}\n)\nOPTIONS ();`,
    },

    connection: {
      label: 'BigQuery Connection',
      placeholder: 'project.dataset.table',
      fetchLabel: 'Fetch',
      hint: 'Board-level connection coming soon',
    },
  },
}

/* ── Helpers ── */

/** All SQL dialect board type IDs */
export const SQL_DIALECT_IDS = Object.keys(DIALECT_CONFIGS)

/** Check if a board type is any SQL dialect */
export function isSqlDialect(boardType) {
  return boardType in DIALECT_CONFIGS
}

/** Map any board type to its category: 'task', 'sql', or 'airflow' */
export function getBoardCategory(boardType) {
  if (boardType === 'task') return 'task'
  if (boardType === 'airflow') return 'airflow'
  if (boardType in DIALECT_CONFIGS) return 'sql'
  return 'task' // fallback
}

/** Get config for a dialect board type. Returns snowflake config as fallback. */
export function getDialectConfig(boardType) {
  return DIALECT_CONFIGS[boardType] || DIALECT_CONFIGS.snowflake
}

/** Get all dialect configs as an array (for BoardTypeModal) */
export function getAllDialectConfigs() {
  return Object.values(DIALECT_CONFIGS)
}

/** Map a sqlglot dialect string back to a board type id */
export function boardTypeFromSqlDialect(sqlDialect) {
  for (const cfg of Object.values(DIALECT_CONFIGS)) {
    if (cfg.sqlDialect === sqlDialect) return cfg.id
  }
  return 'snowflake'
}

export default DIALECT_CONFIGS
