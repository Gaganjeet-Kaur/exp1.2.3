const svg = document.getElementById('svgCanvas');
const toolSelect = document.getElementById('toolSelect');
const strokeColor = document.getElementById('strokeColor');
const fillColor = document.getElementById('fillColor');
const strokeWidth = document.getElementById('strokeWidth');
const useFill = document.getElementById('useFill');
const undoBtn = document.getElementById('undoBtn');
const clearBtn = document.getElementById('clearBtn');
const exportBtn = document.getElementById('exportBtn');

let drawing = false;
let current = null;
let startX = 0, startY = 0;
let pathData = '';
const stack = []; // undo stack stores elements

function svgPoint(clientX, clientY){
  const pt = svg.createSVGPoint();
  pt.x = clientX; pt.y = clientY;
  return pt.matrixTransform(svg.getScreenCTM().inverse());
}

function createEl(name){ return document.createElementNS('http://www.w3.org/2000/svg', name); }

function startDraw(e){
  const p = svgPoint(e.clientX, e.clientY);
  startX = p.x; startY = p.y;
  const tool = toolSelect.value;
  const stroke = strokeColor.value;
  const fill = useFill.checked ? fillColor.value : 'none';
  const sw = parseInt(strokeWidth.value, 10) || 2;

  if (tool === 'pen'){
    current = createEl('path');
    pathData = `M ${startX} ${startY}`;
    current.setAttribute('d', pathData);
    current.setAttribute('fill', 'none');
    current.setAttribute('stroke', stroke);
    current.setAttribute('stroke-width', sw);
    current.setAttribute('stroke-linecap', 'round');
    current.setAttribute('stroke-linejoin', 'round');
    svg.appendChild(current);
  } else if (tool === 'line'){
    current = createEl('line');
    current.setAttribute('x1', startX); current.setAttribute('y1', startY);
    current.setAttribute('x2', startX); current.setAttribute('y2', startY);
    current.setAttribute('stroke', stroke); current.setAttribute('stroke-width', sw);
    svg.appendChild(current);
  } else if (tool === 'rect'){
    current = createEl('rect');
    current.setAttribute('x', startX); current.setAttribute('y', startY);
    current.setAttribute('width', 0); current.setAttribute('height', 0);
    current.setAttribute('stroke', stroke); current.setAttribute('stroke-width', sw);
    current.setAttribute('fill', fill);
    svg.appendChild(current);
  } else if (tool === 'circle'){
    current = createEl('circle');
    current.setAttribute('cx', startX); current.setAttribute('cy', startY);
    current.setAttribute('r', 0);
    current.setAttribute('stroke', stroke); current.setAttribute('stroke-width', sw);
    current.setAttribute('fill', fill);
    svg.appendChild(current);
  }

  drawing = true;
}

function updateDraw(e){
  if (!drawing || !current) return;
  const p = svgPoint(e.clientX, e.clientY);
  const tool = toolSelect.value;

  if (tool === 'pen'){
    pathData += ` L ${p.x} ${p.y}`;
    current.setAttribute('d', pathData);
  } else if (tool === 'line'){
    current.setAttribute('x2', p.x); current.setAttribute('y2', p.y);
  } else if (tool === 'rect'){
    const x = Math.min(startX, p.x), y = Math.min(startY, p.y);
    const w = Math.abs(p.x - startX), h = Math.abs(p.y - startY);
    current.setAttribute('x', x); current.setAttribute('y', y);
    current.setAttribute('width', w); current.setAttribute('height', h);
  } else if (tool === 'circle'){
    const dx = p.x - startX, dy = p.y - startY;
    const r = Math.sqrt(dx*dx + dy*dy);
    current.setAttribute('r', r);
  }
}

function endDraw(e){
  if (!drawing) return;
  drawing = false;
  if (current){
    // push to stack for undo
    stack.push(current);
    current = null;
    pathData = '';
  }
}

// pointer event handling (works for mouse and touch)
svg.addEventListener('pointerdown', (e) => { e.preventDefault(); startDraw(e); });
window.addEventListener('pointermove', (e) => { if (drawing) { e.preventDefault(); updateDraw(e); }});
window.addEventListener('pointerup', (e) => { if (drawing) { e.preventDefault(); endDraw(e); }});

undoBtn.addEventListener('click', () => {
  const last = stack.pop();
  if (last && last.parentNode) last.parentNode.removeChild(last);
});

clearBtn.addEventListener('click', () => {
  while (svg.lastChild) svg.removeChild(svg.lastChild);
  stack.length = 0;
});

exportBtn.addEventListener('click', () => {
  const clone = svg.cloneNode(true);
  // remove any UI-only attributes that depend on screen
  clone.removeAttribute('tabindex');
  const serializer = new XMLSerializer();
  const svgStr = serializer.serializeToString(clone);
  const blob = new Blob([svgStr], {type: 'image/svg+xml'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'drawing.svg'; document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
});

// keyboard undo (Ctrl/Cmd+Z)
window.addEventListener('keydown', (e) => {
  const isUndo = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z';
  if (isUndo){ e.preventDefault(); const last = stack.pop(); if (last && last.parentNode) last.parentNode.removeChild(last); }
});

// keep buttons accessible state
function updateButtons(){
  undoBtn.disabled = stack.length === 0;
}
setInterval(updateButtons, 200);

// small helper: when tool or color changes, update current drawing attributes if drawing
[toolSelect, strokeColor, fillColor, strokeWidth, useFill].forEach(el => el.addEventListener('change', () => {
  if (drawing && current){
    // apply new style if applicable
    if (current.nodeName === 'path' || current.nodeName === 'line' || current.nodeName === 'rect' || current.nodeName === 'circle'){
      current.setAttribute('stroke', strokeColor.value);
      current.setAttribute('stroke-width', strokeWidth.value);
      if (current.nodeName !== 'path') current.setAttribute('fill', useFill.checked ? fillColor.value : 'none');
    }
  }
}));