import { useSelector } from 'react-redux'
import { Zap } from 'lucide-react'
import { selectNodes, selectEdges } from '../../../../store/playgroundSlice'
import { getModel } from '../../../../utils/aiConstants'
import useStreamingResponse from '../../hooks/useStreamingResponse'
import { CopyButton, ResponseArea, ActionButton } from './SharedAiComponents'

export default function OptimizeTab({ sql, lineage, boardType }) {
  const { text, loading, stream, cancel } = useStreamingResponse()
  const nodes = useSelector(selectNodes)
  const edges = useSelector(selectEdges)
  const hasData = !!sql || nodes.length > 0

  const handleAnalyze = () => {
    const boardLineage = lineage && Object.keys(lineage).length > 0
      ? lineage
      : {
          nodes: nodes.map((n) => ({ id: n.id, label: n.data?.label || n.id, type: n.data?.type || 'table', columns: n.data?.columns })),
          edges: edges.map((e) => ({ source: e.source, target: e.target })),
        }
    stream('/ai/optimize', { sql: sql || '', lineage: boardLineage, model: getModel(boardType), boardType: boardType || '' })
  }

  return (
    <div className="flex flex-col h-full">
      <div className="px-4 py-2.5 border-b dark:border-slate-700/40 border-slate-200/80
        flex items-center justify-between">
        <span className="text-[11px] dark:text-slate-500 text-slate-500">Performance optimization suggestions</span>
        <ActionButton
          onClick={handleAnalyze}
          loading={loading}
          onCancel={cancel}
          disabled={!hasData}
          icon={Zap}
          label="Analyze"
          color="amber"
        />
      </div>
      <ResponseArea text={text} loading={loading} placeholder="Click Analyze to get optimization suggestions" icon={Zap} />
      {text && !loading && (
        <div className="px-4 py-2 border-t dark:border-slate-700/40 border-slate-200/80 flex justify-end">
          <CopyButton text={text} />
        </div>
      )}
    </div>
  )
}
