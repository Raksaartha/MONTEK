mod db;

use chrono::Local;
use db::{
    AppSettings, DashboardStats, FilterOptions, QueryResult, ReportFilter, ReportRecord,
};
use rusqlite::Connection;
use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use std::sync::{
    atomic::{AtomicUsize, Ordering},
    Arc, Mutex,
};
use tauri::{AppHandle, Emitter, Manager, State};
use tokio::sync::Semaphore;
use tokio::task::JoinSet;

struct AppState {
    db: Mutex<Connection>,
    db_path: PathBuf,
}

#[derive(Debug, Clone, Serialize)]
struct SyncProgressPayload {
    loaded: usize,
    total: usize,
    message: String,
}

#[derive(Debug, Deserialize)]
struct FetchApiResponse {
    ok: bool,
    error: Option<String>,
    total_rows: Option<usize>,
    count: Option<usize>,
    rows: Option<Vec<Vec<String>>>,
}

#[derive(Debug, Deserialize)]
struct UpsertApiResponse {
    ok: bool,
    error: Option<String>,
    added: Option<usize>,
    updated: Option<usize>,
}

async fn fetch_chunk(
    client: &reqwest::Client,
    api_url: &str,
    api_token: &str,
    offset: usize,
    limit: usize,
) -> Result<FetchApiResponse, String> {
    let resp = client
        .get(api_url)
        .query(&[
            ("action", "fetch"),
            ("offset", &offset.to_string()),
            ("limit", &limit.to_string()),
            ("token", api_token),
        ])
        .send()
        .await
        .map_err(|e| format!("Gagal terhubung ke API Google Sheets: {}", e))?;

    let status = resp.status();
    let text = resp
        .text()
        .await
        .map_err(|e| format!("Gagal membaca respons API: {}", e))?;

    if !status.is_success() {
        return Err(format!("API mengembalikan HTTP {}: {}", status, text));
    }

    let parsed: FetchApiResponse = serde_json::from_str(&text).map_err(|e| {
        format!(
            "Format JSON API tidak valid: {} | Raw: {}",
            e,
            &text[..text.len().min(200)]
        )
    })?;

    if !parsed.ok {
        return Err(format!(
            "API menolak permintaan: {}",
            parsed.error.unwrap_or_else(|| "unknown_error".to_string())
        ));
    }

    Ok(parsed)
}

#[tauri::command]
fn get_settings(state: State<AppState>) -> Result<AppSettings, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    Ok(db::load_settings(&conn))
}

#[tauri::command]
fn save_settings(
    state: State<AppState>,
    api_url: String,
    api_token: String,
) -> Result<AppSettings, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::set_setting(&conn, "api_url", api_url.trim()).map_err(|e| e.to_string())?;
    db::set_setting(&conn, "api_token", api_token.trim()).map_err(|e| e.to_string())?;
    Ok(db::load_settings(&conn))
}

#[tauri::command]
fn get_dashboard_stats(
    state: State<AppState>,
    sumber_filter: Option<String>,
) -> Result<DashboardStats, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::get_dashboard_stats(&conn, sumber_filter).map_err(|e| e.to_string())
}

#[tauri::command]
fn get_filter_options(state: State<AppState>) -> Result<FilterOptions, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::get_filter_options(&conn).map_err(|e| e.to_string())
}

#[tauri::command]
fn query_reports(state: State<AppState>, filter: ReportFilter) -> Result<QueryResult, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::query_reports(&conn, &filter).map_err(|e| e.to_string())
}

#[tauri::command]
async fn sync_from_sheets(
    app: AppHandle,
    state: State<'_, AppState>,
    full: Option<bool>,
) -> Result<AppSettings, String> {
    let (api_url, api_token, total_cached) = {
        let conn = state.db.lock().map_err(|e| e.to_string())?;
        let s = db::load_settings(&conn);
        (s.api_url, s.api_token, s.total_cached as usize)
    };

    if api_url.is_empty() || api_token.is_empty() {
        return Err("URL Endpoint dan Token API belum diatur di Pengaturan.".to_string());
    }

    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(90))
        .pool_max_idle_per_host(6)
        .build()
        .map_err(|e| format!("Gagal membuat HTTP client: {}", e))?;

    let do_full = full.unwrap_or(false) || total_cached == 0;
    let db_path = state.db_path.clone();

    if !do_full {
        // SMART SYNC: tarik hanya ~1.500 baris terbaru (1 request = ~1-2 detik!)
        let start_offset = total_cached.saturating_sub(1000);
        let _ = app.emit(
            "sync-progress",
            SyncProgressPayload {
                loaded: 0,
                total: 1500,
                message: "Sync cepat (menarik data terbaru)...".to_string(),
            },
        );

        let first = fetch_chunk(&client, &api_url, &api_token, start_offset, 2000).await?;
        let server_total = first.total_rows.unwrap_or(total_cached);
        let mut recent_rows = first.rows.unwrap_or_default();
        let fetched_end = start_offset + recent_rows.len();

        // Jika ada tambahan lebih dari 2.000 baris baru, ambil sisanya
        let mut cursor = fetched_end;
        while cursor < server_total {
            let next = fetch_chunk(&client, &api_url, &api_token, cursor, 5000).await?;
            let chunk = next.rows.unwrap_or_default();
            let c = chunk.len();
            if c == 0 {
                break;
            }
            recent_rows.extend(chunk);
            cursor += c;
        }

        let now_str = Local::now().format("%Y-%m-%d %H:%M:%S").to_string();
        let settings = tokio::task::spawn_blocking(move || -> Result<AppSettings, String> {
            let mut conn = Connection::open(&db_path).map_err(|e| e.to_string())?;
            conn.busy_timeout(std::time::Duration::from_secs(5))
                .map_err(|e| e.to_string())?;
            db::upsert_many_reports(&mut conn, &recent_rows).map_err(|e| e.to_string())?;
            db::set_setting(&conn, "last_synced_at", &now_str).map_err(|e| e.to_string())?;
            Ok(db::load_settings(&conn))
        })
        .await
        .map_err(|e| format!("Background sync error: {}", e))??;

        return Ok(settings);
    }

    // PARALLEL FULL SYNC: 4 jalur paralel x 5.000 baris per chunk!
    let chunk_size: usize = 5000;
    let _ = app.emit(
        "sync-progress",
        SyncProgressPayload {
            loaded: 0,
            total: 0,
            message: "Menghubungi Google Sheets (Full Sync Paralel)...".to_string(),
        },
    );

    let first = fetch_chunk(&client, &api_url, &api_token, 0, chunk_size).await?;
    let total_rows = first.total_rows.unwrap_or(0);
    let first_rows = first.rows.unwrap_or_default();
    let loaded_counter = Arc::new(AtomicUsize::new(first_rows.len()));

    let _ = app.emit(
        "sync-progress",
        SyncProgressPayload {
            loaded: first_rows.len(),
            total: total_rows,
            message: format!(
                "Menarik paralel {} / {} baris...",
                first_rows.len(),
                total_rows
            ),
        },
    );

    let mut all_chunks: Vec<(usize, Vec<Vec<String>>)> = vec![(0, first_rows)];

    if total_rows > chunk_size {
        let sem = Arc::new(Semaphore::new(4));
        let mut join_set: JoinSet<Result<(usize, Vec<Vec<String>>), String>> = JoinSet::new();

        let mut off = chunk_size;
        while off < total_rows {
            let permit = sem
                .clone()
                .acquire_owned()
                .await
                .map_err(|e| e.to_string())?;
            let c_client = client.clone();
            let c_url = api_url.clone();
            let c_tok = api_token.clone();
            let c_app = app.clone();
            let c_counter = loaded_counter.clone();

            join_set.spawn(async move {
                let _p = permit;
                let res = fetch_chunk(&c_client, &c_url, &c_tok, off, chunk_size).await?;
                let rows = res.rows.unwrap_or_default();
                let new_loaded = c_counter.fetch_add(rows.len(), Ordering::SeqCst) + rows.len();
                let _ = c_app.emit(
                    "sync-progress",
                    SyncProgressPayload {
                        loaded: new_loaded.min(total_rows),
                        total: total_rows,
                        message: format!(
                            "Menarik paralel {} / {} baris...",
                            new_loaded.min(total_rows),
                            total_rows
                        ),
                    },
                );
                Ok((off, rows))
            });

            off += chunk_size;
        }

        while let Some(joined) = join_set.join_next().await {
            let chunk_res = joined.map_err(|e| format!("Task paralel gagal: {}", e))??;
            all_chunks.push(chunk_res);
        }
    }

    all_chunks.sort_by_key(|(off, _)| *off);
    let mut all_rows: Vec<Vec<String>> = Vec::with_capacity(total_rows);
    for (_, rows) in all_chunks {
        all_rows.extend(rows);
    }

    let _ = app.emit(
        "sync-progress",
        SyncProgressPayload {
            loaded: all_rows.len(),
            total: total_rows,
            message: "Menyimpan ke SQLite (tanpa mengganggu UI)...".to_string(),
        },
    );

    // Tulis ke SQLite di worker thread terpisah (WAL mode -> UI tetap 0 lag!)
    let now_str = Local::now().format("%Y-%m-%d %H:%M:%S").to_string();
    let settings = tokio::task::spawn_blocking(move || -> Result<AppSettings, String> {
        let mut conn = Connection::open(&db_path).map_err(|e| e.to_string())?;
        conn.busy_timeout(std::time::Duration::from_secs(5))
            .map_err(|e| e.to_string())?;
        db::replace_all_reports(&mut conn, &all_rows).map_err(|e| e.to_string())?;
        db::set_setting(&conn, "last_synced_at", &now_str).map_err(|e| e.to_string())?;
        Ok(db::load_settings(&conn))
    })
    .await
    .map_err(|e| format!("Background SQLite error: {}", e))??;

    Ok(settings)
}

#[tauri::command]
async fn upsert_report(
    state: State<'_, AppState>,
    record: ReportRecord,
) -> Result<String, String> {
    if record.id_kerusakan.trim().is_empty() {
        return Err("ID Kerusakan wajib diisi.".to_string());
    }

    let (api_url, api_token) = {
        let conn = state.db.lock().map_err(|e| e.to_string())?;
        (
            db::get_setting(&conn, "api_url"),
            db::get_setting(&conn, "api_token"),
        )
    };

    let payload = serde_json::json!({
        "token": api_token,
        "records": [{
            "id_kerusakan": record.id_kerusakan.trim(),
            "properti": record.properti,
            "posisi": record.posisi,
            "kode_posisi": record.kode_posisi,
            "area": record.area,
            "nomor_kamar": record.nomor_kamar,
            "nama_barang": record.nama_barang,
            "keadaan_detail": record.keadaan_detail,
            "volume": record.volume,
            "satuan": record.satuan,
            "status_kamar": record.status_kamar,
            "tanggal_laporan": record.tanggal_laporan,
            "pelapor": record.nama_pelapor,
            "jabatan_pelapor": record.jabatan_pelapor,
            "verifikasi_inspektur": record.verifikasi_inspektur,
            "validasi_estimator": record.validasi_estimator,
            "klasifikasi_kerusakan": record.klasifikasi_kerusakan,
            "master_pekerjaan": record.master_pekerjaan,
            "tanggal_selesai_perbaikan": record.tanggal_selesai_perbaikan,
            "tanggal_dp": record.dp,
            "tanggal_pelunasan": record.pelunasan,
            "tanggal_lunas": record.lunas,
            "tanggal_retensi": record.retensi,
            "status_laporan": record.status_laporan,
            "sumber_kerusakan": record.sumber_kerusakan
        }]
    });

    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(45))
        .build()
        .map_err(|e| format!("Gagal membuat HTTP client: {}", e))?;

    let resp = client
        .post(&api_url)
        .json(&payload)
        .send()
        .await
        .map_err(|e| format!("Gagal mengirim data ke Google Sheets: {}", e))?;

    let status = resp.status();
    let text = resp
        .text()
        .await
        .map_err(|e| format!("Gagal membaca respons Google Sheets: {}", e))?;

    if !status.is_success() {
        return Err(format!("Google Sheets menolak (HTTP {}): {}", status, text));
    }

    let parsed: UpsertApiResponse = serde_json::from_str(&text).map_err(|e| {
        format!(
            "Respons JSON tidak valid: {} | Raw: {}",
            e,
            &text[..text.len().min(200)]
        )
    })?;

    if !parsed.ok {
        return Err(format!(
            "Gagal simpan di Google Sheets: {}",
            parsed.error.unwrap_or_else(|| "unknown_error".to_string())
        ));
    }

    // Update local SQLite immediately
    {
        let conn = state.db.lock().map_err(|e| e.to_string())?;
        db::upsert_single_report(&conn, &record).map_err(|e| e.to_string())?;
    }

    let action = if parsed.added.unwrap_or(0) > 0 {
        "ditambahkan"
    } else {
        "diperbarui"
    };
    Ok(format!(
        "ID Kerusakan {} berhasil {} di Google Sheets & cache lokal.",
        record.id_kerusakan, action
    ))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .setup(|app| {
            let app_dir = app
                .path()
                .app_data_dir()
                .expect("Failed to resolve app data dir");
            std::fs::create_dir_all(&app_dir).expect("Failed to create app data dir");
            let db_path = app_dir.join("montek.db");
            let conn = db::init_db(&db_path).expect("Failed to initialize SQLite database");
            app.manage(AppState {
                db: Mutex::new(conn),
                db_path,
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_settings,
            save_settings,
            get_dashboard_stats,
            get_filter_options,
            query_reports,
            sync_from_sheets,
            upsert_report,
        ])
        .run(tauri::generate_context!())
        .expect("error while running MONTEK");
}
