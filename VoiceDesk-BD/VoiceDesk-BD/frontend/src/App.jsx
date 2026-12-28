import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import Home from './pages/Home'
import LiveMap from './pages/LiveMap'
import Login from './pages/Login'
import Register from './pages/Register'
import StaffLogin from './pages/StaffLogin'
import Dashboard from './pages/Dashboard'
import ReviewQueue from './pages/ReviewQueue'
import ReviewDetail from './pages/ReviewDetail'

function getUser() {
  try { return JSON.parse(localStorage.getItem('vd_user')) } catch { return null }
}

function Protected({ children }) {
  return getUser() && localStorage.getItem('vd_token') ? children : <Navigate to="/login" />
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/map" element={<LiveMap />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/staff" element={<StaffLogin />} />
        <Route
          path="/dashboard"
          element={
            <Protected>
              <Dashboard />
            </Protected>
          }
        />
        <Route path="/reviews" element={<Protected><ReviewQueue /></Protected>} />
        <Route path="/reviews/:id" element={<Protected><ReviewDetail /></Protected>} />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </BrowserRouter>
  )
}
