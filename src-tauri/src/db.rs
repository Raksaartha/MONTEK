use rusqlite::{params, Connection, Result};
use serde::{Deserialize, Serialize};
use std::path::Path;

pub const DEFAULT_API_URL: &str =
    "https://script.google.com/macros/s/AKfycbwFvXwE3aBArqQ1qHKdrhNBBDIF5XuW8xHX_JJ7HzKmfe5QQImBTIFN5qWLhh_C5N7M/exec";
pub const DEFAULT_API_TOKEN: &str = "YGBsAsr3Iv_g8JP7fcIOvFRZYDjVoEKmqc-6A-e9UqM";

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AppSettings {
    pub api_url: String,
    pub api_token: String,
    pub last_synced_at: String,
    pub total_cached: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ReportRecord {
    pub no_urut: String,
    pub id_kerusakan: String,
    pub properti: String,
    pub posisi: String,
    pub kode_posisi: String,
    pub area: String,
    pub nomor_kamar: String,
    pub nama_barang: String,
    pub keadaan_detail: String,
    pub volume: String,
    pub satuan: String,
    pub status_kamar: String,
    pub tanggal_laporan: String,
    pub nama_pelapor: String,
    pub jabatan_pelapor: String,
    pub verifikasi_inspektur: String,
    pub validasi_estimator: String,
    pub klasifikasi_kerusakan: String,
    pub master_pekerjaan: String,
    pub tanggal_selesai_perbaikan: String,
    pub dp: String,
    pub pelunasan: String,
    pub lunas: String,
    pub retensi: String,
    pub status_laporan: String,
    pub sumber_kerusakan: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ReportFilter {
    pub search: Option<String>,
    pub kota: Option<String>,
    pub inspektur: Option<String>,
    pub properti: Option<String>,
    pub status: Option<String>,
    pub sumber: Option<String>,
    pub klasifikasi: Option<String>,
    pub limit: Option<i64>,
    pub offset: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct QueryResult {
    pub total: i64,
    pub rows: Vec<ReportRecord>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LabelCount {
    pub label: String,
    pub count: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct InspectorProgress {
    pub inspektur: String,
    pub total: i64,
    pub selesai: i64,
    pub proses: i64,
    pub dibatalkan: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DashboardStats {
    pub total: i64,
    pub selesai: i64,
    pub proses: i64,
    pub dibatalkan: i64,
    pub ringan: i64,
    pub sedang: i64,
    pub berat: i64,
    pub belum_klasifikasi: i64,
    pub sod_count: i64,
    pub sod_selesai: i64,
    pub sod_proses: i64,
    pub sod_dibatalkan: i64,
    pub by_status: Vec<LabelCount>,
    pub top_properti: Vec<LabelCount>,
    pub inspector_all: Vec<InspectorProgress>,
    pub inspector_sod: Vec<InspectorProgress>,
}

fn inspector_for_property(prop_upper: &str) -> &'static str {
    match prop_upper {
        "D'PARAGON POGUNG B"
        | "D'PARAGON POGUNG F"
        | "D'PARAGON MALIOBORO"
        | "D'PARAGON PERUMNAS" => "Pikki Afrianto",
        "D'PARAGON SETURAN 3"
        | "D'PARAGON SETURAN 2"
        | "D'PARAGON UPN"
        | "D'PARAGON BEO" => "Abdyn Munif",
        "D'PARAGON WAHID HASYIM" | "D'PARAGON PRINGWULUNG" => "Muhamad Kholil",
        "D'PARAGON PAMELA 4"
        | "D'PARAGON PAMELA 1"
        | "D'PARAGON KARANGMALANG"
        | "D'KRATON VILLA" => "Muh. Ikhwan",
        "DJURAGAN KAMAR SLIPI"
        | "D'PARAGON MATRAMAN"
        | "D'PARAGON KEBONJERUK" => "Imam Maulana",
        "D'PARAGON MENTENG"
        | "D'PARAGON GAJAH MADA"
        | "D'PARAGON SENOPATI" => "Syarif Hidayatullah",
        "D'PARAGON BUKIT DIENG"
        | "DJURAGAN KAMAR BANDAHARA"
        | "DJURAGAN KAMAR BALAWAN"
        | "DJURAGAN KAMAR SUHAT" => "Handy Prasetyo",
        "D'PARAGON BUKIT SARI"
        | "DJURAGAN KAMAR AMALFI PAPANDAYAN"
        | "DJURAGAN KAMAR AMALFI LINGGA"
        | "D'PARAGON KIJANG UTARA"
        | "D'PARAGON JALAN JOGJA"
        | "DJURAGAN KAMAR AMALFI RESIDENCE LABUHAN" => "Aris Setiyawan",
        "D'PARAGON SUMBER" | "D'PARAGON MANDURO" | "D'PARAGON KERTEN" => "Donny Eka Pratama",
        "D'PARAGON KALIJUDAN" | "DJURAGAN KAMAR GUNUNG ANYAR" => "Firman Adhi",
        "D'PARAGON VETERAN" | "DJURAGAN KAMAR GATSU" => "Rizki Aditya",
        "D'PARAGON TRIKORA" | "D'PARAGON DWIKORA" => "Tommy Aryadin",
        _ => "Inspektur Lainnya",
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FilterOptions {
    pub properties: Vec<String>,
    pub statuses: Vec<String>,
    pub sources: Vec<String>,
    pub classifications: Vec<String>,
}

fn properties_for_city(city: &str) -> &'static [&'static str] {
    match city {
        "Banjarmasin" => &["D'PARAGON VETERAN", "DJURAGAN KAMAR GATSU"],
        "Jakarta" => &[
            "D'PARAGON KEBONJERUK",
            "DJURAGAN KAMAR SLIPI",
            "D'PARAGON MENTENG",
            "D'PARAGON MATRAMAN",
            "D'PARAGON GAJAH MADA",
            "D'PARAGON SENOPATI",
        ],
        "Malang" => &[
            "D'PARAGON BUKIT DIENG",
            "DJURAGAN KAMAR BANDAHARA",
            "DJURAGAN KAMAR BALAWAN",
            "DJURAGAN KAMAR SUHAT",
        ],
        "Palembang" => &["D'PARAGON TRIKORA", "D'PARAGON DWIKORA"],
        "Semarang" => &[
            "D'PARAGON BUKIT SARI",
            "DJURAGAN KAMAR AMALFI PAPANDAYAN",
            "DJURAGAN KAMAR AMALFI LINGGA",
            "D'PARAGON KIJANG UTARA",
            "D'PARAGON JALAN JOGJA",
            "DJURAGAN KAMAR AMALFI RESIDENCE LABUHAN",
        ],
        "Solo" => &["D'PARAGON SUMBER", "D'PARAGON MANDURO", "D'PARAGON KERTEN"],
        "Surabaya" => &["D'PARAGON KALIJUDAN", "DJURAGAN KAMAR GUNUNG ANYAR"],
        "Yogyakarta" => &[
            "D'PARAGON POGUNG F",
            "D'PARAGON POGUNG B",
            "D'PARAGON MALIOBORO",
            "D'PARAGON UPN",
            "D'PARAGON BEO",
            "D'PARAGON SETURAN 3",
            "D'PARAGON SETURAN 2",
            "D'PARAGON PERUMNAS",
            "D'PARAGON WAHID HASYIM",
            "D'PARAGON PRINGWULUNG",
            "D'PARAGON PAMELA 4",
            "D'PARAGON PAMELA 1",
            "D'PARAGON KARANGMALANG",
            "D'KRATON VILLA",
        ],
        _ => &[],
    }
}

fn properties_for_inspector(insp: &str) -> &'static [&'static str] {
    match insp {
        "Pikki Afrianto" => &[
            "D'PARAGON POGUNG B",
            "D'PARAGON POGUNG F",
            "D'PARAGON MALIOBORO",
            "D'PARAGON PERUMNAS",
        ],
        "Abdyn Munif" => &[
            "D'PARAGON SETURAN 3",
            "D'PARAGON SETURAN 2",
            "D'PARAGON UPN",
            "D'PARAGON BEO",
        ],
        "Muhamad Kholil" => &["D'PARAGON WAHID HASYIM", "D'PARAGON PRINGWULUNG"],
        "Muh. Ikhwan" => &[
            "D'PARAGON PAMELA 4",
            "D'PARAGON PAMELA 1",
            "D'PARAGON KARANGMALANG",
            "D'KRATON VILLA",
        ],
        "Imam Maulana" => &[
            "DJURAGAN KAMAR SLIPI",
            "D'PARAGON MATRAMAN",
            "D'PARAGON KEBONJERUK",
        ],
        "Syarif Hidayatullah" => &[
            "D'PARAGON MENTENG",
            "D'PARAGON GAJAH MADA",
            "D'PARAGON SENOPATI",
        ],
        "Handy Prasetyo" => &[
            "D'PARAGON BUKIT DIENG",
            "DJURAGAN KAMAR BANDAHARA",
            "DJURAGAN KAMAR BALAWAN",
            "DJURAGAN KAMAR SUHAT",
        ],
        "Aris Setiyawan" => &[
            "D'PARAGON BUKIT SARI",
            "DJURAGAN KAMAR AMALFI PAPANDAYAN",
            "DJURAGAN KAMAR AMALFI LINGGA",
            "D'PARAGON KIJANG UTARA",
            "D'PARAGON JALAN JOGJA",
            "DJURAGAN KAMAR AMALFI RESIDENCE LABUHAN",
        ],
        "Donny Eka Pratama" => &["D'PARAGON SUMBER", "D'PARAGON MANDURO", "D'PARAGON KERTEN"],
        "Firman Adhi" => &["D'PARAGON KALIJUDAN", "DJURAGAN KAMAR GUNUNG ANYAR"],
        "Rizki Aditya" => &["D'PARAGON VETERAN", "DJURAGAN KAMAR GATSU"],
        "Tommy Aryadin" => &["D'PARAGON TRIKORA", "D'PARAGON DWIKORA"],
        _ => &[],
    }
}

pub fn init_db(db_path: &Path) -> Result<Connection> {
    let conn = Connection::open(db_path)?;
    conn.busy_timeout(std::time::Duration::from_secs(5))?;
    conn.execute_batch(
        "
        PRAGMA journal_mode = WAL;
        PRAGMA synchronous = NORMAL;
        PRAGMA temp_store = MEMORY;
        PRAGMA cache_size = -32000;

        CREATE TABLE IF NOT EXISTS settings (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS reports (
            id_kerusakan TEXT PRIMARY KEY,
            no_urut TEXT DEFAULT '',
            properti TEXT DEFAULT '',
            posisi TEXT DEFAULT '',
            kode_posisi TEXT DEFAULT '',
            area TEXT DEFAULT '',
            nomor_kamar TEXT DEFAULT '',
            nama_barang TEXT DEFAULT '',
            keadaan_detail TEXT DEFAULT '',
            volume TEXT DEFAULT '',
            satuan TEXT DEFAULT '',
            status_kamar TEXT DEFAULT '',
            tanggal_laporan TEXT DEFAULT '',
            nama_pelapor TEXT DEFAULT '',
            jabatan_pelapor TEXT DEFAULT '',
            verifikasi_inspektur TEXT DEFAULT '',
            validasi_estimator TEXT DEFAULT '',
            klasifikasi_kerusakan TEXT DEFAULT '',
            master_pekerjaan TEXT DEFAULT '',
            tanggal_selesai_perbaikan TEXT DEFAULT '',
            dp TEXT DEFAULT '',
            pelunasan TEXT DEFAULT '',
            lunas TEXT DEFAULT '',
            retensi TEXT DEFAULT '',
            status_laporan TEXT DEFAULT '',
            sumber_kerusakan TEXT DEFAULT ''
        );

        CREATE INDEX IF NOT EXISTS idx_reports_properti ON reports(properti);
        CREATE INDEX IF NOT EXISTS idx_reports_status ON reports(status_laporan);
        CREATE INDEX IF NOT EXISTS idx_reports_sumber ON reports(sumber_kerusakan);
        CREATE INDEX IF NOT EXISTS idx_reports_klasifikasi ON reports(klasifikasi_kerusakan);
        CREATE INDEX IF NOT EXISTS idx_reports_tanggal ON reports(tanggal_laporan);
        ",
    )?;

    // Seed default settings if missing
    conn.execute(
        "INSERT OR IGNORE INTO settings (key, value) VALUES ('api_url', ?1)",
        params![DEFAULT_API_URL],
    )?;
    conn.execute(
        "INSERT OR IGNORE INTO settings (key, value) VALUES ('api_token', ?1)",
        params![DEFAULT_API_TOKEN],
    )?;
    conn.execute(
        "INSERT OR IGNORE INTO settings (key, value) VALUES ('last_synced_at', '')",
        [],
    )?;

    Ok(conn)
}

pub fn get_setting(conn: &Connection, key: &str) -> String {
    conn.query_row(
        "SELECT value FROM settings WHERE key = ?1",
        params![key],
        |row| row.get::<_, String>(0),
    )
    .unwrap_or_default()
}

pub fn set_setting(conn: &Connection, key: &str, value: &str) -> Result<()> {
    conn.execute(
        "INSERT INTO settings (key, value) VALUES (?1, ?2)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        params![key, value],
    )?;
    Ok(())
}

pub fn load_settings(conn: &Connection) -> AppSettings {
    let total_cached: i64 = conn
        .query_row("SELECT COUNT(*) FROM reports", [], |r| r.get(0))
        .unwrap_or(0);
    AppSettings {
        api_url: get_setting(conn, "api_url"),
        api_token: get_setting(conn, "api_token"),
        last_synced_at: get_setting(conn, "last_synced_at"),
        total_cached,
    }
}

pub fn replace_all_reports(conn: &mut Connection, rows: &[Vec<String>]) -> Result<usize> {
    conn.execute_batch("PRAGMA temp_store = MEMORY; PRAGMA cache_size = -32000;")?;
    let tx = conn.transaction()?;
    tx.execute("DELETE FROM reports", [])?;
    let mut inserted = 0usize;
    {
        let mut stmt = tx.prepare_cached(
            "INSERT OR REPLACE INTO reports (
                no_urut, id_kerusakan, properti, posisi, kode_posisi, area,
                nomor_kamar, nama_barang, keadaan_detail, volume, satuan,
                status_kamar, tanggal_laporan, nama_pelapor, jabatan_pelapor,
                verifikasi_inspektur, validasi_estimator, klasifikasi_kerusakan,
                master_pekerjaan, tanggal_selesai_perbaikan, dp, pelunasan,
                lunas, retensi, status_laporan, sumber_kerusakan
            ) VALUES (
                ?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,?15,?16,?17,?18,?19,?20,?21,?22,?23,?24,?25,?26
            )",
        )?;

        for row in rows {
            let get = |idx: usize| -> &str { row.get(idx).map(|s| s.trim()).unwrap_or("") };
            let id = get(1);
            if id.is_empty() {
                continue;
            }
            stmt.execute(params![
                get(0),  get(1),  get(2),  get(3),  get(4),  get(5),
                get(6),  get(7),  get(8),  get(9),  get(10), get(11),
                get(12), get(13), get(14), get(15), get(16), get(17),
                get(18), get(19), get(20), get(21), get(22), get(23),
                get(24), get(25)
            ])?;
            inserted += 1;
        }
    }
    tx.commit()?;
    Ok(inserted)
}

pub fn upsert_many_reports(conn: &mut Connection, rows: &[Vec<String>]) -> Result<usize> {
    let tx = conn.transaction()?;
    let mut upserted = 0usize;
    {
        let mut stmt = tx.prepare_cached(
            "INSERT OR REPLACE INTO reports (
                no_urut, id_kerusakan, properti, posisi, kode_posisi, area,
                nomor_kamar, nama_barang, keadaan_detail, volume, satuan,
                status_kamar, tanggal_laporan, nama_pelapor, jabatan_pelapor,
                verifikasi_inspektur, validasi_estimator, klasifikasi_kerusakan,
                master_pekerjaan, tanggal_selesai_perbaikan, dp, pelunasan,
                lunas, retensi, status_laporan, sumber_kerusakan
            ) VALUES (
                ?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,?15,?16,?17,?18,?19,?20,?21,?22,?23,?24,?25,?26
            )",
        )?;

        for row in rows {
            let get = |idx: usize| -> &str { row.get(idx).map(|s| s.trim()).unwrap_or("") };
            let id = get(1);
            if id.is_empty() {
                continue;
            }
            stmt.execute(params![
                get(0),  get(1),  get(2),  get(3),  get(4),  get(5),
                get(6),  get(7),  get(8),  get(9),  get(10), get(11),
                get(12), get(13), get(14), get(15), get(16), get(17),
                get(18), get(19), get(20), get(21), get(22), get(23),
                get(24), get(25)
            ])?;
            upserted += 1;
        }
    }
    tx.commit()?;
    Ok(upserted)
}

pub fn upsert_single_report(conn: &Connection, r: &ReportRecord) -> Result<()> {
    conn.execute(
        "INSERT OR REPLACE INTO reports (
            no_urut, id_kerusakan, properti, posisi, kode_posisi, area,
            nomor_kamar, nama_barang, keadaan_detail, volume, satuan,
            status_kamar, tanggal_laporan, nama_pelapor, jabatan_pelapor,
            verifikasi_inspektur, validasi_estimator, klasifikasi_kerusakan,
            master_pekerjaan, tanggal_selesai_perbaikan, dp, pelunasan,
            lunas, retensi, status_laporan, sumber_kerusakan
        ) VALUES (
            ?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,?15,?16,?17,?18,?19,?20,?21,?22,?23,?24,?25,?26
        )",
        params![
            r.no_urut, r.id_kerusakan, r.properti, r.posisi, r.kode_posisi, r.area,
            r.nomor_kamar, r.nama_barang, r.keadaan_detail, r.volume, r.satuan,
            r.status_kamar, r.tanggal_laporan, r.nama_pelapor, r.jabatan_pelapor,
            r.verifikasi_inspektur, r.validasi_estimator, r.klasifikasi_kerusakan,
            r.master_pekerjaan, r.tanggal_selesai_perbaikan, r.dp, r.pelunasan,
            r.lunas, r.retensi, r.status_laporan, r.sumber_kerusakan
        ],
    )?;
    Ok(())
}

pub fn query_reports(conn: &Connection, f: &ReportFilter) -> Result<QueryResult> {
    let mut where_clauses: Vec<String> = Vec::new();
    let mut bind_values: Vec<String> = Vec::new();

    if let Some(ref s) = f.search {
        let trimmed = s.trim();
        if !trimmed.is_empty() {
            let pat = format!("%{}%", trimmed);
            where_clauses.push(
                "(id_kerusakan LIKE ? OR properti LIKE ? OR nomor_kamar LIKE ? OR nama_barang LIKE ? OR keadaan_detail LIKE ? OR nama_pelapor LIKE ? OR master_pekerjaan LIKE ?)"
                    .to_string(),
            );
            for _ in 0..7 {
                bind_values.push(pat.clone());
            }
        }
    }
    if let Some(ref c) = f.kota {
        if !c.is_empty() && c != "ALL" {
            let props = properties_for_city(c);
            if !props.is_empty() {
                let placeholders = vec!["?"; props.len()].join(",");
                where_clauses.push(format!("UPPER(TRIM(properti)) IN ({})", placeholders));
                for p in props {
                    bind_values.push((*p).to_string());
                }
            }
        }
    }
    if let Some(ref insp) = f.inspektur {
        if !insp.is_empty() && insp != "ALL" {
            let props = properties_for_inspector(insp);
            if !props.is_empty() {
                let placeholders = vec!["?"; props.len()].join(",");
                where_clauses.push(format!("UPPER(TRIM(properti)) IN ({})", placeholders));
                for p in props {
                    bind_values.push((*p).to_string());
                }
            }
        }
    }
    if let Some(ref p) = f.properti {
        if !p.is_empty() && p != "ALL" {
            where_clauses.push("properti = ?".to_string());
            bind_values.push(p.clone());
        }
    }
    if let Some(ref st) = f.status {
        if !st.is_empty() && st != "ALL" {
            if st == "__GROUP_SELESAI__" {
                where_clauses.push("UPPER(status_laporan) LIKE 'SELESAI%'".to_string());
            } else if st == "__GROUP_DIBATALKAN__" {
                where_clauses.push("UPPER(status_laporan) IN ('DIBATALKAN', 'DITOLAK')".to_string());
            } else if st == "__GROUP_PROSES__" {
                where_clauses.push(
                    "UPPER(status_laporan) NOT LIKE 'SELESAI%' AND UPPER(status_laporan) NOT IN ('DIBATALKAN', 'DITOLAK')"
                        .to_string(),
                );
            } else {
                where_clauses.push("UPPER(status_laporan) = UPPER(?)".to_string());
                bind_values.push(st.clone());
            }
        }
    }
    if let Some(ref sb) = f.sumber {
        if !sb.is_empty() && sb != "ALL" {
            where_clauses.push("UPPER(sumber_kerusakan) = UPPER(?)".to_string());
            bind_values.push(sb.clone());
        }
    }
    if let Some(ref kl) = f.klasifikasi {
        if !kl.is_empty() && kl != "ALL" {
            if kl == "(KOSONG)" {
                where_clauses.push("TRIM(klasifikasi_kerusakan) = ''".to_string());
            } else {
                where_clauses.push("UPPER(klasifikasi_kerusakan) = UPPER(?)".to_string());
                bind_values.push(kl.clone());
            }
        }
    }

    let where_sql = if where_clauses.is_empty() {
        String::new()
    } else {
        format!("WHERE {}", where_clauses.join(" AND "))
    };

    let count_sql = format!("SELECT COUNT(*) FROM reports {}", where_sql);
    let mut count_stmt = conn.prepare(&count_sql)?;
    let total: i64 = count_stmt.query_row(
        rusqlite::params_from_iter(bind_values.iter()),
        |r| r.get(0),
    )?;

    let limit = f.limit.unwrap_or(500).min(50000);
    let offset = f.offset.unwrap_or(0).max(0);

    let data_sql = format!(
        "SELECT
            no_urut, id_kerusakan, properti, posisi, kode_posisi, area,
            nomor_kamar, nama_barang, keadaan_detail, volume, satuan,
            status_kamar, tanggal_laporan, nama_pelapor, jabatan_pelapor,
            verifikasi_inspektur, validasi_estimator, klasifikasi_kerusakan,
            master_pekerjaan, tanggal_selesai_perbaikan, dp, pelunasan,
            lunas, retensi, status_laporan, sumber_kerusakan
         FROM reports {}
         ORDER BY CAST(id_kerusakan AS INTEGER) DESC, tanggal_laporan DESC
         LIMIT {} OFFSET {}",
        where_sql, limit, offset
    );

    let mut stmt = conn.prepare(&data_sql)?;
    let rows_iter = stmt.query_map(rusqlite::params_from_iter(bind_values.iter()), |row| {
        Ok(ReportRecord {
            no_urut: row.get(0)?,
            id_kerusakan: row.get(1)?,
            properti: row.get(2)?,
            posisi: row.get(3)?,
            kode_posisi: row.get(4)?,
            area: row.get(5)?,
            nomor_kamar: row.get(6)?,
            nama_barang: row.get(7)?,
            keadaan_detail: row.get(8)?,
            volume: row.get(9)?,
            satuan: row.get(10)?,
            status_kamar: row.get(11)?,
            tanggal_laporan: row.get(12)?,
            nama_pelapor: row.get(13)?,
            jabatan_pelapor: row.get(14)?,
            verifikasi_inspektur: row.get(15)?,
            validasi_estimator: row.get(16)?,
            klasifikasi_kerusakan: row.get(17)?,
            master_pekerjaan: row.get(18)?,
            tanggal_selesai_perbaikan: row.get(19)?,
            dp: row.get(20)?,
            pelunasan: row.get(21)?,
            lunas: row.get(22)?,
            retensi: row.get(23)?,
            status_laporan: row.get(24)?,
            sumber_kerusakan: row.get(25)?,
        })
    })?;

    let mut rows = Vec::new();
    for r in rows_iter {
        rows.push(r?);
    }

    Ok(QueryResult { total, rows })
}

pub fn get_dashboard_stats(conn: &Connection, sumber_filter: Option<String>) -> Result<DashboardStats> {
    let (where_sql, bind): (String, Vec<String>) = match sumber_filter {
        Some(ref s) if !s.is_empty() && s != "ALL" => (
            "WHERE UPPER(sumber_kerusakan) = UPPER(?)".to_string(),
            vec![s.clone()],
        ),
        _ => (String::new(), Vec::new()),
    };

    let q_count = |extra: &str| -> i64 {
        let sql = if where_sql.is_empty() {
            if extra.is_empty() {
                "SELECT COUNT(*) FROM reports".to_string()
            } else {
                format!("SELECT COUNT(*) FROM reports WHERE {}", extra)
            }
        } else if extra.is_empty() {
            format!("SELECT COUNT(*) FROM reports {}", where_sql)
        } else {
            format!("SELECT COUNT(*) FROM reports {} AND ({})", where_sql, extra)
        };
        conn.query_row(&sql, rusqlite::params_from_iter(bind.iter()), |r| r.get(0))
            .unwrap_or(0)
    };

    let total = q_count("");
    let selesai = q_count("UPPER(status_laporan) LIKE 'SELESAI%'");
    let dibatalkan = q_count("UPPER(status_laporan) IN ('DIBATALKAN', 'DITOLAK')");
    let proses = (total - selesai - dibatalkan).max(0);

    let ringan = q_count("UPPER(klasifikasi_kerusakan) = 'RINGAN'");
    let sedang = q_count("UPPER(klasifikasi_kerusakan) = 'SEDANG'");
    let berat = q_count("UPPER(klasifikasi_kerusakan) = 'BERAT'");
    let belum_klasifikasi = (total - ringan - sedang - berat).max(0);

    let sod_count: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM reports WHERE UPPER(sumber_kerusakan) = 'SOD'",
            [],
            |r| r.get(0),
        )
        .unwrap_or(0);
    let sod_selesai: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM reports WHERE UPPER(sumber_kerusakan) = 'SOD' AND UPPER(status_laporan) LIKE 'SELESAI%'",
            [],
            |r| r.get(0),
        )
        .unwrap_or(0);
    let sod_dibatalkan: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM reports WHERE UPPER(sumber_kerusakan) = 'SOD' AND UPPER(status_laporan) IN ('DIBATALKAN', 'DITOLAK')",
            [],
            |r| r.get(0),
        )
        .unwrap_or(0);
    let sod_proses = (sod_count - sod_selesai - sod_dibatalkan).max(0);

    let status_sql = format!(
        "SELECT COALESCE(NULLIF(TRIM(status_laporan), ''), '(Kosong)') as lbl, COUNT(*) as cnt
         FROM reports {}
         GROUP BY lbl
         ORDER BY cnt DESC
         LIMIT 12",
        where_sql
    );
    let mut st_stmt = conn.prepare(&status_sql)?;
    let by_status = st_stmt
        .query_map(rusqlite::params_from_iter(bind.iter()), |r| {
            Ok(LabelCount {
                label: r.get(0)?,
                count: r.get(1)?,
            })
        })?
        .filter_map(Result::ok)
        .collect();

    let prop_sql = format!(
        "SELECT COALESCE(NULLIF(TRIM(properti), ''), '(Tanpa Properti)') as lbl, COUNT(*) as cnt
         FROM reports {}
         GROUP BY lbl
         ORDER BY cnt DESC
         LIMIT 12",
        where_sql
    );
    let mut pr_stmt = conn.prepare(&prop_sql)?;
    let top_properti = pr_stmt
        .query_map(rusqlite::params_from_iter(bind.iter()), |r| {
            Ok(LabelCount {
                label: r.get(0)?,
                count: r.get(1)?,
            })
        })?
        .filter_map(Result::ok)
        .collect();

    // Compute progress per Inspektur (All & SOD) in one fast grouped SQL scan
    let mut insp_all_map: std::collections::HashMap<&'static str, InspectorProgress> =
        std::collections::HashMap::new();
    let mut insp_sod_map: std::collections::HashMap<&'static str, InspectorProgress> =
        std::collections::HashMap::new();

    if let Ok(mut stmt) = conn.prepare(
        "SELECT UPPER(TRIM(properti)), UPPER(TRIM(status_laporan)), UPPER(TRIM(sumber_kerusakan)), COUNT(*)
         FROM reports
         GROUP BY 1, 2, 3",
    ) {
        if let Ok(rows) = stmt.query_map([], |r| {
            Ok((
                r.get::<_, String>(0)?,
                r.get::<_, String>(1)?,
                r.get::<_, String>(2)?,
                r.get::<_, i64>(3)?,
            ))
        }) {
            for row in rows.flatten() {
                let (prop_u, st_u, src_u, cnt) = row;
                let insp = inspector_for_property(&prop_u);
                let is_selesai = st_u.starts_with("SELESAI");
                let is_batal = st_u == "DIBATALKAN" || st_u == "DITOLAK";

                let e_all = insp_all_map.entry(insp).or_insert(InspectorProgress {
                    inspektur: insp.to_string(),
                    total: 0,
                    selesai: 0,
                    proses: 0,
                    dibatalkan: 0,
                });
                e_all.total += cnt;
                if is_selesai {
                    e_all.selesai += cnt;
                } else if is_batal {
                    e_all.dibatalkan += cnt;
                } else {
                    e_all.proses += cnt;
                }

                if src_u == "SOD" {
                    let e_sod = insp_sod_map.entry(insp).or_insert(InspectorProgress {
                        inspektur: insp.to_string(),
                        total: 0,
                        selesai: 0,
                        proses: 0,
                        dibatalkan: 0,
                    });
                    e_sod.total += cnt;
                    if is_selesai {
                        e_sod.selesai += cnt;
                    } else if is_batal {
                        e_sod.dibatalkan += cnt;
                    } else {
                        e_sod.proses += cnt;
                    }
                }
            }
        }
    }

    let sort_insp = |map: std::collections::HashMap<&'static str, InspectorProgress>| {
        let mut v: Vec<InspectorProgress> = map.into_values().collect();
        v.sort_by(|a, b| {
            let pa = if a.total > 0 { a.selesai as f64 / a.total as f64 } else { 0.0 };
            let pb = if b.total > 0 { b.selesai as f64 / b.total as f64 } else { 0.0 };
            pb.partial_cmp(&pa)
                .unwrap_or(std::cmp::Ordering::Equal)
                .then_with(|| b.total.cmp(&a.total))
        });
        v
    };

    let inspector_all = sort_insp(insp_all_map);
    let inspector_sod = sort_insp(insp_sod_map);

    Ok(DashboardStats {
        total,
        selesai,
        proses,
        dibatalkan,
        ringan,
        sedang,
        berat,
        belum_klasifikasi,
        sod_count,
        sod_selesai,
        sod_proses,
        sod_dibatalkan,
        by_status,
        top_properti,
        inspector_all,
        inspector_sod,
    })
}

pub fn get_filter_options(conn: &Connection) -> Result<FilterOptions> {
    let distinct = |col: &str| -> Vec<String> {
        let sql = format!(
            "SELECT DISTINCT TRIM({col}) FROM reports WHERE TRIM({col}) != '' ORDER BY TRIM({col}) ASC",
            col = col
        );
        let Ok(mut stmt) = conn.prepare(&sql) else {
            return Vec::new();
        };
        let Ok(rows) = stmt.query_map([], |r| r.get::<_, String>(0)) else {
            return Vec::new();
        };
        rows.filter_map(Result::ok).collect()
    };

    Ok(FilterOptions {
        properties: distinct("properti"),
        statuses: distinct("status_laporan"),
        sources: distinct("sumber_kerusakan"),
        classifications: vec![
            "RINGAN".to_string(),
            "SEDANG".to_string(),
            "BERAT".to_string(),
            "(KOSONG)".to_string(),
        ],
    })
}
