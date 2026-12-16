import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import Home from './pages/Home'
import LiveMap from './pages/LiveMap'
import Login from './pages/Login'
import Register from './pages/Register'
import StaffLogin from './pages/StaffLogin'
import Dashboard from './pages/Dashboard'
import { getSessionToken, getSessionUser } from './services/auth'

function Protected({ children }) {
  return getSessionUser() && getSessionToken()
    ? children
    : <Navigate to="/login" />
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
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </BrowserRouter>
  )
}
