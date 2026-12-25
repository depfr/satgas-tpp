# Papan kerja Satgas TPP

Website untuk memantau kegiatan tim: kalender, jadwal, daftar persiapan, notulensi, dokumentasi, tugas, aspirasi warga, dan laporan siap salin untuk WhatsApp.

## Menjalankan

Tidak perlu instalasi atau proses build. Unduh folder ini, lalu buka `index.html` di browser. Situs ini juga bisa dipasang di hosting statis mana pun.

## Penyimpanan data

Data tersimpan di browser perangkat masing-masing (IndexedDB). Belum ada server, sehingga:

- Data tidak otomatis muncul di perangkat anggota lain.
- Menghapus data situs di browser akan menghapus catatan. Browser juga bisa menghapusnya jika situs lama tidak dibuka.
- Belum ada login. Siapa pun yang memakai browser yang sama bisa membuka datanya.

Di menu **Laporan** ada tombol untuk mengunduh cadangan dan menggabungkan cadangan dari anggota lain. Jika catatan yang sama diubah di dua perangkat, versi dengan waktu ubah terakhir yang dipakai. Penghapusan ikut digabungkan.

## Aturan data

- Jangan memasukkan berkas cadangan, ekspor CSV, atau foto kegiatan ke repository.
- Catat isu warga, bukan nama, NIK, nomor telepon, atau akunnya.

## Isi folder

| Berkas | Isi |
|---|---|
| `index.html` | Kerangka halaman |
| `style.css` | Tampilan |
| `app.js` | Menu, formulir, dan laporan |
| `store.js` | Penyimpanan, cadangan, dan penggabungan data |

Untuk beralih ke database bersama, ganti `store.js` dengan versi yang menyediakan fungsi yang sama.
