import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  HEADER_HEIGHT,
  buildCroquiFileName,
  hasCroquiHeader,
} from '../data/croquiDefaults'

const MONO_FONT = '"JetBrains Mono", "Consolas", "Courier New", monospace'
const SANS_FONT = '"Segoe UI", "Inter", Arial, sans-serif'

function estimateTextWidth(text, fontSize) {
  return String(text || '').length * fontSize * 0.66
}

function getMarkerLabelMetrics(item, defaultLabel) {
  const label = String(item.label ?? defaultLabel).trim()
  const size = Number(item.size) || (item.type === 'rack' ? 26 : 24)
  const fontSize = Math.max(9, Math.round(size * 0.44))
  const pos = item.labelPos || 'right'
  const gap = Math.max(5, Math.round(size * 0.24))
  const width = estimateTextWidth(label, fontSize)
  return { label, size, fontSize, pos, gap, width }
}

function computeItemsBounds(items, strokeWidth) {
  const padStroke = Math.max(4, strokeWidth)
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity

  const expand = (x1, y1, x2, y2) => {
    minX = Math.min(minX, x1, x2)
    minY = Math.min(minY, y1, y2)
    maxX = Math.max(maxX, x1, x2)
    maxY = Math.max(maxY, y1, y2)
  }

  for (const item of items) {
    if (item.type === 'room') {
      expand(
        item.x - padStroke,
        item.y - padStroke,
        item.x + item.width + padStroke,
        item.y + item.height + padStroke
      )
    } else if (item.type === 'line') {
      const lw = Number(item.strokeWidth) || strokeWidth
      expand(item.x1 - lw, item.y1 - lw, item.x2 + lw, item.y2 + lw)
    } else if (item.type === 'rack' || item.type === 'ap') {
      const { label, size, fontSize, pos, gap, width } = getMarkerLabelMetrics(
        item,
        item.type === 'rack' ? 'RACK' : 'AP'
      )
      const half = size / 2
      expand(item.x - half, item.y - half, item.x + half, item.y + half)

      if (label && pos !== 'inside') {
        if (pos === 'right') {
          expand(item.x + half + gap, item.y - fontSize, item.x + half + gap + width, item.y + fontSize)
        } else if (pos === 'left') {
          expand(item.x - half - gap - width, item.y - fontSize, item.x - half - gap, item.y + fontSize)
        } else if (pos === 'top') {
          expand(item.x - width / 2, item.y - half - gap - fontSize, item.x + width / 2, item.y - half)
        } else if (pos === 'bottom') {
          expand(item.x - width / 2, item.y + half, item.x + width / 2, item.y + half + gap + fontSize)
        }
      }
    } else if (item.type === 'text') {
      const fontSize = Number(item.fontSize) || 20
      const lines = String(item.text || '').split('\n')
      const longest = lines.reduce((acc, line) => Math.max(acc, line.length), 1)
      const textW = longest * fontSize * 0.64
      const textH = lines.length * fontSize * 1.25
      if (item.rotated) {
        expand(item.x - textH / 2 - 4, item.y - textW / 2 - 4, item.x + textH / 2 + 4, item.y + textW / 2 + 4)
      } else {
        expand(item.x - textW / 2 - 4, item.y - textH / 2 - 4, item.x + textW / 2 + 4, item.y + textH / 2 + 4)
      }
    }
  }

  if (!Number.isFinite(minX)) return null
  return { minX, minY, maxX, maxY }
}

function wrapLines(ctx, text, maxWidth) {
  const rawParagraphs = String(text || '').split('\n')
  const lines = []

  for (const paragraph of rawParagraphs) {
    const words = paragraph.trim().split(/\s+/).filter(Boolean)
    if (words.length === 0) {
      lines.push('')
      continue
    }

    let current = words[0]
    for (let i = 1; i < words.length; i += 1) {
      const test = `${current} ${words[i]}`
      if (maxWidth > 0 && ctx.measureText(test).width > maxWidth) {
        lines.push(current)
        current = words[i]
      } else {
        current = test
      }
    }
    lines.push(current)
  }

  return lines
}

function drawHeader(ctx, meta, canvasW, topPadding) {
  const escola = String(meta?.escola || '').trim()
  const inep = String(meta?.inep || '').trim()
  const complemento = String(meta?.complemento || '').trim()

  const centerX = canvasW / 2
  let cursorY = topPadding

  ctx.save()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'top'
  ctx.fillStyle = '#000000'

  if (escola) {
    ctx.font = `700 28px ${SANS_FONT}`
    ctx.fillText(escola.toUpperCase(), centerX, cursorY)
    cursorY += 36
  }

  const secondaryParts = []
  if (inep) secondaryParts.push(`INEP: ${inep}`)
  if (complemento) secondaryParts.push(complemento)

  if (secondaryParts.length > 0) {
    ctx.font = `600 17px ${SANS_FONT}`
    ctx.fillStyle = '#222222'
    ctx.fillText(secondaryParts.join('  •  '), centerX, cursorY)
    cursorY += 26
  }

  // Linha divisória sutil abaixo do cabeçalho
  ctx.strokeStyle = '#d4d4d4'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(48, cursorY + 8)
  ctx.lineTo(canvasW - 48, cursorY + 8)
  ctx.stroke()

  ctx.restore()
}

function drawRoom(ctx, item, defaultStroke) {
  const stroke = Number(item.strokeWidth) || defaultStroke
  ctx.save()
  ctx.fillStyle = '#ffffff'
  ctx.strokeStyle = '#000000'
  ctx.lineWidth = stroke
  ctx.lineJoin = 'miter'
  ctx.fillRect(item.x, item.y, item.width, item.height)
  ctx.strokeRect(item.x, item.y, item.width, item.height)

  const label = String(item.label || '').trim()
  if (label) {
    const fontSize = Number(item.fontSize) || 30
    ctx.font = `700 ${fontSize}px ${MONO_FONT}`
    ctx.fillStyle = '#000000'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    const centerX = item.x + item.width / 2
    const centerY = item.y + item.height / 2
    const availW = (item.rotated ? item.height : item.width) - stroke * 2 - 14
    const lines = wrapLines(ctx, label, Math.max(40, availW))
    const lineHeight = fontSize * 1.18
    const startY = -((lines.length - 1) * lineHeight) / 2

    ctx.translate(centerX, centerY)
    if (item.rotated) ctx.rotate(-Math.PI / 2)
    lines.forEach((line, idx) => {
      ctx.fillText(line, 0, startY + idx * lineHeight)
    })
  }

  ctx.restore()
}

function drawLine(ctx, item, defaultStroke) {
  ctx.save()
  ctx.strokeStyle = '#000000'
  ctx.lineWidth = Number(item.strokeWidth) || defaultStroke
  ctx.lineCap = 'square'
  if (item.dashed) {
    ctx.setLineDash([12, 8])
  }
  ctx.beginPath()
  ctx.moveTo(item.x1, item.y1)
  ctx.lineTo(item.x2, item.y2)
  ctx.stroke()
  ctx.restore()
}

function drawRack(ctx, item) {
  const { label, size, fontSize, pos, gap } = getMarkerLabelMetrics(item, 'RACK')
  const half = size / 2

  ctx.save()
  ctx.fillStyle = '#000000'
  ctx.fillRect(item.x - half, item.y - half, size, size)

  if (label) {
    if (pos === 'inside') {
      const innerFontSize = Math.max(7, Math.round(size * 0.28))
      ctx.font = `700 ${innerFontSize}px ${SANS_FONT}`
      ctx.fillStyle = '#ffffff'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(label, item.x, item.y + 0.5, size - 4)
    } else {
      ctx.font = `700 ${fontSize}px ${MONO_FONT}`
      ctx.fillStyle = '#000000'
      if (pos === 'right') {
        ctx.textAlign = 'left'
        ctx.textBaseline = 'middle'
        ctx.fillText(label, item.x + half + gap, item.y + 0.5)
      } else if (pos === 'left') {
        ctx.textAlign = 'right'
        ctx.textBaseline = 'middle'
        ctx.fillText(label, item.x - half - gap, item.y + 0.5)
      } else if (pos === 'top') {
        ctx.textAlign = 'center'
        ctx.textBaseline = 'bottom'
        ctx.fillText(label, item.x, item.y - half - gap)
      } else {
        ctx.textAlign = 'center'
        ctx.textBaseline = 'top'
        ctx.fillText(label, item.x, item.y + half + gap)
      }
    }
  }
  ctx.restore()
}

function drawAp(ctx, item) {
  const { label, size, fontSize, pos, gap } = getMarkerLabelMetrics(item, 'AP')
  const radius = size / 2

  ctx.save()
  ctx.fillStyle = '#ffffff'
  ctx.strokeStyle = '#000000'
  ctx.lineWidth = Math.max(2, size * 0.1)
  ctx.beginPath()
  ctx.arc(item.x, item.y, radius, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()

  // Ponto central + arcos minimalistas representando sinal Wi-Fi
  ctx.fillStyle = '#000000'
  ctx.beginPath()
  ctx.arc(item.x, item.y + radius * 0.2, Math.max(2, radius * 0.16), 0, Math.PI * 2)
  ctx.fill()

  ctx.lineWidth = Math.max(1.5, radius * 0.12)
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.arc(item.x, item.y + radius * 0.2, radius * 0.42, Math.PI * 1.22, Math.PI * 1.78)
  ctx.stroke()

  ctx.beginPath()
  ctx.arc(item.x, item.y + radius * 0.2, radius * 0.66, Math.PI * 1.25, Math.PI * 1.75)
  ctx.stroke()

  if (label) {
    if (pos === 'inside') {
      const innerFontSize = Math.max(7, Math.round(size * 0.28))
      ctx.font = `700 ${innerFontSize}px ${SANS_FONT}`
      ctx.fillStyle = '#000000'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(label, item.x, item.y)
    } else {
      ctx.font = `700 ${fontSize}px ${MONO_FONT}`
      ctx.fillStyle = '#000000'
      if (pos === 'right') {
        ctx.textAlign = 'left'
        ctx.textBaseline = 'middle'
        ctx.fillText(label, item.x + radius + gap, item.y + 0.5)
      } else if (pos === 'left') {
        ctx.textAlign = 'right'
        ctx.textBaseline = 'middle'
        ctx.fillText(label, item.x - radius - gap, item.y + 0.5)
      } else if (pos === 'top') {
        ctx.textAlign = 'center'
        ctx.textBaseline = 'bottom'
        ctx.fillText(label, item.x, item.y - radius - gap)
      } else {
        ctx.textAlign = 'center'
        ctx.textBaseline = 'top'
        ctx.fillText(label, item.x, item.y + radius + gap)
      }
    }
  }
  ctx.restore()
}

function drawFreeText(ctx, item) {
  const text = String(item.text || '').trim()
  if (!text) return
  const fontSize = Number(item.fontSize) || 20
  const lines = text.split('\n')
  const lineHeight = fontSize * 1.2
  const startY = -((lines.length - 1) * lineHeight) / 2

  ctx.save()
  ctx.font = `700 ${fontSize}px ${MONO_FONT}`
  ctx.fillStyle = '#000000'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.translate(item.x, item.y)
  if (item.rotated) ctx.rotate(-Math.PI / 2)
  lines.forEach((line, idx) => {
    ctx.fillText(line, 0, startY + idx * lineHeight)
  })
  ctx.restore()
}

export function renderCroquiToCanvas({
  meta = {},
  items = [],
  strokeWidth = 5,
  autoCrop = true,
  scale = 2,
}) {
  const showHeader = hasCroquiHeader(meta)
  const margin = 48
  const topHeaderSpace = showHeader ? HEADER_HEIGHT : 0

  let contentWidth = CANVAS_WIDTH
  let contentHeight = CANVAS_HEIGHT
  let offsetX = 0
  let offsetY = 0

  if (autoCrop && items.length > 0) {
    const bounds = computeItemsBounds(items, strokeWidth)
    if (bounds) {
      const rawW = bounds.maxX - bounds.minX
      const rawH = bounds.maxY - bounds.minY
      const minHeaderWidth = showHeader ? 620 : 280
      contentWidth = Math.max(minHeaderWidth, Math.ceil(rawW + margin * 2))
      contentHeight = Math.max(260, Math.ceil(rawH + margin * 2 + topHeaderSpace))
      offsetX = (contentWidth - rawW) / 2 - bounds.minX
      offsetY = topHeaderSpace + margin - bounds.minY
    }
  }

  const canvas = document.createElement('canvas')
  canvas.width = Math.round(contentWidth * scale)
  canvas.height = Math.round(contentHeight * scale)

  const ctx = canvas.getContext('2d')
  ctx.scale(scale, scale)

  // Fundo branco puro (nunca inclui rascunho de referência, grade ou seleção)
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, contentWidth, contentHeight)

  if (showHeader) {
    drawHeader(ctx, meta, contentWidth, 22)
  }

  ctx.save()
  ctx.translate(offsetX, offsetY)

  // Ordem de camadas: cômodos -> linhas -> marcadores -> textos livres
  for (const item of items) {
    if (item.type === 'room') drawRoom(ctx, item, strokeWidth)
  }
  for (const item of items) {
    if (item.type === 'line') drawLine(ctx, item, strokeWidth)
  }
  for (const item of items) {
    if (item.type === 'rack') drawRack(ctx, item)
    else if (item.type === 'ap') drawAp(ctx, item)
  }
  for (const item of items) {
    if (item.type === 'text') drawFreeText(ctx, item)
  }

  ctx.restore()
  return canvas
}

function canvasToBlob(canvas, type = 'image/png', quality = 0.95) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob)
        else reject(new Error('Não foi possível gerar a imagem do croqui.'))
      },
      type,
      quality
    )
  })
}

function triggerBlobDownload(blob, fileName) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export async function downloadCroquiPng(options) {
  const canvas = renderCroquiToCanvas(options)
  const blob = await canvasToBlob(canvas, 'image/png')
  const fileName = buildCroquiFileName(options.meta, 'png')
  triggerBlobDownload(blob, fileName)
  return fileName
}

export async function copyCroquiPngToClipboard(options) {
  if (typeof navigator === 'undefined' || !navigator.clipboard?.write || typeof ClipboardItem === 'undefined') {
    throw new Error('Seu navegador não permite copiar imagens diretamente. Use "Baixar PNG".')
  }
  const canvas = renderCroquiToCanvas(options)
  const blob = await canvasToBlob(canvas, 'image/png')
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
  return true
}

function concatBytes(chunks) {
  const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0)
  const output = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    output.set(chunk, offset)
    offset += chunk.length
  }
  return output
}

function encodeAscii(str) {
  const bytes = new Uint8Array(str.length)
  for (let i = 0; i < str.length; i += 1) {
    bytes[i] = str.charCodeAt(i) & 0xff
  }
  return bytes
}

export async function downloadCroquiPdf(options) {
  const canvas = renderCroquiToCanvas({ ...options, scale: 2 })
  const jpegBlob = await canvasToBlob(canvas, 'image/jpeg', 0.96)
  const jpegBytes = new Uint8Array(await jpegBlob.arrayBuffer())

  const imgW = canvas.width
  const imgH = canvas.height

  // A4 em pontos PDF (72 pt/pol): paisagem quando largura >= altura, retrato caso contrário
  const isLandscape = imgW >= imgH
  const pageW = isLandscape ? 841.89 : 595.28
  const pageH = isLandscape ? 595.28 : 841.89
  const margin = 28

  const maxW = pageW - margin * 2
  const maxH = pageH - margin * 2
  const fitRatio = Math.min(maxW / imgW, maxH / imgH)
  const drawW = imgW * fitRatio
  const drawH = imgH * fitRatio
  const drawX = (pageW - drawW) / 2
  const drawY = (pageH - drawH) / 2

  const contentStream = `q\n${drawW.toFixed(2)} 0 0 ${drawH.toFixed(2)} ${drawX.toFixed(2)} ${drawY.toFixed(2)} cm\n/Im0 Do\nQ\n`
  const contentBytes = encodeAscii(contentStream)

  const objects = [
    [encodeAscii('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n')],
    [encodeAscii('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n')],
    [
      encodeAscii(
        `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW.toFixed(2)} ${pageH.toFixed(2)}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`
      ),
    ],
    [
      encodeAscii(
        `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${imgW} /Height ${imgH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`
      ),
      jpegBytes,
      encodeAscii('\nendstream\nendobj\n'),
    ],
    [
      encodeAscii(`5 0 obj\n<< /Length ${contentBytes.length} >>\nstream\n`),
      contentBytes,
      encodeAscii('endstream\nendobj\n'),
    ],
  ]

  const header = encodeAscii('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n')
  const parts = [header]
  const offsets = [0]
  let currentOffset = header.length

  for (const objChunks of objects) {
    offsets.push(currentOffset)
    for (const chunk of objChunks) {
      parts.push(chunk)
      currentOffset += chunk.length
    }
  }

  const xrefOffset = currentOffset
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  for (let i = 1; i <= objects.length; i += 1) {
    xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`
  }

  const trailer = `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`
  parts.push(encodeAscii(xref + trailer))

  const pdfBytes = concatBytes(parts)
  const pdfBlob = new Blob([pdfBytes], { type: 'application/pdf' })
  const fileName = buildCroquiFileName(options.meta, 'pdf')
  triggerBlobDownload(pdfBlob, fileName)
  return fileName
}
