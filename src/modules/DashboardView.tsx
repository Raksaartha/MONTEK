import React, { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  CheckCircle2,
  Clock,
  XCircle,
  Layers,
  Activity,
  Tags,
  AlertTriangle,
  UserCheck,
} from "lucide-react";
import { DashboardStats, InspectorProgress } from "../types";
import { USE_DUMMY_MODE, dummyGetDashboardStats } from "../mockData";

interface Props {
  refreshKey: number;
  onNavigateFiltered: (opts: {
    sumber?: string;
    status?: string;
    properti?: string;
    klasifikasi?: string;
    inspektur?: string;
  }) => void;
}

export const DashboardView: React.FC<Props> = ({ refreshKey, onNavigateFiltered }) => {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (USE_DUMMY_MODE) {
      setStats(dummyGetDashboardStats(null));
      setLoading(false);
      return;
    }
    setLoading(true);
    invoke<DashboardStats>("get_dashboard_stats", {
      sumberFilter: null,
    })
      .then(setStats)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [refreshKey]);

  const pct = (part: number, total: number) =>
    total > 0 ? `${((part / total) * 100).toFixed(1)}%` : "0.0%";

  const pctNum = (part: number, total: number) =>
    total > 0 ? (part / total) * 100 : 0;

  if (loading && !stats) {
    return (
      <div className="flex items-center justify-center h-full text-slate-400">
        Memuat ringkasan dashboard...
      </div>
    );
  }

  const s = stats!;
  const inspectorAll: InspectorProgress[] = s?.inspector_all || [];
  const inspectorSod: InspectorProgress[] = s?.inspector_sod || [];

  const renderInspectorProgressCard = (cfg: {
    title: string;
    subtitle: string;
    items: InspectorProgress[];
    barAccent: string;
    sumberClick?: string;
  }) => (
    <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-col">
      <div className="flex items-start justify-between gap-2 mb-4">
        <div>
          <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-navy-700 shrink-0" />
            {cfg.title}
          </h3>
          <p className="text-[11px] text-slate-500 mt-0.5">{cfg.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={() => onNavigateFiltered({ sumber: cfg.sumberClick })}
          className="text-[11px] font-semibold text-navy-700 hover:text-blue-600 transition shrink-0"
        >
          Lihat Semua →
        </button>
      </div>

      {cfg.items.length === 0 ? (
        <div className="py-8 text-center text-xs text-slate-400">
          Belum ada data progres inspektur.
        </div>
      ) : (
        <div className="space-y-1.5">
          {cfg.items.map((item) => {
            const pNum = pctNum(item.selesai, item.total);
            const barColor =
              pNum >= 75
                ? "bg-emerald-500"
                : pNum >= 40
                ? cfg.barAccent
                : "bg-amber-500";
            return (
              <button
                key={item.inspektur}
                type="button"
                onClick={() =>
                  onNavigateFiltered({
                    sumber: cfg.sumberClick,
                    inspektur: item.inspektur,
                  })
                }
                title={`Klik untuk melihat semua laporan ${cfg.sumberClick === "SOD" ? "SOD " : ""}${item.inspektur}`}
                className="w-full text-left space-y-1 p-1.5 -mx-1.5 rounded-lg hover:bg-slate-50 transition cursor-pointer group"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-800 group-hover:text-blue-700 truncate transition">
                    {item.inspektur}
                  </span>
                  <div className="flex items-center gap-2 shrink-0 tabular-nums">
                    <span className="text-[11px] text-slate-500">
                      <strong className="text-emerald-700">{item.selesai}</strong>/{item.total}{" "}
                      Selesai
                      {item.proses > 0 && (
                        <span className="text-amber-600"> • {item.proses} Proses</span>
                      )}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                        pNum >= 75
                          ? "bg-emerald-100 text-emerald-800"
                          : pNum >= 40
                          ? "bg-blue-100 text-blue-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {pct(item.selesai, item.total)}
                    </span>
                  </div>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                  <div
                    className={`${barColor} h-2 rounded-full transition-all`}
                    style={{ width: `${Math.max(item.selesai > 0 ? 4 : 0, pNum)}%` }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );

  const renderSummarySection = (cfg: {
    title: string;
    subtitle: string;
    totalLabel: string;
    totalDesc: string;
    icon: React.ReactNode;
    accentBorder: string;
    total: number;
    selesai: number;
    proses: number;
    dibatalkan: number;
    sumberClick?: string;
  }) => (
    <div
      className={`bg-white rounded-xl border border-slate-200 border-l-4 ${cfg.accentBorder} p-5 shadow-sm space-y-4`}
    >
      {/* Card Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          {cfg.icon}
          <div>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
              {cfg.title}
            </h3>
            <p className="text-[11px] text-slate-500">{cfg.subtitle}</p>
          </div>
        </div>
        <button
          onClick={() => onNavigateFiltered({ sumber: cfg.sumberClick })}
          className="text-[11px] font-semibold text-navy-700 hover:text-blue-600 transition"
        >
          Lihat Detail →
        </button>
      </div>

      {/* Status Proportion Bar */}
      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden flex">
        {cfg.selesai > 0 && (
          <div
            className="bg-emerald-500 h-full transition-all"
            style={{ width: `${pctNum(cfg.selesai, cfg.total)}%` }}
            title={`Selesai: ${cfg.selesai} (${pct(cfg.selesai, cfg.total)})`}
          />
        )}
        {cfg.proses > 0 && (
          <div
            className="bg-amber-400 h-full transition-all"
            style={{ width: `${pctNum(cfg.proses, cfg.total)}%` }}
            title={`Dalam Proses / Open: ${cfg.proses} (${pct(cfg.proses, cfg.total)})`}
          />
        )}
        {cfg.dibatalkan > 0 && (
          <div
            className="bg-rose-500 h-full transition-all"
            style={{ width: `${pctNum(cfg.dibatalkan, cfg.total)}%` }}
            title={`Dibatalkan / Ditolak: ${cfg.dibatalkan} (${pct(cfg.dibatalkan, cfg.total)})`}
          />
        )}
      </div>

      {/* 4 Inner KPI Cards (Clickable -> Semua Pekerjaan) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <button
          type="button"
          onClick={() => onNavigateFiltered({ sumber: cfg.sumberClick })}
          className="text-left bg-slate-50/80 rounded-lg border border-slate-200 p-4 hover:shadow-md hover:-translate-y-0.5 hover:border-navy-600 transition cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              {cfg.totalLabel}
            </span>
            <Layers className="w-4 h-4 text-navy-700" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900">
            {cfg.total.toLocaleString("id-ID")}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">{cfg.totalDesc}</div>
        </button>

        <button
          type="button"
          onClick={() =>
            onNavigateFiltered({ sumber: cfg.sumberClick, status: "__GROUP_SELESAI__" })
          }
          className="text-left bg-emerald-50/70 rounded-lg border border-emerald-200 p-4 hover:shadow-md hover:-translate-y-0.5 hover:border-emerald-400 transition cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
              SELESAI
            </span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-emerald-800">
            {cfg.selesai.toLocaleString("id-ID")}
          </div>
          <div className="mt-0.5 text-[11px] font-medium text-emerald-700">
            {pct(cfg.selesai, cfg.total)} dari total
          </div>
        </button>

        <button
          type="button"
          onClick={() =>
            onNavigateFiltered({ sumber: cfg.sumberClick, status: "__GROUP_PROSES__" })
          }
          className="text-left bg-amber-50/70 rounded-lg border border-amber-200 p-4 hover:shadow-md hover:-translate-y-0.5 hover:border-amber-400 transition cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
              DALAM PROSES / OPEN
            </span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-amber-800">
            {cfg.proses.toLocaleString("id-ID")}
          </div>
          <div className="mt-0.5 text-[11px] font-medium text-amber-700">
            {pct(cfg.proses, cfg.total)} belum selesai
          </div>
        </button>

        <button
          type="button"
          onClick={() =>
            onNavigateFiltered({ sumber: cfg.sumberClick, status: "__GROUP_DIBATALKAN__" })
          }
          className="text-left bg-rose-50/70 rounded-lg border border-rose-200 p-4 hover:shadow-md hover:-translate-y-0.5 hover:border-rose-400 transition cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-rose-700">
              DIBATALKAN / DITOLAK
            </span>
            <XCircle className="w-4 h-4 text-rose-600" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-rose-800">
            {cfg.dibatalkan.toLocaleString("id-ID")}
          </div>
          <div className="mt-0.5 text-[11px] font-medium text-rose-700">
            {pct(cfg.dibatalkan, cfg.total)} dari total
          </div>
        </button>
      </div>
    </div>
  );

  return (
    <div className="h-full overflow-y-auto p-6 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-extrabold tracking-wide text-slate-900">
          DASHBOARD
        </h2>
      </div>

      {s.total === 0 ? (
        <div className="bg-white border border-dashed border-slate-300 rounded-xl p-12 text-center">
          <Activity className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-slate-700">
            Belum ada data di cache lokal
          </h3>
          <p className="text-sm text-slate-500 mt-1">
            Klik tombol <strong>Sync Google Sheets</strong> di pojok kanan atas untuk menarik data.
          </p>
        </div>
      ) : (
        <>
          {/* Kartu 1 (Atas): LAPORAN SELURUH KERUSAKAN ID */}
          {renderSummarySection({
            title: "LAPORAN SELURUH KERUSAKAN ID",
            subtitle: "Rekapitulasi seluruh sumber laporan kerusakan (Teknis, SOD, dan lainnya)",
            totalLabel: "TOTAL ID KERUSAKAN",
            totalDesc: "Seluruh laporan tercatat",
            icon: <Layers className="w-5 h-5 text-navy-700" />,
            accentBorder: "border-l-navy-700",
            total: s.total,
            selesai: s.selesai,
            proses: s.proses,
            dibatalkan: s.dibatalkan,
            sumberClick: undefined,
          })}

          {/* Kartu 2 (Bawah): LAPORAN SOD */}
          {renderSummarySection({
            title: "LAPORAN SOD",
            subtitle: `Khusus laporan bersumber SOD (${pct(s.sod_count, s.total)} dari seluruh ID kerusakan)`,
            totalLabel: "TOTAL LAPORAN SOD",
            totalDesc: `${pct(s.sod_count, s.total)} dari total ID`,
            icon: <AlertTriangle className="w-5 h-5 text-sky-600" />,
            accentBorder: "border-l-sky-500",
            total: s.sod_count,
            selesai: s.sod_selesai,
            proses: s.sod_proses,
            dibatalkan: s.sod_dibatalkan,
            sumberClick: "SOD",
          })}

          {/* Kartu 3: KLASIFIKASI PEKERJAAN */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Tags className="w-4 h-4 text-navy-700" />
                <span className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                  KLASIFIKASI PEKERJAAN
                </span>
              </div>
              <span className="text-xs font-medium text-slate-500">
                Total: <strong className="text-slate-800">{s.total.toLocaleString("id-ID")}</strong>
              </span>
            </div>

            {/* Stacked Proportion Bar */}
            <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden flex">
              {s.ringan > 0 && (
                <div
                  className="bg-blue-500 h-full transition-all"
                  style={{ width: `${pctNum(s.ringan, s.total)}%` }}
                  title={`Ringan: ${s.ringan} (${pct(s.ringan, s.total)})`}
                />
              )}
              {s.sedang > 0 && (
                <div
                  className="bg-orange-500 h-full transition-all"
                  style={{ width: `${pctNum(s.sedang, s.total)}%` }}
                  title={`Sedang: ${s.sedang} (${pct(s.sedang, s.total)})`}
                />
              )}
              {s.berat > 0 && (
                <div
                  className="bg-red-500 h-full transition-all"
                  style={{ width: `${pctNum(s.berat, s.total)}%` }}
                  title={`Berat: ${s.berat} (${pct(s.berat, s.total)})`}
                />
              )}
              {s.belum_klasifikasi > 0 && (
                <div
                  className="bg-slate-400 h-full transition-all"
                  style={{ width: `${pctNum(s.belum_klasifikasi, s.total)}%` }}
                  title={`Belum Diklasifikasikan: ${s.belum_klasifikasi} (${pct(s.belum_klasifikasi, s.total)})`}
                />
              )}
            </div>

            {/* 4 Inner Tiles (Clickable -> Semua Pekerjaan) */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              <button
                type="button"
                onClick={() => onNavigateFiltered({ klasifikasi: "RINGAN" })}
                className="text-left rounded-lg bg-blue-50/80 border border-blue-200/80 p-4 hover:shadow-md hover:-translate-y-0.5 hover:border-blue-400 transition cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
                  <span className="text-xs font-bold uppercase text-blue-700">Ringan</span>
                </div>
                <div className="mt-2 flex items-baseline justify-between">
                  <span className="text-2xl font-bold text-blue-900">
                    {s.ringan.toLocaleString("id-ID")}
                  </span>
                  <span className="text-xs font-semibold text-blue-600">
                    {pct(s.ringan, s.total)}
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigateFiltered({ klasifikasi: "SEDANG" })}
                className="text-left rounded-lg bg-orange-50/80 border border-orange-200/80 p-4 hover:shadow-md hover:-translate-y-0.5 hover:border-orange-400 transition cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-orange-500" />
                  <span className="text-xs font-bold uppercase text-orange-700">Sedang</span>
                </div>
                <div className="mt-2 flex items-baseline justify-between">
                  <span className="text-2xl font-bold text-orange-900">
                    {s.sedang.toLocaleString("id-ID")}
                  </span>
                  <span className="text-xs font-semibold text-orange-600">
                    {pct(s.sedang, s.total)}
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigateFiltered({ klasifikasi: "BERAT" })}
                className="text-left rounded-lg bg-red-50/80 border border-red-200/80 p-4 hover:shadow-md hover:-translate-y-0.5 hover:border-red-400 transition cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
                  <span className="text-xs font-bold uppercase text-red-700">Berat</span>
                </div>
                <div className="mt-2 flex items-baseline justify-between">
                  <span className="text-2xl font-bold text-red-900">
                    {s.berat.toLocaleString("id-ID")}
                  </span>
                  <span className="text-xs font-semibold text-red-600">
                    {pct(s.berat, s.total)}
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigateFiltered({ klasifikasi: "(KOSONG)" })}
                className="text-left rounded-lg bg-slate-100/90 border border-slate-200 p-4 hover:shadow-md hover:-translate-y-0.5 hover:border-slate-400 transition cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-400" />
                  <span className="text-xs font-bold uppercase text-slate-600">
                    Belum Diklasifikasikan
                  </span>
                </div>
                <div className="mt-2 flex items-baseline justify-between">
                  <span className="text-2xl font-bold text-slate-800">
                    {s.belum_klasifikasi.toLocaleString("id-ID")}
                  </span>
                  <span className="text-xs font-semibold text-slate-500">
                    {pct(s.belum_klasifikasi, s.total)}
                  </span>
                </div>
              </button>
            </div>
          </div>

          {/* Progres per Nama Inspektur: Semua Laporan ID vs Laporan SOD */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {renderInspectorProgressCard({
              title: "Progres Semua Laporan ID Kerusakan",
              subtitle: "Persentase penyelesaian seluruh laporan berdasarkan nama inspektur",
              items: inspectorAll,
              barAccent: "bg-navy-600",
              sumberClick: undefined,
            })}

            {renderInspectorProgressCard({
              title: "Progres Pengerjaan Laporan SOD",
              subtitle: "Persentase penyelesaian khusus laporan SOD berdasarkan nama inspektur",
              items: inspectorSod,
              barAccent: "bg-sky-600",
              sumberClick: "SOD",
            })}
          </div>
        </>
      )}
    </div>
  );
};
