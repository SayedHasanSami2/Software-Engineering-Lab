import { useEffect } from 'react'
import { MapContainer, TileLayer, Marker, useMap, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

const DHAKA = [23.8103, 90.4125]

// divIcon avoids the broken default-marker-asset problem in bundlers
export const pinIcon = L.divIcon({
  className: '',
  html: '<div style="font-size:26px;line-height:1;filter:drop-shadow(0 1px 2px rgba(0,0,0,.45))">📍</div>',
  iconSize: [26, 26],
  iconAnchor: [13, 26],
})

const tiles = (
  <TileLayer
    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
  />
)

function ClickToPick({ onPick }) {
  useMapEvents({
    click: (e) => onPick(e.latlng.lat, e.latlng.lng),
  })
  return null
}

function FlyTo({ point }) {
  const map = useMap()
  useEffect(() => {
    if (point) map.flyTo(point, 15, { duration: 0.6 })
  }, [point, map])
  return null
}

function toPoint(latitude, longitude) {
  if (latitude == null || longitude == null || latitude === '' || longitude === '') return null
  const lat = Number(latitude)
  const lng = Number(longitude)
  return Number.isFinite(lat) && Number.isFinite(lng) ? [lat, lng] : null
}

// Interactive picker: click map or drag the pin. Calls onChange(lat, lng).
export function LocationPickerMap({ latitude, longitude, onChange, className = 'h-56' }) {
  const point = toPoint(latitude, longitude)

  const useMyLocation = () => {
    navigator.geolocation?.getCurrentPosition(
      (pos) => onChange(pos.coords.latitude, pos.coords.longitude),
      () => {}
    )
  }

  return (
    <div>
      <div className={`${className} rounded-lg overflow-hidden border border-line relative z-0`}>
        <MapContainer center={point || DHAKA} zoom={point ? 15 : 12} className="h-full w-full">
          {tiles}
          <ClickToPick onPick={onChange} />
          <FlyTo point={point} />
          {point && (
            <Marker
              position={point}
              icon={pinIcon}
              draggable
              eventHandlers={{
                dragend: (e) => {
                  const p = e.target.getLatLng()
                  onChange(p.lat, p.lng)
                },
              }}
            />
          )}
        </MapContainer>
      </div>
      <button
        type="button"
        onClick={useMyLocation}
        className="text-primary font-bold text-sm hover:underline mt-2"
      >
        Use my location
      </button>
      <p className="text-xs text-muted mt-1">
        {point ? 'Pin placed — drag it or click the map to adjust.' : 'Click the map or use your location to drop a pin.'}
      </p>
    </div>
  )
}

// Static mini map + directions link for complaint cards / review detail.
export function ComplaintPinMap({ latitude, longitude, className = 'h-44' }) {
  const point = toPoint(latitude, longitude)
  if (!point) return null
  const [lat, lng] = point
  return (
    <div className={`${className} rounded-lg overflow-hidden border border-line relative z-0`}>
      <MapContainer center={point} zoom={15} className="h-full w-full" dragging={false} scrollWheelZoom={false} doubleClickZoom={false}>
        {tiles}
        <Marker position={point} icon={pinIcon} />
      </MapContainer>
      <a
        href={`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`}
        target="_blank"
        rel="noreferrer"
        className="absolute bottom-2 right-2 z-[1000] bg-surface border border-line rounded-lg px-3 py-1.5 text-xs font-bold shadow"
      >
        Get directions
      </a>
    </div>
  )
}
