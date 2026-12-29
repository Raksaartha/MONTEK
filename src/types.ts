export interface AppSettings {
  api_url: string;
  api_token: string;
  last_synced_at: string;
  total_cached: number;
}

export interface ReportRecord {
  no_urut: string;
  id_kerusakan: string;
  properti: string;
  posisi: string;
  kode_posisi: string;
  area: string;
  nomor_kamar: string;
  nama_barang: string;
  keadaan_detail: string;
  volume: string;
  satuan: string;
  status_kamar: string;
  tanggal_laporan: string;
  nama_pelapor: string;
  jabatan_pelapor: string;
  verifikasi_inspektur: string;
  validasi_estimator: string;
  klasifikasi_kerusakan: string;
  master_pekerjaan: string;
  tanggal_selesai_perbaikan: string;
  dp: string;
  pelunasan: string;
  lunas: string;
  retensi: string;
  status_laporan: string;
  sumber_kerusakan: string;
}

export interface ReportFilter {
  search?: string;
  properti?: string;
  status?: string;
  sumber?: string;
  klasifikasi?: string;
  limit?: number;
  offset?: number;
}

export interface QueryResult {
  total: number;
  rows: ReportRecord[];
}

export interface LabelCount {
  label: string;
  count: number;
}

export interface InspectorProgress {
  inspektur: string;
  total: number;
  selesai: number;
  proses: number;
  dibatalkan: number;
}

export interface DashboardStats {
  total: number;
  selesai: number;
  proses: number;
  dibatalkan: number;
  ringan: number;
  sedang: number;
  berat: number;
  belum_klasifikasi: number;
  sod_count: number;
  sod_selesai: number;
  sod_proses: number;
  sod_dibatalkan: number;
  by_status: LabelCount[];
  top_properti: LabelCount[];
  inspector_all?: InspectorProgress[];
  inspector_sod?: InspectorProgress[];
}

export interface FilterOptions {
  properties: string[];
  statuses: string[];
  sources: string[];
  classifications: string[];
}

export interface SyncProgress {
  loaded: number;
  total: number;
  message: string;
}

export const EMPTY_REPORT: ReportRecord = {
  no_urut: "",
  id_kerusakan: "",
  properti: "",
  posisi: "Didalam kamar",
  kode_posisi: "Kamar",
  area: "KAMAR",
  nomor_kamar: "",
  nama_barang: "",
  keadaan_detail: "",
  volume: "",
  satuan: "",
  status_kamar: "",
  tanggal_laporan: "",
  nama_pelapor: "",
  jabatan_pelapor: "",
  verifikasi_inspektur: "",
  validasi_estimator: "",
  klasifikasi_kerusakan: "SEDANG",
  master_pekerjaan: "",
  tanggal_selesai_perbaikan: "",
  dp: "",
  pelunasan: "",
  lunas: "",
  retensi: "",
  status_laporan: "Pengajuan",
  sumber_kerusakan: "SOD",
};
