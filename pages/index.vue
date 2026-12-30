<template>
  <div class="editor">
    <header class="editor_header">
      <h1 class="editor_title">illustVCS</h1>

      <ul class="shortcuts" aria-label="Keyboard shortcuts">
        <li><kbd>Ctrl</kbd> Undo</li>
        <li><kbd>R</kbd> Redo</li>
        <li><kbd>S</kbd> Save</li>
        <li><kbd>L</kbd> Next layer</li>
        <li><kbd>Shift+D</kbd> Toggle eraser</li>
      </ul>

      <div class="btn-group" role="group" aria-label="Export image">
        <button
          type="button"
          class="btn btn-sm btn-outline-secondary header_button"
          v-for="format in exportFormats"
          :key="format"
          :disabled="!canExport || exportingFormat !== null"
          @click="exportImage(format)"
        >
          {{ exportingFormat === format ? `Exporting ${format}...` : `Export ${format}` }}
        </button>
      </div>

      <p v-if="exportError" class="export_error text-danger" role="alert">{{ exportError }}</p>
    </header>

    <main class="workspace">
      <section class="drawing_panel" aria-label="Drawing workspace">
        <div class="drawing_tools" role="group" aria-label="Drawing tools">
          <div class="btn-group" role="group" aria-label="Tool">
            <button
              type="button"
              class="btn btn-sm"
              :class="toolMode === 'pen' ? 'btn-primary' : 'btn-outline-primary'"
              :aria-pressed="toolMode === 'pen'"
              title="Pen"
              @click="toolMode = 'pen'"
            >
              Pen
            </button>
            <button
              type="button"
              class="btn btn-sm"
              :class="toolMode === 'eraser' ? 'btn-danger' : 'btn-outline-danger'"
              :aria-pressed="toolMode === 'eraser'"
              title="Eraser (Shift+D)"
              @click="toolMode = 'eraser'"
            >
              Eraser
            </button>
          </div>

          <div class="btn-group" role="group" aria-label="Undo and redo">
            <button
              type="button"
              class="btn btn-sm btn-outline-secondary"
              title="Undo (Ctrl)"
              :disabled="!canUndo"
              @click="handleUndo"
            >
              Undo
            </button>
            <button
              type="button"
              class="btn btn-sm btn-outline-secondary"
              title="Redo (R)"
              :disabled="!canRedo"
              @click="handleRedo"
            >
              Redo
            </button>
          </div>

          <button type="button" class="btn btn-sm btn-primary" title="Save (S)" @click="saveRevision">
            Save
          </button>

          <div class="tool_field">
            <label for="inputColor">Color</label>
            <input id="inputColor" type="color" value="#000000">
          </div>

          <div class="tool_field">
            <label for="inputStrokeWidth">Width</label>
            <input
              id="inputStrokeWidth"
              type="range"
              min="1"
              max="50"
              step="1"
              v-model.number="strokeWidth"
            >
            <span class="stroke_width">{{ strokeWidth }} px</span>
          </div>
        </div>

        <div class="canvas_viewport">
          <div id="canvas_holder">
            <canvas
              v-for="(layer, idx) in all_stage_layers"
              :key="layer.index"
              :id="`layer${idx + 1}`"
              :hidden="!layer.visible"
              width="960"
              height="800"
            ></canvas>
            <canvas
              id="drawingCanvas"
              width="960"
              height="800"
              :style="{ cursor: toolMode === 'eraser' ? 'cell' : 'crosshair' }"
            ></canvas>
          </div>
        </div>
      </section>

      <aside class="editor_sidebar" aria-label="Layers and revisions">
        <section class="layers_panel" aria-labelledby="layers_heading">
          <div class="panel_header">
            <h2 id="layers_heading">Layers</h2>
            <div class="btn-group" role="group" aria-label="Layer actions">
              <button
                type="button"
                class="btn btn-sm btn-outline-secondary"
                title="Change layer (L)"
                @click="handleChangeLayer"
              >
                Next layer
              </button>
              <button type="button" class="btn btn-sm btn-outline-secondary" @click="addLayer">
                Add layer
              </button>
            </div>
          </div>
          <div id="layers">
            <div
              v-for="{ index, chart, omitted } in layerRows"
              :key="index"
              class="layer_row"
              :class="{ selected: index === layer_index }"
            >
              <button
                type="button"
                class="layer_select"
                :aria-pressed="index === layer_index"
                @click="selectLayerByIndex(index)"
              >
                <span class="layer_preview">
                  <img v-if="head_hash[index]" :src="getLayerPreviewForLayer(index)" alt="">
                </span>
                <span class="layer_info">
                  <span>Layer {{ index }} <small v-if="omitted">… +{{ omitted }}</small></span>
                  <svg v-if="chart" :viewBox="`0 0 ${chart.width} 32`" :width="chart.width"
                       height="32" preserveAspectRatio="xMinYMid meet" aria-hidden="true">
                    <path v-for="edge in chart.edges" :key="edge.id" :d="edge.path"
                          fill="none" stroke="#94a6bc" stroke-width="2" />
                    <circle v-for="node in chart.nodes" :key="node.data.id"
                            :cx="node.y" :cy="node.x" r="4"
                            :class="{ current: node.data.id === head_hash[index] }" />
                  </svg>
                  <small v-else>No revision</small>
                </span>
              </button>
              <label class="layer_visibility" :title="`Layer ${index} visibility`">
                <input type="checkbox" v-model="all_stage_layers[index].visible"
                       :aria-label="`Show Layer ${index}`">
              </label>
            </div>
          </div>
        </section>

        <section class="revisions_panel" aria-labelledby="revisions_heading">
          <div class="panel_header">
            <h2 id="revisions_heading">Revisions</h2>
            <span class="layer_status">Layer {{ layer_index }}</span>
          </div>
          <button
            v-if="selectedHistory?.omitted"
            type="button"
            class="btn btn-sm btn-link"
            :aria-expanded="showFullHistory"
            @click="showFullHistory = !showFullHistory"
          >
            {{ showFullHistory ? `Show latest ${revisionLimit}` : `… Show ${selectedHistory.omitted} earlier` }}
          </button>
          <p v-if="!head_hash[layer_index]" class="revisions_empty">作業履歴がここに表示されます。</p>
          <div id="dag_div">
            <svg id="dag"></svg>
          </div>
        </section>
      </aside>
    </main>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import sha256 from 'crypto-js/sha256'
import * as d3 from "d3";
import * as d3dag from "d3-dag";
import type { CanvasRenderer, Container, Graphics } from 'pixi.js'
import * as pixi from 'pixi.js'
import type { Psd } from 'ag-psd'

import type {
  CacheRef,
  DagNodeDatum,
  ObjectId,
  Revision,
  Stroke,
  StrokePoint as Point
} from '~/types/pages-index'

type PixiStage = {
  canvas: HTMLCanvasElement
  renderer: CanvasRenderer
  container: Container
  render: () => void
  destroy: () => void
}

type LayerRuntime = {
  visible: boolean
  index: number
  stage: PixiStage | null
  color: string
  undo_stack: ObjectId[]
  redo_stack: ObjectId[]
  objectsById: Record<ObjectId, Stroke>
}

type InProgressStroke = {
  layerIdx: number
  id: ObjectId
  layerGraphics: Graphics
}

const layer_index = ref(0)
const head_hash = ref(Array<string>())

const drawing_stage = ref<PixiStage | null>(null)
const all_stage_layers = ref<LayerRuntime[]>([])
let inProgress: InProgressStroke | null = null
const all_revisions = ref<Revision[]>([])

const thumbnailByLayerAndRevisionId = ref<Record<string, string>>({})
const layerPreviewByLayerAndRevisionId = ref<Record<string, string>>({})

const THUMB_SIZE = 96
const LAYER_PREVIEW_W = 120
const LAYER_PREVIEW_H = 100

const canUndo = computed(() => {
  const layer = all_stage_layers.value[layer_index.value]
  return (layer?.undo_stack?.length ?? 0) > 0
})

const canRedo = computed(() => {
  const layer = all_stage_layers.value[layer_index.value]
  return (layer?.redo_stack?.length ?? 0) > 0
})

const isInitialCanvasReady = ref(false)
const canExport = computed(() =>
  isInitialCanvasReady.value &&
  all_stage_layers.value.length > 0 &&
  all_stage_layers.value.every(layer => layer.stage)
)
const exportFormats = ['PSD', 'PNG'] as const
type ExportFormat = typeof exportFormats[number]
const exportingFormat = ref<ExportFormat | null>(null)
const exportError = ref('')

function encodePng(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(blob => {
      if (blob) resolve(blob)
      else reject(new Error('Could not encode PNG'))
    }, 'image/png')
  })
}

async function exportImage(format: ExportFormat) {
  if (!canExport.value || exportingFormat.value) return

  exportingFormat.value = format
  exportError.value = ''

  try {
    await nextTick()
    const stages = all_stage_layers.value.map(layer => {
      if (!layer.stage) throw new Error('Layer canvas is not ready')
      layer.stage.render()
      return { index: layer.index, hidden: !layer.visible, canvas: layer.stage.canvas }
    })

    const { width, height } = stages[0].canvas
    const composite = document.createElement('canvas')
    composite.width = width
    composite.height = height
    const context = composite.getContext('2d')
    if (!context) throw new Error('Could not create the composite image')

    // Canvas elements are stacked from bottom to top in the page.
    for (const stage of stages) {
      if (!stage.hidden) context.drawImage(stage.canvas, 0, 0)
    }

    let blob: Blob
    if (format === 'PNG') {
      blob = await encodePng(composite)
    } else {
      const psd: Psd = {
        width,
        height,
        canvas: composite,
        // PSD layers are listed from top to bottom.
        children: stages.reverse().map(stage => ({
          name: `Layer ${stage.index}`,
          hidden: stage.hidden,
          canvas: stage.canvas
        }))
      }

      const { writePsd } = await import('ag-psd')
      blob = new Blob([writePsd(psd)], { type: 'image/vnd.adobe.photoshop' })
    }

    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `illustVCS.${format.toLowerCase()}`
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  } catch (error) {
    console.error(`${format} export failed`, error)
    exportError.value = `${format} export failed. Please try again.`
  } finally {
    exportingFormat.value = null
  }
}

const toolMode = ref<'pen' | 'eraser'>('pen')

let nextStrokeId = 1
let activePointerId: number | null = null
let drawingCanvasElement: HTMLCanvasElement | null = null
let windowMoveHandler: ((ev: PointerEvent) => void) | null = null
let windowUpHandler: ((ev: PointerEvent) => void) | null = null
let pointerDownHandler: ((ev: PointerEvent) => void) | null = null

function colorToNumber(color: string) {
  if (!pixi) return 0
  return pixi.Color.shared.setValue(color).toNumber()
}

// Global (shared) pen width.
// Default keeps current behavior (2px).
const strokeWidth = ref(2)

function applyStrokeStyle(g: Graphics, color: string, width: number) {
  g.setStrokeStyle({ width, color: colorToNumber(color), cap: 'round', join: 'round' })
}

function redrawPath(g: Graphics, color: string, width: number, points: Point[]) {
  g.clear()
  applyStrokeStyle(g, color, width)

  if (points.length === 0) return

  g.moveTo(points[0].x, points[0].y)
  for (let i = 1; i < points.length; i++) {
    g.lineTo(points[i].x, points[i].y)
  }

  g.stroke()
}

async function createStageFromCanvas(canvas: HTMLCanvasElement): Promise<PixiStage> {
  const renderer = new pixi.CanvasRenderer()
  await renderer.init({
    canvas: canvas,
    width: canvas.width,
    height: canvas.height,
    antialias: true,
    backgroundAlpha: 0
  })

  if (!renderer.canvas) {
    throw new Error('Failed to initialize Pixi renderer with the provided canvas')
  }

  const container = new pixi.Container()
  const render = () => renderer.render(container)
  const destroy = () => {
    try {
      renderer.destroy(true)
    } catch {
      console.log('destroy failed, fallback to legacy destroy')
    }
  }

  return { canvas, renderer, container, render, destroy }
}

function eventToPoint(canvas: HTMLCanvasElement, ev: PointerEvent): Point {
  const rect = canvas.getBoundingClientRect()
  const scaleX = canvas.width / rect.width
  const scaleY = canvas.height / rect.height
  return {
    x: (ev.clientX - rect.left) * scaleX,
    y: (ev.clientY - rect.top) * scaleY
  }
}

function distPointToSegment(p: Point, a: Point, b: Point): number {
  const abx = b.x - a.x
  const aby = b.y - a.y
  const apx = p.x - a.x
  const apy = p.y - a.y
  const abLen2 = abx * abx + aby * aby
  if (abLen2 === 0) {
    const dx = p.x - a.x
    const dy = p.y - a.y
    return Math.hypot(dx, dy)
  }
  let t = (apx * abx + apy * aby) / abLen2
  t = Math.max(0, Math.min(1, t))
  const cx = a.x + t * abx
  const cy = a.y + t * aby
  return Math.hypot(p.x - cx, p.y - cy)
}

function distPointToPolyline(p: Point, pts: Point[]): number {
  if (!pts || pts.length === 0) return Number.POSITIVE_INFINITY
  if (pts.length === 1) return Math.hypot(p.x - pts[0].x, p.y - pts[0].y)

  let best = Number.POSITIVE_INFINITY
  for (let i = 0; i < pts.length - 1; i++) {
    const d = distPointToSegment(p, pts[i], pts[i + 1])
    if (d < best) best = d
  }
  return best
}

function eraseAtPoint(p: Point) {
  const layer = all_stage_layers.value[layer_index.value]
  const st = layer?.stage
  if (!layer || !st) return

  // Radius uses the shared strokeWidth slider.
  // Add a small constant so it's not too strict.
  const radius = Math.max(2, strokeWidth.value * 0.6)

  // Iterate from topmost stroke to bottommost (end of undo_stack is last drawn)
  for (let i = layer.undo_stack.length - 1; i >= 0; i--) {
    const id = layer.undo_stack[i]
    const stroke = layer.objectsById[id]
    if (!stroke) continue

    const d = distPointToPolyline(p, stroke.points)
    if (d > radius) continue

    const found = st.container.getChildByName(id)
    if (found) st.container.removeChild(found)

    // Remove from stacks so undo/redo doesn't revive unexpected strokes.
    layer.undo_stack.splice(i, 1)
    layer.redo_stack = layer.redo_stack.filter((x) => x !== id)

    renderAll()
    return
  }
}

function createStrokeGraphics(id: ObjectId, color: string, width: number, points: Point[]): Graphics {
  const g = createNamedGraphics(id)
  redrawPath(g, color, width, points)
  return g
}

function createNamedGraphics(id: ObjectId): Graphics {
  const g = new pixi.Graphics()
  g.label = id
  return g
}

function renderAll() {
  drawing_stage.value?.render()
  for (const layer of all_stage_layers.value) layer.stage?.render()
}

function getLatestRevsForLayer(layerIdx: number): ObjectId[] {
  const headId = head_hash.value[layerIdx]
  if (!headId) return []

  for (let i = all_revisions.value.length - 1; i >= 0; i--) {
    const rev = all_revisions.value[i]
    const layer = rev.layer_revs[layerIdx]
    if (layer?.key === headId) return layer.revs ?? []
  }
  return []
}

function getRevsForLayerKey(layerIdx: number, layerKey: string): ObjectId[] {
  if (!layerKey) return []
  for (let i = all_revisions.value.length - 1; i >= 0; i--) {
    const rev = all_revisions.value[i]
    const layer = rev.layer_revs[layerIdx]
    if (layer?.key === layerKey) return (layer.revs ?? []) as ObjectId[]
  }
  return []
}

function getLayerPreviewForLayer(layerIdx: number) {
  const headId = head_hash.value[layerIdx]
  if (!headId) return ''
  const revs = getLatestRevsForLayer(layerIdx)
  return getOrCreateLayerPreview(layerIdx, headId, revs) ?? ''
}

const REVISION_HEADER_HEIGHT = 20

// Share the framing across saved branches, including strokes later undone.
type PreviewBounds = { left: number; top: number; right: number; bottom: number }
const previewBounds = ref<Record<number, PreviewBounds>>({})
const measuredStrokes = new WeakSet<Stroke>()

function extendPreviewBounds(layer: LayerRuntime, ids: ObjectId[]) {
  const index = layer.index
  const previous = previewBounds.value[index]
  let { left, top, right, bottom } = previous ?? {
    left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity
  }
  for (const id of ids) {
    const stroke = layer.objectsById[id]
    if (!stroke || measuredStrokes.has(stroke)) continue
    const radius = (stroke.width ?? 2) / 2
    for (const { x, y } of stroke.points) {
      left = Math.min(left, x - radius)
      right = Math.max(right, x + radius)
      top = Math.min(top, y - radius)
      bottom = Math.max(bottom, y + radius)
    }
    if (inProgress?.id !== id) measuredStrokes.add(stroke)
  }
  if (left === Infinity) return
  if (previous && previous.left === left && previous.right === right &&
      previous.top === top && previous.bottom === bottom) return

  previewBounds.value[index] = { left, top, right, bottom }
  for (const cache of [thumbnailByLayerAndRevisionId, layerPreviewByLayerAndRevisionId]) {
    for (const key of Object.keys(cache.value)) {
      if (key.startsWith(index + ':')) delete cache.value[key]
    }
  }
}

function renderPreview(layerIdx: number, ids: ObjectId[], width: number, height: number, header = 0) {
  const layer = all_stage_layers.value[layerIdx]
  if (!layer?.stage) return undefined
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return undefined
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, width, height)

  const bounds = previewBounds.value[layerIdx]
  if (!bounds) return canvas.toDataURL('image/png')
  const { left, top, right, bottom } = bounds
  const scale = 0.8 * Math.min(width / (right - left), (height - header) / (bottom - top))
  ctx.translate(width / 2, (height + header) / 2)
  ctx.scale(scale, scale)
  ctx.translate(-(left + right) / 2, -(top + bottom) / 2)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (const id of ids) {
    const stroke = layer.objectsById[id]
    if (!stroke?.points.length) continue
    ctx.strokeStyle = stroke.color
    ctx.lineWidth = stroke.width ?? 2
    ctx.beginPath()
    const [first] = stroke.points
    ctx.moveTo(first.x, first.y)
    if (stroke.points.length === 1) ctx.lineTo(first.x, first.y)
    for (let i = 1; i < stroke.points.length; i++) {
      const point = stroke.points[i]
      ctx.lineTo(point.x, point.y)
    }
    ctx.stroke()
  }
  return canvas.toDataURL('image/png')
}

function getOrCreateRenderedDataUrl(
  cacheRef: CacheRef,
  cacheKey: string,
  render: () => string | undefined
) {
  const cached = cacheRef.value[cacheKey]
  if (cached) return cached
  const dataUrl = render()
  if (!dataUrl) return undefined
  cacheRef.value[cacheKey] = dataUrl
  return dataUrl
}

function getOrCreateThumbnail(layerIdx: number, revisionId: string, revIds: ObjectId[]) {
  return getOrCreateRenderedDataUrl(thumbnailByLayerAndRevisionId, `${layerIdx}:${revisionId}`, () =>
    renderPreview(layerIdx, revIds, THUMB_SIZE, THUMB_SIZE, REVISION_HEADER_HEIGHT)
  )
}

function getOrCreateLayerPreview(layerIdx: number, revisionId: string, revIds: ObjectId[]) {
  return getOrCreateRenderedDataUrl(layerPreviewByLayerAndRevisionId, `${layerIdx}:${revisionId}`, () =>
    renderPreview(layerIdx, revIds, LAYER_PREVIEW_W, LAYER_PREVIEW_H)
  )
}

async function addLayer() {
  const index = all_stage_layers.value.length

  all_stage_layers.value.push({
    index,
    visible: true,
    stage: null,
    color: '#000000',
    undo_stack: [],
    redo_stack: [],
    objectsById: {}
  })
  head_hash.value.push('')

  await nextTick()

  const canvasId = `layer${index + 1}`
  const canvas = document.getElementById(canvasId) as HTMLCanvasElement | null
  if (!canvas) {
    console.warn('addLayer: canvas not found', canvasId)
    return
  }

  all_stage_layers.value[index].stage = await createStageFromCanvas(canvas)
  all_stage_layers.value[index].stage?.render()
}

function setLayerColor() {
  const el = document.querySelector<HTMLInputElement>('#inputColor')
  if (!el) return '#000000'
  all_stage_layers.value[layer_index.value].color = el.value
  return all_stage_layers.value[layer_index.value].color
}

function selectLayer() {
  return all_stage_layers.value[layer_index.value]?.stage
}

function selectLayerByIndex(idx: number) {
  layer_index.value = idx
}

function scheduleDagRender() {
  const cb = () => renderDagForSelectedLayer()
  if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
    ;window.requestIdleCallback(cb, { timeout: 200 })
  } else {
    setTimeout(cb, 0)
  }
}

function checkoutLayerToRevs(layerIdx: number, revIds: ObjectId[]) {
  const layer = all_stage_layers.value[layerIdx]
  if (!layer?.stage) return

  drawing_stage.value?.container.removeChildren()
  drawing_stage.value?.render()

  const target = layer.stage
  target.container.removeChildren()

  const ids = (revIds ?? []).map((x) => x.toString())
  for (const id of ids) {
    const stroke = layer.objectsById[id]
    if (!stroke) {
      console.warn('checkout: stroke not found for id', id)
      continue
    }
    target.container.addChild(createStrokeGraphics(stroke.id, stroke.color, stroke.width ?? 2, stroke.points))
  }

  layer.undo_stack = [...ids]
  layer.redo_stack = []
  target.render()
}

function handleUndo() {
  if (all_stage_layers.value[layer_index.value].undo_stack.length === 0) return
  const layer = all_stage_layers.value[layer_index.value]
  const id = layer.undo_stack.pop()!
  layer.redo_stack.push(id)

  const st = layer.stage
  if (!st) return

  const found = st.container.getChildByName(id)
  if (found) st.container.removeChild(found)

  const overlayFound = drawing_stage.value?.container.getChildByName(id)
  if (overlayFound) drawing_stage.value?.container.removeChild(overlayFound)

  renderAll()
}

function handleRedo() {
  if (all_stage_layers.value[layer_index.value].redo_stack.length === 0) return
  const layer = all_stage_layers.value[layer_index.value]
  const id = layer.redo_stack.pop()!
  layer.undo_stack.push(id)

  const st = layer.stage
  if (!st) return

  const stroke = layer.objectsById[id]
  if (!stroke) {
    console.log('stroke not found')
    return
  }
  st.container.addChild(createStrokeGraphics(stroke.id, stroke.color, stroke.width ?? 2, stroke.points))

  renderAll()
}

function saveRevision() {
  const hash = sha256(new Date().toString()).toString()
  const layer_objects: Array<{ key: string; revs: ObjectId[] }> = []

  all_stage_layers.value.forEach((layer) => {
    // NOTE: children order affects z-order, so we keep the current order when
    // computing the revision key.
    const rev = (layer.stage?.container?.children?.map((x) => String(x.label ?? '')) ?? []).filter(Boolean)
    // ハッシュを作成してレイヤーのキーとする
    const layerKey = sha256(`${layer.index}:${rev.join(',')}`).toString()
    extendPreviewBounds(layer, rev)
    layer_objects.push({ key: layerKey, revs: rev })
    head_hash.value[layer.index] = layerKey
  })

  all_revisions.value.push({
    hash,
    layer_revs: layer_objects
  })

  scheduleDagRender()
}

function hasKey<T>(small: T[], big: T[]) {
  const b = new Set(big)
  return small.every((x) => b.has(x))
}

/**
 * リビジョンの構成からDAG描画する
 * - Node: a revision (hash) for the *selected* drawing layer
 * - Edge: parent -> child, where parent is the "closest" previous snapshot
 *   whose `revs` is a subset of the child's `revs`.
 */
function buildDagDataForLayer(layerIdx: number): DagNodeDatum[] {
  // 同じキーは1つにまとめる
  const nodeById = new Map<string, DagNodeDatum>()
  const orderedIds: string[] = []

  // IMPORTANT:
  // If a layer was created later, older revisions don't contain data for that
  // layer. In that case we should *not* fabricate nodes using `rev.hash`,
  // otherwise the new layer will incorrectly show the same number of nodes as
  // other layers.
  const revisions = all_revisions.value
    .map((rev, index) => {
      const layer = rev.layer_revs[layerIdx]
      if (!layer?.key) return undefined
      return {
        id: layer.key,
        revs: (layer.revs ?? []) as ObjectId[],
        index
      }
    })
    .filter((x): x is { id: string; revs: ObjectId[]; index: number } => Boolean(x))

  for (const Rev of revisions) {
    const existing = nodeById.get(Rev.id)
    if (!existing) {
      nodeById.set(Rev.id, {
        id: Rev.id,
        parentIds: [],
        revs: Rev.revs,
        index: Rev.index
      })
      orderedIds.push(Rev.id)
    } else {
      // Keep the latest revs/index for checkout, but don't add a new node.
      existing.revs = Rev.revs
      existing.index = Rev.index
    }
  }

  // Build edges using *unique nodes only*.
  // If we build edges from the raw revision list, then revisiting the same
  // snapshot id later can create back-edges and cycles, which breaks d3-dag.
  for (const id of orderedIds) {
    nodeById.get(id)!.parentIds = []
  }

  for (let i = 0; i < orderedIds.length; i++) {
    const curId = orderedIds[i]
    const curNode = nodeById.get(curId)!

    let bestParent: DagNodeDatum | undefined
    for (let j = 0; j < i; j++) {
      const candId = orderedIds[j]
      const candNode = nodeById.get(candId)!
      if (candNode.revs.length === curNode.revs.length) continue
      if (!hasKey(candNode.revs, curNode.revs)) continue

      if (!bestParent) {
        bestParent = candNode
        continue
      }

      if (
        candNode.revs.length > bestParent.revs.length ||
        (candNode.revs.length === bestParent.revs.length && candNode.index > bestParent.index)
      ) {
        bestParent = candNode
      }
    }

    if (!bestParent && i > 0) bestParent = nodeById.get(orderedIds[i - 1])

    if (bestParent && bestParent.id !== curNode.id) {
      curNode.parentIds.push(bestParent.id)
    }
  }

  return orderedIds.map((id) => nodeById.get(id)!)
}

// Each snapshot has at most one parent. Lay out the same history left to right.
function layerChart(data: DagNodeDatum[]) {
  if (!data.length) return null
  // Cropping can leave several branches without a visible parent.
  const origin: DagNodeDatum = { id: 'origin', parentIds: [], revs: [], index: -1 }
  const root = d3.stratify<DagNodeDatum>()
    .id(node => node.id)
    .parentId(node => node === origin ? undefined : node.parentIds[0] ?? origin.id)([origin, ...data])
  const width = Math.min(120, 14 + (root.height - 1) * 20)
  const tree = d3.tree<DagNodeDatum>().size([32, 1])(root)
  const nodes = tree.descendants().slice(1)
  const spacing = (width - 14) / Math.max(1, root.height - 1)
  for (const node of nodes) node.y = 7 + (node.depth - 1) * spacing
  const edges = tree.links().filter(edge => edge.source !== tree).map(({ source, target }) => ({
    id: target.data.id,
    path: `M${source.y},${source.x} L${target.y},${target.x}`
  }))
  return { width, nodes, edges }
}

const revisionLimit = 20
const showFullHistory = ref(false)

function recentHistory(history: DagNodeDatum[]) {
  if (history.length <= revisionLimit) return history
  const recent = history.slice(-revisionLimit)
  const visible = new Set(recent.map(node => node.id))
  return recent.map(node => ({
    ...node,
    parentIds: node.parentIds.filter(id => visible.has(id))
  }))
}

const layerRows = computed(() => all_stage_layers.value.map(({ index }) => {
  const history = buildDagDataForLayer(index)
  const data = recentHistory(history)
  return { index, history, data, omitted: history.length - data.length, chart: layerChart(data) }
}).reverse())

const selectedHistory = computed(() => layerRows.value.find(row => row.index === layer_index.value))

function renderDagForSelectedLayer() {
  const svgEl = document.querySelector<SVGSVGElement>('#dag')
  if (!svgEl) return

  const svg = d3.select(svgEl)
  svg.selectAll('*').remove()

  const row = selectedHistory.value
  if (!row) return
  const data = showFullHistory.value ? row.history : row.data
  if (data.length === 0) return

  type HistoryNode = d3dag.DagNode<DagNodeDatum, undefined>
  let dag: d3dag.Dag<HistoryNode>
  try {
    dag = d3dag.dagStratify<DagNodeDatum>()(data)
  } catch (e) {
    console.error('renderDagForSelectedLayer: failed to build DAG', e, data)
    return
  }

  const nodeWidth = THUMB_SIZE
  const nodeHeight = THUMB_SIZE
  // ノード間のスペース。見た目が崩れるので固定値。
  const nodeGapX = 24
  const nodeGapY = 28
  const margin = 10

  const layout = d3dag
    .sugiyama<HistoryNode>()
    .nodeSize(() => [nodeWidth + nodeGapX, nodeHeight + nodeGapY])

  const { dag: laidOut, width, height } = layout(dag)

  // NOTE:
  // Previously we relied on `viewBox` + CSS `width/height: 100%`, which causes
  // the whole graph to scale down when it becomes larger than the container.
  // That makes each node thumbnail smaller and hard to see.
  //
  // To keep node size readable, we will instead *grow the SVG itself* to the
  // required pixel size (and let the container scroll).
  // We'll compute the final required size after all elements are rendered.

  const g = svg.append('g').attr('transform', `translate(${margin * 2}, ${margin})`)

  const line = d3
    .line<Point>()
    // Use straight lines (no spline smoothing)
    .curve(d3.curveLinear)
    .x((d) => d.x)
    .y((d) => d.y)

  g.append('g')
    .attr('fill', 'none')
    .attr('stroke', '#999')
    .attr('stroke-width', 2)
    .selectAll('path')
    .data(laidOut.links())
    .join('path')
    .attr('d', (link) => line(link.points))

  const nodes = laidOut.descendants()
  type LayoutNode = typeof nodes[number]
  const shouldUseFullSize = (node: LayoutNode) =>
    node.children().length === 0 || node.id === head_hash.value[layer_index.value]
  const baseScaleForNode = (node: LayoutNode) => (shouldUseFullSize(node) ? 1 : 0.75)
  const nodeTransform = (node: LayoutNode, scale: number) => `translate(${node.x}, ${node.y}) scale(${scale})`

  const nodeG = g
    .append('g')
    .selectAll('g')
    .data(nodes)
    .join('g')
    .attr('transform', (node) => nodeTransform(node, baseScaleForNode(node)))

  nodeG
    .style('cursor', 'pointer')
    .on('click', (_event, node) => {
      const layerIdx = layer_index.value
      const datum = node.data

      head_hash.value[layerIdx] = datum.id
      // Derive revs from the revision store to avoid any mismatch between the
      // DAG datum and the latest stored revision content.
      const revs = getRevsForLayerKey(layerIdx, datum.id)
      checkoutLayerToRevs(layerIdx, revs)
      renderDagForSelectedLayer()
    })
    .on('mouseenter', function (_event, node) {
      if (shouldUseFullSize(node)) return
      d3.select(this)
        .interrupt()
        .transition()
        .duration(120)
        .attr('transform', nodeTransform(node, 1))
    })
    .on('mouseleave', function (_event, node) {
      if (shouldUseFullSize(node)) return
      d3.select(this)
        .interrupt()
        .transition()
        .duration(120)
        .attr('transform', nodeTransform(node, 0.75))
    })

  nodeG
    .append('image')
    .attr('x', -nodeWidth / 2)
    .attr('y', -nodeHeight / 2)
    .attr('width', nodeWidth)
    .attr('height', nodeHeight)
    .attr('preserveAspectRatio', 'xMidYMid meet')
    // Some browsers still require xlink:href
    .attr('href', (node) => {
      const datum = node.data
      return getOrCreateThumbnail(layer_index.value, datum.id, datum.revs) ?? ''
    })
    .attr('xlink:href', (node) => {
      const datum = node.data
      return getOrCreateThumbnail(layer_index.value, datum.id, datum.revs) ?? ''
    })

  const overlayHeight = REVISION_HEADER_HEIGHT
  nodeG
    .append('rect')
    .attr('x', -nodeWidth / 2)
    .attr('y', -nodeHeight / 2)
    .attr('width', nodeWidth)
    .attr('height', overlayHeight)
    .attr('rx', 4)
    .attr('fill', 'rgba(0,0,0,0.35)')

  nodeG
    .append('text')
    .attr('text-anchor', 'middle')
    .attr('dominant-baseline', 'central')
    .attr('font-size', 11)
    .attr('font-weight', 600)
    .attr('fill', '#fff')
    .attr('x', 0)
    .attr('y', -nodeHeight / 2 + overlayHeight / 2)
    .text((node) => node.id?.slice(0, 7) ?? '')

  nodeG
    .append('rect')
    .attr('x', -nodeWidth / 2)
    .attr('y', -nodeHeight / 2)
    .attr('width', nodeWidth)
    .attr('height', nodeHeight)
    .attr('rx', 4)
    .attr('fill', 'none')
    .attr('stroke', (node) => {
      return head_hash.value[layer_index.value] === node.id ? '#ff6600' : '#333'
    })
    .attr('stroke-width', 1.5)

  const layers = new Map<number, number>()
  for (const n of nodes) {
    const layer = n.layer
    const y = n.y
    if (typeof layer === 'number' && !layers.has(layer)) layers.set(layer, y)
  }
  const layerEntries = [...layers.entries()].sort((a, b) => a[0] - b[0])
  g.append('g')
    .selectAll('text')
    .data(layerEntries)
    .join('text')
    .attr('x', -8)
    .attr('y', (d: Array<number>) => d[1])
    .attr('text-anchor', 'end')
    .attr('dominant-baseline', 'central')
    .attr('font-size', 10)
    .attr('fill', '#666')
    .text((d: Array<number>) => `L${d[0]}`)

  const gNode = g.node()
  if (!gNode) return

  let bbox: DOMRect
  try {
    bbox = gNode.getBBox()
  } catch (e) {
    console.warn('renderDagForSelectedLayer: getBBox failed, fallback to layout size', e)
    bbox = new DOMRect(0, 0, width + margin * 4, height + margin * 2)
  }
  const pad = margin * 2

  const svgW = Math.ceil(bbox.width + pad * 2)
  const svgH = Math.ceil(bbox.height + pad * 2)

  const vbX = Math.floor(bbox.x - pad)
  const vbY = Math.floor(bbox.y - pad)

  svg
    .attr('width', svgW)
    .attr('height', svgH)
    .attr('viewBox', `${vbX} ${vbY} ${svgW} ${svgH}`)
    .attr('preserveAspectRatio', 'xMinYMin meet')
}

function changeLayerIndex() {
  layer_index.value = layer_index.value < all_stage_layers.value.length - 1 ? layer_index.value + 1 : 0
}

function handleChangeLayer() {
  changeLayerIndex()
}

function handleKeydown(event: KeyboardEvent) {
  if (event.ctrlKey) {
    handleUndo()
  } else if (event.key === 'r') {
    handleRedo()
  } else if (event.key === 's') {
    saveRevision()
  } else if (event.key === 'l') {
    handleChangeLayer()
  } else if (event.shiftKey && (event.key === 'D' || event.key === 'd')) {
    toolMode.value = toolMode.value === 'pen' ? 'eraser' : 'pen'
  }
}

onMounted(async () => {
  drawingCanvasElement = document.getElementById('drawingCanvas') as HTMLCanvasElement | null
  if (!drawingCanvasElement) {
    console.warn('drawingCanvas not found')
    return
  }

  drawing_stage.value = await createStageFromCanvas(drawingCanvasElement)

  await addLayer()
  isInitialCanvasReady.value = true

  // Pointer events
  pointerDownHandler = (ev: PointerEvent) => {
    if (ev.button !== 0) return
    if (!drawing_stage.value) return
    if (!drawingCanvasElement) return

    const layer = all_stage_layers.value[layer_index.value]
    const layerStage = layer?.stage
    if (!layerStage || !layer.visible) return

    activePointerId = ev.pointerId
    try {
      drawingCanvasElement.setPointerCapture?.(ev.pointerId)
    } catch {
      console.warn('setPointerCapture failed, pointer events may behave unexpectedly')
    }

    const p = eventToPoint(drawingCanvasElement, ev)

    if (toolMode.value === 'eraser') {
      // Treat erasing as an edit that invalidates redo history.
      layer.redo_stack = []
      eraseAtPoint(p)

      windowMoveHandler = (moveEv: PointerEvent) => {
        if (activePointerId !== moveEv.pointerId) return
        if (!drawingCanvasElement) return
        eraseAtPoint(eventToPoint(drawingCanvasElement, moveEv))
      }

      windowUpHandler = (upEv: PointerEvent) => {
        if (activePointerId !== upEv.pointerId) return
        activePointerId = null
        if (windowMoveHandler) window.removeEventListener('pointermove', windowMoveHandler)
        if (windowUpHandler) window.removeEventListener('pointerup', windowUpHandler)
        windowMoveHandler = null
        windowUpHandler = null
      }

      window.addEventListener('pointermove', windowMoveHandler, { passive: true })
      window.addEventListener('pointerup', windowUpHandler, { passive: true })
      return
    }

    // pen
    const id = String(nextStrokeId++)

    if (!pixi) return
    const strokeColor = setLayerColor()
    const stroke: Stroke = { id, color: strokeColor, width: strokeWidth.value, points: [{ x: p.x, y: p.y }] }
    layer.objectsById[id] = stroke

    const layerG = createNamedGraphics(id)
    redrawPath(layerG, strokeColor, stroke.width, [{ x: p.x, y: p.y }])

    layerStage.container.addChild(layerG)
    renderAll()

    inProgress = {
      layerIdx: layer.index,
      id,
      layerGraphics: layerG
    }

    windowMoveHandler = (moveEv: PointerEvent) => {
      if (activePointerId !== moveEv.pointerId) return
      if (!inProgress) return
      if (!drawingCanvasElement) return
      const q = eventToPoint(drawingCanvasElement, moveEv)

      const targetLayer = all_stage_layers.value[inProgress.layerIdx]
      const s = targetLayer.objectsById[inProgress.id]
      if (!s) return
      s.points.push({ x: q.x, y: q.y })

      redrawPath(inProgress.layerGraphics, s.color, s.width, s.points)
      renderAll()
    }

    windowUpHandler = (upEv: PointerEvent) => {
      if (activePointerId !== upEv.pointerId) return
      if (!inProgress) return

      const targetLayer = all_stage_layers.value[inProgress.layerIdx]

      // If we draw a new stroke after undoing, redo history becomes invalid.
      targetLayer.redo_stack = []

      // Push stroke id for undo stack
      targetLayer.undo_stack.push(inProgress.id)

      inProgress = null
      activePointerId = null

      if (windowMoveHandler) window.removeEventListener('pointermove', windowMoveHandler)
      if (windowUpHandler) window.removeEventListener('pointerup', windowUpHandler)
      windowMoveHandler = null
      windowUpHandler = null
    }

    window.addEventListener('pointermove', windowMoveHandler, { passive: true })
    window.addEventListener('pointerup', windowUpHandler, { passive: true })
  }

  drawingCanvasElement.addEventListener('pointerdown', pointerDownHandler, { passive: true })
  document.addEventListener('keydown', handleKeydown, false)

  scheduleDagRender()
})

// レイヤー切り替えるとDAG再描画
watch(showFullHistory, scheduleDagRender)
watch(layer_index, () => {
  showFullHistory.value = false
  scheduleDagRender()
})

onBeforeUnmount(() => {
  if (drawingCanvasElement && pointerDownHandler) {
    drawingCanvasElement.removeEventListener('pointerdown', pointerDownHandler)
  }
  drawingCanvasElement = null
  pointerDownHandler = null

  document.removeEventListener('keydown', handleKeydown, false)

  if (windowMoveHandler) window.removeEventListener('pointermove', windowMoveHandler)
  if (windowUpHandler) window.removeEventListener('pointerup', windowUpHandler)
  windowMoveHandler = null
  windowUpHandler = null
  activePointerId = null

  drawing_stage.value?.destroy()
  for (const layer of all_stage_layers.value) layer.stage?.destroy()
})
</script>

<style scoped>
.editor {
  --bs-primary: #22b8cf;
  --editor-tint: #e3fafc;
  --editor-ink: #1c2738;
  --editor-muted: #536276;
  --editor-border: #dbe2eb;
  --editor-gutter: clamp(0.75rem, 1.5vw, 1.25rem);
  display: flex;
  flex-direction: column;
  height: 100vh;
  height: 100dvh;
  min-height: 22rem;
  background: #eef2f7;
  color: var(--editor-ink);
}

.editor_header {
  position: sticky;
  z-index: 10;
  top: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.375rem 1rem;
  min-height: 3.25rem;
  padding: 0.5rem var(--editor-gutter);
  border-bottom: 1px solid var(--bs-primary);
  background: var(--editor-tint);
}

.editor_title {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 800;
  line-height: 1.2;
  letter-spacing: -0.025em;
}

.shortcuts {
  display: flex;
  flex-wrap: wrap;
  gap: 0.375rem 1rem;
  margin: 0;
  padding: 0;
  list-style: none;
  color: #0b5361;
  font-size: 0.8125rem;
}

.shortcuts kbd {
  padding: 0.0625rem 0.25rem;
  border: 1px solid var(--bs-primary);
  background: #f5feff;
  color: inherit;
}

@media (max-width: 60rem) {
  .shortcuts {
    order: 1;
    flex-basis: 100%;
  }
}

.editor .btn-link {
  --bs-btn-color: #0b7285;
  --bs-btn-hover-color: #0b5361;
  --bs-btn-active-color: #083b45;
  --bs-btn-focus-shadow-rgb: 34, 184, 207;
}

.editor .btn-outline-primary,
.header_button {
  --bs-btn-color: #0b5361;
}

.editor .btn-primary {
  --bs-btn-color: #032c34;
  --bs-btn-bg: var(--bs-primary);
}

.editor .btn-primary,
.editor .btn-outline-primary,
.header_button {
  --bs-btn-focus-shadow-rgb: 34, 184, 207;
  --bs-btn-disabled-bg: var(--editor-tint);
  --bs-btn-border-color: var(--bs-primary);
  --bs-btn-hover-color: #083b45;
  --bs-btn-hover-bg: #c5f6fa;
  --bs-btn-hover-border-color: #1098ad;
  --bs-btn-active-color: #083b45;
  --bs-btn-active-bg: #99e9f2;
  --bs-btn-active-border-color: #1098ad;
  --bs-btn-disabled-color: #0b5361;
  --bs-btn-disabled-border-color: var(--bs-primary);
}

.export_error {
  flex-basis: 100%;
  margin: 0;
  font-size: 0.875rem;
  text-align: end;
}

.workspace {
  display: grid;
  grid-template-columns: minmax(0, 1fr) clamp(16rem, 22vw, 19rem);
  flex: 1;
  min-height: 0;
}

.drawing_panel,
.editor_sidebar {
  display: flex;
  flex-direction: column;
  min-height: 0;
  min-width: 0;
}

.drawing_tools {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem 1rem;
  min-height: 3rem;
  padding: 0.5rem var(--editor-gutter);
  border-bottom: 1px solid var(--editor-border);
  background: #fff;
}

.tool_field {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  color: var(--editor-muted);
  font-size: 0.8125rem;
}

#inputColor {
  width: 2.25rem;
  height: 1.875rem;
  padding: 0.125rem 0.25rem;
  border: 1px solid var(--editor-border);
  border-radius: 0.375rem;
  background: #fff;
  cursor: pointer;
}

#inputStrokeWidth {
  width: clamp(4.5rem, 12vw, 8rem);
  accent-color: var(--bs-primary);
}

.stroke_width {
  min-width: 3.25em;
  font-variant-numeric: tabular-nums;
}

.canvas_viewport {
  display: grid;
  flex: 1;
  min-height: 0;
  place-items: center;
  padding: clamp(0.5rem, 1.25vmin, 1rem);
  container-type: size;
}

#canvas_holder {
  position: relative;
  width: min(100cqw, 120cqh);
  aspect-ratio: 6 / 5;
  background: #fff;
  box-shadow: 0 0 0 1px #ccd6e2, 0 0.25rem 1rem rgba(28, 39, 56, 0.08);
}

#canvas_holder canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

#drawingCanvas {
  touch-action: none;
}

.editor_sidebar {
  border-inline-start: 1px solid var(--editor-border);
  background: #fff;
}

.layers_panel,
.revisions_panel {
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.layers_panel {
  max-height: 45%;
}

.revisions_panel {
  flex: 1;
  border-top: 1px solid var(--editor-border);
}

.panel_header {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  min-height: 3rem;
  padding: 0.5rem 0.75rem;
}

.panel_header h2 {
  margin: 0;
  font-size: 0.875rem;
  font-weight: 700;
}

.layer_status {
  color: var(--editor-muted);
  font-size: 0.8125rem;
}

#layers {
  min-height: 0;
  overflow: auto;
  border-top: 1px solid var(--editor-border);
  container-type: inline-size;
}

.layer_row {
  display: flex;
  align-items: stretch;
  border-bottom: 1px solid var(--editor-border);
}

.layer_row:hover {
  background: #f0fbfc;
}

.layer_row.selected {
  background: var(--editor-tint);
  color: #0b5361;
  box-shadow: inset 3px 0 var(--bs-primary);
}

.layer_select {
  display: flex;
  align-items: center;
  flex: 1;
  min-width: 0;
  gap: 0.75rem;
  padding: 0.3125rem 0 0.3125rem 0.75rem;
  background: transparent;
  border: 0;
  color: inherit;
  font-size: 0.8125rem;
  font-weight: 600;
}

.layer_select:focus-visible {
  outline: 2px solid var(--bs-primary);
  outline-offset: -2px;
}

.layer_preview {
  /* Match the previous three-column grid after gaps, padding and borders. */
  flex: none;
  width: calc((100cqw - 2.5rem) / 3 - 10px);
  aspect-ratio: 6 / 5;
  outline: 1px solid #b9c6d6;
  border-radius: 2px;
  background: repeating-conic-gradient(#edf1f6 0 25%, white 0 50%) 0 0 / 12px 12px;
}

@container (width < 16rem) {
  .layer_preview {
    width: calc((100cqw - 2rem) / 2 - 10px);
  }
}

.layer_preview img {
  display: block;
  width: 100%;
  height: 100%;
}

.layer_info {
  display: grid;
  min-width: 0;
  text-align: start;
}

.layer_info small {
  color: var(--editor-muted);
  font-weight: 400;
}

.layer_info svg {
  max-width: 100%;
  fill: var(--editor-muted);
}

.layer_info .current {
  fill: var(--bs-primary);
  stroke: white;
  stroke-width: 2;
  r: 6px;
}

.layer_visibility {
  display: grid;
  align-self: flex-start;
  place-items: center;
  width: 2.5rem;
  height: 2rem;
  cursor: pointer;
}

.layer_visibility input {
  width: 1rem;
  height: 1rem;
  accent-color: var(--bs-primary);
  cursor: pointer;
}

.revisions_empty {
  margin: 0;
  padding: 0.25rem 0.75rem 0.75rem;
  color: var(--editor-muted);
  font-size: 0.8125rem;
}

#dag_div {
  flex: 1;
  min-height: 0;
  overflow: auto;
}

#dag {
  display: block;
}

#dag:empty {
  display: none;
}

@media (max-width: 52rem) {
  .editor {
    height: auto;
    min-height: 100vh;
    min-height: 100dvh;
  }

  .workspace {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto 1fr;
  }

  .canvas_viewport {
    container-type: normal;
  }

  #canvas_holder {
    width: 100%;
  }

  .editor_sidebar {
    border-top: 1px solid var(--editor-border);
    border-inline-start: 0;
  }

  .layers_panel {
    max-height: none;
  }

  #layers {

    max-height: 14rem;
  }

  .layer_preview {
    width: calc(5rem - 10px);
  }

  #dag_div {
    max-height: 20rem;
  }
}
</style>
