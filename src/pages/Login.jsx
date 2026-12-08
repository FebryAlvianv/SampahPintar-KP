import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import Button from '../components/Button.jsx'
import Input from '../components/Input.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { supabaseConfigured } from '../lib/supabase.js'
import './Login.css'

function FormPenggunaUmum({ redirect }) {
  const navigate = useNavigate()
  const { register, login, loginWithGoogle, kirimUlangVerifikasi } = useAuth()
  const [mode, setMode] = useState('daftar')
  const [form, setForm] = useState({ nama: '', wa: '', alamat: '', email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [pesan, setPesan] = useState('')
  const [pesanSukses, setPesanSukses] = useState('')
  const [sedangKirim, setSedangKirim] = useState(false)
  const [perluVerifikasi, setPerluVerifikasi] = useState(false)

  const ubah = (event) => {
    const { name, value } = event.target
    setForm((previous) => ({ ...previous, [name]: value }))
    setErrors((previous) => ({ ...previous, [name]: '' }))
    setPesan('')
    setPesanSukses('')
    if (name === 'email') setPerluVerifikasi(false)
  }

  const submit = async (event) => {
    event.preventDefault()
    const validation = {}
    if (!form.email.trim()) validation.email = 'Email wajib diisi.'
    if (!form.password) validation.password = 'Kata sandi wajib diisi.'
    if (mode === 'daftar' && form.password && form.password.length < 8) {
      validation.password = 'Kata sandi minimal 8 karakter.'
    }
    if (mode === 'daftar') {
      if (!form.nama.trim()) validation.nama = 'Nama lengkap wajib diisi.'
      if (!/^08\d{8,11}$/.test(form.wa.trim())) validation.wa = 'Nomor WhatsApp harus diawali 08 dan berisi 10–13 angka.'
      if (!form.alamat.trim()) validation.alamat = 'Alamat wajib diisi.'
    }
    if (Object.keys(validation).length) {
      setErrors(validation)
      return
    }

    setSedangKirim(true)
    setPesan('')
    setPesanSukses('')
    try {
      if (mode === 'daftar') {
        const result = await register(form)
        if (result.emailConfirmationRequired) {
          setPesanSukses('Akun berhasil dibuat. Periksa email untuk verifikasi, lalu masuk dengan akun tersebut.')
          setMode('masuk')
          return
        }
        navigate(redirect || '/layanan')
        return
      }

      const signedInUser = await login(form.email, form.password)
      navigate(redirect || (signedInUser.role === 'umum' ? '/layanan' : signedInUser.role === 'admin' ? '/admin' : '/petugas'))
    } catch (error) {
      const emailBelumTerverifikasi = error.code === 'email_not_confirmed'
        || error.message?.toLowerCase().includes('email not confirmed')
      setPerluVerifikasi(emailBelumTerverifikasi)
      setPesan(error.message || 'Tidak dapat memproses akun. Coba lagi.')
    } finally {
      setSedangKirim(false)
    }
  }

  const masukDenganGoogle = async () => {
    setSedangKirim(true)
    setPesan('')
    try {
      await loginWithGoogle(redirect)
    } catch (error) {
      setPesan(error.message || 'Login Google gagal dimulai.')
      setSedangKirim(false)
    }
  }

  const kirimUlangEmail = async () => {
    setSedangKirim(true)
    setPesan('')
    setPesanSukses('')
    try {
      await kirimUlangVerifikasi(form.email)
      setPesanSukses('Email verifikasi baru dikirim. Buka tautan terbaru di inbox atau folder Spam.')
    } catch (error) {
      setPesan(error.message || 'Email verifikasi gagal dikirim ulang.')
    } finally {
      setSedangKirim(false)
    }
  }

  return (
    <form className="login__form" onSubmit={submit} noValidate>
      {pesan && <div className="login__banner-error" role="alert">{pesan}</div>}
      {pesanSukses && <p className="login__message-success" role="status">{pesanSukses}</p>}
      <p className="login__petugas-teks">
        {mode === 'daftar'
          ? 'Buat akun untuk mengajukan dan memantau transaksi dari perangkat mana pun.'
          : 'Masuk untuk melihat riwayat dan status transaksi Anda.'}
      </p>

      {mode === 'daftar' && (
        <>
          <Input id="login-nama" name="nama" label="Nama Lengkap" placeholder="Nama sesuai KTP"
            autoComplete="name" value={form.nama} onChange={ubah} error={errors.nama} />
          <Input id="login-wa" name="wa" label="Nomor WhatsApp" placeholder="Contoh: 081234567890"
            type="tel" inputMode="numeric" autoComplete="tel" value={form.wa} onChange={ubah} error={errors.wa} />
          <Input id="login-alamat" name="alamat" label="Alamat" placeholder="Jalan, kelurahan, kecamatan"
            autoComplete="street-address" value={form.alamat} onChange={ubah} error={errors.alamat} />
        </>
      )}
      <Input id="login-email-umum" name="email" label="Email" placeholder="nama@email.com"
        type="email" autoComplete="email" value={form.email} onChange={ubah} error={errors.email} />
      <Input id="login-password-umum" name="password" label="Kata Sandi" placeholder="Minimal 8 karakter"
        type="password" autoComplete={mode === 'daftar' ? 'new-password' : 'current-password'}
        value={form.password} onChange={ubah} error={errors.password} />
      <Button type="submit" block disabled={sedangKirim}>
        {sedangKirim ? 'Memproses...' : mode === 'daftar' ? 'Buat Akun' : 'Masuk'}
      </Button>
      {perluVerifikasi && mode === 'masuk' && (
        <button type="button" className="login__mode-toggle" disabled={sedangKirim}
          onClick={() => { void kirimUlangEmail() }}>
          {sedangKirim ? 'Mengirim...' : 'Kirim ulang email verifikasi'}
        </button>
      )}
      <div className="login__divider"><span>atau</span></div>
      <button type="button" className="login__google-button" disabled={sedangKirim}
        onClick={() => { void masukDenganGoogle() }}>
        <span className="login__google-mark" aria-hidden="true">G</span>
        Lanjutkan dengan Google
      </button>
      <button type="button" className="login__mode-toggle"
        disabled={sedangKirim}
        onClick={() => { setMode(mode === 'daftar' ? 'masuk' : 'daftar'); setPesan(''); setPesanSukses('') }}>
        {mode === 'daftar' ? 'Sudah punya akun? Masuk' : 'Belum punya akun? Daftar'}
      </button>
    </form>
  )
}

function FormPetugas({ redirect }) {
  const navigate = useNavigate()
  const { login, loginWithGoogle, logout } = useAuth()
  const [form, setForm] = useState({ email: '', password: '' })
  const [pesan, setPesan] = useState('')
  const [sedangKirim, setSedangKirim] = useState(false)

  const masukPetugas = async (event) => {
    event.preventDefault()
    setPesan('')
    setSedangKirim(true)
    try {
      const signedInUser = await login(form.email, form.password)
      if (signedInUser.role !== 'petugas' && signedInUser.role !== 'admin') {
        await logout()
        setPesan('Akun ini belum diberi akses petugas. Hubungi admin bank sampah.')
        return
      }
      navigate(redirect || (signedInUser.role === 'admin' ? '/admin' : '/petugas'))
    } catch (error) {
      setPesan(error.message || 'Tidak dapat masuk. Periksa email dan kata sandi.')
    } finally {
      setSedangKirim(false)
    }
  }

  const masukDenganGoogle = async () => {
    setSedangKirim(true)
    setPesan('')
    try {
      await loginWithGoogle(redirect || '/petugas')
    } catch (error) {
      setPesan(error.message || 'Login Google gagal dimulai.')
      setSedangKirim(false)
    }
  }

  return (
    <form className="login__form" onSubmit={masukPetugas} noValidate>
      {pesan && <div className="login__banner-error" role="alert">{pesan}</div>}
      <p className="login__petugas-teks">Masuk dengan akun Supabase yang telah diberi peran petugas atau admin.</p>
      <Input id="login-email-petugas" name="email" label="Email" placeholder="nama@email.com"
        type="email" autoComplete="username" value={form.email}
        onChange={(event) => setForm((previous) => ({ ...previous, email: event.target.value }))} />
      <Input id="login-password-petugas" name="password" label="Kata Sandi" placeholder="Masukkan kata sandi"
        type="password" autoComplete="current-password" value={form.password}
        onChange={(event) => setForm((previous) => ({ ...previous, password: event.target.value }))} />
      <Button type="submit" block disabled={sedangKirim}>
        {sedangKirim ? 'Memeriksa akun...' : 'Masuk sebagai Petugas'}
      </Button>
      <div className="login__divider"><span>atau</span></div>
      <button type="button" className="login__google-button" disabled={sedangKirim}
        onClick={() => { void masukDenganGoogle() }}>
        <span className="login__google-mark" aria-hidden="true">G</span>
        Masuk petugas dengan Google
      </button>
    </form>
  )
}

export default function Login() {
  const { authError, loading, user } = useAuth()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const [jenis, setJenis] = useState('umum')
  const redirectParam = searchParams.get('redirect')
  const redirect = redirectParam || ''
  const pesan = searchParams.get('pesan')

  useEffect(() => {
    if (loading || !user) return
    navigate(redirect || (user.role === 'umum' ? '/layanan' : user.role === 'admin' ? '/admin' : '/petugas'), { replace: true })
  }, [loading, user, redirect, navigate])

  return (
    <div className="login-page">
      <aside className="login__panel" aria-label="Informasi SampahPintar">
        <div className="login__panel-content">
          <div className="login__logo" aria-hidden="true">S</div>
          <h1 className="login__tagline">Kelola pengajuan sampah dengan lebih teratur.</h1>
          <p className="login__desc">
            Masuk untuk meminta penjemputan sampah terpilah, menghubungi pengurus
            bank sampah di Surabaya, dan memantau status pengajuan Anda.
          </p>
        </div>
      </aside>

      <main className="login__main" id="main-content">
        <div className="login__card">
          {pesan && <div className="login__banner-error" role="alert">{pesan}</div>}
          {authError && <div className="login__banner-error" role="alert">{authError}</div>}
          {!supabaseConfigured && (
            <div className="login__banner-error" role="alert">
              Supabase belum dikonfigurasi. Isi URL proyek dan publishable/anon key di file .env.
            </div>
          )}
          <h2 className="login__title">{jenis === 'umum' ? 'Akun SampahPintar' : 'Masuk Petugas'}</h2>
          <p className="login__subtitle">Data akun dan transaksi tersimpan di Supabase.</p>

          <div className="login__tabs" role="group" aria-label="Pilih jenis pengguna">
            <button id="tab-umum" type="button"
              className={'login__tab' + (jenis === 'umum' ? ' login__tab--active' : '')}
              aria-pressed={jenis === 'umum'} onClick={() => setJenis('umum')}>
              Pengguna Umum
            </button>
            <button id="tab-petugas" type="button"
              className={'login__tab' + (jenis === 'petugas' ? ' login__tab--active' : '')}
              aria-pressed={jenis === 'petugas'} onClick={() => setJenis('petugas')}>
              Petugas
            </button>
          </div>
          {jenis === 'umum' ? <FormPenggunaUmum redirect={redirect} /> : <FormPetugas redirect={redirect} />}
        </div>
      </main>
    </div>
  )
}
