// =====================================================
// Wind arrows — a dense grid fixed on the screen, over the wind's colour
//
// One arrow every ARROW_SPACING_PX of screen, all the same size, pointing where the wind goes: light
// with a dark edge, and the other way round on the pale relief base map. The
// grid belongs to the screen, so each arrow reads the layer at the place under it (windValueAt, the
// card's own computation): between cells the direction is interpolated. No arrow outside Catalonia,
// over a cell without data or where the directions cancel out. The canvas is redrawn when the map
// stops moving: while it is dragged the arrows travel with it, and a zoom hides them until it ends.
// =====================================================
import L from 'leaflet'
import { windGrid, windValueAt } from './windLayer'

export const ARROW_SPACING_PX = 48
const LENGTH = 14 // px, tip to tail
const HEAD = 5

// A thin edge under the stroke, to be read over the colour and the base map. On the dark maps the
// stroke is light; the relief base map is pale, and there light arrows were lost
const STYLE = { stroke: 'rgba(255, 252, 244, 0.95)', width: 1.6, edge: 'rgba(20, 24, 16, 0.65)', edgeWidth: 3.6 }
const PALE_MAP_STYLE = { stroke: '#1e2419', width: 1.8, edge: 'rgba(255, 252, 244, 0.9)', edgeWidth: 4 }

export const arrowStyle = basemap => (basemap === 'relief' ? PALE_MAP_STYLE : STYLE)

/** The screen points of the grid over a view of `width` x `height` px. */
export function arrowPoints(width, height, spacing = ARROW_SPACING_PX) {
  const out = []
  for (let y = spacing / 2; y < height; y += spacing) {
    for (let x = spacing / 2; x < width; x += spacing) out.push([x, y])
  }
  return out
}

/** One arrow centred on (x, y), turned to where a wind coming from `from` degrees goes. */
function drawArrow(ctx, x, y, from, style) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(((from + 180) * Math.PI) / 180)
  ctx.beginPath()
  ctx.moveTo(0, LENGTH / 2)
  ctx.lineTo(0, -LENGTH / 2)
  ctx.moveTo(-HEAD * 0.7, -LENGTH / 2 + HEAD)
  ctx.lineTo(0, -LENGTH / 2)
  ctx.lineTo(HEAD * 0.7, -LENGTH / 2 + HEAD)
  ctx.strokeStyle = style.edge
  ctx.lineWidth = style.edgeWidth
  ctx.stroke()
  ctx.strokeStyle = style.stroke
  ctx.lineWidth = style.width
  ctx.stroke()
  ctx.restore()
}

const WindArrows = L.Layer.extend({
  initialize(data, options) {
    L.setOptions(this, options)
    this._data = data
    this._grid = windGrid(data.cells)
  },
  onAdd(map) {
    // hidden by Leaflet while a zoom animates: the canvas would not scale with the map
    this._canvas = L.DomUtil.create('canvas', 'leaflet-zoom-hide', map.getPane(this.options.pane))
    this._canvas.style.pointerEvents = 'none'
    this._canvas.dataset.testid = 'wind-arrows'
    this._redraw()
  },
  onRemove() {
    this._canvas.remove()
    this._canvas = null
  },
  getEvents() {
    return { moveend: this._redraw, resize: this._redraw, viewreset: this._redraw }
  },
  _redraw() {
    const map = this._map, canvas = this._canvas
    if (!map || !canvas) return
    const { x: width, y: height } = map.getSize()
    const ratio = window.devicePixelRatio || 1
    canvas.width = width * ratio
    canvas.height = height * ratio
    canvas.style.width = `${width}px`
    canvas.style.height = `${height}px`
    L.DomUtil.setPosition(canvas, map.containerPointToLayerPoint([0, 0]))
    const ctx = canvas.getContext('2d')
    ctx.scale(ratio, ratio)
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    let drawn = 0
    for (const [x, y] of arrowPoints(width, height)) {
      const { lat, lng } = map.containerPointToLatLng([x, y])
      const from = windValueAt(this._grid, this._data.cells, lat, lng)?.values?.dir
      if (from == null) continue
      drawArrow(ctx, x, y, from, arrowStyle(this.options.basemap))
      drawn++
    }
    canvas.dataset.arrows = String(drawn)
  },
})

/** The arrows of an answer of /layer/wind, in the pane `pane`, styled for the base map shown; null
 * with no day to show. */
export const windArrowsLayer = (data, pane, basemap) => (data?.date ? new WindArrows(data, { pane, basemap }) : null)
