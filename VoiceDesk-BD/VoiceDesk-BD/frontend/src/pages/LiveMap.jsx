import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import api from '../api'
import SiteHeader from '../components/SiteHeader'
import SiteFooter from '../components/SiteFooter'
import ComplaintMap from '../components/ComplaintMap'

export default function LiveMap() {
  const [items, setItems] = useState([])
  const [error, setError] = useState('')
  const [params] = useSearchParams()
  const highlight = params.get('code')

  useEffect(() => {
    api.get('/public/map')
      .then((r) => setItems(r.data.data || []))
      .catch(() => setError('Could not load the live map. Try again later.'))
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
        <ComplaintMap items={items} highlightCode={highlight} />
      </main>
      <SiteFooter />
    </div>
  )
}
