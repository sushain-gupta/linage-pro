/**
 * SQL template builders for the Toolbar template menu.
 * Each template has a `build(cx, cy)` that returns `{ nodes, edges }`.
 */

export const sqlTemplates = [
  {
    label: 'Source \u2192 View',
    desc: 'Source table feeding a view',
    build: (cx, cy) => {
      const ts = Date.now()
      const srcId = `tpl_${ts}_src`
      const viewId = `tpl_${ts}_view`
      return {
        nodes: [
          { id: srcId, type: 'custom', position: { x: cx - 200, y: cy }, data: { label: 'source_table', color: '#10b981', nodeType: 'table', objectType: 'TABLE', columns: ['id', 'name', 'created_at'], availableColumns: [], selectedColumns: [], expressions: [], snowflakeRef: '', orderBy: [], limit: null, having: '', distinct: false, columnTypes: { id: 'NUMBER', name: 'VARCHAR', created_at: 'TIMESTAMP_NTZ' }, targetLag: '', warehouse: '' } },
          { id: viewId, type: 'custom', position: { x: cx + 100, y: cy }, data: { label: 'my_view', color: '#6366f1', nodeType: 'table', objectType: 'VIEW', columns: [], availableColumns: [], selectedColumns: ['*'], expressions: [], snowflakeRef: '', orderBy: [], limit: null, having: '', distinct: false, columnTypes: {}, targetLag: '', warehouse: '' } },
        ],
        edges: [
          { id: `e-${srcId}-${viewId}`, source: srcId, target: viewId, type: 'default', style: { strokeWidth: 2 }, data: { dotted: false, type: 'default', joinType: '', joinConditions: [], showAnnotation: false, setOperation: '' } },
        ],
      }
    },
  },
  {
    label: 'Join Two Sources',
    desc: 'Two sources joined into one table',
    build: (cx, cy) => {
      const ts = Date.now()
      const src1 = `tpl_${ts}_a`
      const src2 = `tpl_${ts}_b`
      const dest = `tpl_${ts}_join`
      return {
        nodes: [
          { id: src1, type: 'custom', position: { x: cx - 200, y: cy - 80 }, data: { label: 'orders', color: '#10b981', nodeType: 'table', objectType: 'TABLE', columns: ['order_id', 'customer_id', 'amount'], availableColumns: [], selectedColumns: [], expressions: [], snowflakeRef: '', orderBy: [], limit: null, having: '', distinct: false, columnTypes: { order_id: 'NUMBER', customer_id: 'NUMBER', amount: 'DECIMAL' }, targetLag: '', warehouse: '' } },
          { id: src2, type: 'custom', position: { x: cx - 200, y: cy + 80 }, data: { label: 'customers', color: '#10b981', nodeType: 'table', objectType: 'TABLE', columns: ['customer_id', 'name', 'email'], availableColumns: [], selectedColumns: [], expressions: [], snowflakeRef: '', orderBy: [], limit: null, having: '', distinct: false, columnTypes: { customer_id: 'NUMBER', name: 'VARCHAR', email: 'VARCHAR' }, targetLag: '', warehouse: '' } },
          { id: dest, type: 'custom', position: { x: cx + 150, y: cy }, data: { label: 'order_details', color: '#f59e0b', nodeType: 'table', objectType: 'TABLE', columns: [], availableColumns: [], selectedColumns: ['*'], expressions: [], snowflakeRef: '', orderBy: [], limit: null, having: '', distinct: false, columnTypes: {}, targetLag: '', warehouse: '' } },
        ],
        edges: [
          { id: `e-${src1}-${dest}`, source: src1, target: dest, type: 'default', style: { strokeWidth: 2 }, data: { dotted: false, type: 'default', joinType: '', joinConditions: [], showAnnotation: false, setOperation: '' } },
          { id: `e-${src2}-${dest}`, source: src2, target: dest, type: 'default', style: { strokeWidth: 2 }, data: { dotted: false, type: 'default', joinType: 'LEFT JOIN', joinConditions: [{ left: 'orders.customer_id', right: 'customers.customer_id', operator: 'AND', compOp: '=' }], showAnnotation: true, setOperation: '' } },
        ],
      }
    },
  },
  {
    label: 'Staging \u2192 Fact',
    desc: 'ETL staging to fact table with aggregation',
    build: (cx, cy) => {
      const ts = Date.now()
      const raw = `tpl_${ts}_raw`
      const stg = `tpl_${ts}_stg`
      const fact = `tpl_${ts}_fact`
      return {
        nodes: [
          { id: raw, type: 'custom', position: { x: cx - 350, y: cy }, data: { label: 'raw_events', color: '#10b981', nodeType: 'table', objectType: 'TABLE', columns: ['event_id', 'user_id', 'event_type', 'amount', 'event_ts'], availableColumns: [], selectedColumns: [], expressions: [], snowflakeRef: '', orderBy: [], limit: null, having: '', distinct: false, columnTypes: { event_id: 'NUMBER', user_id: 'NUMBER', event_type: 'VARCHAR', amount: 'DECIMAL', event_ts: 'TIMESTAMP_NTZ' }, targetLag: '', warehouse: '' } },
          { id: stg, type: 'custom', position: { x: cx - 50, y: cy }, data: { label: 'stg_events', color: '#6366f1', nodeType: 'table', objectType: 'VIEW', columns: [], availableColumns: [], selectedColumns: ['*'], expressions: [], snowflakeRef: '', where: "event_type = 'purchase'", orderBy: [], limit: null, having: '', distinct: false, columnTypes: {}, targetLag: '', warehouse: '' } },
          { id: fact, type: 'custom', position: { x: cx + 250, y: cy }, data: { label: 'fact_purchases', color: '#f59e0b', nodeType: 'table', objectType: 'TABLE', columns: [], availableColumns: [], selectedColumns: ['user_id'], expressions: ['SUM(amount) AS total_amount', 'COUNT(*) AS purchase_count'], snowflakeRef: '', groupBy: ['user_id'], orderBy: [], limit: null, having: '', distinct: false, columnTypes: {}, targetLag: '', warehouse: '' } },
        ],
        edges: [
          { id: `e-${raw}-${stg}`, source: raw, target: stg, type: 'default', style: { strokeWidth: 2 }, data: { dotted: false, type: 'default', joinType: '', joinConditions: [], showAnnotation: false, setOperation: '' } },
          { id: `e-${stg}-${fact}`, source: stg, target: fact, type: 'default', style: { strokeWidth: 2 }, data: { dotted: false, type: 'default', joinType: '', joinConditions: [], showAnnotation: false, setOperation: '' } },
        ],
      }
    },
  },
  {
    label: 'Union Two Sources',
    desc: 'Combine two tables with UNION ALL',
    build: (cx, cy) => {
      const ts = Date.now()
      const src1 = `tpl_${ts}_us1`
      const src2 = `tpl_${ts}_us2`
      const dest = `tpl_${ts}_union`
      return {
        nodes: [
          { id: src1, type: 'custom', position: { x: cx - 200, y: cy - 80 }, data: { label: 'us_customers', color: '#10b981', nodeType: 'table', objectType: 'TABLE', columns: ['id', 'name', 'region'], availableColumns: [], selectedColumns: [], expressions: [], snowflakeRef: '', orderBy: [], limit: null, having: '', distinct: false, columnTypes: { id: 'NUMBER', name: 'VARCHAR', region: 'VARCHAR' }, targetLag: '', warehouse: '' } },
          { id: src2, type: 'custom', position: { x: cx - 200, y: cy + 80 }, data: { label: 'eu_customers', color: '#10b981', nodeType: 'table', objectType: 'TABLE', columns: ['id', 'name', 'region'], availableColumns: [], selectedColumns: [], expressions: [], snowflakeRef: '', orderBy: [], limit: null, having: '', distinct: false, columnTypes: { id: 'NUMBER', name: 'VARCHAR', region: 'VARCHAR' }, targetLag: '', warehouse: '' } },
          { id: dest, type: 'custom', position: { x: cx + 150, y: cy }, data: { label: 'all_customers', color: '#f59e0b', nodeType: 'table', objectType: 'TABLE', columns: [], availableColumns: [], selectedColumns: ['*'], expressions: [], snowflakeRef: '', orderBy: [], limit: null, having: '', distinct: false, columnTypes: {}, targetLag: '', warehouse: '' } },
        ],
        edges: [
          { id: `e-${src1}-${dest}`, source: src1, target: dest, type: 'default', style: { strokeWidth: 2 }, data: { dotted: false, type: 'default', joinType: '', joinConditions: [], showAnnotation: false, setOperation: '' } },
          { id: `e-${src2}-${dest}`, source: src2, target: dest, type: 'default', style: { strokeWidth: 2 }, data: { dotted: false, type: 'default', joinType: '', joinConditions: [], showAnnotation: false, setOperation: 'UNION ALL' } },
        ],
      }
    },
  },
  {
    label: 'Dynamic Table',
    desc: 'Source feeding a dynamic table with lag',
    build: (cx, cy) => {
      const ts = Date.now()
      const src = `tpl_${ts}_dsrc`
      const dt = `tpl_${ts}_dt`
      return {
        nodes: [
          { id: src, type: 'custom', position: { x: cx - 200, y: cy }, data: { label: 'raw_data', color: '#10b981', nodeType: 'table', objectType: 'TABLE', columns: ['id', 'value', 'updated_at'], availableColumns: [], selectedColumns: [], expressions: [], snowflakeRef: '', orderBy: [], limit: null, having: '', distinct: false, columnTypes: { id: 'NUMBER', value: 'VARIANT', updated_at: 'TIMESTAMP_NTZ' }, targetLag: '', warehouse: '' } },
          { id: dt, type: 'custom', position: { x: cx + 100, y: cy }, data: { label: 'live_metrics', color: '#8b5cf6', nodeType: 'table', objectType: 'DYNAMIC_TABLE', columns: [], availableColumns: [], selectedColumns: ['*'], expressions: [], snowflakeRef: '', orderBy: [], limit: null, having: '', distinct: false, columnTypes: {}, targetLag: '1 HOUR', warehouse: 'COMPUTE_WH' } },
        ],
        edges: [
          { id: `e-${src}-${dt}`, source: src, target: dt, type: 'default', style: { strokeWidth: 2 }, data: { dotted: false, type: 'default', joinType: '', joinConditions: [], showAnnotation: false, setOperation: '' } },
        ],
      }
    },
  },
  {
    label: 'SCD Type 2',
    desc: 'Slowly changing dimension with history tracking',
    build: (cx, cy) => {
      const ts = Date.now()
      const src = `tpl_${ts}_scd_src`
      const tgt = `tpl_${ts}_scd_tgt`
      return {
        nodes: [
          { id: src, type: 'custom', position: { x: cx - 200, y: cy }, data: { label: 'stg_customer', color: '#10b981', nodeType: 'table', objectType: 'TABLE', columns: ['customer_id', 'name', 'email', 'address'], availableColumns: [], selectedColumns: [], expressions: [], snowflakeRef: '', orderBy: [], limit: null, having: '', distinct: false, columnTypes: { customer_id: 'NUMBER', name: 'VARCHAR', email: 'VARCHAR', address: 'VARCHAR' }, columnConstraints: { customer_id: ['PK', 'NOT_NULL'] }, fkReferences: {}, qualityChecks: {}, targetLag: '', warehouse: '' } },
          { id: tgt, type: 'custom', position: { x: cx + 200, y: cy }, data: { label: 'dim_customer', color: '#f59e0b', nodeType: 'table', objectType: 'TABLE', columns: ['surrogate_key', 'customer_id', 'name', 'email', 'address', 'valid_from', 'valid_to', 'is_current'], availableColumns: [], selectedColumns: ['*'], expressions: [], snowflakeRef: '', orderBy: [], limit: null, having: '', distinct: false, columnTypes: { surrogate_key: 'NUMBER', customer_id: 'NUMBER', name: 'VARCHAR', email: 'VARCHAR', address: 'VARCHAR', valid_from: 'TIMESTAMP_NTZ', valid_to: 'TIMESTAMP_NTZ', is_current: 'BOOLEAN' }, columnConstraints: { surrogate_key: ['PK', 'NOT_NULL'], customer_id: ['NOT_NULL'] }, fkReferences: {}, qualityChecks: { is_current: ['non-null'] }, targetLag: '', warehouse: '', mergeConfig: { matchCondition: 'src.customer_id = tgt.customer_id AND tgt.is_current = TRUE', whenMatched: 'UPDATE SET valid_to = CURRENT_TIMESTAMP(), is_current = FALSE', whenNotMatched: 'INSERT (customer_id, name, email, address, valid_from, valid_to, is_current) VALUES (src.customer_id, src.name, src.email, src.address, CURRENT_TIMESTAMP(), NULL, TRUE)' } } },
        ],
        edges: [
          { id: `e-${src}-${tgt}`, source: src, target: tgt, type: 'default', style: { strokeWidth: 2 }, data: { dotted: false, type: 'default', joinType: '', joinConditions: [], showAnnotation: false, setOperation: '' } },
        ],
      }
    },
  },
  {
    label: 'Pivot / Unpivot',
    desc: 'Pivot rows into columns',
    build: (cx, cy) => {
      const ts = Date.now()
      const src = `tpl_${ts}_piv_src`
      const piv = `tpl_${ts}_piv_out`
      return {
        nodes: [
          { id: src, type: 'custom', position: { x: cx - 200, y: cy }, data: { label: 'sales_data', color: '#10b981', nodeType: 'table', objectType: 'TABLE', columns: ['product_id', 'quarter', 'revenue'], availableColumns: [], selectedColumns: [], expressions: [], snowflakeRef: '', orderBy: [], limit: null, having: '', distinct: false, columnTypes: { product_id: 'NUMBER', quarter: 'VARCHAR', revenue: 'DECIMAL' }, columnConstraints: {}, fkReferences: {}, qualityChecks: { revenue: ['positive'] }, targetLag: '', warehouse: '' } },
          { id: piv, type: 'custom', position: { x: cx + 200, y: cy }, data: { label: 'sales_pivoted', color: '#8b5cf6', nodeType: 'table', objectType: 'VIEW', columns: [], availableColumns: [], selectedColumns: ['product_id'], expressions: ["PIVOT(SUM(revenue) FOR quarter IN ('Q1','Q2','Q3','Q4')) AS p"], snowflakeRef: '', orderBy: [], limit: null, having: '', distinct: false, columnTypes: {}, columnConstraints: {}, fkReferences: {}, qualityChecks: {}, targetLag: '', warehouse: '' } },
        ],
        edges: [
          { id: `e-${src}-${piv}`, source: src, target: piv, type: 'default', style: { strokeWidth: 2 }, data: { dotted: false, type: 'default', joinType: '', joinConditions: [], showAnnotation: false, setOperation: '' } },
        ],
      }
    },
  },
  {
    label: 'Incremental Load',
    desc: 'Watermark-based incremental load pattern',
    build: (cx, cy) => {
      const ts = Date.now()
      const src = `tpl_${ts}_inc_src`
      const stg = `tpl_${ts}_inc_stg`
      const tgt = `tpl_${ts}_inc_tgt`
      return {
        nodes: [
          { id: src, type: 'custom', position: { x: cx - 350, y: cy }, data: { label: 'source_events', color: '#10b981', nodeType: 'table', objectType: 'TABLE', columns: ['event_id', 'payload', 'updated_at'], availableColumns: [], selectedColumns: [], expressions: [], snowflakeRef: '', orderBy: [], limit: null, having: '', distinct: false, columnTypes: { event_id: 'NUMBER', payload: 'VARIANT', updated_at: 'TIMESTAMP_NTZ' }, columnConstraints: { event_id: ['PK'] }, fkReferences: {}, qualityChecks: { updated_at: ['non-null'] }, targetLag: '', warehouse: '' } },
          { id: stg, type: 'custom', position: { x: cx - 50, y: cy }, data: { label: 'stg_incremental', color: '#6366f1', nodeType: 'table', objectType: 'VIEW', columns: [], availableColumns: [], selectedColumns: ['*'], expressions: [], snowflakeRef: '', where: "updated_at > (SELECT MAX(loaded_at) FROM target_events)", orderBy: [], limit: null, having: '', distinct: false, columnTypes: {}, columnConstraints: {}, fkReferences: {}, qualityChecks: {}, targetLag: '', warehouse: '' } },
          { id: tgt, type: 'custom', position: { x: cx + 250, y: cy }, data: { label: 'target_events', color: '#f59e0b', nodeType: 'table', objectType: 'TABLE', columns: [], availableColumns: [], selectedColumns: ['*'], expressions: ['CURRENT_TIMESTAMP() AS loaded_at'], snowflakeRef: '', orderBy: [], limit: null, having: '', distinct: false, columnTypes: {}, columnConstraints: {}, fkReferences: {}, qualityChecks: {}, targetLag: '', warehouse: '' } },
        ],
        edges: [
          { id: `e-${src}-${stg}`, source: src, target: stg, type: 'default', style: { strokeWidth: 2 }, data: { dotted: false, type: 'default', joinType: '', joinConditions: [], showAnnotation: false, setOperation: '' } },
          { id: `e-${stg}-${tgt}`, source: stg, target: tgt, type: 'default', style: { strokeWidth: 2 }, data: { dotted: false, type: 'default', joinType: '', joinConditions: [], showAnnotation: false, setOperation: '' } },
        ],
      }
    },
  },
  {
    label: 'Deduplication',
    desc: 'Remove duplicates using ROW_NUMBER',
    build: (cx, cy) => {
      const ts = Date.now()
      const src = `tpl_${ts}_dup_src`
      const dedup = `tpl_${ts}_dup_out`
      return {
        nodes: [
          { id: src, type: 'custom', position: { x: cx - 200, y: cy }, data: { label: 'raw_records', color: '#10b981', nodeType: 'table', objectType: 'TABLE', columns: ['id', 'email', 'value', 'created_at'], availableColumns: [], selectedColumns: [], expressions: [], snowflakeRef: '', orderBy: [], limit: null, having: '', distinct: false, columnTypes: { id: 'NUMBER', email: 'VARCHAR', value: 'DECIMAL', created_at: 'TIMESTAMP_NTZ' }, columnConstraints: {}, fkReferences: {}, qualityChecks: {}, targetLag: '', warehouse: '' } },
          { id: dedup, type: 'custom', position: { x: cx + 200, y: cy }, data: { label: 'deduped_records', color: '#8b5cf6', nodeType: 'table', objectType: 'VIEW', columns: [], availableColumns: [], selectedColumns: ['*'], expressions: ['ROW_NUMBER() OVER (PARTITION BY email ORDER BY created_at DESC) AS rn'], snowflakeRef: '', where: 'rn = 1', orderBy: [], limit: null, having: '', distinct: false, columnTypes: {}, columnConstraints: {}, fkReferences: {}, qualityChecks: {}, targetLag: '', warehouse: '' } },
        ],
        edges: [
          { id: `e-${src}-${dedup}`, source: src, target: dedup, type: 'default', style: { strokeWidth: 2 }, data: { dotted: false, type: 'default', joinType: '', joinConditions: [], showAnnotation: false, setOperation: '' } },
        ],
      }
    },
  },
  {
    label: 'Snapshot',
    desc: 'Point-in-time snapshot of source data',
    build: (cx, cy) => {
      const ts = Date.now()
      const src = `tpl_${ts}_snap_src`
      const snap = `tpl_${ts}_snap_out`
      return {
        nodes: [
          { id: src, type: 'custom', position: { x: cx - 200, y: cy }, data: { label: 'live_inventory', color: '#10b981', nodeType: 'table', objectType: 'TABLE', columns: ['sku', 'quantity', 'warehouse_id', 'last_updated'], availableColumns: [], selectedColumns: [], expressions: [], snowflakeRef: '', orderBy: [], limit: null, having: '', distinct: false, columnTypes: { sku: 'VARCHAR', quantity: 'NUMBER', warehouse_id: 'VARCHAR', last_updated: 'TIMESTAMP_NTZ' }, columnConstraints: { sku: ['PK'] }, fkReferences: {}, qualityChecks: { quantity: ['non-null', 'positive'] }, targetLag: '', warehouse: '' } },
          { id: snap, type: 'custom', position: { x: cx + 200, y: cy }, data: { label: 'inventory_snapshot', color: '#f59e0b', nodeType: 'table', objectType: 'TABLE', columns: [], availableColumns: [], selectedColumns: ['*'], expressions: ['CURRENT_TIMESTAMP() AS snapshot_ts'], snowflakeRef: '', orderBy: [], limit: null, having: '', distinct: false, columnTypes: {}, columnConstraints: {}, fkReferences: {}, qualityChecks: {}, targetLag: '', warehouse: '' } },
        ],
        edges: [
          { id: `e-${src}-${snap}`, source: src, target: snap, type: 'default', style: { strokeWidth: 2 }, data: { dotted: false, type: 'default', joinType: '', joinConditions: [], showAnnotation: false, setOperation: '' } },
        ],
      }
    },
  },
  {
    label: 'Truncate Table',
    desc: 'Truncate a table (remove all rows)',
    build: (cx, cy) => {
      const ts = Date.now()
      const tgt = `tpl_${ts}_trunc`
      return {
        nodes: [
          { id: tgt, type: 'custom', position: { x: cx, y: cy }, data: { label: 'target_table', color: '#f43f5e', nodeType: 'table', objectType: 'TRUNCATE', columns: [], availableColumns: [], selectedColumns: [], expressions: [], snowflakeRef: '', orderBy: [], limit: null, having: '', distinct: false, columnTypes: {}, truncateConfig: { ifExists: false }, targetLag: '', warehouse: '' } },
        ],
        edges: [],
      }
    },
  },
]
