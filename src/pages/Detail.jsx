import { useState } from 'react'
import { useParams, useSearchParams, useNavigate, Link } from 'react-router-dom'
import { bankSampah } from '../data/bankSampah.js'
import { useAuth } from '../context/AuthContext.jsx'
import Chip from '../components/Chip.jsx'
import Button from '../components/Button.jsx'
import './Detail.css'

/* ------------------------------------------------------------------ */
/* Helper: format tanggal ke Bahasa Indonesia                          */
/* ------------------------------------------------------------------ */
const NAMA_HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
const NAMA_BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
]

function formatTanggal(d) {
  return `${NAMA_HARI[d.getDay()]}, ${d.getDate()} ${NAMA_BULAN[d.getMonth()]} ${d.getFullYear()}`
}

/* Slot waktu tersedia */
const SLOT_JEMPUT = ['08.00', '09.00', '10.00', '11.00', '12.00', '13.00', '14.00', '15.00', '16.00']

/* ------------------------------------------------------------------ */
/* Ikon Gembok Konsisten (SVG)                                         */
/* ------------------------------------------------------------------ */
function IconGembok({ className = '', style }) {
  return (
    <svg
      className={className}
      style={style}
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  )
}

/* ------------------------------------------------------------------ */
/* Komponen utama                                                      */
/* ------------------------------------------------------------------ */
export default function Detail() {
  const { id } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const bank = bankSampah.find((b) => b.id === id)
  const layananDariUrl = searchParams.get('layanan')
  const adaJemput = Boolean(bank?.layanan.includes('Jemput'))
  const adaLangsung = Boolean(bank?.layanan.includes('Langsung'))
  const pilihanLayananValid =
    (layananDariUrl === 'langsung' && adaLangsung)
    || (layananDariUrl === 'jemput' && adaJemput)
  const [layanan, setLayanan] = useState(
    pilihanLayananValid ? layananDariUrl : (adaLangsung ? 'langsung' : 'jemput')
  )
  const [layananTerkunci, setLayananTerkunci] = useState(pilihanLayananValid)
  // Slot waktu yang dipilih
  const [waktu, setWaktu] = useState(null)
  // Tanggal yang dipilih (default: hari ini)
  const todayISO = new Date().toISOString().split('T')[0]
  const [tanggal, setTanggal] = useState(todayISO)
  const [errorJadwal, setErrorJadwal] = useState('')

  // Modal dialog kontak & kunci
  const [modalKontak, setModalKontak] = useState(false)
  const [modalKunci, setModalKunci] = useState(false)

  /* Jika ID tidak ditemukan */
  if (!bank) {
    return (
      <main className="container page-pad">
        <h1 className="h1">Bank sampah tidak ditemukan</h1>
        <p className="muted">ID yang kamu cari tidak tersedia.</p>
        <Button to="/layanan" variant="outline" className="detail__back-btn">
          Kembali ke Katalog
        </Button>
      </main>
    )
  }

  /* Slot waktu yang ditampilkan sesuai tab */
  const slotAktif = SLOT_JEMPUT
  const hariTanggal = tanggal ? new Date(tanggal + 'T00:00:00').getDay() : -1
  const slotTampil = hariTanggal === 6
    ? slotAktif.filter((slot) => Number(slot.split('.')[0]) <= 12)
    : hariTanggal === 0
      ? []
      : slotAktif

  /* Jika ganti tab, reset pilihan waktu */
  const gantiLayanan = (jenis) => {
    setLayanan(jenis)
    setLayananTerkunci(true)
    setSearchParams((params) => {
      const nextParams = new URLSearchParams(params)
      nextParams.set('layanan', jenis)
      return nextParams
    }, { replace: true })
    setWaktu(null)
  }

  const bukaPilihanLayanan = () => {
    setLayananTerkunci(false)
    setSearchParams((params) => {
      const nextParams = new URLSearchParams(params)
      nextParams.delete('layanan')
      return nextParams
    }, { replace: true })
  }

  /* Handler Hubungi Petugas */
  const handleHubungiPetugas = () => {
    if (!user) {
      setModalKunci(true)
    } else {
      setModalKontak(true)
    }
  }

  /* Lanjutkan ke form */
  const lanjutkan = () => {
    const hari = new Date(tanggal + 'T00:00:00').getDay()
    if (hari === 0) {
      setErrorJadwal('Bank sampah tutup pada hari Minggu.')
      return
    }
    if (layanan === 'jemput') {
      if (!waktu) return
      const jam = Number(waktu.split('.')[0])
      if (hari === 6 && jam > 12) {
        setErrorJadwal('Waktu layanan Sabtu maksimal pukul 12.00.')
        return
      }
      if (hari >= 1 && hari <= 5 && (jam < 8 || jam > 16)) {
        setErrorJadwal('Waktu layanan Senin–Jumat adalah 08.00–16.00.')
        return
      }
    }
    // Jika layanan jemput dan belum login, tolak dan arahkan ke login
    if (layanan === 'jemput' && !user) {
      navigate(
        `/masuk?redirect=${encodeURIComponent(`/layanan/${bank.id}?layanan=jemput`)}&pesan=${encodeURIComponent('Silakan masuk terlebih dahulu untuk meminta penjemputan sampah.')}`
      )
      return
    }
    navigate(`/ajukan/${bank.id}?layanan=${layanan}&waktu=${encodeURIComponent(waktu || '')}&tanggal=${tanggal}`)
  }

  /* Format tanggal terpilih ke Bahasa Indonesia */
  const tanggalFormatted = (() => {
    const d = new Date(tanggal + 'T00:00:00')
    return formatTanggal(d)
  })()

  const nomorWa = bank.kontak?.replace(/^0/, '62')
  const linkWa = nomorWa
    ? `https://wa.me/${nomorWa}?text=${encodeURIComponent(`Halo ${bank.nama}, saya ingin bertanya perihal layanan pengelolaan dan penjemputan sampah.`)}`
    : null

  return (
    <main className="detail-page">
      <div className="container">
        {/* Breadcrumb */}
        <nav className="detail-breadcrumb" aria-label="Breadcrumb">
          <Link to="/layanan" className="detail-breadcrumb__link">
            Layanan / Katalog
          </Link>
          <span className="detail-breadcrumb__sep" aria-hidden="true">
            {' '}
            /{' '}
          </span>
          <span className="detail-breadcrumb__current">{bank.nama}</span>
        </nav>

        <div className="detail-layout">
          {/* ============ KOLOM KIRI: Info bank ============ */}
          <section className="detail-info" aria-label="Informasi bank sampah">
            <div className="detail-info__foto">
              <img
                className="detail-info__foto-logo"
                src="/bank-sampah-induk-surabaya.png"
                alt="Logo Bank Sampah Induk Surabaya"
              />
            </div>

            <h1 className="detail-info__nama">{bank.nama}</h1>
            <p className="detail-info__desc muted">{bank.deskripsi}</p>

            {/* Chip jenis sampah */}
            <div className="detail-info__chips">
              {bank.jenisSampah.map((s) => (
                <Chip key={s} variant="green">
                  {s}
                </Chip>
              ))}
            </div>

            {/* Lokasi */}
            <div className="detail-info__lokasi">
              <p className="detail-info__lokasi-label">Lokasi</p>
              <p className="detail-info__lokasi-val">{bank.lokasi}</p>
            </div>

            {/* Informasi Kontak & Tombol Hubungi */}
            <div style={{ borderTop: '1px solid var(--border)', paddingTop: '14px' }}>
              <p className="detail-info__lokasi-label">Kontak Pengelola</p>
              <p style={{ fontSize: '0.8125rem', color: 'var(--muted)', margin: '0 0 10px' }}>
                {bank.petugas || 'Pengurus Unit'} &bull; {bank.jamOperasional || 'Hari Kerja'}
              </p>
              <button
                type="button"
                className={`btn btn--block ${user ? 'btn--primary' : 'btn--outline'}`}
                style={{
                  fontSize: '0.8125rem',
                  height: '38px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  background: user ? undefined : '#f1f3f2',
                  borderColor: user ? undefined : '#e1e8e4',
                  color: user ? undefined : '#8c9791',
                  cursor: user ? 'pointer' : 'not-allowed',
                }}
                onClick={handleHubungiPetugas}
              >
                {user ? (
                  <>💬 Hubungi Petugas via Chat</>
                ) : (
                  <>
                    <IconGembok /> Hubungi Petugas (Perlu Masuk)
                  </>
                )}
              </button>
            </div>
          </section>

          {/* ============ KOLOM KANAN: Pilih layanan ============ */}
          <section className="detail-jadwal" aria-label="Pilih layanan dan jadwal">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <h2 className="detail-jadwal__judul">Pilih layanan</h2>
              <span className={`detail-user-status ${user ? 'detail-user-status--masuk' : 'detail-user-status--tamu'}`}>
                {user ? `✓ Masuk: ${user.nama.split(' ')[0]}` : 'Mode Tamu'}
              </span>
            </div>

            {layananTerkunci ? (
              <>
                <div className="detail-jadwal__tabs" aria-label="Layanan terpilih">
                  <span className="detail-jadwal__tab detail-jadwal__tab--active detail-jadwal__tab--static">
                    {layanan === 'jemput' ? 'Penjemputan' : 'Penyerahan langsung'}
                  </span>
                </div>
                <button type="button" className="detail-jadwal__ubah-layanan" onClick={bukaPilihanLayanan}>
                  Ubah pilihan layanan
                </button>
              </>
            ) : (
              <div className="detail-jadwal__tabs" role="group" aria-label="Jenis layanan">
                {adaLangsung && (
                  <button
                    id="tab-langsung"
                    type="button"
                    className={'detail-jadwal__tab' + (layanan === 'langsung' ? ' detail-jadwal__tab--active' : '')}
                    aria-pressed={layanan === 'langsung'}
                    onClick={() => gantiLayanan('langsung')}
                  >
                    Penyerahan langsung
                  </button>
                )}
                {adaJemput && (
                  <button
                    id="tab-jemput"
                    type="button"
                    className={'detail-jadwal__tab' + (layanan === 'jemput' ? ' detail-jadwal__tab--active' : '')}
                    aria-pressed={layanan === 'jemput'}
                    onClick={() => gantiLayanan('jemput')}
                    style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                  >
                    <span>Penjemputan</span>
                    {!user && <IconGembok style={{ color: 'currentColor' }} />}
                  </button>
                )}
              </div>
            )}

            {/* KONDISI TAB PENJEMPUTAN BAGI PENGGUNA BELUM LOGIN */}
            {layanan === 'jemput' && !user ? (
              <div className="detail-lock-box" role="alert">
                <div className="detail-lock-box__icon" aria-hidden="true">
                  <IconGembok style={{ width: '22px', height: '22px' }} />
                </div>
                <h3 className="detail-lock-box__title">Penjemputan Khusus Pengguna Masuk</h3>
                <p className="detail-lock-box__desc">
                  Pengguna yang belum login belum bisa meminta penjemputan. Silakan masuk terlebih dahulu untuk melanjutkan permintaan penjemputan.
                </p>
                <div className="detail-lock-box__actions">
                  <Button
                    to={`/masuk?redirect=${encodeURIComponent(`/layanan/${bank.id}?layanan=jemput`)}&pesan=${encodeURIComponent('Silakan masuk terlebih dahulu untuk meminta penjemputan sampah.')}`}
                    variant="primary"
                  >
                    Masuk Sekarang
                  </Button>
                </div>
              </div>
            ) : (
              <>
                {/* Tanggal */}
                <div className="detail-jadwal__baris">
                  <label className="detail-jadwal__label" htmlFor="jadwal-tanggal">
                    Tanggal
                  </label>
                  <input
                    id="jadwal-tanggal"
                    type="date"
                    className="detail-jadwal__date-input"
                    value={tanggal}
                    min={todayISO}
                    onChange={(e) => {
                      const nilai = e.target.value
                      setTanggal(nilai)
                      setWaktu(null)
                      const hari = new Date(nilai + 'T00:00:00').getDay()
                      setErrorJadwal(hari === 0 ? 'Bank sampah tutup pada hari Minggu.' : '')
                    }}
                    aria-label="Pilih tanggal"
                  />
                  <span className="detail-jadwal__date-label muted">{tanggalFormatted}</span>
                </div>

                {/* Waktu */}
                {layanan === 'jemput' && (
                  <div className="detail-jadwal__baris">
                    <label className="detail-jadwal__label">Waktu</label>
                    <div className="detail-jadwal__slot-grid" role="group" aria-label="Pilih waktu">
                      {slotTampil.map((s) => (
                        <button
                          key={s}
                          type="button"
                          className={'detail-jadwal__slot' + (waktu === s ? ' detail-jadwal__slot--active' : '')}
                          aria-pressed={waktu === s}
                          onClick={() => setWaktu(s)}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Info box */}
                <div className="detail-jadwal__info-box" role="note">
                  <p className="detail-jadwal__info-judul">
                    {layanan === 'jemput'
                      ? 'Petugas akan menimbang sampah di lokasi penjemputan'
                      : 'Poin ditentukan saat sampah ditimbang di lokasi'}
                  </p>
                  <p className="detail-jadwal__info-teks">
                    {layanan === 'jemput'
                      ? 'Pastikan sampah sudah dipilah dan dibersihkan sebelum waktu penjemputan.'
                      : 'Bawa sampah yang sudah dipilah dan dibersihkan ke bank sampah sesuai jadwal.'}
                  </p>
                </div>

                {errorJadwal && (
                  <p className="field__error" role="alert" style={{ marginBottom: '12px' }}>{errorJadwal}</p>
                )}

                {/* Tombol lanjutkan */}
                <button
                  type="button"
                  className={
                    'btn btn--primary btn--block detail-jadwal__lanjut' +
                    (layanan === 'jemput' && !waktu ? ' detail-jadwal__lanjut--disabled' : '')
                  }
                  onClick={lanjutkan}
                  disabled={layanan === 'jemput' && !waktu}
                  aria-disabled={layanan === 'jemput' && !waktu}
                >
                  Lanjutkan Pengajuan {layanan === 'jemput' ? 'Penjemputan' : 'Setor Langsung'}
                </button>
              </>
            )}
          </section>
        </div>
      </div>

      {/* Modal Kontak Petugas */}
      {modalKontak && (
        <div className="modal-backdrop" onClick={() => setModalKontak(false)} role="dialog" aria-modal="true">
          <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="modal-dialog__icon modal-dialog__icon--contact" aria-hidden="true">
              💬
            </div>
            <h3 className="modal-dialog__title">Kontak Petugas Bank Sampah</h3>
            <p className="modal-dialog__desc">
              Hubungi pengelola <strong>{bank.nama}</strong> untuk koordinasi jadwal, jenis sampah khusus, atau konfirmasi penjemputan.
            </p>

            <div className="modal-dialog__info-box">
              <div className="modal-dialog__info-row">
                <span className="modal-dialog__info-label">Bank Sampah:</span>
                <span className="modal-dialog__info-val">{bank.nama}</span>
              </div>
              <div className="modal-dialog__info-row">
                <span className="modal-dialog__info-label">Petugas:</span>
                <span className="modal-dialog__info-val">{bank.petugas || 'Petugas Operasional'}</span>
              </div>
              <div className="modal-dialog__info-row">
                <span className="modal-dialog__info-label">Nomor WhatsApp:</span>
                <span className="modal-dialog__info-val">{bank.kontak || 'Belum tersedia'}</span>
              </div>
              <div className="modal-dialog__info-row">
                <span className="modal-dialog__info-label">Jam Layanan:</span>
                <span className="modal-dialog__info-val">{bank.jamOperasional || 'Senin - Sabtu (08.00 - 15.00)'}</span>
              </div>
            </div>

            <div className="modal-dialog__actions">
              <Button variant="outline" onClick={() => setModalKontak(false)}>
                Tutup
              </Button>
              {linkWa ? (
                <a
                  href={linkWa}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn--primary"
                  style={{ textDecoration: 'none' }}
                >
                  Chat WhatsApp
                </a>
              ) : (
                <span className="muted" role="status">Nomor WhatsApp belum tersedia.</span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal Kunci Login */}
      {modalKunci && (
        <div className="modal-backdrop" onClick={() => setModalKunci(false)} role="dialog" aria-modal="true">
          <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="modal-dialog__icon modal-dialog__icon--lock" aria-hidden="true">
              <IconGembok style={{ width: '22px', height: '22px' }} />
            </div>
            <h3 className="modal-dialog__title">Silakan masuk terlebih dahulu</h3>
            <p className="modal-dialog__desc">
              Fitur menghubungi pengelola <strong>{bank.nama}</strong> secara langsung hanya tersedia untuk pengguna yang telah masuk ke akun.
            </p>
            <div className="modal-dialog__actions">
              <Button variant="outline" onClick={() => setModalKunci(false)}>
                Batal
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  setModalKunci(false)
                  navigate(
                    `/masuk?redirect=${encodeURIComponent(`/layanan/${bank.id}`)}&pesan=${encodeURIComponent('Silakan masuk terlebih dahulu untuk menghubungi bank sampah.')}`
                  )
                }}
              >
                Masuk Sekarang
              </Button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}
