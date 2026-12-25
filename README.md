# Papan kerja Satgas TPP

Website untuk memantau kegiatan tim: kalender, jadwal, daftar persiapan yang bisa diatur per kegiatan, notulensi, dokumentasi, tugas, aspirasi warga, dan laporan siap salin untuk WhatsApp.

## Menjalankan

Tidak perlu instalasi atau proses build. Unduh folder ini, lalu buka `index.html` di browser. Situs ini juga bisa dipasang di hosting statis mana pun.

## Penyimpanan data

Website berjalan dalam dua mode, tergantung isi `config.js`:

- **Tanpa Firebase** (`config.js` berisi `null`): tidak ada login. Data tersimpan di browser perangkat masing-masing dan bisa disatukan lewat berkas cadangan di menu **Laporan**.
- **Dengan Firebase** (keadaan sekarang): anggota harus login dan catatan tersimpan di database bersama. Foto diperkecil dan disimpan bersama PDF (paling besar 5 MB) di koleksi `berkas`, jadi semua anggota yang disetujui bisa melihatnya. Kuota gratis Firestore: 1 GiB data tersimpan, 50.000 pembacaan per hari, dan 10 GiB unduhan per bulan.

Browser bisa menghapus data perangkat jika situs lama tidak dibuka, jadi unduh cadangan secara rutin.

## Login anggota

Anggota mendaftar dengan ID, email, dan password. Email dipakai untuk masuk dan untuk tautan lupa password; ID adalah nama yang terlihat oleh tim. Setelah emailnya terverifikasi, akun menunggu persetujuan admin di menu **Tim**.

| Peran | Melihat | Menambah dan mengubah | Menghapus | Mengatur akun |
|---|---|---|---|---|
| Admin | Ya | Ya | Ya | Ya |
| Anggota | Ya | Ya | Tidak | Tidak |
| Pembaca | Ya | Tidak | Tidak | Tidak |

Akses dijaga oleh `firestore.rules` di server, bukan oleh tampilan website.

### Menyiapkan Firebase

1. Buat proyek di [Firebase Console](https://console.firebase.google.com/).
2. Di **Authentication**, aktifkan **Email/Password**. Di pengaturan password policy, wajibkan minimal 10 karakter.
3. Di **Firestore Database**, buat database dalam mode produksi di lokasi `asia-southeast2` (Jakarta). Lokasi tidak bisa diubah setelah dibuat.
4. Buka tab **Rules**, ganti isinya dengan isi `firestore.rules`, lalu **Publish**.
5. Di **Project settings**, tambahkan aplikasi web dan salin konfigurasinya ke `config.js`. Nilai ini bukan rahasia.
6. Buat akun pertama lewat website dan verifikasi emailnya. Lalu di Firestore, buka koleksi `akun`, pilih dokumen akun itu, dan ubah `peran` menjadi `admin`. Admin berikutnya cukup diatur dari menu **Tim**.

## Peta

- Batas, nama, dan kode wilayah: [cahyadsn/wilayah_boundaries](https://github.com/cahyadsn/wilayah_boundaries), sesuai Kepmendagri 300.2.2-2430 Tahun 2025, lisensi MIT. Untuk orientasi, bukan rujukan hukum.
- Penduduk: [Disdukcapil Kota Surabaya, Data Konsolidasi Bersih semester 2 2024](https://disdukcapil.surabaya.go.id/wp-content/uploads/2025/02/2024-SMT-2.pdf).
- Luas kecamatan: BPS, Kota Surabaya Dalam Angka 2023. Luas kelurahan dihitung dari batas peta.
- RT dan RW: [Open Data Kota Surabaya 2025](https://ckan.surabaya.go.id/dataset/6d901a32-d713-4cf8-8c33-c557176bd9c6/resource/a04bacc5-b8b8-462d-83cc-c74129e2bfb1).
- Peta dasar: OpenStreetMap, EOxCloudless 2025 (Sentinel-2, CC BY-NC-SA 4.0, hanya untuk pemakaian nonkomersial), OpenTopoMap, dan Humanitarian OSM. Jangan mengunduh petanya secara massal; itu dilarang oleh penyedianya.
- Sebelum GPS dipakai pertama kali di sebuah perangkat, website menjelaskan kegunaannya dan meminta persetujuan, lalu perangkat menampilkan izinnya sendiri. Kalau ditolak, muncul cara menyalakannya di iPhone, Android, dan laptop.
- GPS hanya dibaca saat tombolnya ditekan. Yang disimpan hanya titik kegiatan, bukan posisi anggota.

## Aturan data

- Jangan memasukkan berkas cadangan, ekspor CSV, atau foto kegiatan ke repository.
- Catat isu warga, bukan nama, NIK, nomor telepon, atau akunnya.

## Isi folder

| Berkas | Isi |
|---|---|
| `index.html` | Kerangka halaman |
| `style.css` | Tampilan. Warna palet (biru langit) ada di baris paling atas |
| `vendor/inter.woff2` | Font Inter, lisensi SIL OFL 1.1 (`vendor/LICENSE-inter.txt`) |
| `app.js` | Menu, formulir, dan laporan |
| `peta.js` | Peta, GPS, dan pemilih titik lokasi |
| `wilayah.js` | Batas dan data 31 kecamatan serta 153 kelurahan Kota Surabaya |
| `store.js` | Penyimpanan di perangkat, cadangan, dan penggabungan data |
| `session.js` | Login, persetujuan akun, dan database bersama |
| `config.js` | Konfigurasi Firebase |
| `firestore.rules` | Aturan akses database |
| `vendor/` | Firebase JS SDK 13.5.1 (Apache-2.0), Leaflet 1.9.4 (BSD-2-Clause), lisensi data wilayah |
