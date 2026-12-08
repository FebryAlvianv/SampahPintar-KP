import { useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext.jsx'
import Button from '../components/Button.jsx'
import { STATUS_TRANSAKSI, bacaTransaksi, hentikanLangganan, langganiPerubahan, statusTransaksi } from '../data/transactions.js'
import './Riwayat.css'

function keteranganStatus(status, metodeKey) {
  switch (status) {
    case STATUS_TRANSAKSI.MENUNGGU:
      return 'Permintaan penjemputan sedang menunggu konfirmasi petugas.'
    case STATUS_TRANSAKSI.MENUNGGU_PENYERAHAN:
      return 'Silakan datang ke bank sampah sesuai jadwal untuk menyerahkan sampah.'
    case STATUS_TRANSAKSI.DITERIMA:
      return metodeKey === 'jemput'
        ? 'Permintaan disetujui. Petugas akan berangkat sesuai jadwal penjemputan.'
        : 'Petugas telah menerima transaksi Anda.'
    case STATUS_TRANSAKSI.PERJALANAN:
      return 'Petugas sedang menuju alamat penjemputan Anda.'
    case STATUS_TRANSAKSI.PROSES:
      return 'Sampah sedang diperiksa dan ditimbang oleh petugas.'
    case STATUS_TRANSAKSI.SELESAI:
      return 'Transaksi selesai. Terima kasih telah memilah dan menyetorkan sampah.'
    case STATUS_TRANSAKSI.DITOLAK:
      return 'Permintaan tidak dapat diproses. Hubungi bank sampah untuk informasi lebih lanjut.'
    default:
      return 'Status transaksi Anda diperbarui.'
  }
}

export default function Riwayat() {
  const { user, loading: authLoading } = useAuth()
  const [dibuka, setDibuka] = useState(null)
  const [transaksi, setTransaksi] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (authLoading) return undefined
    if (!user) {
      setTransaksi([])
      setLoading(false)
      return undefined
    }

    let active = true
    const muatTransaksi = async () => {
      try {
        const semua = await bacaTransaksi()
        if (active) {
          setTransaksi(user.role === 'umum' ? semua.filter((item) => item.userId === user.id) : semua)
          setError('')
        }
      } catch (loadError) {
        if (active) setError(loadError.message || 'Riwayat transaksi gagal dimuat.')
      } finally {
        if (active) setLoading(false)
      }
    }
    setLoading(true)
    void muatTransaksi()
    const channel = langganiPerubahan(() => { void muatTransaksi() })
    return () => {
      active = false
      void hentikanLangganan(channel)
    }
  }, [user, authLoading])

  return (
    <main className="riwayat-page">
      <div className="container">
        <div className="riwayat-header">
          <div>
            <p className="eyebrow">Aktivitas Saya</p>
            <h1>Riwayat Transaksi</h1>
          </div>
          <Button to="/layanan" variant="outline">Ajukan transaksi</Button>
        </div>

        {authLoading || loading ? (
          <div className="riwayat-kosong" role="status">Memuat riwayat transaksi...</div>
        ) : error ? (
          <div className="riwayat-kosong" role="alert">{error}</div>
        ) : !user ? (
          <div className="riwayat-kosong">
            <h2>Masuk untuk melihat riwayat</h2>
            <p>Riwayat transaksi hanya dapat dilihat setelah masuk ke akun.</p>
            <Button to="/masuk">Masuk / Daftar</Button>
          </div>
        ) : !transaksi.length ? (
          <div className="riwayat-kosong">
            <h2>Belum ada transaksi</h2>
            <p>Pengajuan penyerahan atau penjemputan Anda akan tampil di sini.</p>
            <Button to="/layanan">Cari bank sampah</Button>
          </div>
        ) : (
          <div className="riwayat-list">
            {transaksi.map((item) => {
              const status = statusTransaksi(item)
              return (
                <article className="riwayat-card" key={item.kode}>
                  {item.foto && <img className="riwayat-foto" src={item.foto} alt={`Foto sampah ${item.kode}`} />}
                  <div className="riwayat-info">
                    <div className="riwayat-top">
                      <strong>{item.kode}</strong>
                      <span className={`status status--${status === STATUS_TRANSAKSI.SELESAI ? 'selesai' : status === STATUS_TRANSAKSI.DITOLAK ? 'tolak' : status === STATUS_TRANSAKSI.PERJALANAN ? 'perjalanan' : 'proses'}`}>
                        {status}
                      </span>
                    </div>
                    <p className="riwayat-status-deskripsi" role="status">{keteranganStatus(status, item.metodeKey)}</p>
                    <p>{item.jadwal}</p>
                    <p><strong>{item.metode}</strong> · {item.jenisSampah} · {item.beratAktual || item.berat} kg</p>
                    {dibuka === item.kode && (
                      <div className="riwayat-detail">
                        <p><b>Bank sampah:</b> {item.layanan}</p>
                        <p><b>Alamat:</b> {item.alamat}</p>
                        <p><b>Catatan:</b> {item.catatan || '-'}</p>
                        {item.beratAktual && <p><b>Berat aktual:</b> {item.beratAktual} kg</p>}
                      </div>
                    )}
                    <button type="button" className="riwayat-toggle" onClick={() => setDibuka(dibuka === item.kode ? null : item.kode)}>
                      {dibuka === item.kode ? 'Tutup detail' : 'Lihat detail'}
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </div>
    </main>
  )
}
