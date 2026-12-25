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

Anggota mendaftar dengan ID, email, dan password. Email dipakai untuk masuk dan untuk tautan lupa password; ID adalah nama yang terlihat oleh tim. Setelah emailnya terverifikasi, akun menunggu persetujuan admin di menu **Anggota**.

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
6. Buat akun pertama lewat website dan verifikasi emailnya. Lalu di Firestore, buka koleksi `akun`, pilih dokumen akun itu, dan ubah `peran` menjadi `admin`. Admin berikutnya cukup diatur dari menu **Anggota**.

## Aturan data

- Jangan memasukkan berkas cadangan, ekspor CSV, atau foto kegiatan ke repository.
- Catat isu warga, bukan nama, NIK, nomor telepon, atau akunnya.

## Isi folder

| Berkas | Isi |
|---|---|
| `index.html` | Kerangka halaman |
| `style.css` | Tampilan. Lima warna palet ada di baris paling atas |
| `app.js` | Menu, formulir, dan laporan |
| `store.js` | Penyimpanan di perangkat, cadangan, dan penggabungan data |
| `session.js` | Login, persetujuan akun, dan database bersama |
| `config.js` | Konfigurasi Firebase |
| `firestore.rules` | Aturan akses database |
| `vendor/` | Firebase JS SDK 13.5.1 (Apache-2.0) |
