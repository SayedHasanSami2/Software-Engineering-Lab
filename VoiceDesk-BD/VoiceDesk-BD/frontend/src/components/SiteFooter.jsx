import { useEffect, useState } from 'react'
import api from '../api'

export default function SiteFooter() {
  const [departments, setDepartments] = useState([])

  useEffect(() => {
    api.get('/departments').then((r) => setDepartments(r.data.data || [])).catch(() => {})
  }, [])

  return (
    <footer className="mt-14 bg-deep text-[#bcd4cf]">
      <div className="max-w-6xl mx-auto px-5 py-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="font-extrabold text-white text-lg">VoiceDesk BD</p>
          <p className="text-accent font-bold my-1">আপনার কণ্ঠ, আপনার অধিকার</p>
          <p className="text-sm">Voice and text complaint reporting with status tracking.</p>
        </div>
        <div>
          <p className="font-bold text-white mb-1">Department hotlines</p>
          {departments.slice(0, 4).map((d) => (
            <p key={d.department_id} className="text-sm">
              {d.name}: {d.contact_info || 'Not set'}
            </p>
          ))}
        </div>
        <div>
          <p className="font-bold text-white mb-1">Complaint stages</p>
          <p className="text-sm">
            Submitted, AI analysis or review, Assigned, Received, In progress, Resolved, Confirmed
          </p>
        </div>
        <div>
          <p className="font-bold text-white mb-1">Emergency</p>
          <p className="text-sm">National emergency service: 999</p>
          <p className="text-sm">Government information: 333</p>
        </div>
      </div>
    </footer>
  )
}
