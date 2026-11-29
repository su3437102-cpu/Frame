export function installWorkbenchSplitters(workspace, signal) {
  if (signal.aborted) return;
  const root = workspace.getRootNode();
  const window = workspace.ownerDocument.defaultView;
  const styles = window.getComputedStyle(workspace);
  const minimumPreview = parseFloat(styles.getPropertyValue('--workbench-min-preview'));
  const panels = [...workspace.querySelectorAll('[data-workbench-side]')].map(handle => {
    const side = handle.dataset.workbenchSide;
    return {
      handle,
      element: root.getElementById(handle.getAttribute('aria-controls')),
      direction: side === 'left' ? 1 : -1,
      property: '--workbench-' + side + '-width',
      minimum: parseFloat(styles.getPropertyValue('--workbench-min-' + side))
    };
  });

  const widthOf = panel => Math.round(panel.element.getBoundingClientRect().width);
  const maximumOf = (panel, other) => Math.max(
    panel.minimum, workspace.clientWidth - widthOf(other) - minimumPreview
  );

  function updateValues() {
    for (const [index, panel] of panels.entries()) {
      const {handle, minimum} = panel;
      if (!handle.getClientRects().length) continue;
      const width = widthOf(panel);
      const maximum = maximumOf(panel, panels[1 - index]);
      handle.setAttribute('aria-valuemin', minimum);
      handle.setAttribute('aria-valuemax', maximum);
      handle.setAttribute('aria-valuenow', Math.min(maximum, width));
      handle.setAttribute('aria-valuetext', width + ' 像素');
    }
  }

  for (const [index, panel] of panels.entries()) {
    const {handle, direction, property, minimum} = panel;
    const other = panels[1 - index];
    let drag;

    function adjust(desired) {
      const width = Math.min(maximumOf(panel, other), Math.max(minimum, Math.round(desired)));
      workspace.style.setProperty(property, width + 'px');
    }

    function reset() {
      workspace.style.removeProperty(property);
    }

    handle.addEventListener('pointerdown', event => {
      if (event.button !== 0 || !event.isPrimary || drag) return;
      drag = {id: event.pointerId, x: event.clientX, width: widthOf(panel)};
      handle.setPointerCapture(event.pointerId);
      handle.dataset.dragging = '';
    }, {signal});
    handle.addEventListener('pointermove', event => {
      if (!drag || drag.id !== event.pointerId || !handle.getClientRects().length) return;
      adjust(drag.width + (event.clientX - drag.x) * direction);
    }, {signal});
    handle.addEventListener('lostpointercapture', event => {
      if (drag?.id !== event.pointerId) return;
      drag = undefined;
      delete handle.dataset.dragging;
    }, {signal});
    handle.addEventListener('dblclick', reset, {signal});
    handle.addEventListener('keydown', event => {
      if (event.altKey || event.metaKey || event.ctrlKey) return;
      switch (event.key) {
        case 'ArrowLeft':
        case 'ArrowRight':
          adjust(widthOf(panel) + (event.key === 'ArrowRight' ? 12 : -12) * direction);
          break;
        case 'Home':
          adjust(minimum);
          break;
        case 'End':
          adjust(maximumOf(panel, other));
          break;
        case 'Enter':
          reset();
          break;
        default:
          return;
      }
      event.preventDefault();
      event.stopPropagation();
    }, {signal});
  }

  const observer = new window.ResizeObserver(updateValues);
  observer.observe(workspace);
  for (const panel of panels) observer.observe(panel.element);
  signal.addEventListener('abort', () => observer.disconnect(), {once: true});
  updateValues();
}
