import { useRef, useState } from 'react'
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  GRID_SIZE,
  MIN_ROOM_SIZE,
  clamp,
  createId,
  hasCroquiHeader,
  snapPoint,
  snapRectEdge,
  snapRectMove,
} from '../../data/croquiDefaults'

const MONO_FONT = '"JetBrains Mono", "Consolas", "Courier New", monospace'
const SANS_FONT = '"Segoe UI", "Inter", Arial, sans-serif'

const ROOM_HANDLES = [
  { id: 'nw', cursor: 'nwse-resize', x: (r) => r.x, y: (r) => r.y },
  { id: 'n', cursor: 'ns-resize', x: (r) => r.x + r.width / 2, y: (r) => r.y },
  { id: 'ne', cursor: 'nesw-resize', x: (r) => r.x + r.width, y: (r) => r.y },
  { id: 'e', cursor: 'ew-resize', x: (r) => r.x + r.width, y: (r) => r.y + r.height / 2 },
  { id: 'se', cursor: 'nwse-resize', x: (r) => r.x + r.width, y: (r) => r.y + r.height },
  { id: 's', cursor: 'ns-resize', x: (r) => r.x + r.width / 2, y: (r) => r.y + r.height },
  { id: 'sw', cursor: 'nesw-resize', x: (r) => r.x, y: (r) => r.y + r.height },
  { id: 'w', cursor: 'ew-resize', x: (r) => r.x, y: (r) => r.y + r.height / 2 },
]

function wrapSvgLines(text, maxChars) {
  const paragraphs = String(text || '').split('\n')
  const result = []
  const limit = Math.max(4, Math.floor(maxChars))

  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean)
    if (words.length === 0) continue
    let current = words[0]
    for (let i = 1; i < words.length; i += 1) {
      if ((current + ' ' + words[i]).length <= limit) {
        current = `${current} ${words[i]}`
      } else {
        result.push(current)
        current = words[i]
      }
    }
    result.push(current)
  }

  return result
}

function getSvgPoint(svgEl, clientX, clientY) {
  if (!svgEl) return { x: 0, y: 0 }
  const rect = svgEl.getBoundingClientRect()
  if (rect.width === 0 || rect.height === 0) return { x: 0, y: 0 }
  return {
    x: clamp(((clientX - rect.left) / rect.width) * CANVAS_WIDTH, 0, CANVAS_WIDTH),
    y: clamp(((clientY - rect.top) / rect.height) * CANVAS_HEIGHT, 0, CANVAS_HEIGHT),
  }
}

function snapLineOrthogonal(x1, y1, x2, y2, forceOrtho) {
  const dx = Math.abs(x2 - x1)
  const dy = Math.abs(y2 - y1)
  if (forceOrtho) {
    return dx >= dy ? { x: x2, y: y1 } : { x: x1, y: y2 }
  }
  const threshold = 10
  if (dy <= threshold) return { x: x2, y: y1 }
  if (dx <= threshold) return { x: x1, y: y2 }
  return { x: x2, y: y2 }
}

function MarkerLabel({ x, y, size, label, labelPos, isCircle = false }) {
  if (!label) return null
  const half = size / 2
  const fontSize = Math.max(9, Math.round(size * 0.44))
  const gap = Math.max(5, Math.round(size * 0.24))

  if (labelPos === 'inside') {
    const innerSize = Math.max(7, Math.round(size * 0.28))
    return (
      <text
        x={x}
        y={y + 0.5}
        textAnchor="middle"
        dominantBaseline="central"
        fill={isCircle ? '#000000' : '#ffffff'}
        fontFamily={SANS_FONT}
        fontWeight="700"
        fontSize={innerSize}
      >
        {label}
      </text>
    )
  }

  let tx = x
  let ty = y + 0.5
  let textAnchor = 'start'
  let dominantBaseline = 'central'

  if (labelPos === 'right') {
    tx = x + half + gap
    textAnchor = 'start'
    dominantBaseline = 'central'
  } else if (labelPos === 'left') {
    tx = x - half - gap
    textAnchor = 'end'
    dominantBaseline = 'central'
  } else if (labelPos === 'top') {
    tx = x
    ty = y - half - gap
    textAnchor = 'middle'
    dominantBaseline = 'alphabetic'
  } else {
    tx = x
    ty = y + half + gap
    textAnchor = 'middle'
    dominantBaseline = 'hanging'
  }

  return (
    <text
      x={tx}
      y={ty}
      textAnchor={textAnchor}
      dominantBaseline={dominantBaseline}
      fill="#000000"
      fontFamily={MONO_FONT}
      fontWeight="700"
      fontSize={fontSize}
    >
      {label}
    </text>
  )
}

export function CroquiCanvas({
  meta,
  items,
  selectedId,
  tool,
  settings,
  bg,
  zoom,
  onSelect,
  onPreviewItems,
  onCommitItems,
  onUpdateBg,
  onDropImageFile,
  onQuickFocusLabel,
}) {
  const svgRef = useRef(null)
  const interactionRef = useRef(null)
  const [guides, setGuides] = useState([])
  const [draftRoom, setDraftRoom] = useState(null)
  const [draftLine, setDraftLine] = useState(null)
  const [isDragOverFile, setIsDragOverFile] = useState(false)

  const selectedItem = items.find((item) => item.id === selectedId) || null
  const showHeader = hasCroquiHeader(meta)
  const escolaUpper = String(meta?.escola || '').trim().toUpperCase()
  const secondaryLine = [
    String(meta?.inep || '').trim() ? `INEP: ${String(meta.inep).trim()}` : '',
    String(meta?.complemento || '').trim(),
  ]
    .filter(Boolean)
    .join('  •  ')

  const snapOpts = {
    snapEnabled: settings.snapEnabled,
    gridEnabled: settings.gridEnabled,
  }

  const startMoveBg = (event) => {
    if (!bg.src || bg.locked) return
    event.stopPropagation()
    const pt = getSvgPoint(svgRef.current, event.clientX, event.clientY)
    svgRef.current?.setPointerCapture?.(event.pointerId)
    interactionRef.current = {
      kind: 'move-bg',
      pointerId: event.pointerId,
      startPt: pt,
      origOffsetX: bg.offsetX,
      origOffsetY: bg.offsetY,
    }
  }

  const handleBoardPointerDown = (event) => {
    if (event.button !== 0) return
    const pt = getSvgPoint(svgRef.current, event.clientX, event.clientY)

    if (tool === 'move-bg') {
      startMoveBg(event)
      return
    }

    if (tool === 'room') {
      const snapped = snapPoint(pt.x, pt.y, items, snapOpts)
      svgRef.current?.setPointerCapture?.(event.pointerId)
      interactionRef.current = {
        kind: 'draw-room',
        pointerId: event.pointerId,
        startX: snapped.x,
        startY: snapped.y,
        currentX: snapped.x,
        currentY: snapped.y,
      }
      setGuides(snapped.guides)
      setDraftRoom({ x: snapped.x, y: snapped.y, width: 0, height: 0 })
      return
    }

    if (tool === 'line') {
      const snapped = snapPoint(pt.x, pt.y, items, snapOpts)
      svgRef.current?.setPointerCapture?.(event.pointerId)
      interactionRef.current = {
        kind: 'draw-line',
        pointerId: event.pointerId,
        x1: snapped.x,
        y1: snapped.y,
        x2: snapped.x,
        y2: snapped.y,
      }
      setGuides(snapped.guides)
      setDraftLine({ x1: snapped.x, y1: snapped.y, x2: snapped.x, y2: snapped.y })
      return
    }

    if (tool === 'rack') {
      const snapped = snapPoint(pt.x, pt.y, items, snapOpts)
      const newItem = {
        id: createId('rack'),
        type: 'rack',
        x: snapped.x,
        y: snapped.y,
        size: 26,
        label: 'RACK',
        labelPos: 'right',
      }
      onCommitItems([...items, newItem], items)
      onSelect(newItem.id)
      return
    }

    if (tool === 'ap') {
      const snapped = snapPoint(pt.x, pt.y, items, snapOpts)
      const newItem = {
        id: createId('ap'),
        type: 'ap',
        x: snapped.x,
        y: snapped.y,
        size: 24,
        label: 'AP',
        labelPos: 'right',
      }
      onCommitItems([...items, newItem], items)
      onSelect(newItem.id)
      return
    }

    if (tool === 'text') {
      const snapped = snapPoint(pt.x, pt.y, items, snapOpts)
      const newItem = {
        id: createId('text'),
        type: 'text',
        x: snapped.x,
        y: snapped.y,
        text: 'FRENTE',
        fontSize: 20,
        rotated: false,
      }
      onCommitItems([...items, newItem], items)
      onSelect(newItem.id)
      window.setTimeout(() => onQuickFocusLabel?.(), 0)
      return
    }

    // select tool em área vazia -> desseleciona
    onSelect(null)
  }

  const handleItemPointerDown = (event, item) => {
    if (event.button !== 0) return
    if (tool === 'move-bg') {
      startMoveBg(event)
      return
    }
    if (tool !== 'select') return

    event.stopPropagation()
    onSelect(item.id)
    const pt = getSvgPoint(svgRef.current, event.clientX, event.clientY)
    svgRef.current?.setPointerCapture?.(event.pointerId)

    interactionRef.current = {
      kind: 'move-item',
      pointerId: event.pointerId,
      itemId: item.id,
      startPt: pt,
      origItem: { ...item },
      startItems: items,
      lastItems: items,
      moved: false,
    }
  }

  const handleRoomHandlePointerDown = (event, room, handleId) => {
    if (event.button !== 0) return
    event.stopPropagation()
    const pt = getSvgPoint(svgRef.current, event.clientX, event.clientY)
    svgRef.current?.setPointerCapture?.(event.pointerId)

    interactionRef.current = {
      kind: 'resize-room',
      pointerId: event.pointerId,
      itemId: room.id,
      handleId,
      startPt: pt,
      origRoom: { ...room },
      startItems: items,
      lastItems: items,
      moved: false,
    }
  }

  const handleLineHandlePointerDown = (event, line, endKey) => {
    if (event.button !== 0) return
    event.stopPropagation()
    svgRef.current?.setPointerCapture?.(event.pointerId)

    interactionRef.current = {
      kind: 'resize-line',
      pointerId: event.pointerId,
      itemId: line.id,
      endKey,
      origLine: { ...line },
      startItems: items,
      lastItems: items,
      moved: false,
    }
  }

  const handlePointerMove = (event) => {
    const inter = interactionRef.current
    if (!inter) return

    const pt = getSvgPoint(svgRef.current, event.clientX, event.clientY)

    if (inter.kind === 'move-bg') {
      const dx = pt.x - inter.startPt.x
      const dy = pt.y - inter.startPt.y
      onUpdateBg({
        offsetX: Math.round(inter.origOffsetX + dx),
        offsetY: Math.round(inter.origOffsetY + dy),
      })
      return
    }

    if (inter.kind === 'draw-room') {
      const sx = snapRectEdge(pt.x, items, 'x', snapOpts)
      const sy = snapRectEdge(pt.y, items, 'y', snapOpts)
      const nextGuides = []
      if (sx.guide !== null) nextGuides.push({ axis: 'x', value: sx.guide })
      if (sy.guide !== null) nextGuides.push({ axis: 'y', value: sy.guide })
      inter.currentX = sx.value
      inter.currentY = sy.value
      setGuides(nextGuides)
      setDraftRoom({
        x: Math.min(inter.startX, sx.value),
        y: Math.min(inter.startY, sy.value),
        width: Math.abs(sx.value - inter.startX),
        height: Math.abs(sy.value - inter.startY),
      })
      return
    }

    if (inter.kind === 'draw-line') {
      const sx = snapRectEdge(pt.x, items, 'x', snapOpts)
      const sy = snapRectEdge(pt.y, items, 'y', snapOpts)
      const ortho = snapLineOrthogonal(inter.x1, inter.y1, sx.value, sy.value, event.shiftKey)
      const nextGuides = []
      if (sx.guide !== null && ortho.x === sx.value) nextGuides.push({ axis: 'x', value: sx.guide })
      if (sy.guide !== null && ortho.y === sy.value) nextGuides.push({ axis: 'y', value: sy.guide })
      inter.x2 = ortho.x
      inter.y2 = ortho.y
      setGuides(nextGuides)
      setDraftLine({ x1: inter.x1, y1: inter.y1, x2: ortho.x, y2: ortho.y })
      return
    }

    if (inter.kind === 'move-item') {
      const dx = pt.x - inter.startPt.x
      const dy = pt.y - inter.startPt.y
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return

      const orig = inter.origItem
      const others = inter.startItems.filter((entry) => entry.id !== orig.id)
      let updated = orig
      let nextGuides = []

      if (orig.type === 'room') {
        const snapped = snapRectMove(
          {
            x: clamp(orig.x + dx, 0, CANVAS_WIDTH - orig.width),
            y: clamp(orig.y + dy, 0, CANVAS_HEIGHT - orig.height),
            width: orig.width,
            height: orig.height,
          },
          others,
          snapOpts
        )
        updated = { ...orig, x: snapped.x, y: snapped.y }
        nextGuides = snapped.guides
      } else if (orig.type === 'line') {
        const sdx = settings.gridEnabled ? Math.round(dx / GRID_SIZE) * GRID_SIZE : dx
        const sdy = settings.gridEnabled ? Math.round(dy / GRID_SIZE) * GRID_SIZE : dy
        updated = {
          ...orig,
          x1: clamp(orig.x1 + sdx, 0, CANVAS_WIDTH),
          y1: clamp(orig.y1 + sdy, 0, CANVAS_HEIGHT),
          x2: clamp(orig.x2 + sdx, 0, CANVAS_WIDTH),
          y2: clamp(orig.y2 + sdy, 0, CANVAS_HEIGHT),
        }
      } else {
        const snapped = snapPoint(
          clamp(orig.x + dx, 0, CANVAS_WIDTH),
          clamp(orig.y + dy, 0, CANVAS_HEIGHT),
          others,
          snapOpts
        )
        updated = { ...orig, x: snapped.x, y: snapped.y }
        nextGuides = snapped.guides
      }

      const nextItems = inter.startItems.map((entry) => (entry.id === orig.id ? updated : entry))
      inter.lastItems = nextItems
      inter.moved = true
      setGuides(nextGuides)
      onPreviewItems(nextItems)
      return
    }

    if (inter.kind === 'resize-room') {
      const orig = inter.origRoom
      const others = inter.startItems.filter((entry) => entry.id !== orig.id)
      const h = inter.handleId

      let left = orig.x
      let right = orig.x + orig.width
      let top = orig.y
      let bottom = orig.y + orig.height
      const nextGuides = []

      if (h.includes('w')) {
        const sx = snapRectEdge(pt.x, others, 'x', snapOpts)
        left = Math.min(sx.value, right - MIN_ROOM_SIZE)
        if (sx.guide !== null && left === sx.value) nextGuides.push({ axis: 'x', value: sx.guide })
      }
      if (h.includes('e')) {
        const sx = snapRectEdge(pt.x, others, 'x', snapOpts)
        right = Math.max(sx.value, left + MIN_ROOM_SIZE)
        if (sx.guide !== null && right === sx.value) nextGuides.push({ axis: 'x', value: sx.guide })
      }
      if (h.includes('n')) {
        const sy = snapRectEdge(pt.y, others, 'y', snapOpts)
        top = Math.min(sy.value, bottom - MIN_ROOM_SIZE)
        if (sy.guide !== null && top === sy.value) nextGuides.push({ axis: 'y', value: sy.guide })
      }
      if (h.includes('s')) {
        const sy = snapRectEdge(pt.y, others, 'y', snapOpts)
        bottom = Math.max(sy.value, top + MIN_ROOM_SIZE)
        if (sy.guide !== null && bottom === sy.value) nextGuides.push({ axis: 'y', value: sy.guide })
      }

      const updated = {
        ...orig,
        x: Math.round(clamp(left, 0, CANVAS_WIDTH - MIN_ROOM_SIZE)),
        y: Math.round(clamp(top, 0, CANVAS_HEIGHT - MIN_ROOM_SIZE)),
        width: Math.round(right - left),
        height: Math.round(bottom - top),
      }
      const nextItems = inter.startItems.map((entry) => (entry.id === orig.id ? updated : entry))
      inter.lastItems = nextItems
      inter.moved = true
      setGuides(nextGuides)
      onPreviewItems(nextItems)
      return
    }

    if (inter.kind === 'resize-line') {
      const orig = inter.origLine
      const others = inter.startItems.filter((entry) => entry.id !== orig.id)
      const sx = snapRectEdge(pt.x, others, 'x', snapOpts)
      const sy = snapRectEdge(pt.y, others, 'y', snapOpts)
      const anchorX = inter.endKey === 'p1' ? orig.x2 : orig.x1
      const anchorY = inter.endKey === 'p1' ? orig.y2 : orig.y1
      const ortho = snapLineOrthogonal(anchorX, anchorY, sx.value, sy.value, event.shiftKey)

      const updated =
        inter.endKey === 'p1'
          ? { ...orig, x1: ortho.x, y1: ortho.y }
          : { ...orig, x2: ortho.x, y2: ortho.y }

      const nextGuides = []
      if (sx.guide !== null && ortho.x === sx.value) nextGuides.push({ axis: 'x', value: sx.guide })
      if (sy.guide !== null && ortho.y === sy.value) nextGuides.push({ axis: 'y', value: sy.guide })

      const nextItems = inter.startItems.map((entry) => (entry.id === orig.id ? updated : entry))
      inter.lastItems = nextItems
      inter.moved = true
      setGuides(nextGuides)
      onPreviewItems(nextItems)
    }
  }

  const handlePointerUp = () => {
    const inter = interactionRef.current
    if (!inter) return
    interactionRef.current = null
    setGuides([])

    if (inter.kind === 'draw-room') {
      const x = Math.min(inter.startX, inter.currentX)
      const y = Math.min(inter.startY, inter.currentY)
      const width = Math.abs(inter.currentX - inter.startX)
      const height = Math.abs(inter.currentY - inter.startY)
      setDraftRoom(null)

      if (width >= MIN_ROOM_SIZE && height >= MIN_ROOM_SIZE) {
        const newRoom = {
          id: createId('room'),
          type: 'room',
          x: Math.round(x),
          y: Math.round(y),
          width: Math.round(width),
          height: Math.round(height),
          label: 'Sala',
          fontSize: Math.round(clamp(Math.min(width, height) * 0.24, 16, 36)),
          rotated: false,
        }
        onCommitItems([...items, newRoom], items)
        onSelect(newRoom.id)
        window.setTimeout(() => onQuickFocusLabel?.(), 0)
      }
      return
    }

    if (inter.kind === 'draw-line') {
      setDraftLine(null)
      const length = Math.hypot(inter.x2 - inter.x1, inter.y2 - inter.y1)
      if (length >= 16) {
        const newLine = {
          id: createId('line'),
          type: 'line',
          x1: Math.round(inter.x1),
          y1: Math.round(inter.y1),
          x2: Math.round(inter.x2),
          y2: Math.round(inter.y2),
          strokeWidth: settings.strokeWidth,
          dashed: false,
        }
        onCommitItems([...items, newLine], items)
        onSelect(newLine.id)
      }
      return
    }

    if (
      (inter.kind === 'move-item' || inter.kind === 'resize-room' || inter.kind === 'resize-line') &&
      inter.moved
    ) {
      onCommitItems(inter.lastItems, inter.startItems)
    }
  }

  const handleDragOver = (event) => {
    if (event.dataTransfer?.types?.includes('Files')) {
      event.preventDefault()
      setIsDragOverFile(true)
    }
  }

  const handleDrop = (event) => {
    event.preventDefault()
    setIsDragOverFile(false)
    const file = event.dataTransfer?.files?.[0]
    if (file && file.type.startsWith('image/')) {
      onDropImageFile?.(file)
    }
  }

  const cursorClass =
    tool === 'room' || tool === 'line'
      ? 'cursor-crosshair'
      : tool === 'rack' || tool === 'ap' || tool === 'text'
      ? 'cursor-copy'
      : tool === 'move-bg'
      ? 'cursor-grab'
      : 'cursor-default'

  const boardWidthPx = Math.round(CANVAS_WIDTH * (zoom / 100))

  return (
    <div
      className={`croqui-canvas-viewport ${isDragOverFile ? 'is-drag-over' : ''}`}
      onDragOver={handleDragOver}
      onDragLeave={() => setIsDragOverFile(false)}
      onDrop={handleDrop}
    >
      <div className="croqui-canvas-sheet" style={{ width: `${boardWidthPx}px` }}>
        <svg
          ref={svgRef}
          className={`croqui-svg ${cursorClass}`}
          viewBox={`0 0 ${CANVAS_WIDTH} ${CANVAS_HEIGHT}`}
          onPointerDown={handleBoardPointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          role="img"
          aria-label="Área de desenho do croqui"
        >
          <defs>
            <pattern id="croqui-grid" width={GRID_SIZE * 2} height={GRID_SIZE * 2} patternUnits="userSpaceOnUse">
              <path
                d={`M ${GRID_SIZE * 2} 0 L 0 0 0 ${GRID_SIZE * 2}`}
                fill="none"
                stroke="#e5e7eb"
                strokeWidth="0.9"
              />
            </pattern>
          </defs>

          {/* Folha branca */}
          <rect x="0" y="0" width={CANVAS_WIDTH} height={CANVAS_HEIGHT} fill="#ffffff" />

          {/* Foto do rascunho de referência (não entra na exportação) */}
          {bg.src && bg.visible && (
            <g
              pointerEvents="none"
              opacity={clamp(bg.opacity, 0, 100) / 100}
              transform={`translate(${CANVAS_WIDTH / 2 + bg.offsetX}, ${CANVAS_HEIGHT / 2 + bg.offsetY}) rotate(${bg.rotation}) scale(${bg.scale / 100})`}
            >
              <image
                href={bg.src}
                x={-CANVAS_WIDTH / 2}
                y={-CANVAS_HEIGHT / 2}
                width={CANVAS_WIDTH}
                height={CANVAS_HEIGHT}
                preserveAspectRatio="xMidYMid meet"
              />
            </g>
          )}

          {/* Grade de alinhamento (não entra na exportação) */}
          {settings.gridEnabled && (
            <rect x="0" y="0" width={CANVAS_WIDTH} height={CANVAS_HEIGHT} fill="url(#croqui-grid)" opacity="0.6" pointerEvents="none" />
          )}

          {/* Cabeçalho padronizado */}
          {showHeader && (
            <g pointerEvents="none">
              {escolaUpper && (
                <text
                  x={CANVAS_WIDTH / 2}
                  y="32"
                  textAnchor="middle"
                  dominantBaseline="hanging"
                  fill="#000000"
                  fontFamily={SANS_FONT}
                  fontWeight="700"
                  fontSize="26"
                >
                  {escolaUpper}
                </text>
              )}
              {secondaryLine && (
                <text
                  x={CANVAS_WIDTH / 2}
                  y={escolaUpper ? '64' : '38'}
                  textAnchor="middle"
                  dominantBaseline="hanging"
                  fill="#374151"
                  fontFamily={SANS_FONT}
                  fontWeight="600"
                  fontSize="16"
                >
                  {secondaryLine}
                </text>
              )}
              <line x1="48" y1="92" x2={CANVAS_WIDTH - 48} y2="92" stroke="#d1d5db" strokeWidth="1.5" />
            </g>
          )}

          {/* Mensagem discreta quando vazio */}
          {items.length === 0 && !bg.src && !draftRoom && (
            <g pointerEvents="none">
              <text
                x={CANVAS_WIDTH / 2}
                y={CANVAS_HEIGHT / 2 - 12}
                textAnchor="middle"
                fill="#9ca3af"
                fontFamily={SANS_FONT}
                fontSize="20"
                fontWeight="600"
              >
                Arraste a foto do rascunho aqui ou cole com Ctrl + V
              </text>
              <text
                x={CANVAS_WIDTH / 2}
                y={CANVAS_HEIGHT / 2 + 20}
                textAnchor="middle"
                fill="#9ca3af"
                fontFamily={SANS_FONT}
                fontSize="14"
              >
                Depois selecione "Cômodo" para desenhar as paredes por cima da imagem
              </text>
            </g>
          )}

          {/* Camada 1: Cômodos */}
          {items
            .filter((item) => item.type === 'room')
            .map((room) => {
              const isSelected = room.id === selectedId
              const fontSize = Number(room.fontSize) || 30
              const availW = (room.rotated ? room.height : room.width) - settings.strokeWidth * 2 - 14
              const maxChars = Math.max(4, availW / (fontSize * 0.62))
              const lines = wrapSvgLines(room.label, maxChars)
              const lineHeight = fontSize * 1.18
              const startY = -((lines.length - 1) * lineHeight) / 2
              const cx = room.x + room.width / 2
              const cy = room.y + room.height / 2

              return (
                <g
                  key={room.id}
                  className="croqui-item"
                  onPointerDown={(e) => handleItemPointerDown(e, room)}
                  onDoubleClick={(e) => {
                    e.stopPropagation()
                    onSelect(room.id)
                    onQuickFocusLabel?.()
                  }}
                >
                  <rect
                    x={room.x}
                    y={room.y}
                    width={room.width}
                    height={room.height}
                    fill={bg.src && bg.visible ? 'rgba(255, 255, 255, 0.58)' : '#ffffff'}
                    stroke="#000000"
                    strokeWidth={settings.strokeWidth}
                    strokeLinejoin="miter"
                  />
                  {lines.length > 0 && (
                    <g
                      pointerEvents="none"
                      transform={`translate(${cx}, ${cy})${room.rotated ? ' rotate(-90)' : ''}`}
                    >
                      {lines.map((line, idx) => (
                        <text
                          key={`${room.id}-l-${idx}`}
                          x="0"
                          y={startY + idx * lineHeight}
                          textAnchor="middle"
                          dominantBaseline="central"
                          fill="#000000"
                          fontFamily={MONO_FONT}
                          fontWeight="700"
                          fontSize={fontSize}
                        >
                          {line}
                        </text>
                      ))}
                    </g>
                  )}
                  {isSelected && (
                    <rect
                      x={room.x - 3}
                      y={room.y - 3}
                      width={room.width + 6}
                      height={room.height + 6}
                      fill="none"
                      stroke="#2563eb"
                      strokeWidth="2"
                      strokeDasharray="6 4"
                      pointerEvents="none"
                    />
                  )}
                </g>
              )
            })}

          {/* Camada 2: Linhas / Divisórias */}
          {items
            .filter((item) => item.type === 'line')
            .map((line) => {
              const isSelected = line.id === selectedId
              return (
                <g
                  key={line.id}
                  className="croqui-item"
                  onPointerDown={(e) => handleItemPointerDown(e, line)}
                >
                  {/* Área de clique ampliada */}
                  <line
                    x1={line.x1}
                    y1={line.y1}
                    x2={line.x2}
                    y2={line.y2}
                    stroke="transparent"
                    strokeWidth="18"
                  />
                  <line
                    x1={line.x1}
                    y1={line.y1}
                    x2={line.x2}
                    y2={line.y2}
                    stroke={isSelected ? '#2563eb' : '#000000'}
                    strokeWidth={Number(line.strokeWidth) || settings.strokeWidth}
                    strokeLinecap="square"
                    strokeDasharray={line.dashed ? '12 8' : undefined}
                  />
                </g>
              )
            })}

          {/* Camada 3: Marcadores RACK e AP */}
          {items
            .filter((item) => item.type === 'rack' || item.type === 'ap')
            .map((marker) => {
              const isSelected = marker.id === selectedId
              const size = Number(marker.size) || (marker.type === 'rack' ? 26 : 24)
              const half = size / 2
              const label = marker.label ?? (marker.type === 'rack' ? 'RACK' : 'AP')
              const labelPos = marker.labelPos || 'right'

              return (
                <g
                  key={marker.id}
                  className="croqui-item"
                  onPointerDown={(e) => handleItemPointerDown(e, marker)}
                  onDoubleClick={(e) => {
                    e.stopPropagation()
                    onSelect(marker.id)
                    onQuickFocusLabel?.()
                  }}
                >
                  {marker.type === 'rack' ? (
                    <rect
                      x={marker.x - half}
                      y={marker.y - half}
                      width={size}
                      height={size}
                      fill="#000000"
                    />
                  ) : (
                    <g>
                      <circle
                        cx={marker.x}
                        cy={marker.y}
                        r={half}
                        fill="#ffffff"
                        stroke="#000000"
                        strokeWidth={Math.max(2, size * 0.1)}
                      />
                      <circle cx={marker.x} cy={marker.y + half * 0.2} r={Math.max(2, half * 0.16)} fill="#000000" />
                      <path
                        d={`M ${marker.x - half * 0.34} ${marker.y - half * 0.04} A ${half * 0.42} ${half * 0.42} 0 0 1 ${marker.x + half * 0.34} ${marker.y - half * 0.04}`}
                        fill="none"
                        stroke="#000000"
                        strokeWidth={Math.max(1.4, half * 0.12)}
                        strokeLinecap="round"
                      />
                      <path
                        d={`M ${marker.x - half * 0.52} ${marker.y - half * 0.22} A ${half * 0.66} ${half * 0.66} 0 0 1 ${marker.x + half * 0.52} ${marker.y - half * 0.22}`}
                        fill="none"
                        stroke="#000000"
                        strokeWidth={Math.max(1.4, half * 0.12)}
                        strokeLinecap="round"
                      />
                    </g>
                  )}

                  <MarkerLabel
                    x={marker.x}
                    y={marker.y}
                    size={size}
                    label={label}
                    labelPos={labelPos}
                    isCircle={marker.type === 'ap'}
                  />

                  {isSelected && (
                    <rect
                      x={marker.x - half - 5}
                      y={marker.y - half - 5}
                      width={size + 10}
                      height={size + 10}
                      fill="none"
                      stroke="#2563eb"
                      strokeWidth="2"
                      strokeDasharray="4 3"
                      pointerEvents="none"
                    />
                  )}
                </g>
              )
            })}

          {/* Camada 4: Textos livres */}
          {items
            .filter((item) => item.type === 'text')
            .map((txt) => {
              const isSelected = txt.id === selectedId
              const fontSize = Number(txt.fontSize) || 20
              const lines = String(txt.text || '').split('\n')
              const lineHeight = fontSize * 1.2
              const startY = -((lines.length - 1) * lineHeight) / 2
              const estW = Math.max(40, lines.reduce((m, l) => Math.max(m, l.length), 1) * fontSize * 0.66)
              const estH = Math.max(24, lines.length * lineHeight)

              return (
                <g
                  key={txt.id}
                  className="croqui-item"
                  transform={`translate(${txt.x}, ${txt.y})${txt.rotated ? ' rotate(-90)' : ''}`}
                  onPointerDown={(e) => handleItemPointerDown(e, txt)}
                  onDoubleClick={(e) => {
                    e.stopPropagation()
                    onSelect(txt.id)
                    onQuickFocusLabel?.()
                  }}
                >
                  {isSelected && (
                    <rect
                      x={-estW / 2 - 8}
                      y={-estH / 2 - 6}
                      width={estW + 16}
                      height={estH + 12}
                      fill="rgba(37, 99, 235, 0.06)"
                      stroke="#2563eb"
                      strokeWidth="1.5"
                      strokeDasharray="5 3"
                    />
                  )}
                  {lines.map((line, idx) => (
                    <text
                      key={`${txt.id}-l-${idx}`}
                      x="0"
                      y={startY + idx * lineHeight}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill="#000000"
                      fontFamily={MONO_FONT}
                      fontWeight="700"
                      fontSize={fontSize}
                    >
                      {line}
                    </text>
                  ))}
                </g>
              )
            })}

          {/* Prévia durante desenho de cômodo */}
          {draftRoom && (
            <rect
              x={draftRoom.x}
              y={draftRoom.y}
              width={draftRoom.width}
              height={draftRoom.height}
              fill="rgba(37, 99, 235, 0.08)"
              stroke="#2563eb"
              strokeWidth="3"
              strokeDasharray="8 5"
              pointerEvents="none"
            />
          )}

          {/* Prévia durante desenho de linha */}
          {draftLine && (
            <line
              x1={draftLine.x1}
              y1={draftLine.y1}
              x2={draftLine.x2}
              y2={draftLine.y2}
              stroke="#2563eb"
              strokeWidth={settings.strokeWidth}
              strokeDasharray="8 5"
              pointerEvents="none"
            />
          )}

          {/* Guias magnéticas de snap */}
          {guides.map((guide, idx) =>
            guide.axis === 'x' ? (
              <line
                key={`gx-${idx}`}
                x1={guide.value}
                y1="0"
                x2={guide.value}
                y2={CANVAS_HEIGHT}
                stroke="#0ea5e9"
                strokeWidth="1.5"
                strokeDasharray="5 4"
                pointerEvents="none"
              />
            ) : (
              <line
                key={`gy-${idx}`}
                x1="0"
                y1={guide.value}
                x2={CANVAS_WIDTH}
                y2={guide.value}
                stroke="#0ea5e9"
                strokeWidth="1.5"
                strokeDasharray="5 4"
                pointerEvents="none"
              />
            )
          )}

          {/* Alças de redimensionamento do cômodo selecionado */}
          {tool === 'select' && selectedItem?.type === 'room' && (
            <g>
              {ROOM_HANDLES.map((handle) => (
                <rect
                  key={handle.id}
                  x={handle.x(selectedItem) - 6}
                  y={handle.y(selectedItem) - 6}
                  width="12"
                  height="12"
                  rx="2"
                  fill="#ffffff"
                  stroke="#2563eb"
                  strokeWidth="2.2"
                  style={{ cursor: handle.cursor }}
                  onPointerDown={(e) => handleRoomHandlePointerDown(e, selectedItem, handle.id)}
                />
              ))}
            </g>
          )}

          {/* Alças das extremidades da linha selecionada */}
          {tool === 'select' && selectedItem?.type === 'line' && (
            <g>
              <circle
                cx={selectedItem.x1}
                cy={selectedItem.y1}
                r="7"
                fill="#ffffff"
                stroke="#2563eb"
                strokeWidth="2.4"
                style={{ cursor: 'move' }}
                onPointerDown={(e) => handleLineHandlePointerDown(e, selectedItem, 'p1')}
              />
              <circle
                cx={selectedItem.x2}
                cy={selectedItem.y2}
                r="7"
                fill="#ffffff"
                stroke="#2563eb"
                strokeWidth="2.4"
                style={{ cursor: 'move' }}
                onPointerDown={(e) => handleLineHandlePointerDown(e, selectedItem, 'p2')}
              />
            </g>
          )}
        </svg>

        {isDragOverFile && (
          <div className="croqui-drop-overlay">
            <span>Solte a imagem do rascunho aqui</span>
          </div>
        )}
      </div>
    </div>
  )
}
