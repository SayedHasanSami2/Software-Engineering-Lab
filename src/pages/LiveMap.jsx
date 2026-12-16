import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { getApiErrorMessage } from '../services/api'
import { getPublicMap } from '../services/public'
import SiteHeader from '../components/SiteHeader'
import SiteFooter from '../components/SiteFooter'
import ComplaintMap from '../components/ComplaintMap'

export default function LiveMap() {
  const [items, setItems] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [params] = useSearchParams()
  const highlight = params.get('code')

  useEffect(() => {
    let active = true
    getPublicMap()
      .then((response) => {
        if (active) setItems(response.data.data || [])
      })
      .catch((requestError) => {
        if (active) setError(getApiErrorMessage(requestError, 'Could not load the live map.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

  return (
    <div>
      <SiteHeader />
      <main className="max-w-6xl mx-auto px-5 py-8">
        <h1 className="text-2xl font-extrabold mb-1">Problems reported near you</h1>
        <p className="text-muted text-sm mb-4">
          Live complaints with a map location. Select a pin for details and directions.
        </p>
        {error && <p className="text-danger text-sm mb-3">{error}</p>}
        {loading && <p className="text-muted text-sm mb-3" role="status">Loading map...</p>}
        {!loading && !error && items.length === 0
          ? <p className="text-muted text-sm">No complaints with a location are available yet.</p>
          : <ComplaintMap items={items} highlightCode={highlight} />}
      </main>
      <SiteFooter />
    </div>
  )
}
