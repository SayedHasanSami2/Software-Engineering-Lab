import { useEffect, useMemo, useState } from 'react'
import { MapContainer, TileLayer, CircleMarker, Popup, useMap } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import { CATEGORY_COLORS, CATEGORY_LABELS, STATUS_LABELS, isResolved, isTerminal } from '../lib/constants'

function FlyTo({ point }) {
  const map = useMap()
  useEffect(() => {
    if (point) map.flyTo(point, 15, { duration: 0.8 })
  }, [point, map])
  return null
}

function LocateButton() {
  const map = useMap()
  return (
    <button
      type="button"
      onClick={() =>
        navigator.geolocation?.getCurrentPosition((pos) =>
          map.flyTo([pos.coords.latitude, pos.coords.longitude], 15)
        )
      }
      className="absolute z-[1000] top-3 right-3 bg-surface border border-line rounded-lg px-3 py-1.5 text-sm font-semibold shadow"
    >
      Use my location
    </button>
  )
}

// items: [{ reference_code, category, status, location_text, latitude, longitude }]
export default function ComplaintMap({ items = [], highlightCode = null }) {
  const [category, setCategory] = useState('')
  const [statusFilter, setStatusFilter] = useState('')

  const categories = useMemo(() => [...new Set(items.map((i) => i.category).filter(Boolean))], [items])

  const shown = useMemo(
    () =>
      items.filter((i) => {
        // Number(null) === 0 — exclude missing coords BEFORE converting
        if (i.latitude == null || i.longitude == null || i.latitude === '' || i.longitude === '') return false
        const lat = Number(i.latitude)
        const lng = Number(i.longitude)
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false
        if (category && i.category !== category) return false
        if (statusFilter === 'open' && isTerminal(i.status)) return false
        if (statusFilter === 'done' && !isTerminal(i.status)) return false
        return true
      }),
    [items, category, statusFilter]
  )

  const center = useMemo(() => {
    const h = items.find((i) => i.reference_code === highlightCode)
    if (h && h.latitude != null && h.longitude != null) {
      return [Number(h.latitude), Number(h.longitude)]
    }
    return [23.8103, 90.4125] // Dhaka
  }, [items, highlightCode])

  const select = 'border border-line rounded-lg px-3 py-1.5 text-sm bg-surface'

  return (
    <div>
      <div className="flex gap-2 flex-wrap mb-2">
        <select className={select} value={category} onChange={(e) => setCategory(e.target.value)} aria-label="All categories">
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>{CATEGORY_LABELS[c] || c}</option>
          ))}
        </select>
        <select className={select} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="All statuses">
          <option value="">All statuses</option>
          <option value="open">Open</option>
          <option value="done">Resolved</option>
        </select>
        <span className="text-sm text-muted self-center">{shown.length} complaints</span>
      </div>

      <div className="h-[420px] rounded-xl border border-line overflow-hidden relative z-0">
        <MapContainer center={center} zoom={12} className="h-full w-full" scrollWheelZoom>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <FlyTo point={highlightCode ? center : null} />
          <LocateButton />
          {shown.map((c) => {
            const lat = Number(c.latitude)
            const lng = Number(c.longitude)
            const resolved = isResolved(c.status)
            return (
              <CircleMarker
                key={c.reference_code}
                center={[lat, lng]}
                radius={highlightCode === c.reference_code ? 11 : 8}
                pathOptions={{
                  color: '#fff',
                  weight: 2,
                  fillColor: resolved ? '#16a34a' : CATEGORY_COLORS[c.category] || CATEGORY_COLORS.other,
                  fillOpacity: 0.95,
                }}
              >
                <Popup>
                  <div className="text-sm min-w-[180px]">
                    <p className="font-bold">{c.reference_code}</p>
                    <p className="text-muted">{STATUS_LABELS[c.status] || c.status}</p>
                    <p>{c.location_text || 'Location not given'}</p>
                    <p className="text-muted capitalize">{(c.category || 'other').replace('_', ' ')}</p>
                    <a
                      className="text-primary font-bold"
                      target="_blank"
                      rel="noreferrer"
                      href={`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`}
                    >
                      Get directions
                    </a>
                  </div>
                </Popup>
              </CircleMarker>
            )
          })}
        </MapContainer>
      </div>
    </div>
  )
}
