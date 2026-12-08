// Bank sampah yang tersedia di katalog.
export const JENIS_SAMPAH = [
  'Plastik',
  'Kertas',
  'Kardus',
  'Botol plastik',
  'Botol kaca',
  'Kaleng',
  'Logam/besi',
  'Aluminium',
  'Minyak jelantah',
  'Elektronik',
  'Tekstil/kain',
  'Karet',
  'Lainnya',
]

export const bankSampah = [
  {
    id: 'induk-surabaya',
    nama: 'Bank Sampah Induk Surabaya',
    lokasi: 'Jl. Menur No. 31A, Surabaya',
    deskripsi:
      'Pusat bank sampah Kota Surabaya. Menerima setoran terpilah dari warga, bank sampah unit, sekolah, dan perusahaan.',
    layanan: ['Langsung', 'Jemput'],
    jenisSampah: JENIS_SAMPAH,
    kontak: '085100090858',
    petugas: 'Petugas Operasional',
    jamOperasional: 'Senin - Sabtu (08.00 - 15.00)',
  },
]
