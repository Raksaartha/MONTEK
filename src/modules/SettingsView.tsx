import React, { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { check } from "@tauri-apps/plugin-updater";
import { relaunch } from "@tauri-apps/plugin-process";
import { Save, RefreshCw, ShieldCheck, DownloadCloud, Clock } from "lucide-react";
import { AppSettings } from "../types";

interface Props {
  settings: AppSettings;
  autoSyncMinutes: number;
  syncOnStartup: boolean;
  onUpdateAutoSync: (minutes: number, onStartup: boolean) => void;
  onSettingsUpdated: (s: AppSettings) => void;
}

export const SettingsView: React.FC<Props> = ({
  settings,
  autoSyncMinutes,
  syncOnStartup,
  onUpdateAutoSync,
  onSettingsUpdated,
}) => {
  const [apiUrl, setApiUrl] = useState(settings.api_url);
  const [apiToken, setApiToken] = useState(settings.api_token);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);

  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateMsg, setUpdateMsg] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveMsg(null);
    try {
      const updated = await invoke<AppSettings>("save_settings", {
        apiUrl,
        apiToken,
      });
      onSettingsUpdated(updated);
      setSaveMsg("Pengaturan koneksi berhasil disimpan.");
    } catch (err) {
      setSaveMsg(`Gagal menyimpan: ${err}`);
    } finally {
      setSaving(false);
    }
  };

  const handleCheckUpdate = async () => {
    setCheckingUpdate(true);
    setUpdateMsg("Memeriksa versi terbaru di GitHub Releases...");
    try {
      const update = await check();
      if (update) {
        setUpdateMsg(`Versi baru ${update.version} tersedia! Mengunduh & memasang...`);
        await update.downloadAndInstall();
        setUpdateMsg("Update selesai dipasang! Memulai ulang MONTEK...");
        await relaunch();
      } else {
        setUpdateMsg("MONTEK sudah menggunakan versi terbaru (v1.0.0).");
      }
    } catch (err) {
      setUpdateMsg(
        `Belum ada rilis di endpoint GitHub atau belum dikonfigurasi (${String(err)}).`
      );
    } finally {
      setCheckingUpdate(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto p-6 max-w-3xl space-y-6">
      <div>
        <h2 className="text-xl font-extrabold tracking-wide text-slate-900">
          PENGATURAN & UPDATE
        </h2>
        <p className="text-sm text-slate-500">
          Konfigurasi koneksi Google Sheets (TARGET DAN PLAN HS), jadwal Auto-Sync data, serta
          pembaruan otomatis aplikasi MONTEK.
        </p>
      </div>

      {/* Auto-Sync Data Card */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
          <Clock className="w-4 h-4 text-navy-700" />
          Auto-Sync Data Google Sheets
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Interval Auto-Sync Latar Belakang
            </label>
            <select
              value={autoSyncMinutes}
              onChange={(e) => onUpdateAutoSync(Number(e.target.value), syncOnStartup)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-navy-600"
            >
              <option value={0}>Nonaktif (Manual saja)</option>
              <option value={2}>Setiap 2 Menit</option>
              <option value={5}>Setiap 5 Menit (Disarankan)</option>
              <option value={15}>Setiap 15 Menit</option>
              <option value={30}>Setiap 30 Menit</option>
            </select>
          </div>

          <label className="flex items-center gap-2.5 cursor-pointer pt-4 sm:pt-5">
            <input
              type="checkbox"
              checked={syncOnStartup}
              onChange={(e) => onUpdateAutoSync(autoSyncMinutes, e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-navy-700 focus:ring-navy-600"
            />
            <span className="text-xs font-medium text-slate-700">
              Otomatis Sync saat MONTEK dibuka
            </span>
          </label>
        </div>
      </div>

      {/* API Connection */}
      <form
        onSubmit={handleSave}
        className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4"
      >
        <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
          <ShieldCheck className="w-4 h-4 text-navy-700" />
          Integrasi Google Apps Script Web App
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            Web App Endpoint URL
          </label>
          <input
            type="url"
            value={apiUrl}
            onChange={(e) => setApiUrl(e.target.value)}
            className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-600"
            required
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            Webhook Shared Secret Token
          </label>
          <input
            type="password"
            value={apiToken}
            onChange={(e) => setApiToken(e.target.value)}
            className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-600"
            required
          />
        </div>

        <div className="flex items-center justify-between pt-2">
          <span className="text-xs text-slate-500">
            Cache lokal: <strong>{settings.total_cached.toLocaleString("id-ID")}</strong> baris |
            Sync terakhir: <strong>{settings.last_synced_at || "Belum pernah"}</strong>
          </span>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-navy-700 hover:bg-navy-800 text-white text-xs font-semibold"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? "Menyimpan..." : "Simpan Koneksi"}
          </button>
        </div>

        {saveMsg && (
          <div className="text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg p-2.5">
            {saveMsg}
          </div>
        )}
      </form>

      {/* Auto-Updater */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
              <DownloadCloud className="w-4 h-4 text-navy-700" />
              Pembaruan Otomatis (Auto-Check & 1-Click Update)
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Versi saat ini: <strong>MONTEK v1.0.0</strong> — otomatis mengecek GitHub Releases
              saat aplikasi dibuka.
            </p>
          </div>
          <button
            onClick={handleCheckUpdate}
            disabled={checkingUpdate}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-navy-700 text-navy-700 hover:bg-navy-700 hover:text-white text-xs font-semibold transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${checkingUpdate ? "animate-spin" : ""}`} />
            {checkingUpdate ? "Memeriksa..." : "Cek Update Sekarang"}
          </button>
        </div>

        {updateMsg && (
          <div className="text-xs text-slate-700 bg-slate-100 border border-slate-200 rounded-lg p-3">
            {updateMsg}
          </div>
        )}
      </div>
    </div>
  );
};
