import { useCallback, useEffect, useRef, useState } from 'react'
import { useAuth } from '../context/AuthContext.jsx'
import Button from '../components/Button.jsx'
import {
  STATUS_TRANSAKSI,
  bacaNotifikasi,
  bacaTransaksi,
  hentikanLangganan,
  langganiPerubahan,
  perbaruiTransaksi,
  statusTransaksi,
  tandaiNotifikasiDibaca,
  urlFotoTransaksi,
} from '../data/transactions.js'
import './Riwayat.css'

export default function Petugas() {
  const { user, loading: authLoading } = useAuth()
  const [transaksi, setTransaksi] = useState([])
  const [notifikasi, setNotifikasi] = useState([])
  const [terpilih, setTerpilih] = useState(null)
  const [loading, setLoading] = useState(true)
  const [aksiBerjalan, setAksiBerjalan] = useState('')
  const [error, setError] = useState('')
  const [izinNotifikasi, setIzinNotifikasi] = useState(() =>
    typeof Notification === 'undefined' ? 'unsupported' : Notification.permission
  )
  const [pesanNotifikasi, setPesanNotifikasi] = useState('')
  const notifikasiTerlihat = useRef(new Set())
  const fotoPercobaanUlang = useRef(new Map())
  const permintaanMuat = useRef(0)
  const [fotoGagal, setFotoGagal] = useState(new Map())

  const muatData = useCallback(async (tampilkanNotifikasi = false) => {
    const permintaanSaatIni = ++permintaanMuat.current
    try {
      const [transaksiTerbaru, notifikasiTerbaru] = await Promise.all([
        bacaTransaksi(),
        bacaNotifikasi(),
      ])
      if (permintaanSaatIni !== permintaanMuat.current) return

      const baru = notifikasiTerbaru.filter((item) => !notifikasiTerlihat.current.has(item.id))
      baru.forEach((item) => notifikasiTerlihat.current.add(item.id))
      fotoPercobaanUlang.current.clear()
      setFotoGagal(new Map())
      setTransaksi(transaksiTerbaru.map((item) => ({ ...item, status: statusTransaksi(item) })))
      setNotifikasi(notifikasiTerbaru)
      setError('')

      if (tampilkanNotifikasi && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        baru.forEach((item) => {
          try {
            const pemberitahuan = new Notification(item.judul, {
              body: item.pesan,
              icon: '/bank-sampah-induk-surabaya.png',
              tag: item.id,
            })
            pemberitahuan.onclick = () => {
              window.focus()
              pemberitahuan.close()
            }
          } catch (notificationError) {
            setPesanNotifikasi(`Notifikasi browser gagal ditampilkan: ${notificationError.message}`)
          }
        })
      }
    } catch (loadError) {
      if (permintaanSaatIni === permintaanMuat.current) {
        setError(loadError.message || 'Data transaksi gagal dimuat.')
      }
    } finally {
      if (permintaanSaatIni === permintaanMuat.current) setLoading(false)
    }
  }, [])

  const tanganiFotoGagal = async (item) => {
    if (!item.fotoPath) {
      setFotoGagal((gagal) => new Map(gagal).set(
        item.id,
        'Foto belum tertaut pada transaksi ini.'
      ))
      return
    }

    const percobaan = fotoPercobaanUlang.current.get(item.id) || 0
    if (percobaan >= 3) {
      setFotoGagal((gagal) => new Map(gagal).set(
        item.id,
        'Foto gagal dimuat setelah beberapa kali mencoba. Periksa file di penyimpanan.'
      ))
      return
    }

    fotoPercobaanUlang.current.set(item.id, percobaan + 1)
    await new Promise((resolve) => window.setTimeout(resolve, [500, 1200, 2500][percobaan]))
    try {
      const foto = await urlFotoTransaksi(item.fotoPath)
      setTransaksi((daftar) => daftar.map((transaksiItem) =>
        transaksiItem.id === item.id ? { ...transaksiItem, foto } : transaksiItem
      ))
    } catch (fotoError) {
      if (percobaan < 2) {
        void tanganiFotoGagal(item)
      } else {
        setFotoGagal((gagal) => new Map(gagal).set(
          item.id,
          `Foto gagal dimuat: ${fotoError.message || 'URL foto tidak dapat diperbarui.'}`
        ))
      }
    }
  }

  useEffect(() => {
    if (authLoading || !user || (user.role !== 'petugas' && user.role !== 'admin')) return undefined

    setLoading(true)
    const channel = langganiPerubahan(
      () => { void muatData(true) },
      (status, subscriptionError) => {
        if (status === 'SUBSCRIBED') {
          void muatData()
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          setError(subscriptionError?.message || 'Koneksi real-time gagal. Perbarui halaman untuk memuat ulang transaksi.')
        }
      }
    )
    void muatData()
    return () => { void hentikanLangganan(channel) }
  }, [authLoading, user, muatData])

  if (authLoading) {
    return <main className="riwayat-page"><div className="container riwayat-kosong">Memeriksa akun...</div></main>
  }

  if (!user || (user.role !== 'petugas' && user.role !== 'admin')) {
    return (
      <main className="riwayat-page">
        <div className="container riwayat-kosong">
          <h1>Halaman petugas</h1>
          {user ? (
            <p>Akun {user.akun} masih berperan sebagai pengguna umum. Admin perlu mengubah peran akun ini menjadi petugas.</p>
          ) : (
            <>
              <p>Masuk dengan akun yang telah diberi peran petugas oleh admin.</p>
              <Button to="/masuk?redirect=/petugas">Masuk sebagai petugas</Button>
            </>
          )}
        </div>
      </main>
    )
  }

  const ubahStatus = async (item, perubahan) => {
    setAksiBerjalan(item.kode)
    setError('')
    try {
      await perbaruiTransaksi(item.kode, perubahan)
      const notif = notifikasi.find((notification) => notification.kodeTransaksi === item.kode)
      if (notif && !notif.dibaca) await tandaiNotifikasiDibaca(notif.id)
      await muatData()
    } catch (actionError) {
      setError(actionError.message || 'Status transaksi gagal diperbarui.')
    } finally {
      setAksiBerjalan('')
    }
  }

  const aktifkanNotifikasi = async () => {
    if (typeof Notification === 'undefined') {
      setPesanNotifikasi('Browser ini tidak mendukung notifikasi.')
      return
    }
    try {
      const izin = await Notification.requestPermission()
      setIzinNotifikasi(izin)
      setPesanNotifikasi(
        izin === 'granted'
          ? 'Notifikasi browser aktif saat panel ini terbuka.'
          : 'Izin notifikasi tidak diberikan. Ubah izin situs melalui pengaturan browser.'
      )
    } catch (notificationError) {
      setPesanNotifikasi(`Gagal mengaktifkan notifikasi: ${notificationError.message}`)
    }
  }

  return (
    <main className="riwayat-page">
      <div className="container">
        <div className="riwayat-header">
          <div>
            <p className="eyebrow">Panel Petugas</p>
            <h1>Konfirmasi Transaksi</h1>
          </div>
          <div className="petugas-notifikasi">
            <span className="status status--proses">{notifikasi.filter((item) => !item.dibaca).length} notifikasi baru</span>
            {izinNotifikasi === 'default' && (
              <button type="button" className="btn-terima" onClick={aktifkanNotifikasi}>
                Aktifkan notifikasi browser
              </button>
            )}
            {izinNotifikasi === 'granted' && (
              <span className="petugas-notifikasi__aktif">Notifikasi browser aktif</span>
            )}
            {pesanNotifikasi && <span className="petugas-notifikasi__pesan" role="status">{pesanNotifikasi}</span>}
            <small>Data diperbarui real-time saat panel terbuka. Push saat panel ditutup belum disiapkan.</small>
          </div>
        </div>

        {error && <div className="riwayat-kosong" role="alert">{error}</div>}
        {loading ? (
          <div className="riwayat-kosong" role="status">Memuat permintaan...</div>
        ) : !transaksi.length ? (
          <div className="riwayat-kosong"><h2>Belum ada permintaan</h2></div>
        ) : (
          <div className="riwayat-list">
            {transaksi.map((item) => {
              const tampilkanFoto = Boolean(item.foto && !fotoGagal.has(item.id))
              return (
                <article className={`riwayat-card${tampilkanFoto ? '' : ' riwayat-card--no-foto'}`} key={item.kode}>
                  {tampilkanFoto && (
                    <img
                      className="riwayat-foto"
                      src={item.foto}
                      alt={`Foto sampah ${item.kode}`}
                      onError={() => { void tanganiFotoGagal(item) }}
                      onLoad={() => {
                        fotoPercobaanUlang.current.delete(item.id)
                        setFotoGagal((gagal) => {
                          const baru = new Map(gagal)
                          baru.delete(item.id)
                          return baru
                        })
                      }}
                    />
                  )}
                <div className="riwayat-info">
                  <div className="riwayat-top">
                    <strong>{item.kode}</strong>
                    <span className={`status ${item.status === STATUS_TRANSAKSI.SELESAI ? 'status--selesai' : item.status === STATUS_TRANSAKSI.DITOLAK ? 'status--tolak' : item.status === STATUS_TRANSAKSI.PERJALANAN ? 'status--perjalanan' : 'status--proses'}`}>
                      {item.status}
                    </span>
                  </div>
                  <p>{item.nama} · {item.wa}</p>
                  <p>{item.alamat}</p>
                  <p><strong>{item.jenisSampah}</strong> · perkiraan {item.berat} kg · {item.jadwal}</p>
                  {!item.fotoPath && <p className="riwayat-foto-status">Foto belum tertaut pada transaksi ini.</p>}
                  {fotoGagal.has(item.id) && (
                    <p className="riwayat-foto-status" role="status">
                      {fotoGagal.get(item.id)}
                    </p>
                  )}
                  {terpilih === item.kode && (
                    <div className="riwayat-detail">
                      <p><b>Catatan:</b> {item.catatan || '-'}</p>
                      <label className="petugas-berat">
                        Berat aktual (kg)
                        <input id={`berat-${item.kode}`} type="number" min="1" defaultValue={item.beratAktual || item.berat} />
                      </label>
                    </div>
                  )}
                  <div className="petugas-actions">
                    {item.status === STATUS_TRANSAKSI.MENUNGGU && (
                      <>
                        <button type="button" className="btn-tolak" disabled={aksiBerjalan === item.kode}
                          onClick={() => { void ubahStatus(item, { status: STATUS_TRANSAKSI.DITOLAK }) }}>
                          Tolak
                        </button>
                        <button type="button" className="btn-terima" disabled={aksiBerjalan === item.kode}
                          onClick={() => { void ubahStatus(item, { status: STATUS_TRANSAKSI.DITERIMA }) }}>
                          Terima permintaan
                        </button>
                      </>
                    )}
                    {item.status === STATUS_TRANSAKSI.MENUNGGU_PENYERAHAN && (
                      <>
                        <button type="button" className="btn-tolak" disabled={aksiBerjalan === item.kode}
                          onClick={() => { void ubahStatus(item, { status: STATUS_TRANSAKSI.DITOLAK }) }}>
                          Tolak sampah
                        </button>
                        <button type="button" className="btn-terima" disabled={aksiBerjalan === item.kode}
                          onClick={() => { void ubahStatus(item, { status: STATUS_TRANSAKSI.DITERIMA }) }}>
                          Konfirmasi sampah diterima
                        </button>
                      </>
                    )}
                    {item.status === STATUS_TRANSAKSI.DITERIMA && (
                      item.metodeKey === 'jemput' ? (
                        <button type="button" className="btn-terima" disabled={aksiBerjalan === item.kode}
                          onClick={() => { void ubahStatus(item, { status: STATUS_TRANSAKSI.PERJALANAN }) }}>
                          Berangkat ke lokasi
                        </button>
                      ) : (
                        <button type="button" className="btn-terima" disabled={aksiBerjalan === item.kode}
                          onClick={() => { void ubahStatus(item, { status: STATUS_TRANSAKSI.PROSES }) }}>
                          Mulai proses
                        </button>
                      )
                    )}
                    {item.status === STATUS_TRANSAKSI.PERJALANAN && (
                      <button type="button" className="btn-terima" disabled={aksiBerjalan === item.kode}
                        onClick={() => { void ubahStatus(item, { status: STATUS_TRANSAKSI.PROSES }) }}>
                        Tiba di lokasi
                      </button>
                    )}
                    {item.status === STATUS_TRANSAKSI.PROSES && (
                      <button type="button" className="btn-terima" disabled={aksiBerjalan === item.kode}
                        onClick={() => {
                          const input = document.getElementById(`berat-${item.kode}`)
                          void ubahStatus(item, {
                            status: STATUS_TRANSAKSI.SELESAI,
                            beratAktual: input?.value || item.berat,
                          })
                        }}>
                        Konfirmasi selesai
                      </button>
                    )}
                    <button type="button" className="riwayat-toggle"
                      onClick={() => setTerpilih(terpilih === item.kode ? null : item.kode)}>
                      {terpilih === item.kode ? 'Tutup detail' : 'Detail permintaan'}
                    </button>
                  </div>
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
