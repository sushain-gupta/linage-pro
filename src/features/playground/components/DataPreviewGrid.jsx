import { useRef, useCallback, useState, useMemo, useEffect } from 'react'
import { motion } from 'framer-motion'
import { X, Database, GripHorizontal, Search, Loader2, ArrowUp, ArrowDown, ArrowUpDown } from 'lucide-react'
import { generateDummyRows, PAGE_SIZE } from '../../../utils/dummyData'

const MIN_HEIGHT = 150
const MAX_HEIGHT_VH = 0.6 // 60vh
const DEFAULT_HEIGHT = 280
const SCROLL_THRESHOLD = 100 // px from bottom to trigger next page
const DUMMY_ROW_LIMIT = 1000 // cap for dummy data mode

/**
 * DataPreviewGrid — resizable bottom panel with infinite-scroll data table.
 *
 * Props:
 *  - tableName:      string
 *  - columns:        string[]        (column headers)
 *  - columnTypes:    object           (column name → Snowflake type)
 *  - onClose:        () => void
 *  - panelHeight:    number
 *  - setPanelHeight: (h: number) => void
 */
export default function DataPreviewGrid({ tableName, columns, columnTypes, rows: precomputedRows, onClose, panelHeight, setPanelHeight, leftOffset = 0, rightOffset = 0, dataSource = 'simulated', onDataSourceChange, liveLoading = false, hasSourceTable = false }) {
  const isDragging = useRef(false)
  const height = panelHeight || DEFAULT_HEIGHT
  const [search, setSearch] = useState('')
  const [sortCol, setSortCol] = useState(null)   // column index to sort by
  const [sortDir, setSortDir] = useState(null)    // 'asc' | 'desc' | null

  // ── Paginated row accumulation ──
  const [allRows, setAllRows] = useState([])
  const [loading, setLoading] = useState(false)
  const [hasMore, setHasMore] = useState(true)
  const loadingRef = useRef(false) // guard against concurrent fetches
  const scrollRef = useRef(null)
  const [visibleCount, setVisibleCount] = useState(50) // lazy render limit

  // Keep columns/columnTypes in refs so loadPage never depends on prop identity
  const columnsRef = useRef(columns)
  const columnTypesRef = useRef(columnTypes)
  columnsRef.current = columns
  columnTypesRef.current = columnTypes

  const loadPage = useCallback((offset) => {
    if (precomputedRows) return // precomputed mode — no pagination needed
    if (loadingRef.current || offset >= DUMMY_ROW_LIMIT) {
      if (offset >= DUMMY_ROW_LIMIT) setHasMore(false)
      return
    }
    loadingRef.current = true
    setLoading(true)

    // Use microtask to keep UI responsive (swap with real async fetch later)
    Promise.resolve().then(() => {
      try {
        const remaining = DUMMY_ROW_LIMIT - offset
        const count = Math.min(PAGE_SIZE, remaining)
        const result = generateDummyRows(columnsRef.current, columnTypesRef.current, count, offset)
        const newRows = result?.rows || []
        setAllRows((prev) => [...prev, ...newRows])
        if (newRows.length < PAGE_SIZE || offset + newRows.length >= DUMMY_ROW_LIMIT) setHasMore(false)
      } finally {
        setLoading(false)
        loadingRef.current = false
      }
    })
  }, [precomputedRows]) // stable — no deps, reads from refs

  // Load first page on mount only (key prop on parent forces remount for new tables)
  useEffect(() => {
    setSortCol(null)
    setSortDir(null)
    setVisibleCount(50)
    if (precomputedRows) {
      setAllRows(precomputedRows)
      setHasMore(false)
    } else {
      loadPage(0)
    }
  }, [loadPage, precomputedRows])

  // ── Infinite scroll handler ──
  const handleScroll = useCallback(() => {
    const el = scrollRef.current
    if (!el) return
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - SCROLL_THRESHOLD) {
      // Load more visible rows from already-loaded data
      setVisibleCount((prev) => Math.min(prev + 50, allRows.length))
      // Also trigger next page load for dummy data mode
      if (!loadingRef.current && hasMore) {
        loadPage(allRows.length)
      }
    }
  }, [hasMore, allRows.length, loadPage])

  // ── Column sort toggle ──
  const handleSort = useCallback((colIndex) => {
    if (sortCol === colIndex) {
      // Cycle: asc → desc → none
      if (sortDir === 'asc') setSortDir('desc')
      else { setSortCol(null); setSortDir(null) }
    } else {
      setSortCol(colIndex)
      setSortDir('asc')
    }
  }, [sortCol, sortDir])

  // ── Search filter + sort (client-side across all loaded rows) ──
  const filteredRows = useMemo(() => {
    let rows = allRows
    if (search.trim()) {
      const q = search.toLowerCase()
      rows = rows.filter((row) =>
        row.some((cell) => cell != null && String(cell).toLowerCase().includes(q))
      )
    }
    if (sortCol != null && sortDir) {
      rows = [...rows].sort((a, b) => {
        const av = a[sortCol]
        const bv = b[sortCol]
        if (av == null && bv == null) return 0
        if (av == null) return 1
        if (bv == null) return -1
        if (typeof av === 'number' && typeof bv === 'number') {
          return sortDir === 'asc' ? av - bv : bv - av
        }
        const cmp = String(av).localeCompare(String(bv), undefined, { numeric: true, sensitivity: 'base' })
        return sortDir === 'asc' ? cmp : -cmp
      })
    }
    return rows
  }, [allRows, search, sortCol, sortDir])

  // ── Resize drag ──
  const handleDragStart = useCallback((e) => {
    e.preventDefault()
    isDragging.current = true
    const onMouseMove = (ev) => {
      if (!isDragging.current) return
      const maxH = window.innerHeight * MAX_HEIGHT_VH
      const newHeight = Math.min(maxH, Math.max(MIN_HEIGHT, window.innerHeight - ev.clientY))
      setPanelHeight(newHeight)
    }
    const onMouseUp = () => {
      isDragging.current = false
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }
    document.body.style.cursor = 'row-resize'
    document.body.style.userSelect = 'none'
    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onMouseUp)
  }, [setPanelHeight])

  return (
    <motion.div
      initial={{ y: '100%', opacity: 0.5 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: '100%', opacity: 0 }}
      transition={{ type: 'spring', damping: 28, stiffness: 300 }}
      style={{ height, left: leftOffset, right: rightOffset }}
      className="fixed bottom-0 z-40 flex flex-col
        bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl
        border-t border-slate-200 dark:border-slate-700
        shadow-[0_-4px_24px_rgba(0,0,0,0.08)] dark:shadow-[0_-4px_24px_rgba(0,0,0,0.3)]"
    >
      {/* ── Resize drag handle ── */}
      <div
        onMouseDown={handleDragStart}
        className="absolute top-0 left-0 right-0 h-1.5 cursor-row-resize z-50
          group hover:bg-blue-500/20 active:bg-blue-500/30 transition-colors"
      >
        <div className="absolute top-0 left-1/2 -translate-x-1/2 h-1.5 w-8 flex items-center justify-center
          opacity-0 group-hover:opacity-100 transition-opacity">
          <GripHorizontal size={10} className="text-slate-400 dark:text-slate-500" />
        </div>
      </div>

      {/* ── Header ── */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-slate-200 dark:border-slate-700 shrink-0">
        <div className="flex items-center gap-2">
          <Database className="w-4 h-4 text-blue-500" />
          <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            Data Preview
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">{tableName}</span>
          {columns && columns.length > 0 && (
            <span className="text-[10px] text-slate-400 dark:text-slate-500">
              {columns.length} col{columns.length !== 1 ? 's' : ''} &middot; {filteredRows.length} row{filteredRows.length !== 1 ? 's' : ''}{' '}
              {search.trim() && filteredRows.length !== allRows.length && (
                <>of {allRows.length}</>
              )}
              {hasMore && !search.trim() && '+'}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {/* Simulated / Live toggle */}
          {onDataSourceChange && (
            <div className="flex items-center bg-slate-100 dark:bg-slate-800 rounded-md p-0.5 border border-slate-200 dark:border-slate-700">
              <button
                onClick={() => onDataSourceChange('simulated')}
                className={`px-2 py-0.5 text-[10px] font-medium rounded transition-colors cursor-pointer
                  ${dataSource === 'simulated'
                    ? 'bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-200 shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'}`}
              >
                Simulated
              </button>
              <button
                onClick={() => hasSourceTable && onDataSourceChange('live')}
                disabled={!hasSourceTable}
                title={!hasSourceTable ? 'Live preview is only available for source tables' : 'Fetch real data from database'}
                className={`px-2 py-0.5 text-[10px] font-medium rounded transition-colors
                  ${!hasSourceTable
                    ? 'text-slate-300 dark:text-slate-600 cursor-not-allowed'
                    : dataSource === 'live'
                      ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-sm cursor-pointer'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300 cursor-pointer'}`}
              >
                {liveLoading ? (
                  <span className="flex items-center gap-1">
                    <Loader2 className="w-2.5 h-2.5 animate-spin" />
                    Loading…
                  </span>
                ) : 'Live'}
              </button>
            </div>
          )}
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-400 dark:text-slate-500 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search..."
              className="pl-6 pr-2 py-1 w-40 text-[11px] rounded-md border border-slate-200 dark:border-slate-700
                bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300
                placeholder:text-slate-400 dark:placeholder:text-slate-500
                focus:outline-none focus:ring-1 focus:ring-blue-400 dark:focus:ring-blue-500"
            />
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* ── Table body ── */}
      <div ref={scrollRef} onScroll={handleScroll} className="flex-1 overflow-auto min-h-0">
        {columns && columns.length > 0 ? (
          <table className="w-full text-xs border-collapse">
            <thead className="sticky top-0 z-10">
              <tr>
                <th className="px-3 py-2 text-center font-semibold text-slate-500 dark:text-slate-400
                  border border-slate-200 dark:border-slate-700 w-10
                  sticky left-0 bg-slate-100 dark:bg-slate-800 z-20">
                  #
                </th>
                {columns.map((col, ci) => (
                  <th
                    key={col}
                    onClick={() => handleSort(ci)}
                    className="px-3 py-2 text-left font-semibold text-slate-700 dark:text-slate-300
                      border border-slate-200 dark:border-slate-700 whitespace-nowrap
                      bg-slate-100 dark:bg-slate-800 cursor-pointer select-none
                      hover:bg-slate-200/70 dark:hover:bg-slate-700/70 transition-colors"
                  >
                    <div className="flex items-center gap-1">
                      {col}
                      {sortCol === ci ? (
                        sortDir === 'asc'
                          ? <ArrowUp className="w-3 h-3 text-blue-500" />
                          : <ArrowDown className="w-3 h-3 text-blue-500" />
                      ) : (
                        <ArrowUpDown className="w-3 h-3 text-slate-300 dark:text-slate-600" />
                      )}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredRows.slice(0, visibleCount).map((row, ri) => (
                <tr
                  key={ri}
                  className="hover:bg-blue-50/50 dark:hover:bg-blue-900/10 transition-colors"
                >
                  <td className="px-3 py-1.5 text-center text-slate-400 dark:text-slate-600
                    border border-slate-200 dark:border-slate-700 font-mono
                    sticky left-0 bg-slate-50 dark:bg-slate-900 z-10">
                    {ri + 1}
                  </td>
                  {row.map((cell, ci) => (
                    <td
                      key={ci}
                      className="px-3 py-1.5 text-slate-700 dark:text-slate-300
                        border border-slate-200 dark:border-slate-700
                        whitespace-nowrap max-w-[240px] truncate font-mono"
                      title={cell != null ? String(cell) : ''}
                    >
                      {cell === null || cell === undefined ? (
                        <span className="text-slate-400 dark:text-slate-600 italic">NULL</span>
                      ) : typeof cell === 'boolean' ? (
                        <span className={cell ? 'text-green-600 dark:text-green-400' : 'text-red-500 dark:text-red-400'}>
                          {String(cell)}
                        </span>
                      ) : (
                        String(cell)
                      )}
                    </td>
                  ))}
                </tr>
              ))}

              {/* Loading indicator row */}
              {loading && (
                <tr>
                  <td
                    colSpan={columns.length + 1}
                    className="px-3 py-3 text-center border border-slate-200 dark:border-slate-700"
                  >
                    <div className="flex items-center justify-center gap-2 text-[11px] text-slate-400 dark:text-slate-500">
                      <Loader2 className="w-3 h-3 animate-spin" />
                      Loading more rows...
                    </div>
                  </td>
                </tr>
              )}

              {/* End of data indicator */}
              {!loading && allRows.length > 0 && !search.trim() && (
                <tr>
                  <td
                    colSpan={columns.length + 1}
                    className="px-3 py-2 text-center text-[10px] text-slate-400 dark:text-slate-500 italic
                      border border-slate-200 dark:border-slate-700"
                  >
                    Showing {Math.min(visibleCount, filteredRows.length)} of {filteredRows.length} rows{visibleCount < filteredRows.length ? ' · scroll for more' : ''}
                  </td>
                </tr>
              )}

              {filteredRows.length === 0 && !loading && (
                <tr>
                  <td
                    colSpan={columns.length + 1}
                    className="px-3 py-8 text-center text-slate-400 dark:text-slate-500 italic
                      border border-slate-200 dark:border-slate-700"
                  >
                    {search.trim() ? 'No matching rows' : 'No rows'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        ) : (
          <div className="flex items-center justify-center h-full text-sm text-slate-400 dark:text-slate-500 italic">
            No data available
          </div>
        )}
      </div>
    </motion.div>
  )
}
