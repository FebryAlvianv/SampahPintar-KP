import { useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import Button from './Button.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import './Navbar.css'

const menuUmum = [
  { to: '/', label: 'Beranda', end: true },
  { to: '/layanan', label: 'Layanan' },
  { to: '/riwayat', label: 'Riwayat' },
  { to: '/tentang', label: 'Tentang' },
]

export default function Navbar() {
  const [open, setOpen] = useState(false)
  const [logoutError, setLogoutError] = useState('')
  const { user, logout, authError } = useAuth()
  const menu = user?.role === 'admin'
    ? [
        { to: '/', label: 'Beranda', end: true },
        { to: '/petugas', label: 'Permintaan Petugas' },
        { to: '/admin', label: 'Kelola Akun' },
      ]
    : user?.role === 'petugas'
    ? [
        { to: '/', label: 'Beranda', end: true },
        { to: '/petugas', label: 'Permintaan Petugas' },
        { to: '/riwayat', label: 'Semua Transaksi' },
      ]
    : menuUmum
  const tutup = () => setOpen(false)
  const keluar = async () => {
    setLogoutError('')
    try {
      await logout()
      tutup()
    } catch (error) {
      setLogoutError(`Gagal keluar: ${error.message}`)
    }
  }

  return (
    <header className="navbar">
      <div className="container navbar__inner">
        <Link to="/" className="navbar__brand" onClick={tutup}>
          <span className="navbar__logo">S</span>SampahPintar
        </Link>

        <button
          className="navbar__toggle"
          aria-label={open ? 'Tutup menu' : 'Buka menu'}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <span /><span /><span />
        </button>

        <nav className={`navbar__menu${open ? ' navbar__menu--open' : ''}`}>
          {menu.map((m) => (
            <NavLink key={m.to} to={m.to} end={m.end} onClick={tutup}
              className={({ isActive }) => `navbar__link${isActive ? ' navbar__link--active' : ''}`}>
              {m.label}
            </NavLink>
          ))}
          {user ? (
            <div className="navbar__profil">
              <span className="navbar__status-badge navbar__status-badge--masuk" title="Status: Sudah Masuk">
                <span className="navbar__status-dot navbar__status-dot--aktif" /> Masuk
              </span>
              <div className="navbar__avatar" aria-hidden="true">
                {user.nama.charAt(0).toUpperCase()}
              </div>
              <span className="navbar__profil-nama" title={user.nama}>
                {user.nama.split(' ')[0]}
              </span>
              <button
                type="button"
                className="navbar__keluar"
                onClick={() => { void keluar() }}
              >
                Keluar
              </button>
            </div>
          ) : (
            <div className="navbar__guest-wrap">
              <span className="navbar__status-badge navbar__status-badge--tamu" title="Status: Belum Masuk (Tamu)">
                <span className="navbar__status-dot navbar__status-dot--tamu" /> Belum Masuk
              </span>
              <Button to="/masuk" variant="outline" onClick={tutup}>Masuk</Button>
            </div>
          )}
        </nav>
      </div>
      {(logoutError || authError) && (
        <p className="navbar__error" role="alert">{logoutError || authError}</p>
      )}
    </header>
  )
}
