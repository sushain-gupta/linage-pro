import { useMemo, useCallback, useState } from 'react'
import { useDispatch } from 'react-redux'
import { useReactFlow } from 'reactflow'
import { setSelectedNode } from '../../../../store/playgroundSlice'
import { getAirflowSubtype } from '../../../../constants/airflowOperators'
import { OBJECT_TYPE_COLORS, OBJECT_TYPE_LABELS } from '../../utils/workspaceHelpers'
import { Table2 } from 'lucide-react'

export default function TablesPanel({ nodes, edges, boardType }) {
  const dispatch = useDispatch()
  const reactFlow = useReactFlow()
  const [search, setSearch] = useState('')
  const [filterType, setFilterType] = useState(null)
  const isAirflow = boardType === 'airflow'

  const tableNodes = useMemo(() => {
    return nodes
      .filter((n) => n.data?.label && n.data.nodeType === (isAirflow ? 'airflow' : 'table'))
      .map((n) => {
        const incomingCount = edges.filter((e) => e.target === n.id).length
        const outgoingCount = edges.filter((e) => e.source === n.id).length
        return {
          id: n.id,
          label: n.data.label,
          objectType: isAirflow
            ? (getAirflowSubtype(n.data.operatorType) || 'task')
            : (n.data.objectType || n.data.subtype?.toUpperCase() || 'TABLE'),
          operatorType: n.data.operatorType || null,
          triggerRule: n.data.triggerRule || null,
          columnCount: (n.data.columns || []).length,
          incomingCount,
          outgoingCount,
          position: n.position,
          width: n.width,
          height: n.height,
          color: n.data.color,
          positionTag: n.data.positionTag,
        }
      })
      .sort((a, b) => a.label.localeCompare(b.label))
  }, [nodes, edges, isAirflow])

  const availableTypes = useMemo(() => {
    const types = new Set(tableNodes.map((n) => n.objectType))
    return [...types].sort()
  }, [tableNodes])

  const filtered = useMemo(() => {
    let list = tableNodes
    if (filterType) list = list.filter((n) => n.objectType === filterType)
    if (search.trim()) {
      const q = search.trim().toLowerCase()
      list = list.filter((n) => n.label.toLowerCase().includes(q))
    }
    return list
  }, [tableNodes, filterType, search])

  const handleNavigate = useCallback((item) => {
    dispatch(setSelectedNode(item.id))
    const x = item.position.x + (item.width || 200) / 2
    const y = item.position.y + (item.height || 100) / 2
    reactFlow.setCenter(x, y, { zoom: 1.2, duration: 400 })
  }, [dispatch, reactFlow])

  return (
    <>
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-3
        border-b dark:border-slate-700/40 border-slate-200/80">
        <div className="flex items-center gap-2 min-w-0">
          <div className={`w-6 h-6 rounded-lg ${isAirflow ? 'bg-orange-500/20' : 'bg-emerald-500/20'} flex items-center justify-center`}>
            <Table2 className={`w-3.5 h-3.5 ${isAirflow ? 'text-orange-400' : 'text-emerald-400'}`} />
          </div>
          <div className="min-w-0">
            <span className="text-sm font-semibold dark:text-slate-200 text-slate-800 block leading-tight">
              {isAirflow ? 'Tasks' : 'Tables'}
            </span>
            <span className="text-[10px] dark:text-slate-500 text-slate-500 leading-none">
              {tableNodes.length} {isAirflow ? 'task' : 'object'}{tableNodes.length !== 1 ? 's' : ''}
              {filterType && ` · ${isAirflow ? filterType : (OBJECT_TYPE_LABELS[filterType] || filterType)}`}
            </span>
          </div>
        </div>
      </div>

      {/* Search */}
      <div className="px-3 py-2 border-b dark:border-slate-700/40 border-slate-200/80">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={isAirflow ? 'Search tasks...' : 'Search objects...'}
          className={`w-full px-2 py-1 text-xs rounded-md
            bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300
            border border-slate-200 dark:border-slate-700
            placeholder:text-slate-400 dark:placeholder:text-slate-600
            focus:outline-none focus:ring-1 ${isAirflow ? 'focus:ring-orange-400' : 'focus:ring-emerald-400'}`}
        />
      </div>

      {/* Type filters */}
      {availableTypes.length > 1 && (
        <div className="px-3 py-1.5 border-b dark:border-slate-700/40 border-slate-200/80 flex flex-wrap gap-1">
          <button
            onClick={() => setFilterType(null)}
            className={`px-1.5 py-0.5 rounded text-[9px] font-medium transition-colors
              ${!filterType
                ? (isAirflow ? 'bg-orange-500/20 text-orange-400' : 'bg-emerald-500/20 text-emerald-400')
                : 'dark:text-slate-500 text-slate-400 hover:dark:text-slate-300 hover:text-slate-600'}`}
          >
            All
          </button>
          {availableTypes.map((t) => (
            <button
              key={t}
              onClick={() => setFilterType(filterType === t ? null : t)}
              className={`px-1.5 py-0.5 rounded text-[9px] font-medium transition-colors
                ${filterType === t
                  ? (isAirflow ? 'bg-orange-500/20 text-orange-400' : 'bg-emerald-500/20 text-emerald-400')
                  : 'dark:text-slate-500 text-slate-400 hover:dark:text-slate-300 hover:text-slate-600'}`}
            >
              {isAirflow ? t : (OBJECT_TYPE_LABELS[t] || t)}
            </button>
          ))}
        </div>
      )}

      {/* List */}
      <div className="flex-1 overflow-y-auto">
        {filtered.length === 0 ? (
          <div className="px-4 py-8 text-center text-xs dark:text-slate-500 text-slate-400">
            {isAirflow ? 'No tasks found' : 'No objects found'}
          </div>
        ) : (
          filtered.map((item) => (
            <button
              key={item.id}
              onClick={() => handleNavigate(item)}
              className="w-full text-left px-3 py-1.5 flex items-center gap-2
                hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors
                border-b border-slate-100 dark:border-slate-800/40"
            >
              {isAirflow && item.color && (
                <span
                  className="w-2 h-2 rounded-full flex-shrink-0"
                  style={{ backgroundColor: item.color }}
                  title={item.positionTag || ''}
                />
              )}
              <div className="flex-1 min-w-0">
                <span className="text-xs font-medium dark:text-slate-200 text-slate-700 block truncate">
                  {item.label}
                </span>
                <span className="text-[9px] dark:text-slate-500 text-slate-400">
                  {isAirflow ? (
                    <>
                      {item.operatorType && item.operatorType}
                      {item.triggerRule && item.triggerRule !== 'all_success' && ` · ${item.triggerRule}`}
                      {(item.incomingCount > 0 || item.outgoingCount > 0) && (item.operatorType ? ' · ' : '')}
                      {item.incomingCount > 0 && `${item.incomingCount} in`}
                      {item.incomingCount > 0 && item.outgoingCount > 0 && ' · '}
                      {item.outgoingCount > 0 && `${item.outgoingCount} out`}
                    </>
                  ) : (
                    <>
                      {item.columnCount > 0 && `${item.columnCount} col${item.columnCount !== 1 ? 's' : ''}`}
                      {item.columnCount > 0 && (item.incomingCount > 0 || item.outgoingCount > 0) && ' · '}
                      {item.incomingCount > 0 && `${item.incomingCount} in`}
                      {item.incomingCount > 0 && item.outgoingCount > 0 && ' · '}
                      {item.outgoingCount > 0 && `${item.outgoingCount} out`}
                    </>
                  )}
                </span>
              </div>
              <span className={`shrink-0 px-1.5 py-0.5 rounded text-[8px] font-semibold uppercase tracking-wider
                ${isAirflow
                  ? 'bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-400'
                  : (OBJECT_TYPE_COLORS[item.objectType] || 'bg-slate-100 dark:bg-slate-800 text-slate-500')}`}>
                {isAirflow ? item.objectType : (OBJECT_TYPE_LABELS[item.objectType] || item.objectType)}
              </span>
            </button>
          ))
        )}
      </div>

      {/* Footer */}
      <div className="px-4 py-1.5 border-t dark:border-slate-700/60 border-slate-200/80">
        <span className="text-[10px] dark:text-slate-500 text-slate-500">
          {filtered.length} of {tableNodes.length} {isAirflow ? 'task' : 'object'}{tableNodes.length !== 1 ? 's' : ''}
        </span>
      </div>
    </>
  )
}
