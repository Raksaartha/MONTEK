import React, { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Clock,
  RotateCcw,
  Plus,
  Search,
  Trash2,
  User,
  Inbox,
  Send,
  X,
  Timer,
  Users,
  ArrowRight,
  FileText,
  Link2,
  Upload,
} from "lucide-react";

export type TaskRole =
  | "senior_manager"
  | "head_1"
  | "head_2"
  | "admin_1"
  | "admin_2"
  | "estimator";
export type TaskSubPage = TaskRole;
export type TaskTab = "pribadi" | "diterima" | "delegasi";
export type TaskStatus = "MENUNGGU" | "PROSES" | "DITERIMA" | "REVISI" | "SELESAI";

export interface OutputFile {
  id: string;
  name: string;
  kind: "spreadsheet" | "pdf" | "doc" | "image" | "link";
  url: string;
  uploadedAt: string;
}

export interface TaskItem {
  id: string;
  ownerRole: TaskRole;        // Pembuat asli tugas
  delegatedByRole?: TaskRole; // Pihak yang meneruskan (misal Head 1/2 meneruskan tugas SM ke Admin/Estimator)
  assignedToRole: TaskRole;   // Pelaksana saat ini
  accepted: boolean;          // false = menunggu diterima & diisi waktu pengerjaan; true = sudah masuk Tugas Pribadi
  title: string;
  pic: string;
  area: string;
  startedAt: string;          // YYYY-MM-DD HH:MM
  dueDate: string;            // YYYY-MM-DD
  workDurationPlan: string;   // Waktu pengerjaan (diisi oleh pelaksana)
  completedAt: string;        // YYYY-MM-DD HH:MM
  approvedBySM?: boolean;     // true = sudah dichecklist selesai oleh Senior Manager -> masuk Output Produk
  outputFiles?: OutputFile[]; // File hasil pekerjaan (Spreadsheet, PDF, Dokumen, dll.)
  status: TaskStatus;
  notes: string;
}

const HEAD_ROLES: TaskRole[] = ["head_1", "head_2"];
const STAFF_ROLES: TaskRole[] = ["admin_1", "admin_2", "estimator"];

const ROLE_TITLES: Record<TaskRole, string> = {
  senior_manager: "SENIOR MANAGER",
  head_1: "HEAD 1",
  head_2: "HEAD 2",
  admin_1: "ADMIN 1",
  admin_2: "ADMIN 2",
  estimator: "ESTIMATOR",
};

export const ROLE_SHORT: Record<TaskRole, string> = {
  senior_manager: "Senior Manager",
  head_1: "Head 1",
  head_2: "Head 2",
  admin_1: "Admin 1",
  admin_2: "Admin 2",
  estimator: "Estimator",
};

function isHeadRole(r: TaskRole): boolean {
  return r === "head_1" || r === "head_2";
}

function isStaffRole(r: TaskRole): boolean {
  return r === "admin_1" || r === "admin_2" || r === "estimator";
}

function getDirectSubordinates(r: TaskRole): TaskRole[] {
  if (r === "senior_manager") return HEAD_ROLES;
  if (isHeadRole(r)) return STAFF_ROLES;
  return [];
}

function nowDateTime(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function formatDuration(startedAt: string, completedAt: string, status: TaskStatus): {
  label: string;
  tone: "ok" | "active" | "late";
} {
  if (!startedAt) return { label: "Belum dimulai", tone: "active" };
  const start = new Date(startedAt.replace(" ", "T"));
  if (isNaN(start.getTime())) return { label: startedAt, tone: "active" };

  const end =
    status === "SELESAI" && completedAt
      ? new Date(completedAt.replace(" ", "T"))
      : new Date();

  const diffMs = Math.max(0, end.getTime() - start.getTime());
  const totalHours = Math.floor(diffMs / (1000 * 60 * 60));
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  const mins = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));

  const span =
    days > 0 ? `${days}h ${hours}j` : hours > 0 ? `${hours}j ${mins}m` : `${mins} mnt`;

  if (status === "SELESAI") {
    return { label: `Selesai dlm ${span}`, tone: "ok" };
  }
  return { label: `Durasi: ${span}`, tone: days >= 3 ? "late" : "active" };
}

export function delegationChainLabel(t: TaskItem): string {
  if (
    t.ownerRole === "senior_manager" &&
    t.delegatedByRole &&
    isHeadRole(t.delegatedByRole) &&
    isStaffRole(t.assignedToRole)
  ) {
    return `Delegasi: SM → ${ROLE_SHORT[t.delegatedByRole]} → ${ROLE_SHORT[t.assignedToRole]}`;
  }
  return `Delegasi: ${ROLE_SHORT[t.ownerRole]} → ${ROLE_SHORT[t.assignedToRole]}`;
}

export const INITIAL_TASKS: TaskItem[] = [
  // Senior Manager Pribadi
  {
    id: "TSK-001",
    ownerRole: "senior_manager",
    assignedToRole: "senior_manager",
    accepted: true,
    title: "Evaluasi Pencapaian Target Persiapan High Season (HS) Q4",
    pic: "Senior Manager Teknis",
    area: "Seluruh Wilayah",
    startedAt: "2026-12-27 09:00",
    dueDate: "2026-12-30",
    workDurationPlan: "3 Hari",
    completedAt: "",
    status: "PROSES",
    notes: "Fokus properti Jakarta & Yogyakarta",
  },
  // SM Delegasi -> Head 1 (MENUNGGU)
  {
    id: "TSK-002",
    ownerRole: "senior_manager",
    delegatedByRole: "senior_manager",
    assignedToRole: "head_1",
    accepted: false,
    title: "Percepatan Penyelesaian Aging SOD > 7 Hari Wilayah 1",
    pic: "Endarto (Head 1)",
    area: "Yogyakarta, Solo, Malang, SBY",
    startedAt: "",
    dueDate: "2026-12-31",
    workDurationPlan: "",
    completedAt: "",
    status: "MENUNGGU",
    notes: "Laporan progres harian via WAG",
  },
  // SM Delegasi -> Head 2 (MENUNGGU)
  {
    id: "TSK-003",
    ownerRole: "senior_manager",
    delegatedByRole: "senior_manager",
    assignedToRole: "head_2",
    accepted: false,
    title: "Koordinasi Vendor & Percepatan Properti Wilayah 2",
    pic: "Rian Andrianto (Head 2)",
    area: "Jakarta, Semarang, BJM, PLB",
    startedAt: "",
    dueDate: "2026-12-31",
    workDurationPlan: "",
    completedAt: "",
    status: "MENUNGGU",
    notes: "Prioritas properti Jakarta & Banjarmasin",
  },
  // 20 Contoh Output Produk (dibagi per setiap 3 hari: 29, 26, 23, 20, 17, 14, 11 Des 2026)
  // File Output: contoh PDF & Link saja
  // --- 2026-12-29 (3 task) ---
  {
    id: "TSK-101",
    ownerRole: "head_1",
    assignedToRole: "head_1",
    accepted: true,
    title: "Audit Kelengkapan Foto & Rekap Hasil Pengerjaan SOD Wilayah 1",
    pic: "Endarto (Head 1)",
    area: "D'PARAGON POGUNG B",
    startedAt: "2026-12-27 08:30",
    dueDate: "2026-12-29",
    workDurationPlan: "2 Hari",
    completedAt: "2026-12-29 11:30",
    approvedBySM: true,
    outputFiles: [
      {
        id: "FILE-101",
        name: "Laporan_Audit_SOD_Wilayah_1.pdf",
        kind: "pdf",
        url: "#",
        uploadedAt: "2026-12-29 11:30",
      },
      {
        id: "FILE-101B",
        name: "Link Spreadsheet SOD Wil 1",
        kind: "link",
        url: "https://docs.google.com/spreadsheets/d/1Tf947PccSoi_XvZ9qmvJq0jKElEQtTYu/edit",
        uploadedAt: "2026-12-29 11:30",
      },
    ],
    status: "SELESAI",
    notes: "Seluruh laporan status Selesai tervalidasi",
  },
  {
    id: "TSK-102",
    ownerRole: "senior_manager",
    delegatedByRole: "head_2",
    assignedToRole: "estimator",
    accepted: true,
    title: "RAB Final Perbaikan Plafond & Waterproofing Rooftop",
    pic: "Tim Estimator",
    area: "D'PARAGON MATRAMAN",
    startedAt: "2026-12-27 10:00",
    dueDate: "2026-12-29",
    workDurationPlan: "2 Hari",
    completedAt: "2026-12-29 10:15",
    approvedBySM: true,
    outputFiles: [
      {
        id: "FILE-102",
        name: "RAB_Waterproofing_Matraman_Final.pdf",
        kind: "pdf",
        url: "#",
        uploadedAt: "2026-12-29 10:15",
      },
      {
        id: "FILE-102B",
        name: "Link RAB Google Sheets",
        kind: "link",
        url: "https://docs.google.com/spreadsheets/d/1UC4znw0EdFWK4muHZxecdgoetOYAVJJ22f9j6Sgvj0s/edit",
        uploadedAt: "2026-12-29 10:20",
      },
    ],
    status: "SELESAI",
    notes: "Disetujui Senior Manager",
  },
  {
    id: "TSK-103",
    ownerRole: "senior_manager",
    assignedToRole: "senior_manager",
    accepted: true,
    title: "Rekap Target & Realisasi Persiapan High Season (HS) Q4",
    pic: "Senior Manager Teknis",
    area: "Seluruh Properti",
    startedAt: "2026-12-27 09:00",
    dueDate: "2026-12-29",
    workDurationPlan: "2 Hari",
    completedAt: "2026-12-29 09:45",
    approvedBySM: true,
    outputFiles: [
      {
        id: "FILE-103",
        name: "Link TARGET DAN PLAN HS Q4",
        kind: "link",
        url: "https://docs.google.com/spreadsheets/d/1UC4znw0EdFWK4muHZxecdgoetOYAVJJ22f9j6Sgvj0s/edit",
        uploadedAt: "2026-12-29 09:45",
      },
    ],
    status: "SELESAI",
    notes: "Database utama terverifikasi",
  },
  // --- 2026-12-26 (3 task) ---
  {
    id: "TSK-104",
    ownerRole: "head_2",
    delegatedByRole: "head_2",
    assignedToRole: "admin_2",
    accepted: true,
    title: "Rekap Penggantian Unit AC & Kompresor Area Jakarta",
    pic: "Admin 2",
    area: "D'PARAGON MENTENG",
    startedAt: "2026-12-24 09:00",
    dueDate: "2026-12-26",
    workDurationPlan: "2 Hari",
    completedAt: "2026-12-26 16:40",
    approvedBySM: true,
    outputFiles: [
      {
        id: "FILE-104",
        name: "Berita_Acara_Penggantian_AC_Menteng.pdf",
        kind: "pdf",
        url: "#",
        uploadedAt: "2026-12-26 16:40",
      },
    ],
    status: "SELESAI",
    notes: "Unit AC terpasang dan dites dingin",
  },
  {
    id: "TSK-105",
    ownerRole: "head_1",
    delegatedByRole: "head_1",
    assignedToRole: "estimator",
    accepted: true,
    title: "BoQ & RAB Pengecatan Ulang Fasad dan Koridor Lantai 1-3",
    pic: "Tim Estimator",
    area: "D'PARAGON SETURAN",
    startedAt: "2026-12-24 08:30",
    dueDate: "2026-12-26",
    workDurationPlan: "2 Hari",
    completedAt: "2026-12-26 15:10",
    approvedBySM: true,
    outputFiles: [
      {
        id: "FILE-105",
        name: "RAB_Pengecatan_Fasad_Seturan.pdf",
        kind: "pdf",
        url: "#",
        uploadedAt: "2026-12-26 15:10",
      },
      {
        id: "FILE-105B",
        name: "Link Drive Foto Kondisi Fasad",
        kind: "link",
        url: "https://drive.google.com",
        uploadedAt: "2026-12-26 15:12",
      },
    ],
    status: "SELESAI",
    notes: "RAB disetujui SM",
  },
  {
    id: "TSK-106",
    ownerRole: "head_1",
    delegatedByRole: "head_1",
    assignedToRole: "admin_1",
    accepted: true,
    title: "Verifikasi Stock Opname Material Plumbing & Kelistrikan",
    pic: "Admin 1",
    area: "D'PARAGON PERUMNAS",
    startedAt: "2026-12-25 09:00",
    dueDate: "2026-12-26",
    workDurationPlan: "1 Hari",
    completedAt: "2026-12-26 14:00",
    approvedBySM: true,
    outputFiles: [
      {
        id: "FILE-106",
        name: "Link Sheet Stock Opname Perumnas",
        kind: "link",
        url: "https://docs.google.com/spreadsheets/d/1UC4znw0EdFWK4muHZxecdgoetOYAVJJ22f9j6Sgvj0s/edit",
        uploadedAt: "2026-12-26 14:00",
      },
    ],
    status: "SELESAI",
    notes: "Selisih stok 0%",
  },
  // --- 2026-12-23 (3 task) ---
  {
    id: "TSK-107",
    ownerRole: "senior_manager",
    delegatedByRole: "head_2",
    assignedToRole: "head_2",
    accepted: true,
    title: "Laporan Inspeksi Panel Listrik Utama & Grounding",
    pic: "Rian Andrianto (Head 2)",
    area: "D'PARAGON BUKIT SARI",
    startedAt: "2026-12-21 09:00",
    dueDate: "2026-12-23",
    workDurationPlan: "2 Hari",
    completedAt: "2026-12-23 17:00",
    approvedBySM: true,
    outputFiles: [
      {
        id: "FILE-107",
        name: "Inspeksi_Panel_Listrik_BukitSari.pdf",
        kind: "pdf",
        url: "#",
        uploadedAt: "2026-12-23 17:00",
      },
      {
        id: "FILE-107B",
        name: "Link Dokumentasi Grounding",
        kind: "link",
        url: "https://drive.google.com",
        uploadedAt: "2026-12-23 17:05",
      },
    ],
    status: "SELESAI",
    notes: "Semua MCB dan grounding aman",
  },
  {
    id: "TSK-108",
    ownerRole: "head_1",
    delegatedByRole: "head_1",
    assignedToRole: "estimator",
    accepted: true,
    title: "Estimasi Biaya Renovasi Kamar Mandi & Ganti Keramik",
    pic: "Tim Estimator",
    area: "D'PARAGON KERTAJAYA",
    startedAt: "2026-12-21 10:30",
    dueDate: "2026-12-23",
    workDurationPlan: "2 Hari",
    completedAt: "2026-12-23 15:20",
    approvedBySM: true,
    outputFiles: [
      {
        id: "FILE-108",
        name: "RAB_Renovasi_KM_Kertajaya.pdf",
        kind: "pdf",
        url: "#",
        uploadedAt: "2026-12-23 15:20",
      },
    ],
    status: "SELESAI",
    notes: "Finalisasi harga material",
  },
  {
    id: "TSK-109",
    ownerRole: "head_2",
    delegatedByRole: "head_2",
    assignedToRole: "admin_2",
    accepted: true,
    title: "Rekap Laporan Kerusakan Berat & Aging > 14 Hari",
    pic: "Admin 2",
    area: "D'PARAGON BANJARMASIN",
    startedAt: "2026-12-22 08:00",
    dueDate: "2026-12-23",
    workDurationPlan: "1 Hari",
    completedAt: "2026-12-23 13:45",
    approvedBySM: true,
    outputFiles: [
      {
        id: "FILE-109",
        name: "Link Rekap Aging Banjarmasin",
        kind: "link",
        url: "https://docs.google.com/spreadsheets/d/1UC4znw0EdFWK4muHZxecdgoetOYAVJJ22f9j6Sgvj0s/edit",
        uploadedAt: "2026-12-23 13:45",
      },
    ],
    status: "SELESAI",
    notes: "Semua item aging terpetakan",
  },
  // --- 2026-12-20 (3 task) ---
  {
    id: "TSK-110",
    ownerRole: "head_1",
    assignedToRole: "head_1",
    accepted: true,
    title: "Pengecekan Pompa Booster & Tandon Air Atas",
    pic: "Endarto (Head 1)",
    area: "D'PARAGON SUHAT",
    startedAt: "2026-12-18 09:00",
    dueDate: "2026-12-20",
    workDurationPlan: "2 Hari",
    completedAt: "2026-12-20 16:30",
    approvedBySM: true,
    outputFiles: [
      {
        id: "FILE-110",
        name: "Checklist_Pompa_Air_Suhat.pdf",
        kind: "pdf",
        url: "#",
        uploadedAt: "2026-12-20 16:30",
      },
    ],
    status: "SELESAI",
    notes: "Tekanan air stabil",
  },
  {
    id: "TSK-111",
    ownerRole: "senior_manager",
    delegatedByRole: "head_2",
    assignedToRole: "estimator",
    accepted: true,
    title: "Komparasi Penawaran 3 Vendor Perbaikan Atap Baja Ringan",
    pic: "Tim Estimator",
    area: "D'PARAGON PALEMBANG",
    startedAt: "2026-12-18 10:00",
    dueDate: "2026-12-20",
    workDurationPlan: "2 Hari",
    completedAt: "2026-12-20 14:50",
    approvedBySM: true,
    outputFiles: [
      {
        id: "FILE-111",
        name: "Komparasi_Vendor_Atap_Palembang.pdf",
        kind: "pdf",
        url: "#",
        uploadedAt: "2026-12-20 14:50",
      },
      {
        id: "FILE-111B",
        name: "Link Penawaran 3 Vendor",
        kind: "link",
        url: "https://drive.google.com",
        uploadedAt: "2026-12-20 14:55",
      },
    ],
    status: "SELESAI",
    notes: "Vendor terpilih disetujui SM",
  },
  {
    id: "TSK-112",
    ownerRole: "head_1",
    delegatedByRole: "head_1",
    assignedToRole: "admin_1",
    accepted: true,
    title: "Validasi Klasifikasi Pekerjaan Ringan-Sedang-Berat",
    pic: "Admin 1",
    area: "D'PARAGON MANAHAN",
    startedAt: "2026-12-19 08:30",
    dueDate: "2026-12-20",
    workDurationPlan: "1 Hari",
    completedAt: "2026-12-20 12:15",
    approvedBySM: true,
    outputFiles: [
      {
        id: "FILE-112",
        name: "Link Klasifikasi Pekerjaan Solo",
        kind: "link",
        url: "https://docs.google.com/spreadsheets/d/1Tf947PccSoi_XvZ9qmvJq0jKElEQtTYu/edit",
        uploadedAt: "2026-12-20 12:15",
      },
    ],
    status: "SELESAI",
    notes: "100% data terklasifikasi",
  },
  // --- 2026-12-17 (3 task) ---
  {
    id: "TSK-113",
    ownerRole: "head_2",
    assignedToRole: "head_2",
    accepted: true,
    title: "Audit Sistem CCTV & Akses Pintu Utama Properti",
    pic: "Rian Andrianto (Head 2)",
    area: "D'PARAGON KEMANG",
    startedAt: "2026-12-15 09:00",
    dueDate: "2026-12-17",
    workDurationPlan: "2 Hari",
    completedAt: "2026-12-17 17:15",
    approvedBySM: true,
    outputFiles: [
      {
        id: "FILE-113",
        name: "Audit_CCTV_Akses_Kemang.pdf",
        kind: "pdf",
        url: "#",
        uploadedAt: "2026-12-17 17:15",
      },
    ],
    status: "SELESAI",
    notes: "Semua titik kamera aktif",
  },
  {
    id: "TSK-114",
    ownerRole: "head_1",
    delegatedByRole: "head_1",
    assignedToRole: "estimator",
    accepted: true,
    title: "RAB Penggantian Water Heater & Jalur Pipa Air Panas",
    pic: "Tim Estimator",
    area: "D'PARAGON UMS",
    startedAt: "2026-12-15 11:00",
    dueDate: "2026-12-17",
    workDurationPlan: "2 Hari",
    completedAt: "2026-12-17 15:00",
    approvedBySM: true,
    outputFiles: [
      {
        id: "FILE-114",
        name: "RAB_WaterHeater_UMS.pdf",
        kind: "pdf",
        url: "#",
        uploadedAt: "2026-12-17 15:00",
      },
    ],
    status: "SELESAI",
    notes: "Siap pengajuan PO",
  },
  {
    id: "TSK-115",
    ownerRole: "head_2",
    delegatedByRole: "head_2",
    assignedToRole: "admin_2",
    accepted: true,
    title: "Rekap Realisasi Maintenance Bulanan Area Semarang",
    pic: "Admin 2",
    area: "D'PARAGON BULUSAN",
    startedAt: "2026-12-16 09:00",
    dueDate: "2026-12-17",
    workDurationPlan: "1 Hari",
    completedAt: "2026-12-17 13:30",
    approvedBySM: true,
    outputFiles: [
      {
        id: "FILE-115",
        name: "Link Rekap Maintenance Bulusan",
        kind: "link",
        url: "https://docs.google.com/spreadsheets/d/1UC4znw0EdFWK4muHZxecdgoetOYAVJJ22f9j6Sgvj0s/edit",
        uploadedAt: "2026-12-17 13:30",
      },
    ],
    status: "SELESAI",
    notes: "Sesuai target bulanan",
  },
  // --- 2026-12-14 (3 task) ---
  {
    id: "TSK-116",
    ownerRole: "senior_manager",
    assignedToRole: "senior_manager",
    accepted: true,
    title: "Review SLA Penyelesaian Tiket Teknisi Wilayah 1 & 2",
    pic: "Senior Manager Teknis",
    area: "Seluruh Properti",
    startedAt: "2026-12-12 09:00",
    dueDate: "2026-12-14",
    workDurationPlan: "2 Hari",
    completedAt: "2026-12-14 16:50",
    approvedBySM: true,
    outputFiles: [
      {
        id: "FILE-116",
        name: "Laporan_SLA_Teknisi_Des2026.pdf",
        kind: "pdf",
        url: "#",
        uploadedAt: "2026-12-14 16:50",
      },
      {
        id: "FILE-116B",
        name: "Link Dashboard SLA Online",
        kind: "link",
        url: "https://docs.google.com/spreadsheets/d/1UC4znw0EdFWK4muHZxecdgoetOYAVJJ22f9j6Sgvj0s/edit",
        uploadedAt: "2026-12-14 16:52",
      },
    ],
    status: "SELESAI",
    notes: "Rata-rata SLA tercapai 92%",
  },
  {
    id: "TSK-117",
    ownerRole: "head_1",
    delegatedByRole: "head_1",
    assignedToRole: "admin_1",
    accepted: true,
    title: "Inventarisasi Aset Elektronik & Furniture Kamar",
    pic: "Admin 1",
    area: "D'PARAGON KALIURANG",
    startedAt: "2026-12-12 08:30",
    dueDate: "2026-12-14",
    workDurationPlan: "2 Hari",
    completedAt: "2026-12-14 14:20",
    approvedBySM: true,
    outputFiles: [
      {
        id: "FILE-117",
        name: "Link Inventaris Aset Kaliurang",
        kind: "link",
        url: "https://drive.google.com",
        uploadedAt: "2026-12-14 14:20",
      },
    ],
    status: "SELESAI",
    notes: "Data aset terupdate",
  },
  {
    id: "TSK-118",
    ownerRole: "head_2",
    delegatedByRole: "head_2",
    assignedToRole: "estimator",
    accepted: true,
    title: "RAB Perbaikan Saluran Drainase & Septictank",
    pic: "Tim Estimator",
    area: "D'PARAGON KARAWACI",
    startedAt: "2026-12-13 09:00",
    dueDate: "2026-12-14",
    workDurationPlan: "1 Hari",
    completedAt: "2026-12-14 11:40",
    approvedBySM: true,
    outputFiles: [
      {
        id: "FILE-118",
        name: "RAB_Drainase_Karawaci.pdf",
        kind: "pdf",
        url: "#",
        uploadedAt: "2026-12-14 11:40",
      },
    ],
    status: "SELESAI",
    notes: "RAB final tervalidasi",
  },
  // --- 2026-12-11 (2 task) ---
  {
    id: "TSK-119",
    ownerRole: "head_1",
    assignedToRole: "head_1",
    accepted: true,
    title: "Laporan Pemeriksaan Struktur & Retak Rambut Dinding",
    pic: "Endarto (Head 1)",
    area: "D'PARAGON IGEN",
    startedAt: "2026-12-09 09:00",
    dueDate: "2026-12-11",
    workDurationPlan: "2 Hari",
    completedAt: "2026-12-11 16:10",
    approvedBySM: true,
    outputFiles: [
      {
        id: "FILE-119",
        name: "Inspeksi_Struktur_Ijen_Malang.pdf",
        kind: "pdf",
        url: "#",
        uploadedAt: "2026-12-11 16:10",
      },
      {
        id: "FILE-119B",
        name: "Link Foto Titik Perbaikan Ijen",
        kind: "link",
        url: "https://drive.google.com",
        uploadedAt: "2026-12-11 16:15",
      },
    ],
    status: "SELESAI",
    notes: "Aman secara struktural, perlu acian ulang",
  },
  {
    id: "TSK-120",
    ownerRole: "head_2",
    delegatedByRole: "head_2",
    assignedToRole: "admin_2",
    accepted: true,
    title: "Rekap Pembelian Sparepart & Evaluasi Biaya Teknis",
    pic: "Admin 2",
    area: "D'PARAGON MERR",
    startedAt: "2026-12-10 08:30",
    dueDate: "2026-12-11",
    workDurationPlan: "1 Hari",
    completedAt: "2026-12-11 14:00",
    approvedBySM: true,
    outputFiles: [
      {
        id: "FILE-120",
        name: "Rekap_Sparepart_MERR_Des2026.pdf",
        kind: "pdf",
        url: "#",
        uploadedAt: "2026-12-11 14:00",
      },
    ],
    status: "SELESAI",
    notes: "Sesuai pagu anggaran bulanan",
  },
  // Head 1 Delegasi -> Admin 1 (MENUNGGU)
  {
    id: "TSK-005",
    ownerRole: "head_1",
    delegatedByRole: "head_1",
    assignedToRole: "admin_1",
    accepted: false,
    title: "Rekap Laporan Double Input & Validasi Status SOD Wil 1",
    pic: "Admin 1",
    area: "Yogyakarta & Solo",
    startedAt: "",
    dueDate: "2026-12-30",
    workDurationPlan: "",
    completedAt: "",
    status: "MENUNGGU",
    notes: "Cocokkan dengan data DATABASE terbaru",
  },
  // Head 2 Delegasi -> Estimator (Sudah diterima -> masuk Tugas Pribadi)
  {
    id: "TSK-006",
    ownerRole: "head_2",
    delegatedByRole: "head_2",
    assignedToRole: "estimator",
    accepted: true,
    title: "Validasi RAB Perbaikan Plafond & Waterproofing Jakarta",
    pic: "Tim Estimator",
    area: "D'PARAGON MATRAMAN",
    startedAt: "2026-12-28 11:00",
    dueDate: "2026-12-31",
    workDurationPlan: "2 Hari",
    completedAt: "",
    status: "REVISI",
    notes: "Revisi ukuran volume m2 sebelum pengajuan finance",
  },
  // Admin 2 Pribadi
  {
    id: "TSK-007",
    ownerRole: "admin_2",
    assignedToRole: "admin_2",
    accepted: true,
    title: "Update Rekap Progress Mingguan Wilayah 2",
    pic: "Admin 2",
    area: "Jakarta & Semarang",
    startedAt: "2026-12-29 08:00",
    dueDate: "2026-12-29",
    workDurationPlan: "4 Jam",
    completedAt: "",
    status: "PROSES",
    notes: "Persiapan rapat mingguan",
  },
];

export const STORAGE_KEY = "montek_tasks_v10";

interface Props {
  activeSubPage: TaskSubPage;
}

export const TaskView: React.FC<Props> = ({ activeSubPage }) => {
  const [tasks, setTasks] = useState<TaskItem[]>(() => {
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
  });

  const [viewScope, setViewScope] = useState<"ALL" | TaskRole>(activeSubPage);
  const [activeTab, setActiveTab] = useState<TaskTab>("pribadi");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [addModalOpen, setAddModalOpen] = useState(false);

  // Task Detail / Accept / Forward / Confirmation Pop-up
  const [selectedTask, setSelectedTask] = useState<TaskItem | null>(null);
  const [confirmStatus, setConfirmStatus] = useState<TaskStatus>("PROSES");
  const [confirmNotes, setConfirmNotes] = useState<string>("");
  const [confirmDurationPlan, setConfirmDurationPlan] = useState<string>("");
  const [confirmDueDate, setConfirmDueDate] = useState<string>("");
  const [confirmFiles, setConfirmFiles] = useState<OutputFile[]>([]);
  const [linkTitleInput, setLinkTitleInput] = useState<string>("");
  const [linkUrlInput, setLinkUrlInput] = useState<string>("");
  const confirmPdfInputRef = useRef<HTMLInputElement | null>(null);
  const addPdfInputRef = useRef<HTMLInputElement | null>(null);
  // Specifically for Head 1 / Head 2 receiving a task from SM:
  const [headAction, setHeadAction] = useState<"sendiri" | "teruskan">("sendiri");
  const [forwardTargetRole, setForwardTargetRole] = useState<TaskRole>("admin_1");
  const [forwardPic, setForwardPic] = useState<string>("");

  const directSubordinates = getDirectSubordinates(activeSubPage);

  const [newTask, setNewTask] = useState<{
    isDelegation: boolean;
    delegateTo: TaskRole;
    title: string;
    pic: string;
    area: string;
    startedAt: string;
    dueDate: string;
    workDurationPlan: string;
    notes: string;
    outputFiles: OutputFile[];
  }>({
    isDelegation: false,
    delegateTo: directSubordinates[0] || activeSubPage,
    title: "",
    pic: "",
    area: "",
    startedAt: nowDateTime(),
    dueDate: new Date().toISOString().slice(0, 10),
    workDurationPlan: "",
    notes: "",
    outputFiles: [],
  });
  const [newLinkUrl, setNewLinkUrl] = useState("");

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  }, [tasks]);

  useEffect(() => {
    setViewScope(activeSubPage);
    setActiveTab("pribadi");
    setStatusFilter("ALL");
    setSearch("");
  }, [activeSubPage]);

  const openTaskDetailModal = (t: TaskItem) => {
    setSelectedTask(t);
    const isPendingAcceptance = t.ownerRole !== t.assignedToRole && !t.accepted;
    setConfirmStatus(isPendingAcceptance ? "DITERIMA" : t.status);
    setConfirmNotes(t.notes || "");
    setConfirmDurationPlan(t.workDurationPlan || "");
    setConfirmDueDate(t.dueDate || "");
    setConfirmFiles(t.outputFiles || []);
    setLinkTitleInput("");
    setLinkUrlInput("");
    setHeadAction("sendiri");
    setForwardTargetRole("admin_1");
    setForwardPic("");
  };

  const handleConfirmPickPdf = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const blobUrl = URL.createObjectURL(f);
    setConfirmFiles((prev) => [
      ...prev,
      {
        id: `FILE-${Date.now()}`,
        name: f.name,
        kind: "pdf",
        url: blobUrl,
        uploadedAt: nowDateTime(),
      },
    ]);
    e.target.value = "";
  };

  const handleConfirmAddLink = () => {
    const url = linkUrlInput.trim();
    if (!url) return;
    const name = linkTitleInput.trim() || url;
    setConfirmFiles((prev) => [
      ...prev,
      {
        id: `FILE-${Date.now()}`,
        name,
        kind: "link",
        url,
        uploadedAt: nowDateTime(),
      },
    ]);
    setLinkTitleInput("");
    setLinkUrlInput("");
  };

  const handleAddModalPickPdf = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const blobUrl = URL.createObjectURL(f);
    setNewTask((p) => ({
      ...p,
      outputFiles: [
        ...p.outputFiles,
        {
          id: `FILE-${Date.now()}`,
          name: f.name,
          kind: "pdf",
          url: blobUrl,
          uploadedAt: nowDateTime(),
        },
      ],
    }));
    e.target.value = "";
  };

  const handleAddModalAddLink = () => {
    const url = newLinkUrl.trim();
    if (!url) return;
    setNewTask((p) => ({
      ...p,
      outputFiles: [
        ...p.outputFiles,
        {
          id: `FILE-${Date.now()}`,
          name: url,
          kind: "link",
          url,
          uploadedAt: nowDateTime(),
        },
      ],
    }));
    setNewLinkUrl("");
  };

  const handleSaveTaskConfirmation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTask) return;
    const isDelegated = selectedTask.ownerRole !== selectedTask.assignedToRole;
    const isPendingAcceptance = isDelegated && !selectedTask.accepted;
    const isOwner = activeSubPage === selectedTask.ownerRole;
    const isMiddleHead =
      isHeadRole(activeSubPage) && selectedTask.delegatedByRole === activeSubPage;
    const isAssignee = activeSubPage === selectedTask.assignedToRole;

    // 1) Pending delegated task: ONLY assignee can act
    if (isPendingAcceptance) {
      if (!isAssignee) {
        setSelectedTask(null);
        return;
      }

      // Head 1 / Head 2 forwarding task from SM -> Admin 1 / Admin 2 / Estimator
      if (isHeadRole(activeSubPage) && headAction === "teruskan") {
        setTasks((prev) =>
          prev.map((t) =>
            t.id === selectedTask.id
              ? {
                  ...t,
                  delegatedByRole: activeSubPage,
                  assignedToRole: forwardTargetRole,
                  accepted: false, // SM & Head tetap menunggu hingga pelaksana mengisi waktu pengerjaan
                  status: "MENUNGGU",
                  pic: forwardPic.trim() || ROLE_SHORT[forwardTargetRole],
                  dueDate: confirmDueDate || t.dueDate,
                  notes: confirmNotes.trim(),
                }
              : t
          )
        );
        setSelectedTask(null);
        return;
      }

      // Accepted directly (Head mengerjakan sendiri OR Admin 1/Admin 2/Estimator menerima & mengisi waktu pengerjaan)
      setTasks((prev) =>
        prev.map((t) =>
          t.id === selectedTask.id
            ? {
                ...t,
                accepted: true,
                status: "DITERIMA",
                startedAt: t.startedAt || nowDateTime(),
                workDurationPlan: confirmDurationPlan.trim() || t.workDurationPlan,
                dueDate: confirmDueDate || t.dueDate,
                notes: confirmNotes.trim(),
              }
            : t
        )
      );
      setSelectedTask(null);
      return;
    }

    // 2) Accepted delegated task: SM (final validator) / owner / forwarding Head validates status; assignee updates progress/notes
    const isSM = activeSubPage === "senior_manager";
    if (isDelegated) {
      const canValidate = isSM || isOwner || isMiddleHead;
      if (!canValidate && !isAssignee) {
        setSelectedTask(null);
        return;
      }
      setTasks((prev) =>
        prev.map((t) => {
          if (t.id !== selectedTask.id) return t;
          const nextStatus = canValidate ? confirmStatus : t.status;
          const isFinalSM = isSM && nextStatus === "SELESAI";
          return {
            ...t,
            status: nextStatus,
            approvedBySM: isFinalSM ? true : nextStatus === "SELESAI" ? t.approvedBySM : false,
            outputFiles: confirmFiles,
            workDurationPlan: confirmDurationPlan.trim(),
            dueDate: confirmDueDate || t.dueDate,
            notes: confirmNotes.trim(),
            completedAt:
              nextStatus === "SELESAI" ? t.completedAt || nowDateTime() : "",
          };
        })
      );
      setSelectedTask(null);
      return;
    }

    // 3) Pure personal task: owner can edit, AND Senior Manager can validate SELESAI to Output Produk
    if (!isOwner && !isSM) {
      setSelectedTask(null);
      return;
    }
    setTasks((prev) =>
      prev.map((t) =>
        t.id === selectedTask.id
          ? {
              ...t,
              status: confirmStatus,
              approvedBySM:
                isSM && confirmStatus === "SELESAI"
                  ? true
                  : confirmStatus === "SELESAI"
                  ? t.approvedBySM
                  : false,
              outputFiles: confirmFiles,
              workDurationPlan: confirmDurationPlan.trim(),
              dueDate: confirmDueDate || t.dueDate,
              notes: confirmNotes.trim(),
              completedAt:
                confirmStatus === "SELESAI" ? t.completedAt || nowDateTime() : "",
            }
          : t
      )
    );
    setSelectedTask(null);
  };

  const deleteTask = (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
  };

  const openAddModal = () => {
    const subs = getDirectSubordinates(activeSubPage);
    const isDeleg = activeTab === "delegasi" && subs.length > 0;
    setNewTask({
      isDelegation: isDeleg,
      delegateTo: subs[0] || activeSubPage,
      title: "",
      pic: "",
      area: "",
      startedAt: nowDateTime(),
      dueDate: new Date().toISOString().slice(0, 10),
      workDurationPlan: "",
      notes: "",
      outputFiles: [],
    });
    setNewLinkUrl("");
    setAddModalOpen(true);
  };

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTask.title.trim()) return;

    const targetRole: TaskRole =
      newTask.isDelegation && directSubordinates.length > 0
        ? newTask.delegateTo
        : activeSubPage;
    const isDelegated = targetRole !== activeSubPage;

    const item: TaskItem = {
      id: `TSK-${String(Date.now()).slice(-4)}`,
      ownerRole: activeSubPage,
      delegatedByRole: isDelegated ? activeSubPage : undefined,
      assignedToRole: targetRole,
      accepted: !isDelegated,
      title: newTask.title.trim(),
      pic: newTask.pic.trim() || ROLE_SHORT[targetRole],
      area: newTask.area.trim() || "-",
      startedAt: isDelegated ? "" : newTask.startedAt || nowDateTime(),
      dueDate: newTask.dueDate,
      workDurationPlan: isDelegated ? "" : newTask.workDurationPlan.trim(),
      completedAt: "",
      outputFiles: newTask.outputFiles,
      status: isDelegated ? "MENUNGGU" : "PROSES",
      notes: newTask.notes.trim(),
    };

    setTasks((prev) => [item, ...prev]);
    setAddModalOpen(false);
  };

  const scopeOptions: { id: "ALL" | TaskRole; label: string }[] = (() => {
    if (activeTab === "delegasi") {
      if (activeSubPage === "senior_manager") {
        return [
          { id: "ALL", label: "Semua" },
          { id: "head_1", label: "Head 1" },
          { id: "head_2", label: "Head 2" },
        ];
      }
      if (isHeadRole(activeSubPage)) {
        return [
          { id: "ALL", label: "Semua" },
          { id: "admin_1", label: "Admin 1" },
          { id: "admin_2", label: "Admin 2" },
          { id: "estimator", label: "Estimator" },
        ];
      }
      return [];
    }
    if (activeSubPage === "senior_manager") {
      return [
        { id: "ALL", label: "Semua" },
        { id: "senior_manager", label: "Senior Manager" },
        { id: "head_1", label: "Head 1" },
        { id: "head_2", label: "Head 2" },
        { id: "admin_1", label: "Admin 1" },
        { id: "admin_2", label: "Admin 2" },
        { id: "estimator", label: "Estimator" },
      ];
    }
    if (isHeadRole(activeSubPage)) {
      return [
        { id: "ALL", label: "Semua" },
        { id: activeSubPage, label: ROLE_SHORT[activeSubPage] },
        { id: "admin_1", label: "Admin 1" },
        { id: "admin_2", label: "Admin 2" },
        { id: "estimator", label: "Estimator" },
      ];
    }
    // Admin 1, Admin 2, Estimator -> tidak ada filter monitoring (hanya dirinya sendiri)
    return [];
  })();

  useEffect(() => {
    if (scopeOptions.length > 0 && !scopeOptions.some((o) => o.id === viewScope)) {
      setViewScope("ALL");
    }
  }, [activeTab, activeSubPage, viewScope, scopeOptions]);

  const tabsForPage: { id: TaskTab; label: string; icon: React.ReactNode }[] =
    activeSubPage === "senior_manager"
      ? [
          { id: "pribadi", label: "Tugas Pribadi", icon: <User className="w-3.5 h-3.5" /> },
          { id: "delegasi", label: "Delegasi Tugas", icon: <Send className="w-3.5 h-3.5" /> },
        ]
      : isHeadRole(activeSubPage)
      ? [
          { id: "pribadi", label: "Tugas Pribadi", icon: <User className="w-3.5 h-3.5" /> },
          { id: "diterima", label: "Tugas Diterima", icon: <Inbox className="w-3.5 h-3.5" /> },
          { id: "delegasi", label: "Delegasi Tugas", icon: <Send className="w-3.5 h-3.5" /> },
        ]
      : [
          { id: "pribadi", label: "Tugas Pribadi", icon: <User className="w-3.5 h-3.5" /> },
          { id: "diterima", label: "Tugas Diterima", icon: <Inbox className="w-3.5 h-3.5" /> },
        ];

  const isInvolvedWithRole = (t: TaskItem, role: TaskRole) =>
    t.ownerRole === role || t.delegatedByRole === role || t.assignedToRole === role;

  const getScopedPool = (): TaskItem[] => {
    if (viewScope === "ALL") {
      if (activeSubPage === "senior_manager") return tasks;
      if (isHeadRole(activeSubPage)) {
        return tasks.filter(
          (t) =>
            isInvolvedWithRole(t, activeSubPage) ||
            STAFF_ROLES.some((sr) => isInvolvedWithRole(t, sr))
        );
      }
    }
    return tasks.filter((t) => isInvolvedWithRole(t, viewScope as TaskRole));
  };

  const getTasksForScopeAndTab = (tab: TaskTab): TaskItem[] => {
    if (tab === "delegasi") {
      const pendingDeleg = tasks.filter(
        (t) =>
          !t.accepted &&
          t.ownerRole !== t.assignedToRole &&
          (t.ownerRole === activeSubPage || t.delegatedByRole === activeSubPage)
      );
      if (viewScope === "ALL" || viewScope === activeSubPage) {
        return pendingDeleg;
      }
      return pendingDeleg.filter(
        (t) => t.assignedToRole === viewScope || t.delegatedByRole === viewScope
      );
    }

    if (tab === "diterima") {
      const targetRole = viewScope === "ALL" ? activeSubPage : viewScope;
      return tasks.filter(
        (t) => !t.accepted && t.assignedToRole === targetRole && t.ownerRole !== targetRole
      );
    }

    const pool = getScopedPool();
    // Tugas yang sudah dichecklist SELESAI oleh SM otomatis berpindah ke Output Produk
    return pool.filter((t) => t.accepted && !(t.status === "SELESAI" && t.approvedBySM));
  };

  const baseTasks: TaskItem[] = getTasksForScopeAndTab(activeTab);

  const visibleTasks = baseTasks.filter((t) => {
    if (statusFilter !== "ALL" && t.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const hay = `${t.id} ${t.title} ${t.pic} ${t.area} ${t.notes}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const statusBadgeSingle = (s: TaskStatus) => {
    if (s === "SELESAI") return "bg-emerald-100 text-emerald-800 border-emerald-200";
    if (s === "REVISI") return "bg-rose-100 text-rose-700 border-rose-200";
    if (s === "DITERIMA") return "bg-blue-100 text-blue-700 border-blue-200";
    if (s === "MENUNGGU") return "bg-slate-100 text-slate-600 border-slate-300";
    return "bg-amber-100 text-amber-800 border-amber-200";
  };

  const statusPillStyle = (s: TaskStatus, active: boolean) => {
    if (!active) return "bg-white text-slate-500 border-slate-200 hover:bg-slate-50";
    if (s === "SELESAI") return "bg-emerald-600 text-white border-emerald-600 shadow-xs";
    if (s === "REVISI") return "bg-rose-600 text-white border-rose-600 shadow-xs";
    if (s === "DITERIMA") return "bg-blue-600 text-white border-blue-600 shadow-xs";
    return "bg-amber-500 text-white border-amber-500 shadow-xs";
  };

  return (
    <div className="h-full flex flex-col bg-slate-50">
      {/* Header */}
      <div className="bg-white border-b border-slate-200 px-6 pt-4 pb-3 space-y-3 shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-extrabold tracking-wide text-slate-900">
            {ROLE_TITLES[activeSubPage]}
          </h2>

          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-navy-700 hover:bg-navy-800 text-white text-xs font-semibold shadow-sm transition"
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah Tugas
          </button>
        </div>

        {/* Chevron Tabs — hide notification badge when count === 0 */}
        <div className="inline-flex flex-wrap items-center filter drop-shadow-xs">
          {tabsForPage.map((tab, idx) => {
            const count = getTasksForScopeAndTab(tab.id).length;
            const isActive = activeTab === tab.id;
            const isFirst = idx === 0;
            const clipPath = isFirst
              ? "polygon(0 0, calc(100% - 14px) 0, 100% 50%, calc(100% - 14px) 100%, 0 100%)"
              : "polygon(0 0, calc(100% - 14px) 0, 100% 50%, calc(100% - 14px) 100%, 0 100%, 14px 50%)";

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  setStatusFilter("ALL");
                }}
                style={{ clipPath, zIndex: tabsForPage.length - idx }}
                className={`relative inline-flex items-center justify-center gap-2 h-9 w-[178px] text-xs font-semibold transition ${
                  isFirst ? "pl-3 pr-5 rounded-l-lg" : "-ml-2.5 pl-6 pr-5"
                } ${
                  isActive
                    ? "bg-navy-700 text-white"
                    : "bg-slate-200/80 text-slate-600 hover:bg-slate-300/80 hover:text-slate-900"
                }`}
              >
                {tab.icon}
                <span className="whitespace-nowrap">{tab.label}</span>
                {count > 0 && (
                  <span
                    className={`min-w-[20px] h-5 px-1.5 inline-flex items-center justify-center rounded-full text-[10px] font-bold tabular-nums leading-none ${
                      isActive ? "bg-white/20 text-white" : "bg-white text-slate-700"
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Scope Selector below chevron tabs */}
        {scopeOptions.length > 0 && (
          <div className="pt-0.5">
            <div className="inline-flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-lg border border-slate-200">
              <Users className="w-3.5 h-3.5 text-slate-400 ml-1.5 mr-0.5" />
              {scopeOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setViewScope(opt.id);
                    setStatusFilter("ALL");
                  }}
                  className={`px-3 py-1 rounded-md text-[11px] font-semibold transition ${
                    viewScope === opt.id
                      ? "bg-navy-700 text-white shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-6">
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari judul tugas, PIC, properti, catatan..."
                className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-600"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(["ALL", "MENUNGGU", "PROSES", "DITERIMA", "REVISI"] as const).map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition ${
                      statusFilter === st
                        ? "bg-navy-700 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {st === "ALL" ? "Semua" : st}
                  </button>
                )
              )}
            </div>
          </div>

          {visibleTasks.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-400">
              {activeTab === "delegasi"
                ? "Tidak ada delegasi tugas yang menunggu waktu pengerjaan."
                : activeTab === "diterima"
                ? "Tidak ada tugas baru yang menunggu konfirmasi."
                : "Belum ada tugas pada tampilan ini. Klik + Tambah Tugas untuk membuat baru."}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <div className="min-w-[760px]">
                {/* Clean Table Header */}
                <div className="grid grid-cols-[2.6fr_1.1fr_1.2fr_110px_40px] gap-3 px-5 py-2.5 bg-navy-700 text-white text-[11px] font-semibold uppercase tracking-wide">
                  <div>Tugas</div>
                  <div>PIC</div>
                  <div>Waktu & Target</div>
                  <div className="text-center">Status</div>
                  <div />
                </div>

                {/* Clean Scannable Rows */}
                <div className="divide-y divide-slate-100">
                  {visibleTasks.map((t, idx) => {
                    const isDelegated = t.ownerRole !== t.assignedToRole;
                    const dur = formatDuration(t.startedAt, t.completedAt, t.status);

                    return (
                      <div
                        key={t.id}
                        onClick={() => openTaskDetailModal(t)}
                        title="Klik untuk melihat detail, catatan & konfirmasi status"
                        className={`group grid grid-cols-[2.6fr_1.1fr_1.2fr_110px_40px] gap-3 items-center px-5 py-3.5 hover:bg-blue-50/50 transition cursor-pointer ${
                          idx % 2 === 0 ? "bg-white" : "bg-slate-50/50"
                        }`}
                      >
                        {/* Col 1: Title + clean 1-line subtitle */}
                        <div className="flex items-start gap-2.5 min-w-0">
                          <div className="mt-0.5 shrink-0">
                            {t.status === "SELESAI" ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                            ) : t.status === "REVISI" ? (
                              <RotateCcw className="w-4 h-4 text-rose-500" />
                            ) : (
                              <Clock className="w-4 h-4 text-amber-500" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div
                              className={`text-xs font-bold truncate ${
                                t.status === "SELESAI"
                                  ? "line-through text-slate-400"
                                  : "text-slate-800"
                              }`}
                              title={t.title}
                            >
                              {t.title}
                            </div>
                            <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-500 truncate">
                              {isDelegated ? (
                                <span className="text-sky-700 font-semibold shrink-0">
                                  {delegationChainLabel(t).replace("Delegasi: ", "")}
                                </span>
                              ) : (
                                <span className="text-slate-500 font-medium shrink-0">
                                  {ROLE_SHORT[t.ownerRole]}
                                </span>
                              )}
                              {t.area && t.area !== "-" && (
                                <span className="truncate text-slate-400">• {t.area}</span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Col 2: PIC */}
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-700 truncate" title={t.pic}>
                            {t.pic}
                          </div>
                        </div>

                        {/* Col 3: Waktu & Target */}
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-700 tabular-nums truncate">
                            {t.dueDate || "-"}
                            {t.workDurationPlan && (
                              <span className="ml-1.5 text-[11px] font-normal text-slate-500">
                                ({t.workDurationPlan})
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 text-[10px] truncate">
                            {t.accepted ? (
                              <span
                                className={`inline-flex items-center gap-1 font-semibold ${
                                  dur.tone === "ok"
                                    ? "text-emerald-700"
                                    : dur.tone === "late"
                                    ? "text-rose-600"
                                    : "text-blue-600"
                                }`}
                              >
                                <Timer className="w-3 h-3 shrink-0" />
                                {dur.label}
                              </span>
                            ) : (
                              <span className="text-amber-600 font-medium">
                                Menunggu {ROLE_SHORT[t.assignedToRole]}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Col 4: Status Badge */}
                        <div className="flex justify-center">
                          <span
                            className={`px-3 py-1 rounded-full text-[10px] font-bold border ${statusBadgeSingle(
                              t.status
                            )}`}
                          >
                            {t.status}
                          </span>
                        </div>

                        {/* Col 5: Subtle Delete on Hover */}
                        <div className="flex justify-center">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              deleteTask(t.id);
                            }}
                            title="Hapus Tugas"
                            className="p-1.5 rounded-lg text-slate-300 group-hover:text-slate-400 hover:!text-rose-600 hover:bg-rose-50 transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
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

      {/* Task Detail / Accept / Forward / Confirmation Pop-up */}
      {selectedTask &&
        (() => {
          const isDelegated = selectedTask.ownerRole !== selectedTask.assignedToRole;
          const isPendingAcceptance = isDelegated && !selectedTask.accepted;
          const isOwner = activeSubPage === selectedTask.ownerRole;
          const isMiddleHead =
            isHeadRole(activeSubPage) && selectedTask.delegatedByRole === activeSubPage;
          const isAssignee = activeSubPage === selectedTask.assignedToRole;

          const isHeadDecision =
            isPendingAcceptance && isHeadRole(activeSubPage) && isAssignee;
          const isStaffAccept =
            isPendingAcceptance && isStaffRole(activeSubPage) && isAssignee;

          const isSM = activeSubPage === "senior_manager";
          const canAccept = isHeadDecision || isStaffAccept;
          const canChangeStatus =
            canAccept ||
            (!isPendingAcceptance && (isSM || (isDelegated && (isOwner || isMiddleHead)) || (!isDelegated && isOwner)));
          const canEditNotesOrPlan =
            canChangeStatus || (!isPendingAcceptance && isDelegated && isAssignee);

          const choices: TaskStatus[] = isDelegated
            ? ["DITERIMA", "REVISI", "SELESAI"]
            : ["PROSES", "REVISI", "SELESAI"];

          const lockMessage =
            isPendingAcceptance && !isAssignee
              ? `Menunggu ${ROLE_SHORT[selectedTask.assignedToRole]} menerima tugas & mengisi waktu pengerjaan. Hanya penerima tugas yang dapat memproses tahap ini.`
              : !isPendingAcceptance && isDelegated && isAssignee && !isOwner && !isMiddleHead
              ? `Status akhir divalidasi oleh atasan (${ROLE_SHORT[selectedTask.ownerRole]}). Anda dapat memperbarui catatan progres.`
              : !canEditNotesOrPlan
              ? `Mode pantau (read-only). Tugas ini dikelola oleh ${ROLE_SHORT[selectedTask.ownerRole]}.`
              : null;

          const dur = formatDuration(
            selectedTask.startedAt,
            selectedTask.completedAt,
            selectedTask.status
          );

          return (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
              onClick={() => setSelectedTask(null)}
            >
              <div
                className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="px-5 py-3.5 bg-navy-700 text-white flex items-center justify-between">
                  <div>
                    <div className="text-[10px] text-sky-300 font-semibold uppercase tracking-wider">
                      {selectedTask.id} •{" "}
                      {isDelegated
                        ? delegationChainLabel(selectedTask)
                        : `Tugas Pribadi (${ROLE_SHORT[selectedTask.ownerRole]})`}
                    </div>
                    <h3 className="text-sm font-bold leading-snug mt-0.5">
                      {isHeadDecision
                        ? "Tindak Lanjut Tugas dari Senior Manager"
                        : isStaffAccept
                        ? "Konfirmasi Penerimaan Tugas"
                        : canChangeStatus
                        ? "Konfirmasi & Keterangan Tugas"
                        : "Detail Tugas"}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedTask(null)}
                    className="p-1 rounded hover:bg-white/10"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <form onSubmit={handleSaveTaskConfirmation} className="p-5 space-y-4">
                  <div className="bg-slate-50 rounded-xl border border-slate-200 p-3.5 space-y-1.5">
                    <div className="text-xs font-bold text-slate-900">{selectedTask.title}</div>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[11px] text-slate-600 pt-1">
                      <div>
                        PIC: <strong className="text-slate-800">{selectedTask.pic}</strong>
                      </div>
                      <div>
                        Area: <strong className="text-slate-800">{selectedTask.area}</strong>
                      </div>
                      {selectedTask.startedAt && (
                        <div>
                          Mulai:{" "}
                          <strong className="text-slate-800">{selectedTask.startedAt}</strong>
                        </div>
                      )}
                      <div>
                        Target:{" "}
                        <strong className="text-slate-800">{selectedTask.dueDate || "-"}</strong>
                      </div>
                      {selectedTask.accepted && (
                        <div>
                          Durasi: <strong className="text-navy-700">{dur.label}</strong>
                        </div>
                      )}
                      {selectedTask.completedAt && (
                        <div>
                          Selesai:{" "}
                          <strong className="text-emerald-700">{selectedTask.completedAt}</strong>
                        </div>
                      )}
                    </div>
                  </div>

                  {lockMessage && (
                    <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-[11px] font-medium text-amber-800">
                      {lockMessage}
                    </div>
                  )}

                  {/* HEAD 1 / HEAD 2 DECISION: Dikerjakan Sendiri vs Teruskan ke Tim */}
                  {isHeadDecision && (
                    <div className="space-y-3">
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600">
                        Pilih Tindakan {ROLE_SHORT[activeSubPage]} *
                      </label>
                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() => setHeadAction("sendiri")}
                          className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-bold border transition cursor-pointer ${
                            headAction === "sendiri"
                              ? "bg-navy-700 text-white border-navy-700 shadow-xs"
                              : "bg-white text-slate-600 border-slate-300 hover:bg-slate-50"
                          }`}
                        >
                          <User className="w-3.5 h-3.5" />
                          Dikerjakan Sendiri
                        </button>
                        <button
                          type="button"
                          onClick={() => setHeadAction("teruskan")}
                          className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-bold border transition cursor-pointer ${
                            headAction === "teruskan"
                              ? "bg-sky-600 text-white border-sky-600 shadow-xs"
                              : "bg-white text-slate-600 border-slate-300 hover:bg-slate-50"
                          }`}
                        >
                          <ArrowRight className="w-3.5 h-3.5" />
                          Teruskan ke Tim
                        </button>
                      </div>

                      {headAction === "teruskan" ? (
                        <div className="space-y-2.5 bg-sky-50/70 border border-sky-200 rounded-xl p-3">
                          <p className="text-[11px] text-sky-800">
                            Tugas diteruskan ke pelaksana. Status di{" "}
                            <strong>Senior Manager</strong> &{" "}
                            <strong>{ROLE_SHORT[activeSubPage]}</strong> tetap menunggu hingga
                            pelaksana menerima dan mengisi waktu pengerjaan.
                          </p>
                          <div className="grid grid-cols-2 gap-2.5">
                            <div>
                              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                Teruskan Ke *
                              </label>
                              <select
                                value={forwardTargetRole}
                                onChange={(e) => setForwardTargetRole(e.target.value as TaskRole)}
                                className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                              >
                                <option value="admin_1">Admin 1</option>
                                <option value="admin_2">Admin 2</option>
                                <option value="estimator">Estimator</option>
                              </select>
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                Nama PIC
                              </label>
                              <input
                                type="text"
                                value={forwardPic}
                                onChange={(e) => setForwardPic(e.target.value)}
                                placeholder="Opsional"
                                className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                              />
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                              Waktu Pengerjaan *
                            </label>
                            <input
                              type="text"
                              required
                              value={confirmDurationPlan}
                              onChange={(e) => setConfirmDurationPlan(e.target.value)}
                              placeholder="Contoh: 2 Hari / 4 Jam"
                              className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-600"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                              Target Selesai
                            </label>
                            <input
                              type="date"
                              value={confirmDueDate}
                              onChange={(e) => setConfirmDueDate(e.target.value)}
                              className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-600"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* ADMIN 1 / ADMIN 2 / ESTIMATOR ACCEPTANCE */}
                  {isStaffAccept && (
                    <div className="space-y-3">
                      <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                          Status Penerimaan
                        </label>
                        <div className="py-2 rounded-lg text-center text-xs font-bold bg-blue-600 text-white">
                          DITERIMA
                        </div>
                        <p className="text-[11px] text-slate-500 mt-1.5">
                          Isi waktu pengerjaan Anda di bawah. Setelah diterima, tugas otomatis
                          masuk ke <strong>Tugas Pribadi</strong>.
                        </p>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                            Waktu Pengerjaan *
                          </label>
                          <input
                            type="text"
                            required
                            value={confirmDurationPlan}
                            onChange={(e) => setConfirmDurationPlan(e.target.value)}
                            placeholder="Contoh: 2 Hari / 4 Jam"
                            className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-600"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                            Target Selesai
                          </label>
                          <input
                            type="date"
                            value={confirmDueDate}
                            onChange={(e) => setConfirmDueDate(e.target.value)}
                            className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-600"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* ACCEPTED / PERSONAL TASK */}
                  {!isPendingAcceptance && (
                    <>
                      <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-2">
                          {canChangeStatus ? "Pilih Status Konfirmasi" : "Status Saat Ini"}
                        </label>
                        {canChangeStatus ? (
                          <>
                            <div className="grid grid-cols-3 gap-2">
                              {choices.map((choice) => (
                                <button
                                  key={choice}
                                  type="button"
                                  onClick={() => setConfirmStatus(choice)}
                                  className={`py-2.5 rounded-lg text-xs font-bold border transition cursor-pointer ${statusPillStyle(
                                    choice,
                                    confirmStatus === choice
                                  )}`}
                                >
                                  {choice}
                                </button>
                              ))}
                            </div>
                            {confirmStatus === "SELESAI" && (
                              <p className="mt-1.5 text-[11px] font-medium text-emerald-700">
                                {isSM
                                  ? "Tugas yang dichecklist SELESAI oleh Senior Manager akan otomatis masuk ke halaman Output Produk."
                                  : "Status selesai akan diteruskan untuk validasi akhir Senior Manager sebelum masuk ke Output Produk."}
                              </p>
                            )}
                          </>
                        ) : (
                          <div>
                            <span
                              className={`inline-block px-3.5 py-1.5 rounded-lg text-xs font-bold border ${statusBadgeSingle(
                                selectedTask.status
                              )}`}
                            >
                              {selectedTask.status}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                            Waktu Pengerjaan
                          </label>
                          <input
                            type="text"
                            disabled={!canEditNotesOrPlan}
                            value={confirmDurationPlan}
                            onChange={(e) => setConfirmDurationPlan(e.target.value)}
                            placeholder="Contoh: 2 Hari / 4 Jam"
                            className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg disabled:bg-slate-100 disabled:text-slate-500"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                            Target Selesai
                          </label>
                          <input
                            type="date"
                            disabled={!canEditNotesOrPlan}
                            value={confirmDueDate}
                            onChange={(e) => setConfirmDueDate(e.target.value)}
                            className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg disabled:bg-slate-100 disabled:text-slate-500"
                          />
                        </div>
                      </div>
                    </>
                  )}

                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                      Keterangan / Catatan Progres
                    </label>
                    <textarea
                      rows={2}
                      disabled={!canEditNotesOrPlan}
                      value={confirmNotes}
                      onChange={(e) => setConfirmNotes(e.target.value)}
                      placeholder="Tambahkan keterangan progres, catatan revisi, atau ringkasan penyelesaian..."
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-600 disabled:bg-slate-100 disabled:text-slate-500"
                    />
                  </div>

                  {/* Lampiran File Output (PDF & Link) — muncul di pop-up Tugas Pribadi & Delegasi */}
                  {!isPendingAcceptance && (
                    <div className="space-y-2 pt-1 border-t border-slate-100">
                      <div className="flex items-center justify-between">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                          File Output (PDF / Link)
                        </label>
                        {canEditNotesOrPlan && (
                          <>
                            <input
                              ref={confirmPdfInputRef}
                              type="file"
                              accept=".pdf,application/pdf"
                              onChange={handleConfirmPickPdf}
                              className="hidden"
                            />
                            <button
                              type="button"
                              onClick={() => confirmPdfInputRef.current?.click()}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-semibold transition"
                            >
                              <Upload className="w-3 h-3" />
                              Tambah PDF
                            </button>
                          </>
                        )}
                      </div>

                      {confirmFiles.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {confirmFiles.map((f) => (
                            <span
                              key={f.id}
                              title={f.name}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] font-semibold max-w-[220px] ${
                                f.kind === "pdf"
                                  ? "bg-rose-50 text-rose-700 border-rose-200"
                                  : "bg-sky-50 text-sky-700 border-sky-200"
                              }`}
                            >
                              {f.kind === "pdf" ? (
                                <FileText className="w-3 h-3 shrink-0" />
                              ) : (
                                <Link2 className="w-3 h-3 shrink-0" />
                              )}
                              <span className="truncate">{f.name}</span>
                              {canEditNotesOrPlan && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setConfirmFiles((prev) => prev.filter((x) => x.id !== f.id))
                                  }
                                  className="ml-0.5 hover:text-rose-900"
                                  title="Hapus file"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              )}
                            </span>
                          ))}
                        </div>
                      )}

                      {canEditNotesOrPlan && (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={linkUrlInput}
                            onChange={(e) => setLinkUrlInput(e.target.value)}
                            placeholder="Tempel link (Google Sheets / Drive / URL)..."
                            className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-600"
                          />
                          <button
                            type="button"
                            onClick={handleConfirmAddLink}
                            disabled={!linkUrlInput.trim()}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 disabled:opacity-50 text-sky-700 border border-sky-200 text-xs font-semibold transition shrink-0"
                          >
                            <Link2 className="w-3.5 h-3.5" />
                            Tambah Link
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setSelectedTask(null)}
                      className="px-4 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                    >
                      {canEditNotesOrPlan ? "Batal" : "Tutup"}
                    </button>
                    {canEditNotesOrPlan && (
                      <button
                        type="submit"
                        className="px-5 py-1.5 rounded-lg bg-navy-700 hover:bg-navy-800 text-white text-xs font-semibold shadow-sm"
                      >
                        {isHeadDecision
                          ? headAction === "teruskan"
                            ? `Teruskan ke ${ROLE_SHORT[forwardTargetRole]}`
                            : "Terima & Kerjakan Sendiri"
                          : isStaffAccept
                          ? "Terima Tugas"
                          : canChangeStatus
                          ? "Simpan Konfirmasi"
                          : "Simpan Catatan"}
                      </button>
                    )}
                  </div>
                </form>
              </div>
            </div>
          );
        })()}

      {/* Add Task Modal */}
      {addModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-lg overflow-hidden">
            <div className="px-5 py-3.5 bg-navy-700 text-white flex items-center justify-between">
              <h3 className="text-sm font-bold">
                Tambah Tugas — {ROLE_TITLES[activeSubPage]}
              </h3>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="p-1 rounded hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddTask} className="p-5 space-y-3.5">
              {directSubordinates.length > 0 && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Jenis Tugas *
                    </label>
                    <select
                      value={newTask.isDelegation ? "delegasi" : "pribadi"}
                      onChange={(e) => {
                        const isDeleg = e.target.value === "delegasi";
                        setNewTask((p) => ({
                          ...p,
                          isDelegation: isDeleg,
                          delegateTo: directSubordinates[0] || activeSubPage,
                        }));
                      }}
                      className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="pribadi">Tugas Pribadi</option>
                      <option value="delegasi">Delegasi Tugas</option>
                    </select>
                  </div>

                  {newTask.isDelegation && (
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Delegasikan Ke *
                      </label>
                      <select
                        value={newTask.delegateTo}
                        onChange={(e) =>
                          setNewTask((p) => ({ ...p, delegateTo: e.target.value as TaskRole }))
                        }
                        className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                      >
                        {directSubordinates.map((sub) => (
                          <option key={sub} value={sub}>
                            {ROLE_SHORT[sub]}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              )}

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Judul Tugas *
                </label>
                <input
                  type="text"
                  required
                  value={newTask.title}
                  onChange={(e) => setNewTask((p) => ({ ...p, title: e.target.value }))}
                  placeholder="Contoh: Follow-up perbaikan plafond kamar 60"
                  className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {newTask.isDelegation ? "Penerima Tugas (PIC)" : "Penanggung Jawab (PIC)"}
                  </label>
                  <input
                    type="text"
                    value={newTask.pic}
                    onChange={(e) => setNewTask((p) => ({ ...p, pic: e.target.value }))}
                    placeholder="Nama PIC"
                    className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Wilayah / Properti
                  </label>
                  <input
                    type="text"
                    value={newTask.area}
                    onChange={(e) => setNewTask((p) => ({ ...p, area: e.target.value }))}
                    placeholder="Contoh: Yogyakarta / Matraman"
                    className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className={`grid gap-3 ${newTask.isDelegation ? "grid-cols-1" : "grid-cols-2"}`}>
                {!newTask.isDelegation && (
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Waktu Pengerjaan
                    </label>
                    <input
                      type="text"
                      value={newTask.workDurationPlan}
                      onChange={(e) =>
                        setNewTask((p) => ({ ...p, workDurationPlan: e.target.value }))
                      }
                      placeholder="Contoh: 2 Hari / 4 Jam"
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                    />
                  </div>
                )}
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Target Tanggal
                  </label>
                  <input
                    type="date"
                    value={newTask.dueDate}
                    onChange={(e) => setNewTask((p) => ({ ...p, dueDate: e.target.value }))}
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              {newTask.isDelegation && (
                <p className="text-[11px] text-slate-500">
                  Waktu pengerjaan akan diisi oleh pelaksana saat mengonfirmasi penerimaan tugas.
                </p>
              )}

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Catatan
                </label>
                <input
                  type="text"
                  value={newTask.notes}
                  onChange={(e) => setNewTask((p) => ({ ...p, notes: e.target.value }))}
                  placeholder="Keterangan tambahan (opsional)"
                  className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                />
              </div>

              {/* Optional Lampiran File (PDF / Link) saat input tugas */}
              <div className="space-y-2 pt-1 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-semibold text-slate-600">
                    Lampiran File Output (PDF / Link — opsional)
                  </label>
                  <input
                    ref={addPdfInputRef}
                    type="file"
                    accept=".pdf,application/pdf"
                    onChange={handleAddModalPickPdf}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => addPdfInputRef.current?.click()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-semibold transition"
                  >
                    <Upload className="w-3 h-3" />
                    Tambah PDF
                  </button>
                </div>

                {newTask.outputFiles.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {newTask.outputFiles.map((f) => (
                      <span
                        key={f.id}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-semibold max-w-[200px] ${
                          f.kind === "pdf"
                            ? "bg-rose-50 text-rose-700 border-rose-200"
                            : "bg-sky-50 text-sky-700 border-sky-200"
                        }`}
                      >
                        {f.kind === "pdf" ? (
                          <FileText className="w-3 h-3 shrink-0" />
                        ) : (
                          <Link2 className="w-3 h-3 shrink-0" />
                        )}
                        <span className="truncate">{f.name}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setNewTask((p) => ({
                              ...p,
                              outputFiles: p.outputFiles.filter((x) => x.id !== f.id),
                            }))
                          }
                          className="ml-0.5"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newLinkUrl}
                    onChange={(e) => setNewLinkUrl(e.target.value)}
                    placeholder="Tempel link (Google Sheets / Drive / URL)..."
                    className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={handleAddModalAddLink}
                    disabled={!newLinkUrl.trim()}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 disabled:opacity-50 text-sky-700 border border-sky-200 text-xs font-semibold transition shrink-0"
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    Tambah Link
                  </button>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  className="px-3.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-navy-700 hover:bg-navy-800 text-white text-xs font-semibold"
                >
                  Simpan Tugas
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
