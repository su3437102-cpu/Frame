function isCanvasWorkbench(node) {
  return node?.type === 'image' && ['ai', 'ps', 'collage'].includes(node.variant);
}

// Single-input workbenches use the latest edge. Collage keeps inputs in connection order.
function createWorkbenchGraph(board = state) {
  const objects = new Map(board.objects.map(node => [node.id, node]));
  const inputs = new Map();
  const collageInputs = new Map();
  const outputs = new Map();
  for (const edge of board.connections || []) {
    const from = objects.get(edge.from);
    const to = objects.get(edge.to);
    if (from?.type !== 'image' || !isCanvasWorkbench(to) || from.id === to.id) continue;
    inputs.set(edge.to, from);
    if (to.variant === 'collage') {
      if (!collageInputs.has(to.id)) collageInputs.set(to.id, new Map());
      collageInputs.get(to.id).set(from.id, from);
    }
  }

  function input(node) {
    return inputs.get(node?.id);
  }

  function output(node) {
    if (node?.type !== 'image') return '';
    if (!isCanvasWorkbench(node)) return node.src || '';
    if (node.variant === 'collage' && node.collageEdit && node.collageInputs) return node.src || '';
    if (outputs.has(node.id)) return outputs.get(node.id);
    // Cache an empty result first so an invalid cycle from an older backup cannot publish.
    outputs.set(node.id, '');
    const upstream = input(node);
    const current = output(upstream);
    if (upstream && !current) return '';

    let image = '';
    if (node.variant === 'ps') {
      const project = board.pikadoProjects?.[node.id];
      if (current && project?.inputSrc === current) image = project.preview || '';
    } else if (node.colorBoardEdit || node.collageEdit) {
      if ((node.aiInput || '') === current) image = node.src || '';
    } else if (current && (!node.aiInput || node.aiInput === current)) {
      image = node.src || '';
    }
    outputs.set(node.id, image);
    return image;
  }

  function sources(node) {
    return Array.from(collageInputs.get(node?.id)?.values() || [], upstream => ({
      node:upstream, source:output(upstream)
    }));
  }

  return {input, output, sources, source:node => node?.variant === 'collage'
    ? sources(node).find(item => item.source)?.source || '' : output(input(node))};
}

function workbenchSource(node) {
  return createWorkbenchGraph().source(node);
}
