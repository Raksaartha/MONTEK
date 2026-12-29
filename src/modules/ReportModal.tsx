import React, { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { X, Save, Loader2 } from "lucide-react";
import { ReportRecord } from "../types";
import { USE_DUMMY_MODE, dummyUpsert } from "../mockData";

interface Props {
  initialRecord: ReportRecord;
  isNew: boolean;
  onClose: () => void;
  onSaved: (msg: string) => void;
}

export const ReportModal: React.FC<Props> = ({
  initialRecord,
  isNew,
  onClose,
  onSaved,
}) => {
  const [form, setForm] = useState<ReportRecord>(initialRecord);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const setField = (key: keyof ReportRecord, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.id_kerusakan.trim()) {
      setError("ID Kerusakan wajib diisi.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const msg = USE_DUMMY_MODE
        ? dummyUpsert(form)
        : await invoke<string>("upsert_report", { record: form });
      onSaved(msg);
    } catch (err) {
      setError(String(err));
    } finally {
      setSaving(false);
    }
  };

  const inputCls =
    "w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-600 bg-white";
  const labelCls = "block text-[11px] font-semibold text-slate-600 mb-1";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 bg-navy-700 text-white">
          <div>
            <h3 className="text-base font-bold">
              {isNew ? "Tambah Laporan Kerusakan Baru" : `Edit Laporan ${form.id_kerusakan}`}
            </h3>
            <p className="text-xs text-slate-300">
              Data akan langsung disimpan ke Google Sheets (DATABASE) & cache lokal
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className={labelCls}>ID Kerusakan *</label>
              <input
                type="text"
                value={form.id_kerusakan}
                onChange={(e) => setField("id_kerusakan", e.target.value)}
                disabled={!isNew}
                placeholder="Contoh: 54500"
                className={`${inputCls} ${!isNew ? "bg-slate-100 text-slate-500" : ""}`}
                required
              />
            </div>
            <div>
              <label className={labelCls}>Properti *</label>
              <input
                type="text"
                value={form.properti}
                onChange={(e) => setField("properti", e.target.value)}
                placeholder="D'PARAGON ..."
                className={inputCls}
                required
              />
            </div>
            <div>
              <label className={labelCls}>Sumber Kerusakan</label>
              <select
                value={form.sumber_kerusakan}
                onChange={(e) => setField("sumber_kerusakan", e.target.value)}
                className={inputCls}
              >
                <option value="SOD">SOD</option>
                <option value="Pelaporan Kerusakan Teknis">Pelaporan Kerusakan Teknis</option>
                <option value="INVENTORY_RECEIPT">INVENTORY_RECEIPT</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className={labelCls}>Posisi</label>
              <input
                type="text"
                value={form.posisi}
                onChange={(e) => setField("posisi", e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Area</label>
              <input
                type="text"
                value={form.area}
                onChange={(e) => setField("area", e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Nomor Kamar</label>
              <input
                type="text"
                value={form.nomor_kamar}
                onChange={(e) => setField("nomor_kamar", e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Status Kamar</label>
              <input
                type="text"
                value={form.status_kamar}
                onChange={(e) => setField("status_kamar", e.target.value)}
                className={inputCls}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className={labelCls}>Nama Barang</label>
              <input
                type="text"
                value={form.nama_barang}
                onChange={(e) => setField("nama_barang", e.target.value)}
                className={inputCls}
              />
            </div>
            <div className="md:col-span-2">
              <label className={labelCls}>Keadaan / Detail</label>
              <input
                type="text"
                value={form.keadaan_detail}
                onChange={(e) => setField("keadaan_detail", e.target.value)}
                className={inputCls}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className={labelCls}>Klasifikasi Pekerjaan</label>
              <select
                value={form.klasifikasi_kerusakan}
                onChange={(e) => setField("klasifikasi_kerusakan", e.target.value)}
                className={inputCls}
              >
                <option value="">(Kosong)</option>
                <option value="RINGAN">RINGAN</option>
                <option value="SEDANG">SEDANG</option>
                <option value="BERAT">BERAT</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Status Laporan</label>
              <select
                value={form.status_laporan}
                onChange={(e) => setField("status_laporan", e.target.value)}
                className={inputCls}
              >
                <option value="Pengajuan">Pengajuan</option>
                <option value="Verifikasi Inspektur">Verifikasi Inspektur</option>
                <option value="Estimasi Biaya Inspektur">Estimasi Biaya Inspektur</option>
                <option value="Verifikasi Estimator">Verifikasi Estimator</option>
                <option value="Proses Pengerjaan">Proses Pengerjaan</option>
                <option value="Validasi Audit">Validasi Audit</option>
                <option value="Proses Finance">Proses Finance</option>
                <option value="Selesai">Selesai</option>
                <option value="Dibatalkan">Dibatalkan</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Volume</label>
              <input
                type="text"
                value={form.volume}
                onChange={(e) => setField("volume", e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Satuan</label>
              <input
                type="text"
                value={form.satuan}
                onChange={(e) => setField("satuan", e.target.value)}
                placeholder="ls / m2 / unit"
                className={inputCls}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>Master Pekerjaan</label>
              <input
                type="text"
                value={form.master_pekerjaan}
                onChange={(e) => setField("master_pekerjaan", e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Tanggal Laporan</label>
              <input
                type="text"
                value={form.tanggal_laporan}
                onChange={(e) => setField("tanggal_laporan", e.target.value)}
                placeholder="YYYY-MM-DD HH:MM"
                className={inputCls}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className={labelCls}>Nama Pelapor</label>
              <input
                type="text"
                value={form.nama_pelapor}
                onChange={(e) => setField("nama_pelapor", e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Jabatan Pelapor</label>
              <input
                type="text"
                value={form.jabatan_pelapor}
                onChange={(e) => setField("jabatan_pelapor", e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Tanggal Selesai Perbaikan</label>
              <input
                type="text"
                value={form.tanggal_selesai_perbaikan}
                onChange={(e) => setField("tanggal_selesai_perbaikan", e.target.value)}
                placeholder="YYYY-MM-DD HH:MM"
                className={inputCls}
              />
            </div>
          </div>
        </form>

        <div className="flex items-center justify-end gap-2 px-6 py-3.5 bg-slate-50 border-t border-slate-200">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700"
          >
            Batal
          </button>
          <button
            onClick={handleSubmit}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-navy-700 hover:bg-navy-800 disabled:opacity-60 text-white text-xs font-semibold shadow-sm"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {saving ? "Menyimpan ke Sheets..." : "Simpan ke Google Sheets"}
          </button>
        </div>
      </div>
    </div>
  );
};
