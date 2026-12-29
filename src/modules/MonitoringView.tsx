import React, { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { save } from "@tauri-apps/plugin-dialog";
import { writeFile } from "@tauri-apps/plugin-fs";
import { useVirtualizer } from "@tanstack/react-virtual";
import { buildStyledExcelBuffer } from "../utils/exportExcel";
import {
  Search,
  Download,
  RotateCcw,
  ChevronDown,
  Check,
  FileSpreadsheet,
  Printer,
  Loader2,
} from "lucide-react";
import { FilterOptions, QueryResult, ReportRecord } from "../types";
import { USE_DUMMY_MODE, dummyGetFilterOptions, dummyQueryReports, dummyUpsert } from "../mockData";
import { getAllInspectors, getCityForProperty, getInspectorForProperty } from "../cityMapping";

interface Props {
  mode: "ALL" | "SOD";
  refreshKey: number;
  initialFilter?: {
    properti?: string;
    status?: string;
    sumber?: string;
    klasifikasi?: string;
    inspektur?: string;
    nonce?: number;
  };
  onDataChanged: (msg: string) => void;
}

interface DropdownOption {
  value: string;
  label: string;
  dotColor?: string;
  group?: string;
}

const FilterDropdown: React.FC<{
  value: string;
  placeholder: string;
  options: DropdownOption[];
  onChange: (val: string) => void;
  className?: string;
}> = ({ value, placeholder, options, onChange, className = "" }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  const selected = options.find((o) => o.value === value);
  const isActive = value !== "ALL";

  // Group options preserving order
  const groups: { title?: string; items: DropdownOption[] }[] = [];
  options.forEach((opt) => {
    const last = groups[groups.length - 1];
    if (!last || last.title !== opt.group) {
      groups.push({ title: opt.group, items: [opt] });
    } else {
      last.items.push(opt);
    }
  });

  return (
    <div ref={ref} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`w-full flex items-center justify-between gap-2 px-3 py-1.5 text-xs rounded-lg border transition ${
          open
            ? "border-navy-600 ring-2 ring-navy-600/20 bg-white text-slate-900"
            : isActive
            ? "border-navy-600/60 bg-navy-50/50 text-navy-900 font-semibold"
            : "border-slate-300 bg-white hover:border-slate-400 text-slate-700"
        }`}
      >
        <span className="flex items-center gap-1.5 truncate">
          {selected?.dotColor && (
            <span className={`w-2 h-2 rounded-full shrink-0 ${selected.dotColor}`} />
          )}
          <span className="truncate">{selected ? selected.label : placeholder}</span>
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div className="absolute left-0 right-0 mt-1.5 z-40 bg-white border border-slate-200 rounded-xl shadow-lg py-1.5 max-h-72 overflow-y-auto min-w-[200px]">
          {groups.map((grp, gIdx) => (
            <div key={gIdx}>
              {gIdx > 0 && <div className="my-1 border-t border-slate-100" />}
              {grp.title && (
                <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {grp.title}
                </div>
              )}
              {grp.items.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-1.5 text-xs text-left transition ${
                      isSelected
                        ? "bg-navy-50 text-navy-800 font-semibold"
                        : "text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      {opt.dotColor && (
                        <span className={`w-2 h-2 rounded-full shrink-0 ${opt.dotColor}`} />
                      )}
                      <span className="truncate">{opt.label}</span>
                    </span>
                    {isSelected && <Check className="w-3.5 h-3.5 text-navy-700 shrink-0" />}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

function calcAgingDays(tgl: string): number | null {
  if (!tgl) return null;
  const parsed = new Date(tgl.replace(" ", "T"));
  if (isNaN(parsed.getTime())) return null;
  const diff = Math.floor((Date.now() - parsed.getTime()) / (1000 * 60 * 60 * 24));
  return diff >= 0 ? diff : 0;
}

function statusBadgeClass(st: string): string {
  const u = (st || "").toUpperCase();
  if (u.startsWith("SELESAI")) return "bg-emerald-100 text-emerald-800 border-emerald-200";
  if (u === "DIBATALKAN" || u === "DITOLAK") return "bg-rose-100 text-rose-800 border-rose-200";
  if (u.includes("PENGERJAAN") || u.includes("ESTIMATOR") || u.includes("INSPEKTUR"))
    return "bg-amber-100 text-amber-800 border-amber-200";
  return "bg-slate-100 text-slate-700 border-slate-200";
}

function klasBadgeClass(k: string): string {
  const u = (k || "").toUpperCase();
  if (u === "RINGAN") return "bg-blue-100 text-blue-800 border-blue-200";
  if (u === "SEDANG") return "bg-orange-100 text-orange-800 border-orange-200";
  if (u === "BERAT") return "bg-red-100 text-red-800 border-red-200";
  return "bg-slate-100 text-slate-400 border-slate-200";
}

function csvEscapeSemi(v: string | number): string {
  const s = String(v ?? "");
  if (/[;"\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export const MonitoringView: React.FC<Props> = ({
  mode,
  refreshKey,
  initialFilter,
  onDataChanged,
}) => {
  const [search, setSearch] = useState("");
  const [kota, setKota] = useState("ALL");
  const [properti, setProperti] = useState(initialFilter?.properti || "ALL");
  const [status, setStatus] = useState(initialFilter?.status || "ALL");
  const [sumber, setSumber] = useState(mode === "SOD" ? "SOD" : initialFilter?.sumber || "ALL");
  const [klasifikasi, setKlasifikasi] = useState(initialFilter?.klasifikasi || "ALL");
  const [inspektur, setInspektur] = useState(initialFilter?.inspektur || "ALL");

  const [options, setOptions] = useState<FilterOptions>({
    properties: [],
    statuses: [],
    sources: [],
    classifications: ["RINGAN", "SEDANG", "BERAT", "(KOSONG)"],
  });
  const [result, setResult] = useState<QueryResult>({ total: 0, rows: [] });
  const [rowLimit, setRowLimit] = useState<number>(2000);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [downloadMenuOpen, setDownloadMenuOpen] = useState(false);
  const downloadMenuRef = useRef<HTMLDivElement>(null);

  // Inline Klasifikasi quick-edit popover
  const [klasPicker, setKlasPicker] = useState<{
    record: ReportRecord;
    top: number;
    left: number;
  } | null>(null);
  const [savingKlasId, setSavingKlasId] = useState<string | null>(null);
  const klasPickerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (downloadMenuRef.current && !downloadMenuRef.current.contains(e.target as Node)) {
        setDownloadMenuOpen(false);
      }
      if (klasPickerRef.current && !klasPickerRef.current.contains(e.target as Node)) {
        setKlasPicker(null);
      }
    };
    const onScrollOrResize = () => setKlasPicker(null);
    document.addEventListener("mousedown", onClickOutside);
    window.addEventListener("resize", onScrollOrResize);
    return () => {
      document.removeEventListener("mousedown", onClickOutside);
      window.removeEventListener("resize", onScrollOrResize);
    };
  }, []);

  const handleSelectKlasifikasi = async (record: ReportRecord, newKlas: "RINGAN" | "SEDANG" | "BERAT") => {
    setKlasPicker(null);
    if ((record.klasifikasi_kerusakan || "").toUpperCase() === newKlas) return;

    const updatedRecord: ReportRecord = { ...record, klasifikasi_kerusakan: newKlas };
    setSavingKlasId(record.id_kerusakan);
    try {
      const msg = USE_DUMMY_MODE
        ? dummyUpsert(updatedRecord)
        : await invoke<string>("upsert_report", { record: updatedRecord });
      setResult((prev) => ({
        ...prev,
        rows: prev.rows.map((row) =>
          row.id_kerusakan === record.id_kerusakan ? updatedRecord : row
        ),
      }));
      onDataChanged(msg);
    } catch (err) {
      alert(`Gagal memperbarui klasifikasi: ${err}`);
    } finally {
      setSavingKlasId(null);
    }
  };

  useEffect(() => {
    setSumber(mode === "SOD" ? "SOD" : "ALL");
  }, [mode]);

  useEffect(() => {
    if (!initialFilter?.nonce) return;
    setSearch("");
    setKota(initialFilter.properti ? getCityForProperty(initialFilter.properti) : "ALL");
    setProperti(initialFilter.properti || "ALL");
    setStatus(initialFilter.status || "ALL");
    setKlasifikasi(initialFilter.klasifikasi || "ALL");
    setInspektur(initialFilter.inspektur || "ALL");
    if (mode === "ALL") {
      setSumber(initialFilter.sumber || "ALL");
    }
  }, [initialFilter, mode]);

  useEffect(() => {
    if (USE_DUMMY_MODE) {
      setOptions(dummyGetFilterOptions());
      return;
    }
    invoke<FilterOptions>("get_filter_options").then(setOptions).catch(console.error);
  }, [refreshKey]);

  useEffect(() => {
    if (USE_DUMMY_MODE) {
      setResult(
        dummyQueryReports({
          search: search || undefined,
          properti: properti === "ALL" ? undefined : properti,
          status: status === "ALL" ? undefined : status,
          sumber: mode === "SOD" ? "SOD" : sumber === "ALL" ? undefined : sumber,
          klasifikasi: klasifikasi === "ALL" ? undefined : klasifikasi,
        })
      );
      setLoading(false);
      return;
    }
    const timer = setTimeout(() => {
      setLoading(true);
      invoke<QueryResult>("query_reports", {
        filter: {
          search: search || null,
          kota: kota === "ALL" ? null : kota,
          inspektur: inspektur === "ALL" ? null : inspektur,
          properti: properti === "ALL" ? null : properti,
          status: status === "ALL" ? null : status,
          sumber: mode === "SOD" ? "SOD" : sumber === "ALL" ? null : sumber,
          klasifikasi: klasifikasi === "ALL" ? null : klasifikasi,
          limit: rowLimit,
          offset: 0,
        },
      })
        .then(setResult)
        .catch(console.error)
        .finally(() => setLoading(false));
    }, 150);
    return () => clearTimeout(timer);
  }, [search, kota, inspektur, properti, status, sumber, klasifikasi, mode, refreshKey, rowLimit]);

  // Apply client-side Kota & Inspektur filters only in dummy mode (live mode filters natively in SQLite!)
  const displayedRows = USE_DUMMY_MODE
    ? result.rows.filter((r) => {
        if (kota !== "ALL" && getCityForProperty(r.properti) !== kota) return false;
        if (inspektur !== "ALL" && getInspectorForProperty(r.properti) !== inspektur) return false;
        return true;
      })
    : result.rows;

  const parentRef = useRef<HTMLDivElement>(null);
  const rowVirtualizer = useVirtualizer({
    count: displayedRows.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 52,
    overscan: 15,
  });

  const handleKotaChange = (newKota: string) => {
    setKota(newKota);
    if (newKota !== "ALL" && properti !== "ALL" && getCityForProperty(properti) !== newKota) {
      setProperti("ALL");
    }
  };

  const handleInspekturChange = (newInspektur: string) => {
    setInspektur(newInspektur);
    if (
      newInspektur !== "ALL" &&
      properti !== "ALL" &&
      getInspectorForProperty(properti) !== newInspektur
    ) {
      setProperti("ALL");
    }
  };

  const handleReset = () => {
    setSearch("");
    setKota("ALL");
    setProperti("ALL");
    setStatus("ALL");
    if (mode === "ALL") setSumber("ALL");
    setKlasifikasi("ALL");
    setInspektur("ALL");
  };

  const buildExportMatrix = () => {
    const headers = [
      "No",
      "ID Kerusakan",
      "Kota",
      "Properti",
      "Nomor Kamar",
      "Area",
      "Nama Barang",
      "Keadaan / Detail",
      "Volume",
      "Satuan",
      "Tanggal Laporan",
      "Nama Pelapor",
      "Klasifikasi Pekerjaan",
      "Master Pekerjaan",
      "Tanggal Selesai",
      "Status Laporan",
      "Sumber Kerusakan",
    ];
    const rows = displayedRows.map((r, idx) => [
      idx + 1,
      r.id_kerusakan,
      getCityForProperty(r.properti),
      r.properti,
      r.nomor_kamar,
      r.area,
      r.nama_barang,
      r.keadaan_detail,
      r.volume,
      r.satuan,
      r.tanggal_laporan,
      r.nama_pelapor,
      r.klasifikasi_kerusakan,
      r.master_pekerjaan,
      r.tanggal_selesai_perbaikan,
      r.status_laporan,
      r.sumber_kerusakan,
    ]);
    return { headers, rows };
  };

  const getSortedForExport = () => {
    return [...displayedRows].sort((a, b) => {
      const ca = getCityForProperty(a.properti);
      const cb = getCityForProperty(b.properti);
      if (ca !== cb) {
        if (ca === "Lainnya") return 1;
        if (cb === "Lainnya") return -1;
        return ca.localeCompare(cb, "id");
      }
      const pa = (a.properti || "").localeCompare(b.properti || "", "id");
      if (pa !== 0) return pa;
      return Number(b.id_kerusakan || 0) - Number(a.id_kerusakan || 0);
    });
  };

  const handleExportExcel = async () => {
    setDownloadMenuOpen(false);
    if (displayedRows.length === 0) return;
    try {
      setExporting(true);
      const filePath = await save({
        defaultPath: `MONTEK_${mode}_${new Date().toISOString().slice(0, 10)}.xlsx`,
        filters: [{ name: "Excel Workbook", extensions: ["xlsx"] }],
      });
      if (!filePath) return;

      const filterParts: string[] = [];
      if (kota !== "ALL") filterParts.push(`Kota: ${kota}`);
      if (properti !== "ALL") filterParts.push(`Properti: ${properti}`);
      if (status !== "ALL") filterParts.push(`Status: ${status.replace("__GROUP_", "").replace("__", "")}`);
      if (klasifikasi !== "ALL") filterParts.push(`Klasifikasi: ${klasifikasi}`);
      const filterSummary =
        filterParts.length > 0
          ? `Filter: ${filterParts.join(" • ")}`
          : `Total: ${displayedRows.length.toLocaleString("id-ID")} laporan`;

      const sortedRows = getSortedForExport();
      const bytes = await buildStyledExcelBuffer(sortedRows, mode, filterSummary);
      await writeFile(filePath, bytes);
      alert(
        `Berhasil mengunduh ${displayedRows.length.toLocaleString(
          "id-ID"
        )} baris ke Excel rapi:\n${filePath}`
      );
    } catch (err) {
      alert(`Gagal mengunduh Excel: ${err}`);
    } finally {
      setExporting(false);
    }
  };

  const buildDynamicTitle = () => {
    const base = mode === "SOD" ? "LAPORAN SOD" : "SEMUA PEKERJAAN";
    const parts: string[] = [base];
    if (kota !== "ALL") parts.push(kota.toUpperCase());
    if (properti !== "ALL") parts.push(properti.toUpperCase());
    if (status !== "ALL") {
      const stLabel =
        status === "__GROUP_SELESAI__"
          ? "SELESAI"
          : status === "__GROUP_PROSES__"
          ? "DALAM PROSES / OPEN"
          : status === "__GROUP_DIBATALKAN__"
          ? "DIBATALKAN / DITOLAK"
          : status.toUpperCase();
      parts.push(stLabel);
    }
    if (klasifikasi !== "ALL") {
      parts.push(klasifikasi === "(KOSONG)" ? "BELUM DIKLASIFIKASI" : klasifikasi.toUpperCase());
    }
    if (mode === "ALL" && sumber !== "ALL") parts.push(sumber.toUpperCase());
    return parts.join(" — ");
  };

  const handleExportPdf = () => {
    setDownloadMenuOpen(false);
    if (displayedRows.length === 0) return;

    const dynamicTitle = buildDynamicTitle();
    const total = displayedRows.length;
    const selesai = displayedRows.filter((r) =>
      r.status_laporan.toUpperCase().startsWith("SELESAI")
    ).length;
    const dibatalkan = displayedRows.filter((r) =>
      ["DIBATALKAN", "DITOLAK"].includes(r.status_laporan.toUpperCase())
    ).length;
    const proses = Math.max(0, total - selesai - dibatalkan);
    const ringan = displayedRows.filter((r) => r.klasifikasi_kerusakan.toUpperCase() === "RINGAN").length;
    const sedang = displayedRows.filter((r) => r.klasifikasi_kerusakan.toUpperCase() === "SEDANG").length;
    const berat = displayedRows.filter((r) => r.klasifikasi_kerusakan.toUpperCase() === "BERAT").length;

    const klasBadgeHtml = (k: string) => {
      const u = (k || "").toUpperCase();
      if (u === "RINGAN") return `<span class="badge b-blue">RINGAN</span>`;
      if (u === "SEDANG") return `<span class="badge b-orange">SEDANG</span>`;
      if (u === "BERAT") return `<span class="badge b-red">BERAT</span>`;
      return `<span class="badge b-gray">-</span>`;
    };

    const statusBadgeHtml = (st: string) => {
      const u = (st || "").toUpperCase();
      if (u.startsWith("SELESAI")) return `<span class="badge b-green">${st}</span>`;
      if (u === "DIBATALKAN" || u === "DITOLAK") return `<span class="badge b-red">${st}</span>`;
      if (u) return `<span class="badge b-amber">${st}</span>`;
      return `<span class="badge b-gray">-</span>`;
    };

    const sortedRows = getSortedForExport().slice(0, 1000);
    const cityCounts = new Map<string, number>();
    sortedRows.forEach((r) => {
      const c = getCityForProperty(r.properti);
      cityCounts.set(c, (cityCounts.get(c) || 0) + 1);
    });
    const showCityDividers = cityCounts.size > 1;

    let lastCity = "";
    const rowsHtml = sortedRows
      .map((r, i) => {
        const city = getCityForProperty(r.properti);
        let dividerHtml = "";
        if (showCityDividers && city !== lastCity) {
          lastCity = city;
          dividerHtml = `<tr class="city-group"><td colspan="8">KOTA: ${city.toUpperCase()} (${(
            cityCounts.get(city) || 0
          ).toLocaleString("id-ID")} laporan)</td></tr>`;
        }
        return `${dividerHtml}
        <tr>
          <td class="c muted">${i + 1}</td>
          <td class="c id-col">${r.id_kerusakan}</td>
          <td class="c">${city}</td>
          <td><div class="prop">${r.properti || "-"}</div><div class="sub-txt">${
          r.nomor_kamar ? `Kamar ${r.nomor_kamar}` : r.area || "-"
        }</div></td>
          <td><div class="item">${r.nama_barang || "-"}</div><div class="sub-txt">${
          r.keadaan_detail || r.master_pekerjaan || "-"
        }</div></td>
          <td><div>${r.tanggal_laporan ? r.tanggal_laporan.slice(0, 10) : "-"}</div><div class="sub-txt">${
          r.nama_pelapor || "-"
        }</div></td>
          <td class="c">${klasBadgeHtml(r.klasifikasi_kerusakan)}</td>
          <td class="c">${statusBadgeHtml(r.status_laporan)}<div class="sub-txt" style="margin-top:2px">${
          r.sumber_kerusakan || "-"
        }</div></td>
        </tr>`;
      })
      .join("");

    // IMPORTANT: Do NOT set `size: landscape` in @page so the user's Portrait / Landscape toggle works!
    // Setting @top-* and @bottom-* margin boxes cleanly removes browser default date/title header & adds page numbers!
    const html = `<!doctype html><html><head><meta charset="utf-8"/><title></title>
      <style>
        * {
          box-sizing: border-box;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        @page {
          margin: 12mm 11mm 14mm 11mm;
          @top-left { content: ""; }
          @top-center { content: ""; }
          @top-right { content: ""; }
          @bottom-left {
            content: "MONTEK • ${dynamicTitle.replace(/"/g, "'")}";
            font-family: "Segoe UI", Arial, sans-serif;
            font-size: 8px;
            color: #94a3b8;
          }
          @bottom-center { content: ""; }
          @bottom-right {
            content: "Halaman " counter(page) " dari " counter(pages);
            font-family: "Segoe UI", Arial, sans-serif;
            font-size: 8.5px;
            font-weight: 600;
            color: #475569;
          }
        }
        body { font-family: "Segoe UI", Arial, sans-serif; color: #0f172a; font-size: 9px; margin: 0; }
        .header {
          padding-bottom: 8px; border-bottom: 2.5px solid #1e3a5f; margin-bottom: 10px;
        }
        .header h1 { font-size: 14px; font-weight: 800; color: #1e3a5f; margin: 0; letter-spacing: 0.3px; }
        .header .meta { font-size: 8.8px; color: #64748b; margin-top: 3px; }
        .kpi-row { display: flex; gap: 5px; margin-bottom: 10px; }
        .kpi {
          flex: 1; border: 1px solid #cbd5e1; border-radius: 6px; padding: 5px 6px; text-align: center;
          background: #f8fafc;
        }
        .kpi .k-lbl { font-size: 7px; font-weight: 700; text-transform: uppercase; color: #64748b; letter-spacing: 0.2px; }
        .kpi .k-val { font-size: 12px; font-weight: 800; margin-top: 1px; color: #0f172a; }
        .kpi.k-green { background: #ecfdf5; border-color: #a7f3d0; } .kpi.k-green .k-val { color: #065f46; }
        .kpi.k-amber { background: #fffbeb; border-color: #fde68a; } .kpi.k-amber .k-val { color: #92400e; }
        .kpi.k-red   { background: #fef2f2; border-color: #fecaca; } .kpi.k-red .k-val   { color: #991b1b; }
        .kpi.k-blue  { background: #eff6ff; border-color: #bfdbfe; } .kpi.k-blue .k-val  { color: #1e40af; }
        .kpi.k-org   { background: #fff7ed; border-color: #fed7aa; } .kpi.k-org .k-val   { color: #9a3412; }
        table { width: 100%; border-collapse: collapse; border: 1px solid #cbd5e1; table-layout: auto; }
        thead { display: table-header-group; }
        tr { page-break-inside: avoid; }
        th {
          background: #1e3a5f; color: #ffffff; font-weight: 700; font-size: 8px;
          text-transform: uppercase; letter-spacing: 0.3px; padding: 6px 5px;
          border: 1px solid #334155; text-align: left;
        }
        th.c, td.c { text-align: center; }
        td {
          border: 1px solid #cbd5e1; padding: 5px 5px; vertical-align: middle; line-height: 1.3;
        }
        tbody tr:nth-child(even) td { background: #f8fafc; }
        tr.city-group td {
          background: #e2e8f0 !important;
          color: #1e3a5f;
          font-weight: 800;
          font-size: 8.5px;
          letter-spacing: 0.4px;
          padding: 5px 8px;
          border-top: 1.5px solid #94a3b8;
          border-bottom: 1.5px solid #94a3b8;
        }
        .id-col { font-family: Consolas, monospace; font-weight: 700; color: #1e3a5f; }
        .prop { font-weight: 700; color: #0f172a; }
        .item { font-weight: 600; color: #1e293b; }
        .sub-txt { font-size: 7.8px; color: #64748b; }
        .muted { color: #64748b; }
        .badge {
          display: inline-block; padding: 1.5px 6px; border-radius: 999px;
          font-size: 7.5px; font-weight: 700; border: 1px solid transparent; white-space: nowrap;
        }
        .b-blue   { background: #dbeafe; color: #1e40af; border-color: #bfdbfe; }
        .b-orange { background: #ffedd5; color: #9a3412; border-color: #fed7aa; }
        .b-red    { background: #fee2e2; color: #991b1b; border-color: #fecaca; }
        .b-green  { background: #dcfce7; color: #166534; border-color: #bbf7d0; }
        .b-amber  { background: #fef9c3; color: #854d0e; border-color: #fde68a; }
        .b-gray   { background: #f1f5f9; color: #64748b; border-color: #e2e8f0; }
      </style></head><body>
      <div class="header">
        <h1>${dynamicTitle}</h1>
        <div class="meta">Dicetak: ${new Date().toLocaleString("id-ID")}  •  Total: ${total.toLocaleString(
      "id-ID"
    )} laporan${total > 1000 ? " (menampilkan 1.000 baris pertama untuk PDF)" : ""}</div>
      </div>

      <div class="kpi-row">
        <div class="kpi"><div class="k-lbl">Total Laporan</div><div class="k-val">${total.toLocaleString("id-ID")}</div></div>
        <div class="kpi k-green"><div class="k-lbl">Selesai</div><div class="k-val">${selesai.toLocaleString("id-ID")}</div></div>
        <div class="kpi k-amber"><div class="k-lbl">Proses / Open</div><div class="k-val">${proses.toLocaleString("id-ID")}</div></div>
        <div class="kpi k-red"><div class="k-lbl">Dibatalkan</div><div class="k-val">${dibatalkan.toLocaleString("id-ID")}</div></div>
        <div class="kpi k-blue"><div class="k-lbl">Ringan</div><div class="k-val">${ringan.toLocaleString("id-ID")}</div></div>
        <div class="kpi k-org"><div class="k-lbl">Sedang</div><div class="k-val">${sedang.toLocaleString("id-ID")}</div></div>
        <div class="kpi k-red"><div class="k-lbl">Berat</div><div class="k-val">${berat.toLocaleString("id-ID")}</div></div>
      </div>

      <table><thead><tr>
        <th class="c" style="width:24px">No</th>
        <th class="c" style="width:48px">ID</th>
        <th class="c" style="width:66px">Kota</th>
        <th>Properti & Kamar</th>
        <th>Item & Detail Kerusakan</th>
        <th style="width:94px">Tanggal & Pelapor</th>
        <th class="c" style="width:68px">Klasifikasi</th>
        <th class="c" style="width:104px">Status & Sumber</th>
      </tr></thead><tbody>${rowsHtml}</tbody></table></body></html>`;

    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    document.body.appendChild(iframe);
    const doc = iframe.contentWindow?.document;
    if (doc) {
      doc.open();
      doc.write(html);
      doc.close();
      setTimeout(() => {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        setTimeout(() => document.body.removeChild(iframe), 1000);
      }, 250);
    }
  };

  // Build neat, deduplicated dropdown options (Kota -> cascading Properti, no duplicate Status)
  const dedup = (arr: string[]) => {
    const seen = new Set<string>();
    return arr.filter((item) => {
      const key = item.trim().toUpperCase();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  };

  const uniqueProps = dedup(options.properties);
  const availableCities = Array.from(
    new Set(uniqueProps.map((p) => getCityForProperty(p)))
  ).sort((a, b) => (a === "Lainnya" ? 1 : b === "Lainnya" ? -1 : a.localeCompare(b)));

  const kotaOptions: DropdownOption[] = [
    { value: "ALL", label: "Semua Kota" },
    ...availableCities.map((c) => ({ value: c, label: c, group: "Wilayah / Kota" })),
  ];

  const filteredProps = uniqueProps.filter((p) => {
    if (kota !== "ALL" && getCityForProperty(p) !== kota) return false;
    if (inspektur !== "ALL" && getInspectorForProperty(p) !== inspektur) return false;
    return true;
  });

  const propertiOptions: DropdownOption[] = [
    { value: "ALL", label: kota === "ALL" ? "Semua Properti" : `Semua di ${kota}` },
    ...filteredProps.map((p) => ({
      value: p,
      label: p,
      group: kota === "ALL" ? "Daftar Properti" : `Properti ${kota}`,
    })),
  ];

  const inspekturOptions: DropdownOption[] = [
    { value: "ALL", label: "Semua Inspektur" },
    ...getAllInspectors().map((name) => ({
      value: name,
      label: name,
      group: "Nama Inspektur",
    })),
  ];

  // Exclude Selesai / Dibatalkan / Ditolak from detail list so they NEVER duplicate the top summary group!
  const detailStatuses = dedup(options.statuses).filter((st) => {
    const u = st.trim().toUpperCase();
    return !u.startsWith("SELESAI") && u !== "DIBATALKAN" && u !== "DITOLAK";
  });

  const statusOptions: DropdownOption[] = [
    { value: "ALL", label: "Semua Status" },
    { value: "__GROUP_SELESAI__", label: "Selesai", dotColor: "bg-emerald-500", group: "Ringkasan Status" },
    { value: "__GROUP_PROSES__", label: "Dalam Proses / Open", dotColor: "bg-amber-400", group: "Ringkasan Status" },
    { value: "__GROUP_DIBATALKAN__", label: "Dibatalkan / Ditolak", dotColor: "bg-rose-500", group: "Ringkasan Status" },
    ...detailStatuses.map((st) => ({ value: st, label: st, group: "Detail Tahap Proses" })),
  ];

  const klasifikasiOptions: DropdownOption[] = [
    { value: "ALL", label: "Semua Klasifikasi" },
    { value: "RINGAN", label: "Ringan", dotColor: "bg-blue-500", group: "Klasifikasi" },
    { value: "SEDANG", label: "Sedang", dotColor: "bg-orange-500", group: "Klasifikasi" },
    { value: "BERAT", label: "Berat", dotColor: "bg-red-500", group: "Klasifikasi" },
    { value: "(KOSONG)", label: "Belum Diklasifikasikan", dotColor: "bg-slate-400", group: "Klasifikasi" },
  ];

  const sumberOptions: DropdownOption[] = [
    { value: "ALL", label: "Semua Sumber" },
    ...dedup(options.sources).map((s) => ({ value: s, label: s, group: "Sumber Laporan" })),
  ];

  return (
    <div className="h-full flex flex-col bg-slate-50">
      {/* Filter Toolbar */}
      <div className="bg-white border-b border-slate-200 px-5 py-3.5 space-y-3 shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold tracking-wide text-slate-900">
              {mode === "SOD" ? "LAPORAN SOD" : "SEMUA PEKERJAAN"}
            </h2>
            <p className="text-xs text-slate-500 flex items-center gap-2">
              <span>
                Menampilkan{" "}
                <strong className="text-slate-800">
                  {displayedRows.length.toLocaleString("id-ID")}
                </strong>
                {!USE_DUMMY_MODE && result.total > displayedRows.length && (
                  <>
                    {" "}
                    dari{" "}
                    <strong className="text-slate-800">
                      {result.total.toLocaleString("id-ID")}
                    </strong>
                  </>
                )}{" "}
                laporan {loading ? "(memuat...)" : ""}
              </span>
              {!USE_DUMMY_MODE && result.total > displayedRows.length && (
                <button
                  type="button"
                  onClick={() => setRowLimit(50000)}
                  className="text-[11px] font-semibold text-blue-600 hover:underline"
                >
                  Muat Semua
                </button>
              )}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {/* Download Icon Button with CSV / PDF Dropdown */}
            <div ref={downloadMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setDownloadMenuOpen((o) => !o)}
                disabled={exporting || displayedRows.length === 0}
                title="Unduh Excel / Print"
                className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-navy-700 hover:bg-navy-800 disabled:opacity-50 text-white shadow-sm transition"
              >
                <Download className="w-4 h-4" />
              </button>

              {downloadMenuOpen && (
                <div className="absolute right-0 mt-1.5 w-44 z-50 bg-white border border-slate-200 rounded-xl shadow-lg py-1.5">
                  <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Export / Cetak
                  </div>
                  <button
                    type="button"
                    onClick={handleExportExcel}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-emerald-50 hover:text-emerald-800 transition"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                    Excel (.xlsx)
                  </button>
                  <button
                    type="button"
                    onClick={handleExportPdf}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition"
                  >
                    <Printer className="w-4 h-4 text-slate-600" />
                    Print
                  </button>
                </div>
              )}
            </div>

            <button
              onClick={handleReset}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 h-8 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-600 text-xs font-medium transition"
              title="Reset Filter"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>
        </div>

        <div className="flex flex-col xl:flex-row gap-2.5">
          <div className="relative xl:w-72 shrink-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari ID, Properti, Kamar, Barang, Pelapor..."
              className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-600"
            />
          </div>

          <div className="flex-1 flex flex-wrap gap-2">
            <FilterDropdown
              value={inspektur}
              placeholder="Semua Inspektur"
              options={inspekturOptions}
              onChange={handleInspekturChange}
              className="flex-1 min-w-[145px]"
            />

            <FilterDropdown
              value={kota}
              placeholder="Semua Kota"
              options={kotaOptions}
              onChange={handleKotaChange}
              className="flex-1 min-w-[130px]"
            />

            <FilterDropdown
              value={properti}
              placeholder="Semua Properti"
              options={propertiOptions}
              onChange={setProperti}
              className="flex-1 min-w-[145px]"
            />

            <FilterDropdown
              value={status}
              placeholder="Semua Status"
              options={statusOptions}
              onChange={setStatus}
              className="flex-1 min-w-[140px]"
            />

            <FilterDropdown
              value={klasifikasi}
              placeholder="Semua Klasifikasi"
              options={klasifikasiOptions}
              onChange={setKlasifikasi}
              className="flex-1 min-w-[145px]"
            />

            {mode === "ALL" && (
              <FilterDropdown
                value={sumber}
                placeholder="Semua Sumber"
                options={sumberOptions}
                onChange={setSumber}
                className="flex-1 min-w-[140px]"
              />
            )}
          </div>
        </div>
      </div>

      {/* Responsive Horizontal-Scrollable Table Wrapper (never crushes columns on narrow window!) */}
      <div className="flex-1 min-h-0 overflow-x-auto flex flex-col bg-white">
        <div className="min-w-[920px] flex-1 min-h-0 flex flex-col">
          {/* Table Header */}
          <div className="grid grid-cols-[72px_1.5fr_2.2fr_1.3fr_110px_150px] gap-3 px-5 py-2.5 bg-navy-700 text-white text-[11px] font-semibold uppercase tracking-wide shrink-0">
            <div>ID</div>
            <div>Properti & Kamar</div>
            <div>Item & Detail Kerusakan</div>
            <div>Tanggal & Pelapor</div>
            <div className="text-center">Klasifikasi</div>
            <div className="text-center">Status & Sumber</div>
          </div>

          {/* Virtualized Body */}
          <div
            ref={parentRef}
            onScroll={() => {
              if (klasPicker) setKlasPicker(null);
            }}
            className="flex-1 overflow-y-auto bg-white"
          >
            {displayedRows.length === 0 ? (
              <div className="p-12 text-center text-sm text-slate-400">
                Tidak ada data yang cocok dengan filter saat ini.
              </div>
            ) : (
              <div
                style={{
                  height: `${rowVirtualizer.getTotalSize()}px`,
                  width: "100%",
                  position: "relative",
                }}
              >
                {rowVirtualizer.getVirtualItems().map((vRow) => {
                  const r = displayedRows[vRow.index];
                  const aging = calcAgingDays(r.tanggal_laporan);
                  const isOpen =
                    !r.status_laporan.toUpperCase().startsWith("SELESAI") &&
                    r.status_laporan.toUpperCase() !== "DIBATALKAN";
                  return (
                    <div
                      key={r.id_kerusakan}
                      style={{
                        position: "absolute",
                        top: 0,
                        left: 0,
                        width: "100%",
                        height: `${vRow.size}px`,
                        transform: `translateY(${vRow.start}px)`,
                      }}
                      className={`grid grid-cols-[72px_1.5fr_2.2fr_1.3fr_110px_150px] gap-3 items-center px-5 text-xs border-b border-slate-100 hover:bg-blue-50/50 transition ${
                        vRow.index % 2 === 0 ? "bg-white" : "bg-slate-50/60"
                      }`}
                    >
                      <div className="tabular-nums font-bold text-navy-700 truncate">
                        {r.id_kerusakan}
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-800 truncate" title={r.properti}>
                          {r.properti || "-"}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {r.nomor_kamar ? `Kamar ${r.nomor_kamar}` : r.area || "-"}
                        </div>
                      </div>
                      <div className="min-w-0">
                        <div className="font-medium text-slate-800 truncate" title={r.nama_barang}>
                          {r.nama_barang || "-"}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate" title={r.keadaan_detail}>
                          {r.keadaan_detail || r.master_pekerjaan || "-"}
                        </div>
                      </div>
                      <div className="min-w-0">
                        <div className="text-slate-700 truncate flex items-center gap-1.5">
                          <span>{r.tanggal_laporan ? r.tanggal_laporan.slice(0, 10) : "-"}</span>
                          {isOpen && aging !== null && aging > 7 && (
                            <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px] font-bold shrink-0">
                              {aging}h
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate" title={r.nama_pelapor}>
                          {r.nama_pelapor || "-"}
                        </div>
                      </div>
                      <div className="flex justify-center">
                        <button
                          type="button"
                          disabled={savingKlasId === r.id_kerusakan}
                          title="Klik untuk ubah klasifikasi (Ringan / Sedang / Berat)"
                          onClick={(e) => {
                            const rect = e.currentTarget.getBoundingClientRect();
                            const menuHeight = 128;
                            const top =
                              rect.bottom + menuHeight > window.innerHeight
                                ? rect.top - menuHeight - 4
                                : rect.bottom + 4;
                            setKlasPicker({
                              record: r,
                              top,
                              left: Math.min(rect.left - 24, window.innerWidth - 150),
                            });
                          }}
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border hover:ring-2 hover:ring-navy-600/30 transition cursor-pointer ${klasBadgeClass(
                            r.klasifikasi_kerusakan
                          )}`}
                        >
                          {savingKlasId === r.id_kerusakan ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <>
                              <span>{r.klasifikasi_kerusakan || "-"}</span>
                              <ChevronDown className="w-2.5 h-2.5 opacity-60" />
                            </>
                          )}
                        </button>
                      </div>
                      <div className="flex flex-col items-center gap-0.5 min-w-0">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border max-w-full truncate ${statusBadgeClass(
                            r.status_laporan
                          )}`}
                          title={r.status_laporan}
                        >
                          {r.status_laporan || "-"}
                        </span>
                        <span className="text-[10px] text-slate-400 truncate max-w-full">
                          {r.sumber_kerusakan || "-"}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Floating Inline Klasifikasi Picker */}
      {klasPicker && (
        <div
          ref={klasPickerRef}
          style={{ top: klasPicker.top, left: klasPicker.left }}
          className="fixed z-50 w-36 bg-white border border-slate-200 rounded-xl shadow-xl py-1.5"
        >
          <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Ubah Klasifikasi
          </div>
          {(
            [
              { val: "RINGAN", label: "Ringan", dot: "bg-blue-500", hover: "hover:bg-blue-50 hover:text-blue-800" },
              { val: "SEDANG", label: "Sedang", dot: "bg-orange-500", hover: "hover:bg-orange-50 hover:text-orange-800" },
              { val: "BERAT", label: "Berat", dot: "bg-red-500", hover: "hover:bg-red-50 hover:text-red-800" },
            ] as const
          ).map((opt) => {
            const isCurrent =
              (klasPicker.record.klasifikasi_kerusakan || "").toUpperCase() === opt.val;
            return (
              <button
                key={opt.val}
                type="button"
                onClick={() => handleSelectKlasifikasi(klasPicker.record, opt.val)}
                className={`w-full flex items-center justify-between px-3 py-1.5 text-xs font-semibold text-slate-700 transition ${opt.hover}`}
              >
                <span className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${opt.dot}`} />
                  {opt.label}
                </span>
                {isCurrent && <Check className="w-3.5 h-3.5 text-navy-700" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
