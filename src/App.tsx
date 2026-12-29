import React, { useCallback, useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { check, Update } from "@tauri-apps/plugin-updater";
import { relaunch } from "@tauri-apps/plugin-process";
import {
  LayoutDashboard,
  ClipboardList,
  AlertTriangle,
  CheckSquare,
  ChevronDown,
  Settings,
  RefreshCw,
  DownloadCloud,
  X,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { AppSettings, EMPTY_REPORT, ReportRecord, SyncProgress } from "./types";
import { USE_DUMMY_MODE, dummyGetCount } from "./mockData";
import montekLogo from "./assets/montek-logo.png";
import { DashboardView } from "./modules/DashboardView";
import { MonitoringView } from "./modules/MonitoringView";
import { TaskView, TaskSubPage } from "./modules/TaskView";
import { DailyRecapView } from "./modules/DailyRecapView";
import { ReportModal } from "./modules/ReportModal";
import { SettingsView } from "./modules/SettingsView";

type TabId = "dashboard" | "all" | "sod" | "task" | "settings";
type TaskMenuId = "rekap_daily" | TaskSubPage;

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>("dashboard");
  const [taskSubPage, setTaskSubPage] = useState<TaskMenuId>("rekap_daily");
  const [taskMenuOpen, setTaskMenuOpen] = useState<boolean>(true);
  const [settings, setSettings] = useState<AppSettings>({
    api_url: "",
    api_token: "",
    last_synced_at: "",
    total_cached: 0,
  });
  const [refreshKey, setRefreshKey] = useState(0);

  // Sidebar collapse state (persisted)
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    return localStorage.getItem("montek_sidebar_collapsed") === "true";
  });

  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem("montek_sidebar_collapsed", String(next));
      return next;
    });
  };

  // Auto-sync preferences (persisted in localStorage)
  const [autoSyncMinutes, setAutoSyncMinutes] = useState<number>(() => {
    const saved = localStorage.getItem("montek_auto_sync_min");
    return saved !== null ? Number(saved) : 5;
  });
  const [syncOnStartup, setSyncOnStartup] = useState<boolean>(() => {
    const saved = localStorage.getItem("montek_sync_on_startup");
    return saved !== null ? saved === "true" : true;
  });

  const [syncing, setSyncing] = useState(false);
  const syncingRef = useRef(false);
  const startupSyncedRef = useRef(false);
  const [syncProgress, setSyncProgress] = useState<SyncProgress | null>(null);
  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Auto-Update Banner state
  const [availableUpdate, setAvailableUpdate] = useState<Update | null>(null);
  const [updatingApp, setUpdatingApp] = useState(false);

  const [drillFilter, setDrillFilter] = useState<{
    properti?: string;
    status?: string;
    sumber?: string;
    klasifikasi?: string;
    inspektur?: string;
    nonce?: number;
  }>({});
  const [modalState, setModalState] = useState<{
    open: boolean;
    isNew: boolean;
    record: ReportRecord;
  }>({ open: false, isNew: false, record: EMPTY_REPORT });

  const showToast = useCallback((type: "ok" | "err", text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 5000);
  }, []);

  const updateAutoSyncPrefs = (minutes: number, onStartup: boolean) => {
    setAutoSyncMinutes(minutes);
    setSyncOnStartup(onStartup);
    localStorage.setItem("montek_auto_sync_min", String(minutes));
    localStorage.setItem("montek_sync_on_startup", String(onStartup));
  };

  const handleSync = useCallback(
    async (silent = false, full = false) => {
      if (syncingRef.current) return;
      syncingRef.current = true;
      setSyncing(true);
      setSyncProgress({
        loaded: 0,
        total: 0,
        message: full
          ? "Memulai Full Sync paralel..."
          : silent
          ? "Smart Auto-Sync (data terbaru)..."
          : "Memulai Sync cepat...",
      });
      try {
        const updated = await invoke<AppSettings>("sync_from_sheets", { full });
        setSettings(updated);
        setRefreshKey((k) => k + 1);
        if (!silent) {
          showToast(
            "ok",
            `${full ? "Full Sync" : "Sync cepat"} selesai! ${updated.total_cached.toLocaleString(
              "id-ID"
            )} data tersimpan di cache lokal.`
          );
        }
      } catch (err) {
        if (!silent) {
          showToast("err", `Gagal sync: ${String(err)}`);
        } else {
          console.warn("Auto-sync background warning:", err);
        }
      } finally {
        syncingRef.current = false;
        setSyncing(false);
        setSyncProgress(null);
      }
    },
    [showToast]
  );

  // Initial load + silent update check
  useEffect(() => {
    if (USE_DUMMY_MODE) {
      setSettings((prev) => ({
        ...prev,
        total_cached: dummyGetCount(),
        last_synced_at: "Mode Dummy (Sync Nonaktif)",
      }));
      return;
    }

    invoke<AppSettings>("get_settings")
      .then((loaded) => {
        setSettings(loaded);
        if (syncOnStartup && !startupSyncedRef.current && loaded.api_url) {
          startupSyncedRef.current = true;
          handleSync(true);
        }
      })
      .catch(console.error);

    check()
      .then((upd) => {
        if (upd) setAvailableUpdate(upd);
      })
      .catch(() => {});

    const unlistenPromise = listen<SyncProgress>("sync-progress", (event) => {
      setSyncProgress(event.payload);
    });
    return () => {
      unlistenPromise.then((fn) => fn());
    };
  }, [handleSync, syncOnStartup]);

  // Periodic background Auto-Sync interval
  useEffect(() => {
    if (USE_DUMMY_MODE || autoSyncMinutes <= 0) return;
    const ms = autoSyncMinutes * 60 * 1000;
    const id = setInterval(() => {
      handleSync(true);
    }, ms);
    return () => clearInterval(id);
  }, [autoSyncMinutes, handleSync]);

  const handleOneClickUpdate = async () => {
    if (!availableUpdate || updatingApp) return;
    setUpdatingApp(true);
    try {
      await availableUpdate.downloadAndInstall();
      await relaunch();
    } catch (err) {
      showToast("err", `Gagal memasang update: ${String(err)}`);
      setUpdatingApp(false);
    }
  };

  const openAddModal = (defaultSumber = "SOD") => {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    const tgl = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(
      now.getHours()
    )}:${pad(now.getMinutes())}`;
    setModalState({
      open: true,
      isNew: true,
      record: { ...EMPTY_REPORT, tanggal_laporan: tgl, sumber_kerusakan: defaultSumber },
    });
  };

  const openEditModal = (record: ReportRecord) => {
    setModalState({ open: true, isNew: false, record });
  };

  const topNavItems: { id: TabId; label: string; icon: React.ReactNode }[] = [
    { id: "dashboard", label: "Dashboard", icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: "all", label: "Semua Pekerjaan", icon: <ClipboardList className="w-4 h-4" /> },
    { id: "sod", label: "Laporan SOD", icon: <AlertTriangle className="w-4 h-4" /> },
  ];

  const taskSubItems: { id: TaskMenuId; label: string }[] = [
    { id: "rekap_daily", label: "Output Produk" },
    { id: "senior_manager", label: "Senior Manager" },
    { id: "head_1", label: "Head 1" },
    { id: "head_2", label: "Head 2" },
    { id: "admin_1", label: "Admin 1" },
    { id: "admin_2", label: "Admin 2" },
    { id: "estimator", label: "Estimator" },
  ];

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-slate-50">
      {/* Sidebar */}
      <aside
        className={`${
          sidebarCollapsed ? "w-16" : "w-60"
        } bg-navy-900 text-slate-200 flex flex-col shrink-0 transition-all duration-200`}
      >
        <div
          className={`py-4 border-b border-white/10 flex items-center ${
            sidebarCollapsed ? "justify-center px-2 flex-col gap-2" : "justify-between px-4"
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={montekLogo}
              alt="MONTEK Logo"
              className="w-10 h-10 rounded-lg object-cover border border-amber-400/50 bg-black shadow shrink-0"
            />
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <div className="text-base font-extrabold tracking-wide text-white leading-tight truncate">
                  MONTEK
                </div>
                <div className="text-[10px] text-sky-300 font-medium truncate">
                  Monitoring Teknis
                </div>
              </div>
            )}
          </div>
          <button
            onClick={toggleSidebar}
            title={sidebarCollapsed ? "Perluas Sidebar" : "Perkecil Sidebar"}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition shrink-0"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>

        <nav className={`flex-1 py-3 space-y-1 overflow-y-auto ${sidebarCollapsed ? "px-2" : "px-3"}`}>
          {topNavItems.map((item) => (
            <button
              key={item.id}
              onClick={() => {
                setDrillFilter({});
                setActiveTab(item.id);
              }}
              title={sidebarCollapsed ? item.label : undefined}
              className={`w-full flex items-center ${
                sidebarCollapsed ? "justify-center px-0" : "gap-3 px-3.5"
              } py-2.5 rounded-lg text-xs font-semibold transition ${
                activeTab === item.id
                  ? "bg-navy-700 text-white shadow-sm border border-white/10"
                  : "text-slate-300 hover:bg-white/5 hover:text-white"
              }`}
            >
              {item.icon}
              {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
            </button>
          ))}

          {/* Task Menu with 4 Sub-Pages (above Pengaturan) */}
          <div className="space-y-1">
            <button
              onClick={() => {
                setActiveTab("task");
                if (!sidebarCollapsed) setTaskMenuOpen((o) => !o);
              }}
              title={sidebarCollapsed ? "Task" : undefined}
              className={`w-full flex items-center ${
                sidebarCollapsed ? "justify-center px-0" : "justify-between px-3.5"
              } py-2.5 rounded-lg text-xs font-semibold transition ${
                activeTab === "task"
                  ? "bg-navy-700 text-white shadow-sm border border-white/10"
                  : "text-slate-300 hover:bg-white/5 hover:text-white"
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <CheckSquare className="w-4 h-4 shrink-0" />
                {!sidebarCollapsed && <span className="truncate">Task</span>}
              </span>
              {!sidebarCollapsed && (
                <ChevronDown
                  className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
                    taskMenuOpen ? "rotate-180" : ""
                  }`}
                />
              )}
            </button>

            {!sidebarCollapsed && taskMenuOpen && (
              <div className="ml-4 pl-3 border-l border-white/10 space-y-0.5">
                {taskSubItems.map((sub) => {
                  const isSubActive = activeTab === "task" && taskSubPage === sub.id;
                  return (
                    <button
                      key={sub.id}
                      onClick={() => {
                        setActiveTab("task");
                        setTaskSubPage(sub.id);
                      }}
                      className={`w-full text-left px-3 py-1.5 rounded-md text-[11px] font-medium transition ${
                        isSubActive
                          ? "bg-sky-500/20 text-sky-200 font-semibold"
                          : "text-slate-400 hover:text-white hover:bg-white/5"
                      }`}
                    >
                      {sub.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Pengaturan & Update */}
          <button
            onClick={() => {
              setDrillFilter({});
              setActiveTab("settings");
            }}
            title={sidebarCollapsed ? "Pengaturan & Update" : undefined}
            className={`w-full flex items-center ${
              sidebarCollapsed ? "justify-center px-0" : "gap-3 px-3.5"
            } py-2.5 rounded-lg text-xs font-semibold transition ${
              activeTab === "settings"
                ? "bg-navy-700 text-white shadow-sm border border-white/10"
                : "text-slate-300 hover:bg-white/5 hover:text-white"
            }`}
          >
            <Settings className="w-4 h-4" />
            {!sidebarCollapsed && <span className="truncate">Pengaturan & Update</span>}
          </button>
        </nav>

        {!sidebarCollapsed ? (
          <div className="p-4 border-t border-white/10 text-[11px] text-slate-400 space-y-1">
            <div className="flex justify-between">
              <span>Cache Lokal</span>
              <span className="font-semibold text-slate-200">
                {settings.total_cached.toLocaleString("id-ID")} baris
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span>Auto-Sync</span>
              <span
                className={`font-semibold ${
                  !USE_DUMMY_MODE && autoSyncMinutes > 0 ? "text-emerald-400" : "text-slate-500"
                }`}
              >
                {USE_DUMMY_MODE
                  ? "Dijeda (Dummy)"
                  : autoSyncMinutes > 0
                  ? `Aktif (${autoSyncMinutes} mnt)`
                  : "Nonaktif"}
              </span>
            </div>
            <div className="truncate" title={settings.last_synced_at}>
              Sync: {settings.last_synced_at || "Belum sync"}
            </div>
            <div className="text-[10px] text-slate-500 pt-1">MONTEK v1.0.0 • Tauri v2</div>
          </div>
        ) : (
          <div
            className="py-3 border-t border-white/10 flex flex-col items-center gap-1 text-[9px] text-slate-500"
            title={`Cache: ${settings.total_cached.toLocaleString("id-ID")} baris | Sync: ${
              settings.last_synced_at || "Belum sync"
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                !USE_DUMMY_MODE && autoSyncMinutes > 0 ? "bg-emerald-400" : "bg-amber-400"
              }`}
            />
            <span>v1.0</span>
          </div>
        )}
      </aside>

      {/* Main Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* 1-Click Auto-Update Banner */}
        {availableUpdate && (
          <div className="bg-sky-600 text-white px-5 py-2.5 flex items-center justify-between gap-4 shrink-0 shadow-sm">
            <div className="flex items-center gap-2.5 text-xs font-medium">
              <DownloadCloud className="w-4 h-4 shrink-0" />
              <span>
                Versi baru <strong>MONTEK v{availableUpdate.version}</strong> tersedia! Klik untuk
                memperbarui aplikasi secara otomatis.
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={handleOneClickUpdate}
                disabled={updatingApp}
                className="px-3.5 py-1 rounded-md bg-white text-sky-700 hover:bg-sky-50 disabled:opacity-60 text-xs font-bold shadow-sm transition"
              >
                {updatingApp ? "Mengunduh & Memasang..." : "Update & Restart Sekarang"}
              </button>
              <button
                onClick={() => setAvailableUpdate(null)}
                className="p-1 rounded hover:bg-white/20 transition"
                title="Tutup sementara"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Top Action Bar */}
        <header className="h-14 bg-white border-b border-slate-200 px-5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {syncProgress ? (
              <div className="flex items-center gap-3">
                <RefreshCw className="w-4 h-4 text-blue-600 animate-spin shrink-0" />
                <span className="text-xs font-medium text-slate-700">
                  {syncProgress.message}
                </span>
                {syncProgress.total > 0 && (
                  <div className="w-36 bg-slate-200 rounded-full h-2 overflow-hidden">
                    <div
                      className="bg-blue-600 h-2 transition-all"
                      style={{
                        width: `${Math.min(
                          100,
                          (syncProgress.loaded / syncProgress.total) * 100
                        )}%`,
                      }}
                    />
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2.5">
                <span className="text-xs text-slate-500">
                  Database:{" "}
                  <strong className="text-slate-700">
                    {USE_DUMMY_MODE ? "DATA DUMMY (Desain UI/UX)" : "TARGET DAN PLAN HS"}
                  </strong>
                </span>
                {USE_DUMMY_MODE ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-[10px] font-semibold text-amber-700">
                    Sync Dijeda Sementara
                  </span>
                ) : (
                  autoSyncMinutes > 0 && (
                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-semibold text-emerald-700">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      Auto-Sync {autoSyncMinutes}m
                    </span>
                  )
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            {!USE_DUMMY_MODE && (
              <>
                <button
                  onClick={() => handleSync(false, false)}
                  disabled={syncing}
                  title="Tarik data terbaru (±1–2 detik)"
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-navy-700 hover:bg-navy-800 disabled:opacity-60 text-white text-xs font-semibold shadow-sm transition"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`} />
                  {syncing ? "Menyinkronkan..." : "Sync Cepat"}
                </button>
                <button
                  onClick={() => handleSync(false, true)}
                  disabled={syncing}
                  title="Tarik ulang seluruh database secara paralel (4 jalur)"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-700 text-xs font-semibold transition"
                >
                  Full Sync
                </button>
              </>
            )}
          </div>
        </header>

        {/* Toast Banner */}
        {toast && (
          <div
            className={`px-5 py-2.5 text-xs font-semibold border-b ${
              toast.type === "ok"
                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                : "bg-rose-50 text-rose-800 border-rose-200"
            }`}
          >
            {toast.text}
          </div>
        )}

        {/* Active Module */}
        <main className="flex-1 min-h-0 overflow-hidden">
          {activeTab === "dashboard" && (
            <DashboardView
              refreshKey={refreshKey}
              onNavigateFiltered={(opts) => {
                setDrillFilter({
                  properti: opts.properti,
                  status: opts.status,
                  sumber: opts.sumber,
                  klasifikasi: opts.klasifikasi,
                  inspektur: opts.inspektur,
                  nonce: Date.now(),
                });
                setActiveTab(opts.sumber === "SOD" ? "sod" : "all");
              }}
            />
          )}
          {activeTab === "all" && (
            <MonitoringView
              mode="ALL"
              refreshKey={refreshKey}
              initialFilter={drillFilter}
              onDataChanged={(msg) => {
                setRefreshKey((k) => k + 1);
                showToast("ok", msg);
              }}
            />
          )}
          {activeTab === "sod" && (
            <MonitoringView
              mode="SOD"
              refreshKey={refreshKey}
              initialFilter={drillFilter}
              onDataChanged={(msg) => {
                setRefreshKey((k) => k + 1);
                showToast("ok", msg);
              }}
            />
          )}
          {activeTab === "task" &&
            (taskSubPage === "rekap_daily" ? (
              <DailyRecapView />
            ) : (
              <TaskView activeSubPage={taskSubPage} />
            ))}
          {activeTab === "settings" && (
            <SettingsView
              settings={settings}
              autoSyncMinutes={autoSyncMinutes}
              syncOnStartup={syncOnStartup}
              onUpdateAutoSync={updateAutoSyncPrefs}
              onSettingsUpdated={setSettings}
            />
          )}
        </main>
      </div>

      {/* Add/Edit Modal */}
      {modalState.open && (
        <ReportModal
          initialRecord={modalState.record}
          isNew={modalState.isNew}
          onClose={() => setModalState((s) => ({ ...s, open: false }))}
          onSaved={(msg) => {
            setModalState((s) => ({ ...s, open: false }));
            setRefreshKey((k) => k + 1);
            if (USE_DUMMY_MODE) {
              setSettings((prev) => ({ ...prev, total_cached: dummyGetCount() }));
            } else {
              invoke<AppSettings>("get_settings").then(setSettings).catch(console.error);
            }
            showToast("ok", msg);
          }}
        />
      )}
    </div>
  );
}
