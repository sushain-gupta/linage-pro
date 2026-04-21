/**
 * Parse CSV text into nodes and edges for ReactFlow.
 * Required columns: source_node, target_node
 * Optional columns: node_color, source_x, source_y, target_x, target_y
 *
 * Returns { nodes, edges, hasPositions }
 * If hasPositions is false, the caller should run autoLayout.
 */
export function parseCsv(csvText) {
	const lines = csvText.trim().split("\n");
	if (lines.length < 2) return { nodes: [], edges: [], hasPositions: false };

	const headers = lines[0].split(",").map((h) => h.trim().toLowerCase());
  const sourceIdx = headers.indexOf("source_node");
  const targetIdx = headers.indexOf("target_node");
  const colorIdx = headers.indexOf("node_color");
  const sxIdx = headers.indexOf("source_x");
  const syIdx = headers.indexOf("source_y");
  const txIdx = headers.indexOf("target_x");
  const tyIdx = headers.indexOf("target_y");
  const dottedIdx = headers.indexOf("edge_dotted");
  const typeIdx = headers.indexOf("edge_type");

	if (sourceIdx === -1 || targetIdx === -1) {
		throw new Error('CSV must have "source_node" and "target_node" columns');
	}

	const hasPositions =
		sxIdx !== -1 && syIdx !== -1 && txIdx !== -1 && tyIdx !== -1;

	const nodeSet = new Map();
	const edges = [];

	for (let i = 1; i < lines.length; i++) {
		const line = lines[i].trim();
		if (!line) continue;

		const cols = line.split(",").map((c) => c.trim());
		const source = cols[sourceIdx];
		const target = cols[targetIdx];
		const color = colorIdx !== -1 ? cols[colorIdx] : undefined;

		if (!source || !target) continue;

		// Parse positions if available
		const sourcePos = hasPositions
			? { x: parseFloat(cols[sxIdx]) || 0, y: parseFloat(cols[syIdx]) || 0 }
			: { x: 0, y: 0 };
		const targetPos = hasPositions
			? { x: parseFloat(cols[txIdx]) || 0, y: parseFloat(cols[tyIdx]) || 0 }
			: { x: 0, y: 0 };

		if (!nodeSet.has(source)) {
			nodeSet.set(source, {
				label: source,
				color: color || "#64748b",
				position: sourcePos,
			});
		}
		if (!nodeSet.has(target)) {
			nodeSet.set(target, {
				label: target,
				color: "#64748b",
				position: targetPos,
			});
		}

		// If source row has a color, update the source node color
		if (color && nodeSet.get(source).color === "#64748b") {
			nodeSet.get(source).color = color;
		}
		// Update position if we have it (later rows may refine positions)
		if (hasPositions) {
			nodeSet.get(source).position = sourcePos;
			nodeSet.get(target).position = targetPos;
		}

    const dotted = dottedIdx !== -1 && cols[dottedIdx] === "1";
    const type = typeIdx !== -1 && cols[typeIdx] ? cols[typeIdx] : "default";

    edges.push({
      id: `edge_${source}_${target}`,
      source: `csv_${source}`,
      target: `csv_${target}`,
      type,
      style: { strokeWidth: 2 },
      data: { dotted, type },
    });
	}

	const nodes = Array.from(nodeSet.entries()).map(([name, data]) => ({
		id: `csv_${name}`,
		type: "custom",
		position: data.position,
		data: { label: data.label, color: data.color },
	}));

	return { nodes, edges, hasPositions };
}
