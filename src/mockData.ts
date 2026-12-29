import {
  DashboardStats,
  FilterOptions,
  InspectorProgress,
  QueryResult,
  ReportFilter,
  ReportRecord,
} from "./types";
import { getInspectorForProperty } from "./cityMapping";

/**
 * Set to `true` during UI/UX design so MONTEK runs 100% smoothly with dummy data
 * and ZERO Google Sheets sync overhead. Flip to `false` to re-enable live sync!
 */
export const USE_DUMMY_MODE = false;

const INITIAL_DUMMY_REPORTS: ReportRecord[] = [
  {
    no_urut: "1", id_kerusakan: "54490", properti: "D'PARAGON PERUMNAS", posisi: "Didalam kamar",
    kode_posisi: "Kamar", area: "KAMAR", nomor_kamar: "47", nama_barang: "DINDING CAT",
    keadaan_detail: "Cat dinding bergelembung dekat jendela", volume: "8", satuan: "m2", status_kamar: "READY",
    tanggal_laporan: "2026-12-26 12:03", nama_pelapor: "Eko Prayitno", jabatan_pelapor: "Manager Audit",
    verifikasi_inspektur: "2026-12-26 13:00", validasi_estimator: "", klasifikasi_kerusakan: "SEDANG",
    master_pekerjaan: "Pekerjaan Pengecatan Ulang Tembok", tanggal_selesai_perbaikan: "",
    dp: "", pelunasan: "", lunas: "", retensi: "", status_laporan: "Pengajuan", sumber_kerusakan: "SOD",
  },
  {
    no_urut: "2", id_kerusakan: "54489", properti: "DJURAGAN KAMAR SLIPI", posisi: "Didalam kamar",
    kode_posisi: "DINDING", area: "KAMAR", nomor_kamar: "506", nama_barang: "DINDING",
    keadaan_detail: "Dinding rembes & retak rambut", volume: "12", satuan: "m2", status_kamar: "RENOV",
    tanggal_laporan: "2026-12-26 11:59", nama_pelapor: "Imam Maulana M", jabatan_pelapor: "Inspektur Teknis",
    verifikasi_inspektur: "2026-12-26 11:59", validasi_estimator: "", klasifikasi_kerusakan: "BERAT",
    master_pekerjaan: "Perbaikan Kebocoran & Acian Dinding", tanggal_selesai_perbaikan: "",
    dp: "", pelunasan: "", lunas: "", retensi: "", status_laporan: "Verifikasi Inspektur", sumber_kerusakan: "Pelaporan Kerusakan Teknis",
  },
  {
    no_urut: "3", id_kerusakan: "54488", properti: "DJURAGAN KAMAR SLIPI", posisi: "Didalam kamar",
    kode_posisi: "PINTU", area: "KAMAR MANDI", nomor_kamar: "201", nama_barang: "HANDLE PINTU ALUMUNIUM",
    keadaan_detail: "Handle pintu kamar mandi kendor", volume: "1", satuan: "ls", status_kamar: "READY",
    tanggal_laporan: "2026-12-26 11:57", nama_pelapor: "Imam Maulana M", jabatan_pelapor: "Inspektur Teknis",
    verifikasi_inspektur: "2026-12-26 11:57", validasi_estimator: "2026-12-26 12:15", klasifikasi_kerusakan: "RINGAN",
    master_pekerjaan: "Pekerjaan Perbaikan Pintu", tanggal_selesai_perbaikan: "2026-12-27 10:00",
    dp: "", pelunasan: "", lunas: "", retensi: "", status_laporan: "Selesai", sumber_kerusakan: "SOD",
  },
  {
    no_urut: "4", id_kerusakan: "54487", properti: "D'PARAGON MATRAMAN", posisi: "Didalam kamar",
    kode_posisi: "Plafond Kamar", area: "KAMAR", nomor_kamar: "60", nama_barang: "PLAFOND",
    keadaan_detail: "Plafond berlubang dan berjamur parah", volume: "6", satuan: "m2", status_kamar: "RENOV",
    tanggal_laporan: "2026-12-15 11:57", nama_pelapor: "Metha Septiana", jabatan_pelapor: "Operational Manager",
    verifikasi_inspektur: "2026-12-16 09:00", validasi_estimator: "2026-12-17 10:00", klasifikasi_kerusakan: "BERAT",
    master_pekerjaan: "Bongkar Pasang Plafond Gypsum", tanggal_selesai_perbaikan: "",
    dp: "", pelunasan: "", lunas: "", retensi: "", status_laporan: "Proses Pengerjaan", sumber_kerusakan: "SOD",
  },
  {
    no_urut: "5", id_kerusakan: "54486", properti: "D'PARAGON VETERAN", posisi: "Didalam kamar",
    kode_posisi: "Kamar Mandi", area: "KAMAR MANDI", nomor_kamar: "75", nama_barang: "DISPENSER SOAP",
    keadaan_detail: "Dispenser soap rusak belum dilepas", volume: "1", satuan: "unit", status_kamar: "READY",
    tanggal_laporan: "2026-12-18 10:30", nama_pelapor: "Eko Prayitno", jabatan_pelapor: "Manager Audit",
    verifikasi_inspektur: "2026-12-18 14:00", validasi_estimator: "2026-12-19 09:00", klasifikasi_kerusakan: "RINGAN",
    master_pekerjaan: "Penggantian Dispenser Sabun", tanggal_selesai_perbaikan: "2026-12-20 15:00",
    dp: "", pelunasan: "", lunas: "", retensi: "", status_laporan: "Selesai", sumber_kerusakan: "SOD",
  },
  {
    no_urut: "6", id_kerusakan: "54485", properti: "D'PARAGON POGUNG B", posisi: "Diluar kamar",
    kode_posisi: "Parkiran", area: "PARKIRAN", nomor_kamar: "", nama_barang: "PIPA PVC",
    keadaan_detail: "Penambahan saluran pembuangan air hujan", volume: "1", satuan: "ls", status_kamar: "",
    tanggal_laporan: "2026-12-20 11:25", nama_pelapor: "Pikki Afrianto", jabatan_pelapor: "Inspektur Teknis",
    verifikasi_inspektur: "2026-12-20 11:25", validasi_estimator: "2026-12-20 11:30", klasifikasi_kerusakan: "SEDANG",
    master_pekerjaan: "Pemasangan Pipa PVC 4\"", tanggal_selesai_perbaikan: "",
    dp: "", pelunasan: "", lunas: "", retensi: "", status_laporan: "Verifikasi Estimator", sumber_kerusakan: "Pelaporan Kerusakan Teknis",
  },
  {
    no_urut: "7", id_kerusakan: "54484", properti: "D'PARAGON KEBONJERUK", posisi: "Didalam kamar",
    kode_posisi: "CLOSET", area: "KAMAR MANDI", nomor_kamar: "27", nama_barang: "CLOSET DUDUK",
    keadaan_detail: "Closet mampet & gasket bocor", volume: "1", satuan: "ls", status_kamar: "READY",
    tanggal_laporan: "2026-12-10 10:30", nama_pelapor: "Rifki Husen Alhasni", jabatan_pelapor: "Head QC",
    verifikasi_inspektur: "2026-12-10 12:00", validasi_estimator: "2026-12-11 09:00", klasifikasi_kerusakan: "SEDANG",
    master_pekerjaan: "Jasa Bongkar Pasang Closet", tanggal_selesai_perbaikan: "",
    dp: "", pelunasan: "", lunas: "", retensi: "", status_laporan: "Proses Pengerjaan", sumber_kerusakan: "SOD",
  },
  {
    no_urut: "8", id_kerusakan: "54483", properti: "D'PARAGON MENTENG", posisi: "Didalam kamar",
    kode_posisi: "Kamar", area: "KAMAR", nomor_kamar: "61", nama_barang: "LAMPU IN-LITE",
    keadaan_detail: "Lampu atas wastafel mati berkedip", volume: "1", satuan: "pcs", status_kamar: "READY",
    tanggal_laporan: "2026-12-25 15:08", nama_pelapor: "Gigin Desy Ane", jabatan_pelapor: "Investor",
    verifikasi_inspektur: "2026-12-25 16:46", validasi_estimator: "", klasifikasi_kerusakan: "RINGAN",
    master_pekerjaan: "Penggantian Lampu LED", tanggal_selesai_perbaikan: "2026-12-26 09:30",
    dp: "", pelunasan: "", lunas: "", retensi: "", status_laporan: "Selesai", sumber_kerusakan: "SOD",
  },
  {
    no_urut: "9", id_kerusakan: "54482", properti: "DJURAGAN KAMAR GATSU", posisi: "Didalam kamar",
    kode_posisi: "Kamar", area: "KAMAR", nomor_kamar: "202", nama_barang: "HPL MEJA",
    keadaan_detail: "HPL nakas mengelupas bagian ujung", volume: "1", satuan: "ls", status_kamar: "READY",
    tanggal_laporan: "2026-12-14 09:20", nama_pelapor: "Eko Prayitno", jabatan_pelapor: "Manager Audit",
    verifikasi_inspektur: "2026-12-14 10:00", validasi_estimator: "2026-12-15 09:00", klasifikasi_kerusakan: "SEDANG",
    master_pekerjaan: "Perbaikan HPL Furniture", tanggal_selesai_perbaikan: "2026-12-19 16:00",
    dp: "", pelunasan: "", lunas: "", retensi: "", status_laporan: "Selesai", sumber_kerusakan: "SOD",
  },
  {
    no_urut: "10", id_kerusakan: "54481", properti: "D'PARAGON SETURAN 3", posisi: "Didalam kamar",
    kode_posisi: "INDOOR AC", area: "KAMAR", nomor_kamar: "4", nama_barang: "AC",
    keadaan_detail: "AC bocor di atas headbed & kurang dingin", volume: "1", satuan: "unit", status_kamar: "READY",
    tanggal_laporan: "2026-12-17 08:45", nama_pelapor: "Triya Nola Apriani", jabatan_pelapor: "Head RD",
    verifikasi_inspektur: "2026-12-17 10:00", validasi_estimator: "2026-12-17 14:00", klasifikasi_kerusakan: "SEDANG",
    master_pekerjaan: "Overhaul & Cuci AC", tanggal_selesai_perbaikan: "",
    dp: "", pelunasan: "", lunas: "", retensi: "", status_laporan: "Proses Finance", sumber_kerusakan: "SOD",
  },
  {
    no_urut: "11", id_kerusakan: "54480", properti: "D'PARAGON MALIOBORO", posisi: "Diluar kamar",
    kode_posisi: "SELASAR", area: "SELASAR", nomor_kamar: "", nama_barang: "DINDING KACA",
    keadaan_detail: "Dinding kaca selasar retak/pecah", volume: "1", satuan: "ls", status_kamar: "",
    tanggal_laporan: "2026-12-22 08:50", nama_pelapor: "Pikki Afrianto", jabatan_pelapor: "Inspektur Teknis",
    verifikasi_inspektur: "2026-12-22 09:00", validasi_estimator: "2026-12-22 10:00", klasifikasi_kerusakan: "BERAT",
    master_pekerjaan: "Penggantian Kaca Tempered 8mm", tanggal_selesai_perbaikan: "",
    dp: "", pelunasan: "", lunas: "", retensi: "", status_laporan: "Validasi Audit", sumber_kerusakan: "Pelaporan Kerusakan Teknis",
  },
  {
    no_urut: "12", id_kerusakan: "54479", properti: "D'PARAGON MATRAMAN", posisi: "Diluar kamar",
    kode_posisi: "SELASAR", area: "SELASAR", nomor_kamar: "", nama_barang: "HANDLE PINTU ALUMUNIUM",
    keadaan_detail: "Double input laporan handle pintu", volume: "", satuan: "", status_kamar: "",
    tanggal_laporan: "2026-12-24 09:07", nama_pelapor: "Metha Septiana", jabatan_pelapor: "Operational Manager",
    verifikasi_inspektur: "", validasi_estimator: "", klasifikasi_kerusakan: "RINGAN",
    master_pekerjaan: "", tanggal_selesai_perbaikan: "",
    dp: "", pelunasan: "", lunas: "", retensi: "", status_laporan: "Dibatalkan", sumber_kerusakan: "SOD",
  },
  {
    no_urut: "13", id_kerusakan: "54478", properti: "D'PARAGON PERUMNAS", posisi: "Didalam kamar",
    kode_posisi: "Kamar", area: "KAMAR", nomor_kamar: "67", nama_barang: "SAKLAR HEADBED",
    keadaan_detail: "Saklar headbed kendor & renggang", volume: "1", satuan: "pcs", status_kamar: "READY",
    tanggal_laporan: "2026-12-12 18:14", nama_pelapor: "Endarto", jabatan_pelapor: "Head Teknis",
    verifikasi_inspektur: "2026-12-13 08:30", validasi_estimator: "", klasifikasi_kerusakan: "RINGAN",
    master_pekerjaan: "Perbaikan Saklar Listrik", tanggal_selesai_perbaikan: "",
    dp: "", pelunasan: "", lunas: "", retensi: "", status_laporan: "Verifikasi Inspektur", sumber_kerusakan: "SOD",
  },
  {
    no_urut: "14", id_kerusakan: "54477", properti: "D'PARAGON BUKIT DIENG", posisi: "Diluar kamar",
    kode_posisi: "ROOFTOP", area: "ROOFTOP", nomor_kamar: "", nama_barang: "WATER PROOFING",
    keadaan_detail: "Kebocoran dak rooftop merembes ke selasar lt 3", volume: "24", satuan: "m2", status_kamar: "",
    tanggal_laporan: "2026-12-05 09:13", nama_pelapor: "Handi Prasetyo", jabatan_pelapor: "Inspektur Teknis",
    verifikasi_inspektur: "2026-12-05 09:15", validasi_estimator: "2026-12-06 10:00", klasifikasi_kerusakan: "BERAT",
    master_pekerjaan: "Pekerjaan Waterproofing 2K-S41", tanggal_selesai_perbaikan: "",
    dp: "", pelunasan: "", lunas: "", retensi: "", status_laporan: "Proses Pengerjaan", sumber_kerusakan: "Pelaporan Kerusakan Teknis",
  },
  {
    no_urut: "15", id_kerusakan: "54476", properti: "D'PARAGON VETERAN", posisi: "Didalam kamar",
    kode_posisi: "Kamar", area: "KAMAR", nomor_kamar: "37", nama_barang: "TUTUP FREEZER",
    keadaan_detail: "Tidak ada tutup freezer kulkas", volume: "1", satuan: "pcs", status_kamar: "READY",
    tanggal_laporan: "2026-12-16 14:00", nama_pelapor: "Eko Prayitno", jabatan_pelapor: "Manager Audit",
    verifikasi_inspektur: "2026-12-16 15:00", validasi_estimator: "", klasifikasi_kerusakan: "RINGAN",
    master_pekerjaan: "Penggantian Tutup Freezer", tanggal_selesai_perbaikan: "2026-12-18 11:00",
    dp: "", pelunasan: "", lunas: "", retensi: "", status_laporan: "Selesai", sumber_kerusakan: "SOD",
  },
  {
    no_urut: "16", id_kerusakan: "54475", properti: "D'PARAGON POGUNG F", posisi: "Didalam kamar",
    kode_posisi: "Kamar", area: "KAMAR", nomor_kamar: "43", nama_barang: "CARDLOCK",
    keadaan_detail: "Cardlock tidak bisa dibuka, baterai habis", volume: "1", satuan: "set", status_kamar: "READY",
    tanggal_laporan: "2026-12-10 11:00", nama_pelapor: "Ahmad Chanan Ravi", jabatan_pelapor: "Head QC",
    verifikasi_inspektur: "2026-12-10 11:30", validasi_estimator: "", klasifikasi_kerusakan: "RINGAN",
    master_pekerjaan: "Penggantian Baterai Cardlock", tanggal_selesai_perbaikan: "2026-12-10 14:00",
    dp: "", pelunasan: "", lunas: "", retensi: "", status_laporan: "Selesai", sumber_kerusakan: "SOD",
  },
];

// Mutable in-memory store for dummy mode (supports add/edit locally during UI/UX testing)
let dummyStore: ReportRecord[] = [...INITIAL_DUMMY_REPORTS];

export function dummyGetCount(): number {
  return dummyStore.length;
}

export function dummyUpsert(record: ReportRecord): string {
  const idx = dummyStore.findIndex((r) => r.id_kerusakan === record.id_kerusakan.trim());
  if (idx >= 0) {
    dummyStore[idx] = { ...record };
    return `[Mode Dummy] ID #${record.id_kerusakan} berhasil diperbarui secara lokal.`;
  } else {
    dummyStore = [{ ...record, no_urut: String(dummyStore.length + 1) }, ...dummyStore];
    return `[Mode Dummy] ID #${record.id_kerusakan} berhasil ditambahkan secara lokal.`;
  }
}

export function dummyGetFilterOptions(): FilterOptions {
  const uniq = (arr: string[]) => Array.from(new Set(arr.filter(Boolean))).sort();
  return {
    properties: uniq(dummyStore.map((r) => r.properti)),
    statuses: uniq(dummyStore.map((r) => r.status_laporan)),
    sources: uniq(dummyStore.map((r) => r.sumber_kerusakan)),
    classifications: ["RINGAN", "SEDANG", "BERAT", "(KOSONG)"],
  };
}

export function dummyQueryReports(filter: ReportFilter): QueryResult {
  const q = (filter.search || "").trim().toLowerCase();
  const filtered = dummyStore.filter((r) => {
    if (filter.properti && filter.properti !== "ALL" && r.properti !== filter.properti) return false;
    if (filter.status && filter.status !== "ALL") {
      const stU = r.status_laporan.toUpperCase();
      if (filter.status === "__GROUP_SELESAI__") {
        if (!stU.startsWith("SELESAI")) return false;
      } else if (filter.status === "__GROUP_DIBATALKAN__") {
        if (stU !== "DIBATALKAN" && stU !== "DITOLAK") return false;
      } else if (filter.status === "__GROUP_PROSES__") {
        if (stU.startsWith("SELESAI") || stU === "DIBATALKAN" || stU === "DITOLAK") return false;
      } else if (stU !== filter.status.toUpperCase()) {
        return false;
      }
    }
    if (filter.sumber && filter.sumber !== "ALL" && r.sumber_kerusakan.toUpperCase() !== filter.sumber.toUpperCase())
      return false;
    if (filter.klasifikasi && filter.klasifikasi !== "ALL") {
      if (filter.klasifikasi === "(KOSONG)" && r.klasifikasi_kerusakan.trim() !== "") return false;
      if (filter.klasifikasi !== "(KOSONG)" && r.klasifikasi_kerusakan.toUpperCase() !== filter.klasifikasi.toUpperCase())
        return false;
    }
    if (q) {
      const hay = `${r.id_kerusakan} ${r.properti} ${r.nomor_kamar} ${r.nama_barang} ${r.keadaan_detail} ${r.nama_pelapor} ${r.master_pekerjaan}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  return { total: filtered.length, rows: filtered };
}

export function dummyGetDashboardStats(sumberFilter?: string | null): DashboardStats {
  const list =
    sumberFilter && sumberFilter !== "ALL"
      ? dummyStore.filter((r) => r.sumber_kerusakan.toUpperCase() === sumberFilter.toUpperCase())
      : dummyStore;

  const total = list.length;
  const selesai = list.filter((r) => r.status_laporan.toUpperCase().startsWith("SELESAI")).length;
  const dibatalkan = list.filter((r) => ["DIBATALKAN", "DITOLAK"].includes(r.status_laporan.toUpperCase())).length;
  const proses = Math.max(0, total - selesai - dibatalkan);

  const ringan = list.filter((r) => r.klasifikasi_kerusakan.toUpperCase() === "RINGAN").length;
  const sedang = list.filter((r) => r.klasifikasi_kerusakan.toUpperCase() === "SEDANG").length;
  const berat = list.filter((r) => r.klasifikasi_kerusakan.toUpperCase() === "BERAT").length;
  const belum_klasifikasi = Math.max(0, total - ringan - sedang - berat);
  const sodList = dummyStore.filter((r) => r.sumber_kerusakan.toUpperCase() === "SOD");
  const sod_count = sodList.length;
  const sod_selesai = sodList.filter((r) => r.status_laporan.toUpperCase().startsWith("SELESAI")).length;
  const sod_dibatalkan = sodList.filter((r) =>
    ["DIBATALKAN", "DITOLAK"].includes(r.status_laporan.toUpperCase())
  ).length;
  const sod_proses = Math.max(0, sod_count - sod_selesai - sod_dibatalkan);

  const countBy = (fn: (r: ReportRecord) => string) => {
    const map = new Map<string, number>();
    list.forEach((r) => {
      const k = fn(r) || "(Kosong)";
      map.set(k, (map.get(k) || 0) + 1);
    });
    return Array.from(map.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 12);
  };

  const buildInspectorProgress = (records: ReportRecord[]): InspectorProgress[] => {
    const map = new Map<string, InspectorProgress>();
    records.forEach((r) => {
      const name = getInspectorForProperty(r.properti);
      const cur = map.get(name) || {
        inspektur: name,
        total: 0,
        selesai: 0,
        proses: 0,
        dibatalkan: 0,
      };
      cur.total += 1;
      const stU = r.status_laporan.toUpperCase();
      if (stU.startsWith("SELESAI")) {
        cur.selesai += 1;
      } else if (stU === "DIBATALKAN" || stU === "DITOLAK") {
        cur.dibatalkan += 1;
      } else {
        cur.proses += 1;
      }
      map.set(name, cur);
    });
    return Array.from(map.values()).sort((a, b) => {
      const pctA = a.total > 0 ? a.selesai / a.total : 0;
      const pctB = b.total > 0 ? b.selesai / b.total : 0;
      if (pctB !== pctA) return pctB - pctA;
      return b.total - a.total;
    });
  };

  return {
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
    by_status: countBy((r) => r.status_laporan),
    top_properti: countBy((r) => r.properti),
    inspector_all: buildInspectorProgress(dummyStore),
    inspector_sod: buildInspectorProgress(sodList),
  };
}
