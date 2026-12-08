import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext.jsx'
import Button from '../components/Button.jsx'
import { bacaAkun, perbaruiPeranAkun } from '../data/transactions.js'
import './Admin.css'

const LABEL_PERAN = {
  umum: 'Pengguna umum',
  petugas: 'Petugas operasional',
  admin: 'Admin',
}

export default function Admin() {
  const { user, loading: authLoading } = useAuth()
  const [accounts, setAccounts] = useState([])
  const [loading, setLoading] = useState(true)
  const [updating, setUpdating] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const muatAkun = useCallback(async () => {
    try {
      setAccounts(await bacaAkun())
      setError('')
    } catch (loadError) {
      setError(loadError.message || 'Daftar akun gagal dimuat.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (authLoading || user?.role !== 'admin') return
    void muatAkun()
  }, [authLoading, user, muatAkun])

  const ubahPeran = async (account, role) => {
    setUpdating(account.id)
    setError('')
    setSuccess('')
    try {
      await perbaruiPeranAkun(account.id, role)
      setAccounts((previous) => previous.map((item) => item.id === account.id ? { ...item, role } : item))
      setSuccess(`Peran ${account.email} diubah menjadi ${LABEL_PERAN[role]}. Minta pengguna masuk kembali agar perubahan akses berlaku.`)
    } catch (updateError) {
      setError(updateError.message || 'Peran akun gagal diperbarui.')
    } finally {
      setUpdating('')
    }
  }

  if (authLoading) {
    return <main className="admin-page"><div className="container admin-empty">Memeriksa akun...</div></main>
  }

  if (!user || user.role !== 'admin') {
    return (
      <main className="admin-page">
        <div className="container admin-empty">
          <h1>Kelola Akun</h1>
          <p>Halaman ini hanya dapat dibuka oleh admin bank sampah.</p>
          <Button to="/masuk?redirect=/admin">Masuk sebagai admin</Button>
        </div>
      </main>
    )
  }

  return (
    <main className="admin-page">
      <div className="container">
        <div className="admin-header">
          <div>
            <p className="eyebrow">Panel Admin</p>
            <h1>Kelola Akun</h1>
            <p>Atur akses pengguna yang sudah mendaftar.</p>
          </div>
          <Button to="/petugas" variant="outline">Lihat transaksi</Button>
        </div>

        {error && <p className="admin-message admin-message--error" role="alert">{error}</p>}
        {success && <p className="admin-message admin-message--success" role="status">{success}</p>}
        <p className="admin-hint">Akun harus mendaftar terlebih dahulu. Beri peran petugas hanya kepada staf yang berwenang.</p>

        {loading ? (
          <div className="admin-empty" role="status">Memuat akun...</div>
        ) : accounts.length === 0 ? (
          <div className="admin-empty">Belum ada akun.</div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr><th>Nama</th><th>Email</th><th>Nomor WhatsApp</th><th>Peran</th><th>Akses</th></tr>
              </thead>
              <tbody>
                {accounts.map((account) => (
                  <tr key={account.id}>
                    <td>{account.full_name || '—'}</td>
                    <td>{account.email}</td>
                    <td>{account.phone || '—'}</td>
                    <td>{LABEL_PERAN[account.role]}</td>
                    <td>
                      {account.role === 'admin' ? (
                        <span>Admin</span>
                      ) : (
                        <select
                          aria-label={`Ubah peran ${account.email}`}
                          value={account.role}
                          disabled={updating === account.id}
                          onChange={(event) => { void ubahPeran(account, event.target.value) }}
                        >
                          <option value="umum">Pengguna umum</option>
                          <option value="petugas">Petugas operasional</option>
                        </select>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </main>
  )
}
