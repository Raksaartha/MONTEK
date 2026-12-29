# MONTEK — Monitoring Teknis & SOD (Windows Native App)

Aplikasi desktop native Windows berbasis **Tauri v2 (Rust + React + TypeScript + SQLite)** yang terintegrasi 2-arah dengan Google Spreadsheet **TARGET DAN PLAN HS** (sheet `DATABASE`).

## Fitur Utama v1.0.0
- **Dashboard Eksekutif**: Ringkasan KPI (Total, Selesai, Proses, Dibatalkan, Klasifikasi `RINGAN/SEDANG/BERAT`), grafik Status & Top 12 Properti, serta toggle *Semua Pekerjaan* vs *Khusus SOD*.
- **Monitoring Semua Pekerjaan & Monitoring SOD**: Tabel *virtualized* untuk 36.000+ baris tanpa lag, filter instan, indikator *aging*, dan **Export Excel (`.xlsx`)**.
- **Tambah & Edit Data 2-Arah**: Langsung *upsert* ke Google Sheets `DATABASE` via Apps Script Web App & memperbarui cache SQLite lokal.
- **Auto-Updater (`tauri-plugin-updater`)**: Siap rilis pembaruan otomatis via **GitHub Releases**.

## Cara Merilis Update Versi Baru (v1.1.0, dst.) via GitHub Releases
1. Ubah URL `endpoints` di `src-tauri/tauri.conf.json` mengganti `OWNER/montek` dengan nama repo GitHub Anda:
   `https://github.com/<USERNAME>/<REPO>/releases/latest/download/latest.json`
2. Naikkan `version` di `package.json`, `src-tauri/tauri.conf.json`, dan `src-tauri/Cargo.toml` (misal ke `1.1.0`).
3. Jalankan build dengan signing key lokal (`.tauri-keys/montek.key` — **jangan upload file private key ke GitHub!**):
   ```powershell
   $env:TAURI_SIGNING_PRIVATE_KEY = Get-Content .tauri-keys\montek.key -Raw
   .\node_modules\.bin\tauri.cmd build
   ```
4. Upload file installer (`MONTEK_1.1.0_x64-setup.exe`), file signature (`.sig`), dan `latest.json` ke **GitHub Releases**.
5. Pengguna cukup klik **Cek Update Sekarang** di menu **Pengaturan & Update** pada aplikasi MONTEK.
