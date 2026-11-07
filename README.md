# BAYU - Asisten AI Pribadi (J.A.R.V.I.S Style)

BAYU adalah sistem asisten kecerdasan buatan berbasis suara yang dirancang untuk beroperasi seperti J.A.R.V.I.S. Sistem ini berjalan di *browser* (Client-Side) dipadukan dengan **Sistem Pusat OS (Python)** yang memungkinkan BAYU untuk mengendalikan aplikasi desktop. Ditenagai oleh **Groq API** untuk otak kecerdasannya.

---

## ⚙️ Persiapan & Cara Menggunakan

1. **Gunakan Google Chrome:** Sistem suara ini sangat bergantung pada *Web Speech API* bawaan Google Chrome.
2. **Jalankan Aplikasi:** 
   - **Klik ganda (*double-click*)** file bernama **`Mulai_BAYU.bat`**.
   - Sistem akan otomatis menghidupkan server Python di latar belakang dan membuka Google Chrome di alamat `http://127.0.0.1:8080`.
   - **Penting:** Biarkan jendela hitam (CMD) tetap terbuka selama Anda mengobrol dengan BAYU. Jika ditutup, BAYU akan *Offline*.
3. **Masukkan API Key:** 
   - Arahkan kursor mouse ke **pojok kiri bawah layar** (area rahasia).
   - Menu rahasia akan muncul. Klik **RESET API KEY** dan masukkan API Key dari Groq.
4. **Izinkan Mikrofon:** Tekan *Allow* (Izinkan) saat browser meminta akses pertama kali.

---

## 🔒 Keamanan Sistem (Anti-Hacker)

BAYU dilengkapi dengan fitur *OS-Level Control* untuk membuka YouTube dan Google di jendela mandiri layaknya *widget* Jarvis. Sistem ini dibangun dengan keamanan *Enterprise-grade* dan dijamin **100% AMAN**:
- **Jalur Tertutup (Localhost):** Server hanya berjalan di `127.0.0.1`. Mustahil diakses dari internet maupun dari komputer lain di WiFi yang sama.
- **Anti-Suntikan (No Shell Execution):** Perintah dikirim ke Windows dalam bentuk *Array/List* yang terisolasi. Mustahil bagi *hacker* untuk menyusupkan perintah jahat (seperti `format C:`).
- **Gembok URL:** Server menolak mentah-mentah semua perintah yang tidak berawalan `http://` atau `https://`, sehingga mustahil membuka file/program rahasia di komputer Anda.
- **Karantina Browser (Sandboxing):** Jendela pencarian yang dibuka BAYU menggunakan profil amnesia yang terpisah total dari browser utama Anda (Riwayat browsing, Cookie, dan Password Anda aman tidak akan tersentuh).

---

## 🎙️ Daftar Kata Kunci (Voice Commands)

### 1. Panggilan Dasar
* **`"Bayu"`**
  Mengaktifkan sistem. Titik indikator di pojok kanan bawah layar (System Tray) akan berubah hijau terang saat Bayu siap mendengarkan.

### 2. Memutar Musik / YouTube (Widget Mode)
BAYU dapat memutar musik melalui jendela *Widget* khusus yang tidak mengganggu tab utama Anda.
* **`"Bayu putar lagu [judul]"`** atau **`"Nyalakan musik [judul]"`**
  *Contoh: "Bayu putar lagu Armada Asalkan Kau Bahagia"*

### 3. Pencarian & Berselancar di Internet (OS-Level Window)
BAYU akan memaksa Windows untuk membuka jendela pencarian secara **Full Screen (Layar Penuh)** dan langsung tampil di depan layar Anda tanpa perlu diklik.
* **`"Bayu cari [pertanyaan]"`**
  *Contoh: "Bayu carikan aku resep masakan"* (Kata ganti seperti 'aku', 'tolong' otomatis diabaikan).
* **`"Bayu cari gambar [nama]"`**
  Otomatis membuka pencarian di tab Google Images.
* **`"Bayu cari gambarnya"`**
  Jika Anda baru saja mencari sesuatu, ucapkan ini untuk menyulap hasil pencarian terakhir menjadi mode Gambar.
* **`"Bayu buka [nama situs]"`**
  Otomatis mencari dan menuju situs tersebut secara langsung. *Contoh: "Bayu buka ChatGPT"*.

### 4. Menghancurkan Jendela (Tab Killer)
* **`"Bayu tutup pencarian"`**, **`"Matikan lagu"`**, atau **`"Stop"`**
  BAYU akan secara instan menghancurkan jendela YouTube atau Google yang sebelumnya ia buka. Jendela tidak akan pernah menumpuk!

### 5. Mode Cerita / Curhat (Anti-Sela)
* **`"Begini"`** atau **`"Bayu begini"`**
  Mengunci AI ke Mode Cerita agar terus mencatat omongan Anda tanpa menyela walau Anda terdiam.
* **`"Jawab bayu"`**
  Mengakhiri sesi cerita dan menyuruh BAYU menjawab seluruh keluhan Anda sekaligus.

### 6. Fitur Interupsi & Memori
* **`"Cukup"`** -> Langsung memotong/membungkam BAYU jika ia sedang menjelaskan sesuatu secara berlebihan.
* **`"Simpan di memori"`** atau **`"Mulai sekarang"`** -> Menyimpan identitas/preferensi ke *database* permanen (Lihat di menu pojok kiri bawah).

---

## 🖥️ Antarmuka (UI) & Indikator Layar

* **Indikator Titik J.A.R.V.I.S (Pojok Kanan Bawah Layar):** 
  Titik ini melayang secara fisik di layar Anda persis di atas *System Tray* (logo WiFi/Volume):
  - 🟢 **Hijau Terang:** Aktif mendengarkan perintah.
  - 🫒 **Hijau Gelap:** *Standby* (menunggu Anda mengucapkan kata "Bayu").
  - 🔵 **Biru:** Berbicara.
  - 🟡 **Kuning:** Memproses data / Berpikir.
* **Communication Log (Kanan Atas):** Log riwayat percakapan Anda (putih) dan BAYU (biru cyan).
* **Orb (Tengah):** Indikator visual sistem utama berdenyut futuristik.
