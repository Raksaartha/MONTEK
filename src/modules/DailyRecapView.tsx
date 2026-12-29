import React, { useEffect, useState } from "react";
import {
  Printer,
  Calendar,
  Search,
  FileText,
  Link2,
  FolderOpen,
  ExternalLink,
  X,
} from "lucide-react";
import {
  TaskItem,
  OutputFile,
  STORAGE_KEY,
  INITIAL_TASKS,
} from "./TaskView";

function loadTasksFromStorage(): TaskItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore
  }
  return INITIAL_TASKS;
}

function formatCompletedDate(completedAt: string, fallbackDue: string): string {
  return completedAt || fallbackDue || "-";
}

function FileKindIcon({ kind }: { kind: OutputFile["kind"] }) {
  if (kind === "pdf") {
    return <FileText className="w-3.5 h-3.5 text-rose-600 shrink-0" />;
  }
  return <Link2 className="w-3.5 h-3.5 text-sky-600 shrink-0" />;
}

function fileBadgeColor(kind: OutputFile["kind"]): string {
  if (kind === "pdf") {
    return "bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100";
  }
  return "bg-sky-50 text-sky-700 border-sky-200 hover:bg-sky-100";
}

export const DailyRecapView: React.FC = () => {
  const [tasks, setTasks] = useState<TaskItem[]>(loadTasksFromStorage);
  const [search, setSearch] = useState("");
  const [dateMode, setDateMode] = useState<"ALL" | "DATE">("ALL");
  const [selectedDate, setSelectedDate] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);

  useEffect(() => {
    setTasks(loadTasksFromStorage());
  }, []);

  // Output Produk: HANYA pekerjaan yang sudah dichecklist SELESAI oleh Senior Manager
  const completedTasks = tasks.filter((t) => {
    if (t.status !== "SELESAI" || !t.approvedBySM) return false;

    if (dateMode === "DATE" && selectedDate) {
      const matchesDate =
        (t.completedAt && t.completedAt.startsWith(selectedDate)) ||
        (!t.completedAt && t.dueDate === selectedDate);
      if (!matchesDate) return false;
    }

    if (search.trim()) {
      const q = search.toLowerCase();
      const fileNames = (t.outputFiles || []).map((f) => f.name).join(" ");
      const hay = `${t.title} ${t.area} ${t.completedAt} ${fileNames}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }

    return true;
  });

  const sortedTasks = [...completedTasks].sort((a, b) => {
    const da = a.completedAt || a.dueDate || "";
    const db = b.completedAt || b.dueDate || "";
    return db.localeCompare(da);
  });

  const activeTask = tasks.find((t) => t.id === activeTaskId) || null;

  const handleOpenFile = (file: OutputFile) => {
    if (!file.url || file.url === "#") return;
    window.open(file.url, "_blank", "noopener,noreferrer");
  };

  const handlePrintOutput = () => {
    const title = "OUTPUT PRODUK";
    const rowsHtml = sortedTasks
      .map((t, i) => {
        const tglSelesai = formatCompletedDate(t.completedAt, t.dueDate);
        const filesStr =
          (t.outputFiles || []).length > 0
            ? (t.outputFiles || [])
                .map((f) => (f.kind === "pdf" ? "PDF" : "Link"))
                .join(", ")
            : "-";
        return `<tr>
          <td class="c muted">${i + 1}</td>
          <td class="title">${t.title}</td>
          <td class="c">${tglSelesai}</td>
          <td>${t.area || "-"}</td>
          <td class="c file">${filesStr}</td>
        </tr>`;
      })
      .join("");

    const html = `<!doctype html><html><head><meta charset="utf-8"/><title></title>
      <style>
        * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
        @page {
          margin: 12mm 11mm 14mm 11mm;
          @top-left { content: ""; }
          @top-center { content: ""; }
          @top-right { content: ""; }
          @bottom-left { content: "MONTEK • ${title}"; font-family: "Segoe UI", Arial, sans-serif; font-size: 8px; color: #94a3b8; }
          @bottom-center { content: ""; }
          @bottom-right { content: "Halaman " counter(page) " dari " counter(pages); font-family: "Segoe UI", Arial, sans-serif; font-size: 8.5px; font-weight: 600; color: #475569; }
        }
        body { font-family: "Segoe UI", Arial, sans-serif; color: #0f172a; font-size: 10px; margin: 0; }
        .header { padding-bottom: 8px; border-bottom: 2.5px solid #1e3a5f; margin-bottom: 10px; }
        .header h1 { font-size: 14px; font-weight: 800; color: #1e3a5f; margin: 0; }
        .header .meta { font-size: 9px; color: #64748b; margin-top: 3px; }
        table { width: 100%; border-collapse: collapse; border: 1px solid #cbd5e1; }
        thead { display: table-header-group; }
        tr { page-break-inside: avoid; }
        th { background: #1e3a5f; color: #fff; font-weight: 700; font-size: 8.5px; text-transform: uppercase; padding: 7px 8px; border: 1px solid #334155; text-align: left; }
        th.c, td.c { text-align: center; }
        td { border: 1px solid #cbd5e1; padding: 7px 8px; vertical-align: middle; line-height: 1.4; }
        tbody tr:nth-child(even) td { background: #f8fafc; }
        .title { font-weight: 600; color: #0f172a; }
        .file { font-size: 9px; font-weight: 600; color: #1e3a5f; }
        .muted { color: #64748b; }
      </style></head><body>
      <div class="header">
        <h1>${title}</h1>
        <div class="meta">Dicetak: ${new Date().toLocaleString("id-ID")}  •  Total Output Produk: ${sortedTasks.length} pekerjaan</div>
      </div>
      <table><thead><tr>
        <th class="c" style="width:34px">No</th>
        <th>Nama Task</th>
        <th class="c" style="width:135px">Tanggal Selesai</th>
        <th style="width:175px">Properti</th>
        <th class="c" style="width:110px">File Output</th>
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

  return (
    <div className="h-full flex flex-col bg-slate-50">
      {/* Header & Controls */}
      <div className="bg-white border-b border-slate-200 px-6 py-4 space-y-3 shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold tracking-wide text-slate-900">
              OUTPUT PRODUK
            </h2>
            <p className="text-xs text-slate-500">
              File server penyimpanan seluruh hasil pekerjaan yang telah dichecklist selesai oleh Senior Manager
            </p>
          </div>

          <button
            type="button"
            onClick={handlePrintOutput}
            disabled={sortedTasks.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-navy-700 hover:bg-navy-800 disabled:opacity-50 text-white text-xs font-semibold shadow-sm transition"
          >
            <Printer className="w-3.5 h-3.5" />
            Print
          </button>
        </div>

        {/* Search + Date Filter + Plain-Text Total Output Produk */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[260px]">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama task, properti, atau nama file..."
                className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-600"
              />
            </div>

            <div className="inline-flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200">
              <button
                type="button"
                onClick={() => setDateMode("ALL")}
                className={`px-3 py-1 rounded-md text-xs font-semibold transition ${
                  dateMode === "ALL"
                    ? "bg-navy-700 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Semua Tanggal
              </button>
              <button
                type="button"
                onClick={() => setDateMode("DATE")}
                className={`px-3 py-1 rounded-md text-xs font-semibold transition ${
                  dateMode === "DATE"
                    ? "bg-navy-700 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Pilih Tanggal
              </button>
            </div>

            {dateMode === "DATE" && (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white border border-slate-300 rounded-lg">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="text-xs text-slate-700 focus:outline-none"
                />
              </div>
            )}
          </div>

          <div className="text-xs font-semibold text-slate-600 tabular-nums shrink-0">
            Total Output Produk:{" "}
            <span className="font-extrabold text-navy-700">{sortedTasks.length}</span>
          </div>
        </div>
      </div>

      {/* File Server Table (Read-Only Archive) */}
      <div className="flex-1 overflow-y-auto p-6">
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          {sortedTasks.length === 0 ? (
            <div className="p-12 text-center text-xs text-slate-400">
              Tidak ada file output pekerjaan yang sesuai dengan pencarian.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <div className="min-w-[680px]">
                <div className="grid grid-cols-[44px_2.4fr_1.1fr_1.3fr_150px] gap-3 px-5 py-2.5 bg-navy-700 text-white text-[11px] font-semibold uppercase tracking-wide">
                  <div className="text-center">No</div>
                  <div>Nama Task</div>
                  <div className="text-center">Tanggal Selesai</div>
                  <div>Properti</div>
                  <div className="text-center">File Output</div>
                </div>

                <div className="divide-y divide-slate-100">
                  {sortedTasks.map((t, idx) => {
                    const files = t.outputFiles || [];
                    return (
                      <div
                        key={t.id}
                        onClick={() => setActiveTaskId(t.id)}
                        title="Klik untuk melihat detail file hasil pekerjaan"
                        className={`grid grid-cols-[44px_2.4fr_1.1fr_1.3fr_150px] gap-3 items-center px-5 py-3 text-xs hover:bg-blue-50/50 transition cursor-pointer ${
                          idx % 2 === 0 ? "bg-white" : "bg-slate-50/50"
                        }`}
                      >
                        <div className="text-center text-slate-400 font-semibold tabular-nums">
                          {idx + 1}
                        </div>

                        <div className="flex items-center gap-2.5 min-w-0">
                          <FolderOpen className="w-4 h-4 text-amber-500 shrink-0" />
                          <span className="font-semibold text-slate-800 truncate" title={t.title}>
                            {t.title}
                          </span>
                        </div>

                        <div className="text-center font-medium text-slate-700 tabular-nums">
                          {formatCompletedDate(t.completedAt, t.dueDate)}
                        </div>

                        <div className="text-slate-700 truncate" title={t.area || "-"}>
                          {t.area || "-"}
                        </div>

                        <div
                          className="flex items-center justify-center gap-1.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {files.length > 0 ? (
                            files.map((f) => (
                              <button
                                key={f.id}
                                type="button"
                                onClick={() =>
                                  f.url && f.url !== "#"
                                    ? handleOpenFile(f)
                                    : setActiveTaskId(t.id)
                                }
                                title={`${f.name} (Klik untuk membuka)`}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-[11px] font-bold transition shrink-0 ${fileBadgeColor(
                                  f.kind
                                )}`}
                              >
                                <FileKindIcon kind={f.kind} />
                                <span>{f.kind === "pdf" ? "PDF" : "Link"}</span>
                              </button>
                            ))
                          ) : (
                            <span className="text-[11px] text-slate-400">-</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Read-Only File Detail Modal */}
      {activeTask && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setActiveTaskId(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 bg-navy-700 text-white flex items-center justify-between">
              <div className="min-w-0 pr-3">
                <div className="text-[10px] text-sky-300 font-semibold uppercase tracking-wider">
                  FILE SERVER • OUTPUT PRODUK
                </div>
                <h3 className="text-sm font-bold truncate mt-0.5">{activeTask.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveTaskId(null)}
                className="p-1 rounded hover:bg-white/10 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3 bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs">
                <div>
                  <div className="text-[10px] font-semibold uppercase text-slate-400">
                    Tanggal Selesai
                  </div>
                  <div className="font-bold text-slate-800 mt-0.5 tabular-nums">
                    {formatCompletedDate(activeTask.completedAt, activeTask.dueDate)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-semibold uppercase text-slate-400">
                    Properti
                  </div>
                  <div className="font-bold text-slate-800 mt-0.5 truncate">
                    {activeTask.area || "-"}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                  File Output ({(activeTask.outputFiles || []).length})
                </div>

                {(activeTask.outputFiles || []).length === 0 ? (
                  <div className="p-4 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-lg">
                    Tidak ada file terlampir pada pekerjaan ini.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                    {(activeTask.outputFiles || []).map((f) => (
                      <div
                        key={f.id}
                        className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-white hover:bg-slate-50 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <FileKindIcon kind={f.kind} />
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-800 truncate">{f.name}</div>
                            <div className="text-[10px] text-slate-400">
                              {f.kind === "pdf" ? "PDF" : "Link"} • {f.uploadedAt}
                            </div>
                          </div>
                        </div>
                        {f.url && f.url !== "#" && (
                          <button
                            type="button"
                            onClick={() => handleOpenFile(f)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-sky-50 text-sky-700 hover:bg-sky-100 text-[11px] font-semibold transition shrink-0"
                          >
                            <ExternalLink className="w-3 h-3" />
                            Buka
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => setActiveTaskId(null)}
                  className="px-4 py-1.5 rounded-lg bg-navy-700 hover:bg-navy-800 text-white text-xs font-semibold"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
