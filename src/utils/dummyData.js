/* ── Dummy Data Generator ──────────────────────────────────────
 * Generates realistic sample rows based on column names and types.
 * Purely client-side — no DB connection needed.
 * Supports paginated generation via offset parameter.
 * ──────────────────────────────────────────────────────────── */

export const PAGE_SIZE = 50

const FIRST_NAMES = ['Alice', 'Bob', 'Charlie', 'Diana', 'Eve', 'Frank', 'Grace', 'Hank', 'Ivy', 'Jack', 'Karen', 'Leo', 'Mia', 'Noah', 'Olivia', 'Pete', 'Quinn', 'Rose', 'Sam', 'Tina']
const LAST_NAMES = ['Smith', 'Johnson', 'Brown', 'Davis', 'Wilson', 'Moore', 'Taylor', 'Anderson', 'Thomas', 'Jackson']
const DOMAINS = ['example.com', 'mail.co', 'test.org', 'demo.io', 'corp.net']
const STATUSES = ['active', 'inactive', 'pending', 'archived', 'completed']
const REGIONS = ['US-East', 'US-West', 'EU-West', 'EU-Central', 'APAC', 'LATAM']
const COUNTRIES = ['USA', 'Canada', 'UK', 'Germany', 'France', 'Japan', 'Australia', 'Brazil', 'India', 'Mexico']
const CATEGORIES = ['Electronics', 'Clothing', 'Food', 'Books', 'Sports', 'Home', 'Health', 'Toys']
const TYPES = ['standard', 'premium', 'basic', 'enterprise', 'trial']

function rand(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min }
function pick(arr) { return arr[rand(0, arr.length - 1)] }
function randFloat(min, max, decimals = 2) { return +(Math.random() * (max - min) + min).toFixed(decimals) }
function randBool() { return Math.random() > 0.5 }

function randDate() {
  const d = new Date()
  d.setDate(d.getDate() - rand(1, 365))
  return d.toISOString().slice(0, 10)
}
function randTimestamp() {
  const d = new Date()
  d.setDate(d.getDate() - rand(1, 365))
  d.setHours(rand(0, 23), rand(0, 59), rand(0, 59))
  return d.toISOString().replace('T', ' ').slice(0, 19)
}

/** Infer a value generator based on column name + declared type. */
function makeGenerator(colName, colType) {
  const name = (colName || '').toLowerCase()
  const type = (colType || '').toUpperCase()

  // ── Name-based heuristics (highest priority) ──
  if (name === 'id' || name.endsWith('_id') || name === 'surrogate_key')
    return (i) => i + 1
  if (name === 'email' || name.includes('email'))
    return (i) => `${pick(FIRST_NAMES).toLowerCase()}${i}@${pick(DOMAINS)}`
  if (name === 'name' || name === 'full_name' || name === 'customer_name' || name === 'user_name' || name === 'username')
    return () => `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`
  if (name === 'first_name' || name === 'fname')
    return () => pick(FIRST_NAMES)
  if (name === 'last_name' || name === 'lname' || name === 'surname')
    return () => pick(LAST_NAMES)
  if (name.includes('status'))
    return () => pick(STATUSES)
  if (name.includes('region'))
    return () => pick(REGIONS)
  if (name.includes('country'))
    return () => pick(COUNTRIES)
  if (name.includes('category') || name === 'cat')
    return () => pick(CATEGORIES)
  if (name.includes('type') || name === 'tier' || name === 'plan')
    return () => pick(TYPES)
  if (name.includes('is_') || name.startsWith('has_') || name === 'active' || name === 'enabled' || name === 'is_current')
    return () => randBool()
  if (name.includes('amount') || name.includes('price') || name.includes('cost') || name.includes('revenue') || name.includes('salary') || name.includes('total'))
    return () => randFloat(10, 9999)
  if (name.includes('quantity') || name === 'qty' || name === 'count')
    return () => rand(1, 500)
  if (name === 'sku')
    return (i) => `SKU-${String(i + 1001).padStart(5, '0')}`
  if (name.includes('phone'))
    return () => `+1-${rand(200, 999)}-${rand(100, 999)}-${rand(1000, 9999)}`
  if (name.includes('address'))
    return (i) => `${rand(100, 9999)} ${pick(['Main', 'Oak', 'Elm', 'Pine', 'Maple'])} St #${i + 1}`
  if (name === 'rn' || name === 'row_number' || name === 'rank')
    return (i) => i + 1
  if (name.includes('snapshot') || name.includes('loaded_at') || name.includes('created_at') || name.includes('updated_at') || name.includes('valid_from'))
    return () => randTimestamp()
  if (name === 'valid_to')
    return (i) => i % 3 === 0 ? null : randTimestamp()
  if (name.includes('date') || name.includes('_dt'))
    return () => randDate()
  if (name === 'quarter')
    return () => pick(['Q1', 'Q2', 'Q3', 'Q4'])

  // ── Type-based fallbacks ──
  if (/^(NUMBER|INT|INTEGER|BIGINT|SMALLINT|TINYINT)$/i.test(type))
    return () => rand(1, 10000)
  if (/^(FLOAT|DOUBLE|DECIMAL|NUMERIC)$/i.test(type))
    return () => randFloat(0.01, 9999.99)
  if (/^BOOLEAN$/i.test(type))
    return () => randBool()
  if (/^DATE$/i.test(type))
    return () => randDate()
  if (/^(TIME|TIMESTAMP|TIMESTAMP_NTZ|TIMESTAMP_LTZ|TIMESTAMP_TZ)$/i.test(type))
    return () => randTimestamp()
  if (/^(VARIANT|OBJECT)$/i.test(type))
    return (i) => `{"key_${i}": ${rand(1, 100)}}`
  if (/^ARRAY$/i.test(type))
    return (i) => `[${rand(1, 10)}, ${rand(11, 50)}, ${rand(51, 100)}]`
  if (/^(VARCHAR|STRING|TEXT|CHAR)$/i.test(type))
    return (i) => `value_${i + 1}`

  // ── Absolute fallback ──
  return (i) => `val_${i + 1}`
}

/**
 * Generate dummy rows for a set of columns.
 *
 * @param {string[]} columns     - Column names
 * @param {Object}   columnTypes - Map of colName → type string (e.g. { id: 'NUMBER', name: 'VARCHAR' })
 * @param {number}   rowCount    - How many rows to generate (default PAGE_SIZE)
 * @param {number}   offset      - Global row offset for pagination (default 0)
 * @returns {{ columns: string[], rows: any[][] }}
 */
export function generateDummyRows(columns, columnTypes = {}, rowCount = PAGE_SIZE, offset = 0) {
  if (!columns || columns.length === 0) return { columns: [], rows: [] }

  const generators = columns.map((col) => makeGenerator(col, columnTypes[col]))
  const nullRate = 0.05

  const rows = []
  for (let i = 0; i < rowCount; i++) {
    const globalIdx = offset + i
    const row = generators.map((gen, ci) => {
      // Never null for id-like columns (first column or *_id)
      const name = columns[ci].toLowerCase()
      const isId = name === 'id' || name.endsWith('_id') || name === 'surrogate_key' || name === 'rn'
      if (!isId && Math.random() < nullRate) return null
      return gen(globalIdx)
    })
    rows.push(row)
  }
  return { columns, rows }
}
