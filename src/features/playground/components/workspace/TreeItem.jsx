import {
  FolderOpen,
  FolderClosed,
  FileText,
  ChevronRight,
  ChevronDown,
  AlertTriangle,
  CircleDot,
  Zap,
  Plus,
  Minus,
  Loader2,
} from 'lucide-react'

export default function TreeItem({ item, depth, selectedFile, expandedFolders, onSelectFile, onToggleFolder, impactSource, impactedFiles, directFiles, changeSummaries, onContextMenu, renamingPath, renameValue, onRenameChange, onRenameCommit, onRenameCancel, onDragStart, onDragEnd, dragPath, dropTarget, onDropOnFolder, onSetDropTarget, parsingFile }) {
  const isFolder = item.type === 'folder'
  const isExpanded = expandedFolders.includes(item.path)
  const isSelected = selectedFile === item.path
  const hasError = item.meta?.error
  const isModified = item.meta?.modified
  const isRenaming = renamingPath === item.path

  // Impact highlighting for files
  const isImpactSource = impactSource === item.path
  const isDirectlyImpacted = !isFolder && directFiles.has(item.path)
  const isTransitivelyImpacted = !isFolder && !isDirectlyImpacted && impactedFiles.has(item.path)
  const hasImpactAnalysis = !!impactSource
  const isUnimpacted = hasImpactAnalysis && !isFolder && !isImpactSource && !isDirectlyImpacted && !isTransitivelyImpacted

  let impactBg = ''
  if (isImpactSource) impactBg = 'bg-blue-500/15'
  else if (isDirectlyImpacted) impactBg = 'bg-amber-500/15'
  else if (isTransitivelyImpacted) impactBg = 'bg-amber-500/8'

  const handleCtxMenu = (e) => {
    e.preventDefault()
    e.stopPropagation()
    onContextMenu?.({ x: e.clientX, y: e.clientY, path: item.path, type: item.type, modified: !!isModified })
  }

  const isDragging = dragPath === item.path
  const isDropTarget = isFolder && dropTarget === item.path

  if (isFolder) {
    const children = Array.isArray(item.children) ? item.children : Object.values(item.children || {})
    return (
      <div>
        <button
          onClick={() => onToggleFolder(item.path)}
          onContextMenu={handleCtxMenu}
          onDragOver={(e) => {
            if (!dragPath || dragPath === item.path) return
            e.preventDefault()
            e.stopPropagation()
            onSetDropTarget?.(item.path)
          }}
          onDragLeave={() => { if (dropTarget === item.path) onSetDropTarget?.(null) }}
          onDrop={(e) => {
            e.preventDefault()
            e.stopPropagation()
            onDropOnFolder?.(item.path)
          }}
          className={`w-full flex items-center gap-1.5 px-2 py-1 text-xs transition-colors rounded
            hover:bg-slate-700/40 text-slate-300 ${isDropTarget ? 'ring-1 ring-blue-400/60 bg-blue-500/10' : ''}`}
          style={{ paddingLeft: `${depth * 12 + 8}px` }}
        >
          {isExpanded ? <ChevronDown className="w-3 h-3 text-slate-500 flex-shrink-0" /> : <ChevronRight className="w-3 h-3 text-slate-500 flex-shrink-0" />}
          {isExpanded ? <FolderOpen className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" /> : <FolderClosed className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" />}
          {isRenaming ? (
            <input
              autoFocus
              value={renameValue}
              onChange={(e) => onRenameChange(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') onRenameCommit(); if (e.key === 'Escape') onRenameCancel() }}
              onBlur={onRenameCommit}
              onClick={(e) => e.stopPropagation()}
              className="flex-1 min-w-0 px-1 py-0 rounded text-xs bg-slate-800 border border-blue-500 text-slate-200 outline-none"
            />
          ) : (
            <span className="truncate">{item.name}</span>
          )}
        </button>
        {isExpanded && children.map((child) => (
          <TreeItem
            key={child.path}
            item={child}
            depth={depth + 1}
            selectedFile={selectedFile}
            expandedFolders={expandedFolders}
            onSelectFile={onSelectFile}
            onToggleFolder={onToggleFolder}
            impactSource={impactSource}
            impactedFiles={impactedFiles}
            directFiles={directFiles}
            changeSummaries={changeSummaries}
            onContextMenu={onContextMenu}
            renamingPath={renamingPath}
            renameValue={renameValue}
            onRenameChange={onRenameChange}
            onRenameCommit={onRenameCommit}
            onRenameCancel={onRenameCancel}
            onDragStart={onDragStart}
            onDragEnd={onDragEnd}
            dragPath={dragPath}
            dropTarget={dropTarget}
            onDropOnFolder={onDropOnFolder}
            onSetDropTarget={onSetDropTarget}
            parsingFile={parsingFile}
          />
        ))}
      </div>
    )
  }

  return (
    <button
      draggable={!isRenaming}
      onDragStart={(e) => {
        e.dataTransfer.setData('text/plain', item.path)
        e.dataTransfer.effectAllowed = 'move'
        onDragStart?.(item.path)
      }}
      onDragEnd={() => onDragEnd?.()}
      onClick={() => onSelectFile(isSelected ? null : item.path)}
      onContextMenu={handleCtxMenu}
      className={`w-full flex items-center gap-1.5 px-2 py-1 text-xs transition-colors rounded ${impactBg} ${
        isSelected
          ? 'bg-blue-500/20 text-blue-300'
          : isUnimpacted
            ? 'text-slate-600 opacity-50 hover:opacity-75 hover:bg-slate-700/40'
            : 'hover:bg-slate-700/40 text-slate-400'
      } ${isDragging ? 'opacity-40' : ''}`}
      style={{ paddingLeft: `${depth * 12 + 8}px` }}
    >
      {parsingFile === item.path
        ? <Loader2 className="w-3.5 h-3.5 flex-shrink-0 text-blue-400 animate-spin" />
        : <FileText className={`w-3.5 h-3.5 flex-shrink-0 ${hasError ? 'text-red-400' : isImpactSource ? 'text-blue-400' : isDirectlyImpacted ? 'text-amber-400' : isTransitivelyImpacted ? 'text-amber-300' : 'text-slate-500'}`} />
      }
      {isRenaming ? (
        <input
          autoFocus
          value={renameValue}
          onChange={(e) => onRenameChange(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') onRenameCommit(); if (e.key === 'Escape') onRenameCancel() }}
          onBlur={onRenameCommit}
          onClick={(e) => e.stopPropagation()}
          className="flex-1 min-w-0 px-1 py-0 rounded text-xs bg-slate-800 border border-blue-500 text-slate-200 outline-none"
        />
      ) : (
        <span className="truncate flex-1 text-left">{item.name}</span>
      )}
      {!isRenaming && isImpactSource && <Zap className="w-3 h-3 text-blue-400 flex-shrink-0" />}
      {!isRenaming && isDirectlyImpacted && <Zap className="w-3 h-3 text-amber-400 flex-shrink-0" />}
      {!isRenaming && isTransitivelyImpacted && <Zap className="w-3 h-3 text-amber-300/60 flex-shrink-0" />}
      {!isRenaming && isModified && <CircleDot className="w-3 h-3 text-amber-400 flex-shrink-0" />}
      {!isRenaming && isModified && changeSummaries?.[item.path] && (
        <span className="flex items-center gap-0.5 flex-shrink-0">
          {changeSummaries[item.path].added > 0 && (
            <span className="inline-flex items-center gap-px px-1 rounded text-[8px] font-medium leading-none
              bg-green-900/30 text-green-400">
              <Plus size={7} />{changeSummaries[item.path].added}
            </span>
          )}
          {changeSummaries[item.path].removed > 0 && (
            <span className="inline-flex items-center gap-px px-1 rounded text-[8px] font-medium leading-none
              bg-red-900/30 text-red-400">
              <Minus size={7} />{changeSummaries[item.path].removed}
            </span>
          )}
        </span>
      )}
      {!isRenaming && hasError && <AlertTriangle className="w-3 h-3 text-red-400 flex-shrink-0" />}
    </button>
  )
}
