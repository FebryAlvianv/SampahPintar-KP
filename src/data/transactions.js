import { getSupabase } from '../lib/supabase.js'

export const STATUS_TRANSAKSI = {
  MENUNGGU: 'Menunggu konfirmasi petugas',
  MENUNGGU_PENYERAHAN: 'Menunggu penyerahan sampah',
  DITERIMA: 'Diterima petugas',
  PERJALANAN: 'Dalam perjalanan',
  PROSES: 'Dalam proses',
  SELESAI: 'Selesai',
  DITOLAK: 'Ditolak',
}

const BUCKET_FOTO = 'foto-sampah'

export async function urlFotoTransaksi(fotoPath) {
  const { data, error } = await getSupabase()
    .storage.from(BUCKET_FOTO)
    .createSignedUrl(fotoPath, 3600)
  if (error) throw error
  return data.signedUrl
}

export function statusTransaksi(transaksi) {
  if (transaksi.status === 'Menunggu konfirmasi') {
    return transaksi.metodeKey === 'langsung'
      ? STATUS_TRANSAKSI.MENUNGGU_PENYERAHAN
      : STATUS_TRANSAKSI.MENUNGGU
  }
  return transaksi.status
}

async function mapTransaksi(row, buatUrlFoto = true) {
  let foto = ''
  if (buatUrlFoto && row.foto_path) {
    foto = await urlFotoTransaksi(row.foto_path)
  }

  return {
    id: row.id,
    kode: row.kode,
    userId: row.user_id,
    bankId: row.bank_id,
    layanan: row.layanan,
    metode: row.metode,
    metodeKey: row.metode_key,
    tanggalISO: row.tanggal_iso,
    jadwal: row.jadwal,
    nama: row.nama,
    wa: row.wa,
    alamat: row.alamat,
    sampah: row.sampah,
    jenisSampah: row.jenis_sampah,
    berat: String(row.berat),
    beratAktual: row.berat_aktual == null ? null : String(row.berat_aktual),
    foto,
    fotoPath: row.foto_path || '',
    catatan: row.catatan,
    status: row.status,
    diubahPada: row.updated_at,
  }
}

export async function bacaTransaksi() {
  const { data, error } = await getSupabase()
    .from('transactions')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) throw error
  return Promise.all(data.map((row) => mapTransaksi(row)))
}

export async function bacaNotifikasi() {
  const { data, error } = await getSupabase()
    .from('staff_notifications')
    .select('id, transaction_id, created_at, read_at, transactions(kode, nama, jenis_sampah)')
    .order('created_at', { ascending: false })
  if (error) throw error

  return data.map((item) => ({
    id: item.id,
    transactionId: item.transaction_id,
    kodeTransaksi: item.transactions?.kode || '',
    judul: 'Permintaan penjemputan baru',
    pesan: `${item.transactions?.nama || 'Pengguna'} meminta penjemputan ${item.transactions?.jenis_sampah || 'sampah'}`,
    dibaca: Boolean(item.read_at),
    dibuatPada: item.created_at,
  }))
}

export async function simpanTransaksi(transaksi, fotoFile) {
  const supabase = getSupabase()
  if (!fotoFile || !['image/jpeg', 'image/png', 'image/webp'].includes(fotoFile.type)) {
    throw new Error('Foto harus berformat JPG, PNG, atau WebP.')
  }
  if (fotoFile.size > 2 * 1024 * 1024) {
    throw new Error('Ukuran foto maksimal 2 MB.')
  }
  const extension = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[fotoFile.type]
  const fotoPath = `${transaksi.userId}/${crypto.randomUUID()}.${extension}`
  const { error: uploadError } = await supabase.storage
    .from(BUCKET_FOTO)
    .upload(fotoPath, fotoFile, { contentType: fotoFile.type, upsert: false })
  if (uploadError) throw uploadError

  const row = {
    user_id: transaksi.userId,
    bank_id: transaksi.bankId,
    layanan: transaksi.layanan,
    metode: transaksi.metode,
    metode_key: transaksi.metodeKey,
    tanggal_iso: transaksi.tanggalISO,
    jadwal: transaksi.jadwal,
    nama: transaksi.nama,
    wa: transaksi.wa,
    alamat: transaksi.alamat,
    sampah: transaksi.sampah,
    jenis_sampah: transaksi.jenisSampah,
    berat: Number(transaksi.berat),
    foto_path: fotoPath,
    catatan: transaksi.catatan || '',
    status: transaksi.status,
  }
  const { data, error } = await supabase
    .from('transactions')
    .insert(row)
    .select('*')
    .single()

  if (error) {
    const { error: cleanupError } = await supabase.storage.from(BUCKET_FOTO).remove([fotoPath])
    if (cleanupError) {
      throw new Error(`${error.message} Foto yang sudah diunggah gagal dibersihkan: ${cleanupError.message}`)
    }
    throw error
  }
  return mapTransaksi(data, false)
}

export async function perbaruiTransaksi(kode, perubahan) {
  const patch = {}
  if (perubahan.status) patch.status = perubahan.status
  if (perubahan.beratAktual !== undefined) patch.berat_aktual = Number(perubahan.beratAktual)

  const { data, error } = await getSupabase()
    .from('transactions')
    .update(patch)
    .eq('kode', kode)
    .select('*')
    .single()
  if (error) throw error
  return mapTransaksi(data, false)
}

export async function tandaiNotifikasiDibaca(id) {
  const { error } = await getSupabase()
    .from('staff_notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('id', id)
  if (error) throw error
}

export function langganiPerubahan(callback, onStatus) {
  return getSupabase()
    .channel(`transaksi-${crypto.randomUUID()}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'transactions' }, callback)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'staff_notifications' }, callback)
    .subscribe((status, error) => {
      onStatus?.(status, error)
    })
}

export function hentikanLangganan(channel) {
  return getSupabase().removeChannel(channel)
}

export async function bacaAkun() {
  const { data, error } = await getSupabase()
    .from('profiles')
    .select('id, email, full_name, phone, role, created_at')
    .order('created_at', { ascending: true })
  if (error) throw error
  return data
}

export async function perbaruiPeranAkun(id, role) {
  const { error } = await getSupabase()
    .from('profiles')
    .update({ role })
    .eq('id', id)
  if (error) throw error
}
