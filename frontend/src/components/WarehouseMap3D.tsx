import { useEffect, useRef, useState } from 'react'
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-csp-worker.js?url'
import type { GudangMapStatus } from '../types/api'

maplibregl.setWorkerUrl(workerUrl)

export interface ActiveMutationRoute {
  from: GudangMapStatus
  to: GudangMapStatus
  label?: string
}

interface WarehouseMap3DProps {
  warehouses: GudangMapStatus[]
  activeRoute?: ActiveMutationRoute | null
  heightClass?: string
  interactive?: boolean
  onSelectWarehouse?: (warehouse: GudangMapStatus) => void
}

const COLOR_MAP: Record<string, string> = {
  green: '#059669',
  yellow: '#D97706',
  red: '#E11D48',
}

const ROUTE_SOURCE_ID = 'osrm-mutation-route'
const ROUTE_GLOW_LAYER_ID = 'osrm-mutation-route-glow'
const ROUTE_CASING_LAYER_ID = 'osrm-mutation-route-casing'
const ROUTE_CORE_LAYER_ID = 'osrm-mutation-route-core'

function buildPopupHtml(g: GudangMapStatus): string {
  const color = COLOR_MAP[g.status_warna] || '#059669'
  const rows = g.stok_produk
    .map((s) => {
      const badgeColor =
        s.status_stok === 'kosong'
          ? '#E11D48'
          : s.status_stok === 'menipis'
            ? '#D97706'
            : '#059669'
      return `
        <tr style="border-top:1px solid #E2E8F0;">
          <td style="padding:4px 6px 4px 0;font-family:'JetBrains Mono',monospace;font-size:11px;color:#475569;">${s.kode_produk}</td>
          <td style="padding:4px 6px;font-size:11px;color:#0F172A;max-width:130px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${s.nama_produk}</td>
          <td style="padding:4px 0 4px 6px;text-align:right;font-family:'JetBrains Mono',monospace;font-weight:600;font-size:11px;color:${badgeColor};">${s.qty} / ${s.reorder_point}</td>
        </tr>`
    })
    .join('')

  return `
    <div style="min-width:240px;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
        <div>
          <div style="font-weight:700;font-size:13px;color:#0F172A;">${g.nama}</div>
          <div style="font-family:'JetBrains Mono',monospace;font-size:11px;color:#64748B;">${g.kode} · Total ${g.total_stok} unit</div>
        </div>
        <span style="display:inline-block;width:10px;height:10px;border-radius:9999px;background:${color};"></span>
      </div>
      <table style="width:100%;border-collapse:collapse;">
        <thead>
          <tr>
            <th style="text-align:left;font-size:10px;color:#64748B;padding-bottom:4px;">Kode</th>
            <th style="text-align:left;font-size:10px;color:#64748B;padding-bottom:4px;padding-left:6px;">Produk</th>
            <th style="text-align:right;font-size:10px;color:#64748B;padding-bottom:4px;">Stok/ROP</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`
}

function createTruckMarkerElement(): HTMLDivElement {
  const el = document.createElement('div')
  el.setAttribute('aria-hidden', 'true')
  el.style.width = '30px'
  el.style.height = '30px'
  el.style.borderRadius = '9999px'
  el.style.background = '#0F172A'
  el.style.border = '2.5px solid #34D399'
  el.style.display = 'flex'
  el.style.alignItems = 'center'
  el.style.justifyContent = 'center'
  el.style.boxShadow = '0 4px 12px rgba(15, 23, 42, 0.35)'
  el.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/></svg>`
  return el
}

function interpolateAlongPath(coords: number[][], progress: number): [number, number] {
  if (coords.length === 0) return [106.865, -6.28]
  if (coords.length === 1) return [coords[0][0], coords[0][1]]

  const segLengths: number[] = []
  let totalLength = 0
  for (let i = 0; i < coords.length - 1; i++) {
    const dx = coords[i + 1][0] - coords[i][0]
    const dy = coords[i + 1][1] - coords[i][1]
    const len = Math.hypot(dx, dy)
    segLengths.push(len)
    totalLength += len
  }
  if (totalLength === 0) return [coords[0][0], coords[0][1]]

  let target = progress * totalLength
  for (let i = 0; i < segLengths.length; i++) {
    if (target <= segLengths[i] || i === segLengths.length - 1) {
      const ratio = segLengths[i] > 0 ? Math.min(1, Math.max(0, target / segLengths[i])) : 0
      const lng = coords[i][0] + (coords[i + 1][0] - coords[i][0]) * ratio
      const lat = coords[i][1] + (coords[i + 1][1] - coords[i][1]) * ratio
      return [lng, lat]
    }
    target -= segLengths[i]
  }
  const last = coords[coords.length - 1]
  return [last[0], last[1]]
}

export function WarehouseMap3D({
  warehouses,
  activeRoute = null,
  heightClass = 'h-[420px]',
  interactive = true,
  onSelectWarehouse,
}: WarehouseMap3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
  const markersRef = useRef<maplibregl.Marker[]>([])
  const popupsRef = useRef<maplibregl.Popup[]>([])
  const truckMarkerRef = useRef<maplibregl.Marker | null>(null)
  const animFrameRef = useRef<number | null>(null)
  const [mapReady, setMapReady] = useState(false)
  const [routeDistanceKm, setRouteDistanceKm] = useState<number | null>(null)

  useEffect(() => {
    if (!containerRef.current) return

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: 'https://tiles.openfreemap.org/styles/liberty',
      center: [106.865, -6.28],
      zoom: 10.5,
      pitch: 55,
      bearing: -20,
      interactive,
    })

    if (interactive) {
      map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right')
    }

    map.on('load', () => {
      try {
        // Sembunyikan layer POI berisik agar visual logistik tetap bersih
        const styleLayers = map.getStyle()?.layers ?? []
        styleLayers.forEach((layer) => {
          if (/poi|shop|amenity|restaurant|cafe|park_label/i.test(layer.id)) {
            map.setLayoutProperty(layer.id, 'visibility', 'none')
          }
        })

        // Pencahayaan arah 3D untuk efek kedalaman gedung ala Uber Logistics
        map.setLight({
          anchor: 'viewport',
          color: '#FFFFFF',
          intensity: 0.48,
          position: [1.5, 90, 60],
        })

        if (!map.getSource('openfreemap-planet')) {
          map.addSource('openfreemap-planet', {
            type: 'vector',
            url: 'https://tiles.openfreemap.org/planet',
          })
        }
        if (!map.getLayer('sumber-rejeki-3d-buildings')) {
          map.addLayer({
            id: 'sumber-rejeki-3d-buildings',
            source: 'openfreemap-planet',
            'source-layer': 'building',
            type: 'fill-extrusion',
            minzoom: 12.5,
            paint: {
              'fill-extrusion-color': [
                'interpolate',
                ['linear'],
                ['coalesce', ['get', 'render_height'], 12],
                0,
                '#E2E8F0',
                25,
                '#CBD5E1',
                60,
                '#94A3B8',
                120,
                '#64748B',
              ],
              'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 12],
              'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
              'fill-extrusion-opacity': 0.85,
            },
          })
        }
      } catch {
        // Fallback aman apabila style bawaan tidak mendukung layer tertentu
      }
      setMapReady(true)
    })

    mapRef.current = map
    return () => {
      if (animFrameRef.current !== null) cancelAnimationFrame(animFrameRef.current)
      truckMarkerRef.current?.remove()
      truckMarkerRef.current = null
      popupsRef.current.forEach((p) => p.remove())
      popupsRef.current = []
      markersRef.current.forEach((m) => m.remove())
      markersRef.current = []
      map.remove()
      mapRef.current = null
      setMapReady(false)
    }
  }, [interactive])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    // Bersihkan seluruh popup aktif dan marker lama saat data gudang di-refresh
    popupsRef.current.forEach((p) => p.remove())
    popupsRef.current = []
    markersRef.current.forEach((m) => m.remove())
    markersRef.current = []

    warehouses.forEach((g) => {
      const color = COLOR_MAP[g.status_warna] || '#059669'
      const isCritical = g.status_warna === 'red'

      // Native <button>: Enter/Space otomatis memicu 'click' (keyboard accessible)
      const el = document.createElement('button')
      el.type = 'button'
      el.tabIndex = 0
      el.setAttribute(
        'aria-label',
        `Gudang ${g.nama} (${g.kode}), status stok ${g.status_warna}. Tekan Enter untuk detail stok.`,
      )
      el.setAttribute('aria-haspopup', 'dialog')
      el.setAttribute('aria-expanded', 'false')
      el.title = `${g.nama} (${g.kode})`
      el.style.position = 'relative'
      el.style.width = '20px'
      el.style.height = '20px'
      el.style.padding = '0'
      el.style.borderRadius = '9999px'
      el.style.background = color
      el.style.border = '3px solid #FFFFFF'
      el.style.boxShadow = '0 2px 6px rgba(15, 23, 42, 0.25)'
      el.style.cursor = 'pointer'
      el.style.outline = 'none'

      if (isCritical) {
        const pulse = document.createElement('span')
        pulse.className = 'warehouse-radar-ring'
        pulse.setAttribute('aria-hidden', 'true')
        el.appendChild(pulse)
      }

      el.addEventListener('focus', () => {
        el.style.boxShadow = `0 0 0 3px #FFFFFF, 0 0 0 5px ${color}`
      })
      el.addEventListener('blur', () => {
        el.style.boxShadow = '0 2px 6px rgba(15, 23, 42, 0.25)'
      })

      const popup = new maplibregl.Popup({ offset: 18, maxWidth: '320px' })
        .setLngLat([g.lng, g.lat])
        .setHTML(buildPopupHtml(g))

      const marker = new maplibregl.Marker({ element: el }).setLngLat([g.lng, g.lat]).addTo(map)

      el.addEventListener('click', () => {
        if (popup.isOpen()) {
          popup.remove()
          el.setAttribute('aria-expanded', 'false')
        } else {
          popup.addTo(map)
          el.setAttribute('aria-expanded', 'true')
        }
        onSelectWarehouse?.(g)
      })
      popup.on('close', () => el.setAttribute('aria-expanded', 'false'))

      popupsRef.current.push(popup)
      markersRef.current.push(marker)
    })
  }, [warehouses, onSelectWarehouse])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !mapReady) return

    let cancelled = false

    const stopAnimation = () => {
      if (animFrameRef.current !== null) {
        cancelAnimationFrame(animFrameRef.current)
        animFrameRef.current = null
      }
      truckMarkerRef.current?.remove()
      truckMarkerRef.current = null
    }

    const clearRoute = () => {
      stopAnimation()
      ;[ROUTE_CORE_LAYER_ID, ROUTE_CASING_LAYER_ID, ROUTE_GLOW_LAYER_ID].forEach((id) => {
        if (map.getLayer(id)) map.removeLayer(id)
      })
      if (map.getSource(ROUTE_SOURCE_ID)) map.removeSource(ROUTE_SOURCE_ID)
      setRouteDistanceKm(null)
    }

    if (!activeRoute) {
      clearRoute()
      return
    }

    const renderThreeLayerRoute = (coords: number[][]) => {
      if (cancelled || !mapRef.current) return
      const geojson = {
        type: 'Feature' as const,
        properties: {},
        geometry: {
          type: 'LineString' as const,
          coordinates: coords,
        },
      }

      const existing = map.getSource(ROUTE_SOURCE_ID) as maplibregl.GeoJSONSource | undefined
      if (existing) {
        existing.setData(geojson)
      } else {
        map.addSource(ROUTE_SOURCE_ID, { type: 'geojson', data: geojson })
        // 1. Outer glow emerald
        map.addLayer({
          id: ROUTE_GLOW_LAYER_ID,
          type: 'line',
          source: ROUTE_SOURCE_ID,
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: {
            'line-color': '#059669',
            'line-width': 14,
            'line-blur': 8,
            'line-opacity': 0.35,
          },
        })
        // 2. Dark casing
        map.addLayer({
          id: ROUTE_CASING_LAYER_ID,
          type: 'line',
          source: ROUTE_SOURCE_ID,
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: {
            'line-color': '#0F172A',
            'line-width': 7,
            'line-opacity': 0.88,
          },
        })
        // 3. Bright core line
        map.addLayer({
          id: ROUTE_CORE_LAYER_ID,
          type: 'line',
          source: ROUTE_SOURCE_ID,
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: {
            'line-color': '#34D399',
            'line-width': 3.5,
            'line-opacity': 1,
          },
        })
      }

      // FitBounds otomatis dengan pitch 58
      const bounds = new maplibregl.LngLatBounds()
      coords.forEach(([lng, lat]) => bounds.extend([lng, lat]))
      map.fitBounds(bounds, {
        padding: 72,
        pitch: 58,
        bearing: -20,
        duration: 1200,
        maxZoom: 13.5,
      })

      // Animasi pergerakan truk sepanjang koordinat rute
      stopAnimation()
      const truckMarker = new maplibregl.Marker({ element: createTruckMarkerElement() })
        .setLngLat([coords[0][0], coords[0][1]])
        .addTo(map)
      truckMarkerRef.current = truckMarker

      const DURATION_MS = 6500
      let startTs: number | null = null
      const animateTruck = (ts: number) => {
        if (cancelled) return
        if (startTs === null) startTs = ts
        const progress = ((ts - startTs) % DURATION_MS) / DURATION_MS
        const [lng, lat] = interpolateAlongPath(coords, progress)
        truckMarker.setLngLat([lng, lat])
        animFrameRef.current = requestAnimationFrame(animateTruck)
      }
      animFrameRef.current = requestAnimationFrame(animateTruck)
    }

    const { from, to } = activeRoute
    const url = `https://router.project-osrm.org/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson`

    fetch(url)
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return
        const route = data?.routes?.[0]
        const coords: number[][] = route?.geometry?.coordinates ?? [
          [from.lng, from.lat],
          [to.lng, to.lat],
        ]
        if (route?.distance) {
          setRouteDistanceKm(Math.round((route.distance / 1000) * 100) / 100)
        }
        renderThreeLayerRoute(coords)
      })
      .catch(() => {
        if (cancelled) return
        renderThreeLayerRoute([
          [from.lng, from.lat],
          [to.lng, to.lat],
        ])
      })

    return () => {
      cancelled = true
      stopAnimation()
    }
  }, [activeRoute, mapReady])

  return (
    <div
      className={`relative w-full overflow-hidden rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] ${heightClass}`}
    >
      <div ref={containerRef} className="h-full w-full" />
      <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-3 rounded-md border border-[#E2E8F0] bg-white/95 px-2.5 py-1.5 text-xs text-[#0F172A]">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#059669]" /> Aman
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#D97706]" /> Menipis
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#E11D48]" /> Kosong / Kritis
          </span>
        </div>
        {activeRoute && (
          <div className="rounded-md border border-[#059669]/30 bg-white/95 px-2.5 py-1.5 text-xs font-medium text-[#059669]">
            Rute OSRM: <span className="font-num">{activeRoute.from.kode}</span> →{' '}
            <span className="font-num">{activeRoute.to.kode}</span>
            {routeDistanceKm !== null && (
              <span className="font-num ml-1.5 text-[#0F172A]">({routeDistanceKm} km)</span>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
