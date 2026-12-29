import ExcelJS from "exceljs";
import { ReportRecord } from "../types";
import { getCityForProperty } from "../cityMapping";

const HEADERS = [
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

const CENTER_COLS = new Set([1, 2, 3, 5, 6, 9, 10, 11, 13, 15, 16, 17]);
const WRAP_COLS = new Set([8, 14]); // Keadaan/Detail & Master Pekerjaan

export async function buildStyledExcelBuffer(
  rows: ReportRecord[],
  mode: "ALL" | "SOD",
  filterSummary: string
): Promise<Uint8Array> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "MONTEK — Monitoring Teknis";
  wb.created = new Date();

  const sheetName = mode === "SOD" ? "Laporan SOD" : "Semua Pekerjaan";
  const ws = wb.addWorksheet(sheetName, {
    views: [{ state: "frozen", ySplit: 5, showGridLines: false }],
    pageSetup: {
      paperSize: 9, // A4
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      printTitlesRow: "1:5",
    },
  });

  const maxRow = rows.length + 5; // Header at row 5, data starts at row 6

  // Colors
  const NAVY = "FF1E3A5F";
  const BORDER_GRAY = "FFCBD5E1";
  const BORDER_HEADER = "FF334155";
  const ZEBRA_BG = "FFF8FAFC";
  const WHITE = "FFFFFFFF";
  const TEXT_DARK = "FF0F172A";
  const TEXT_BODY = "FF1E293B";
  const TEXT_MUTED = "FF64748B";

  const softGrayBorder: Partial<ExcelJS.Borders> = {
    top: { style: "thin", color: { argb: BORDER_GRAY } },
    bottom: { style: "thin", color: { argb: BORDER_GRAY } },
    left: { style: "thin", color: { argb: BORDER_GRAY } },
    right: { style: "thin", color: { argb: BORDER_GRAY } },
  };

  // -------------------------------------------------------
  // 1. TOP BANNER (Rows 1-3) + DYNAMIC KPI CARDS
  // -------------------------------------------------------
  ws.mergeCells("A1:G1");
  const titleCell = ws.getCell("A1");
  titleCell.value =
    mode === "SOD"
      ? "MONTEK — LAPORAN SOD"
      : "MONTEK — LAPORAN SEMUA PEKERJAAN TEKNIS";
  titleCell.font = { name: "Arial", size: 14, bold: true, color: { argb: NAVY } };
  titleCell.alignment = { horizontal: "left", vertical: "middle" };

  ws.mergeCells("A2:G2");
  const subCell = ws.getCell("A2");
  subCell.value = `Diekspor: ${new Date().toLocaleString("id-ID")}  |  ${filterSummary}`;
  subCell.font = { name: "Arial", size: 9.5, color: { argb: TEXT_MUTED } };
  subCell.alignment = { horizontal: "left", vertical: "middle" };

  // Dynamic KPI Cards (H1:Q2)
  const kpis: {
    col: string;
    colEnd?: string;
    label: string;
    formula: string;
    bg: string;
    fg: string;
  }[] = [
    {
      col: "H",
      label: "TOTAL LAPORAN",
      formula: `COUNTA(B6:B${maxRow})`,
      bg: "FFF1F5F9",
      fg: NAVY,
    },
    {
      col: "I",
      colEnd: "J",
      label: "SELESAI",
      formula: `COUNTIF(P6:P${maxRow},"Selesai*")`,
      bg: "FFDCFCE7",
      fg: "FF166534",
    },
    {
      col: "K",
      label: "PROSES / OPEN",
      formula: `COUNTA(B6:B${maxRow})-COUNTIF(P6:P${maxRow},"Selesai*")-COUNTIF(P6:P${maxRow},"Dibatalkan")-COUNTIF(P6:P${maxRow},"Ditolak")`,
      bg: "FFFEF9C3",
      fg: "FF854D0E",
    },
    {
      col: "L",
      label: "DIBATALKAN",
      formula: `COUNTIF(P6:P${maxRow},"Dibatalkan")+COUNTIF(P6:P${maxRow},"Ditolak")`,
      bg: "FFFEE2E2",
      fg: "FF991B1B",
    },
    {
      col: "M",
      label: "RINGAN",
      formula: `COUNTIF(M6:M${maxRow},"RINGAN")`,
      bg: "FFDBEAFE",
      fg: "FF1E40AF",
    },
    {
      col: "N",
      label: "SEDANG",
      formula: `COUNTIF(M6:M${maxRow},"SEDANG")`,
      bg: "FFFFEDD5",
      fg: "FF9A3412",
    },
    {
      col: "O",
      colEnd: "Q",
      label: "BERAT",
      formula: `COUNTIF(M6:M${maxRow},"BERAT")`,
      bg: "FFFEE2E2",
      fg: "FF991B1B",
    },
  ];

  kpis.forEach((k) => {
    const endCol = k.colEnd || k.col;
    if (k.colEnd) {
      ws.mergeCells(`${k.col}1:${endCol}1`);
      ws.mergeCells(`${k.col}2:${endCol}2`);
    }
    const c1 = ws.getCell(`${k.col}1`);
    c1.value = k.label;
    c1.font = { name: "Arial", size: 8, bold: true, color: { argb: TEXT_MUTED } };
    c1.alignment = { horizontal: "center", vertical: "middle" };

    const c2 = ws.getCell(`${k.col}2`);
    c2.value = { formula: k.formula };
    c2.numFmt = "#,##0";
    c2.font = { name: "Arial", size: 13, bold: true, color: { argb: k.fg } };
    c2.alignment = { horizontal: "center", vertical: "middle" };

    // Apply fill & gray border to all cells in merged card
    const startIdx = ws.getColumn(k.col).number;
    const endIdx = ws.getColumn(endCol).number;
    for (let r = 1; r <= 2; r++) {
      for (let c = startIdx; c <= endIdx; c++) {
        const cell = ws.getCell(r, c);
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: k.bg } };
        cell.border = softGrayBorder;
      }
    }
  });

  // Navy accent divider on Row 3
  for (let c = 1; c <= HEADERS.length; c++) {
    ws.getCell(3, c).border = {
      bottom: { style: "medium", color: { argb: NAVY } },
    };
  }

  ws.getRow(1).height = 24;
  ws.getRow(2).height = 24;
  ws.getRow(3).height = 8;
  ws.getRow(4).height = 8;

  // -------------------------------------------------------
  // 2. CORPORATE TABLE HEADER (Row 5)
  // -------------------------------------------------------
  const headerRow = ws.getRow(5);
  headerRow.height = 34;
  HEADERS.forEach((h, idx) => {
    const cell = headerRow.getCell(idx + 1);
    cell.value = h;
    cell.font = { name: "Arial", size: 10, bold: true, color: { argb: WHITE } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY } };
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    cell.border = {
      top: { style: "thin", color: { argb: BORDER_HEADER } },
      bottom: { style: "medium", color: { argb: BORDER_HEADER } },
      left: { style: "thin", color: { argb: BORDER_HEADER } },
      right: { style: "thin", color: { argb: BORDER_HEADER } },
    };
  });

  // -------------------------------------------------------
  // 3. DATA ROWS (Row 6+) — SPACIOUS, ZEBRA, BADGES, GRAY BORDERS
  // -------------------------------------------------------
  const maxCharLen = HEADERS.map((h) => h.length);

  rows.forEach((r, idx) => {
    const rowNum = idx + 6;
    const excelRow = ws.getRow(rowNum);
    const values: (string | number)[] = [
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
    ];

    const isZebra = idx % 2 === 1;
    const rowBg = isZebra ? ZEBRA_BG : WHITE;

    // Estimate generous row height for wrapped text so nothing ever crowds
    const detailLen = (r.keadaan_detail || "").length;
    const masterLen = (r.master_pekerjaan || "").length;
    const maxWrapLines = Math.max(Math.ceil(detailLen / 40), Math.ceil(masterLen / 36), 1);
    excelRow.height = Math.max(26, maxWrapLines * 16 + 10);

    values.forEach((val, cIdx) => {
      const colNum = cIdx + 1;
      const cell = excelRow.getCell(colNum);
      cell.value = val ?? "";

      const strLen = String(val ?? "").length;
      if (strLen > maxCharLen[cIdx]) maxCharLen[cIdx] = strLen;

      cell.border = softGrayBorder;
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: rowBg } };
      cell.font = {
        name: "Arial",
        size: 9.5,
        bold: colNum === 4 || colNum === 2, // Properti & ID bold
        color: { argb: colNum === 4 ? TEXT_DARK : TEXT_BODY },
      };
      cell.alignment = {
        horizontal: CENTER_COLS.has(colNum) ? "center" : "left",
        vertical: "middle",
        wrapText: WRAP_COLS.has(colNum),
      };

      // Soft Badge styling for Klasifikasi Pekerjaan (Col 13 / M)
      if (colNum === 13) {
        const u = String(val || "").toUpperCase();
        if (u === "RINGAN") {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFDBEAFE" } };
          cell.font = { name: "Arial", size: 9.5, bold: true, color: { argb: "FF1E40AF" } };
        } else if (u === "SEDANG") {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFEDD5" } };
          cell.font = { name: "Arial", size: 9.5, bold: true, color: { argb: "FF9A3412" } };
        } else if (u === "BERAT") {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEE2E2" } };
          cell.font = { name: "Arial", size: 9.5, bold: true, color: { argb: "FF991B1B" } };
        }
      }

      // Soft Badge styling for Status Laporan (Col 16 / P)
      if (colNum === 16) {
        const u = String(val || "").toUpperCase();
        if (u.startsWith("SELESAI")) {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFDCFCE7" } };
          cell.font = { name: "Arial", size: 9.5, bold: true, color: { argb: "FF166534" } };
        } else if (u === "DIBATALKAN" || u === "DITOLAK") {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEE2E2" } };
          cell.font = { name: "Arial", size: 9.5, bold: true, color: { argb: "FF991B1B" } };
        } else if (u) {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEF9C3" } };
          cell.font = { name: "Arial", size: 9.5, bold: true, color: { argb: "FF854D0E" } };
        }
      }
    });
  });

  // -------------------------------------------------------
  // 4. GENEROUS COLUMN WIDTHS (+8 buffer so AutoFilter arrows NEVER clip text!)
  // -------------------------------------------------------
  const minWidths = [
    9,  // No
    18, // ID Kerusakan
    16, // Kota
    28, // Properti
    18, // Nomor Kamar
    16, // Area
    26, // Nama Barang
    42, // Keadaan / Detail
    14, // Volume
    14, // Satuan
    22, // Tanggal Laporan
    24, // Nama Pelapor
    24, // Klasifikasi Pekerjaan
    36, // Master Pekerjaan
    22, // Tanggal Selesai
    26, // Status Laporan
    28, // Sumber Kerusakan
  ];

  HEADERS.forEach((_, idx) => {
    const computed = Math.min(Math.max(maxCharLen[idx] + 8, minWidths[idx]), 52);
    ws.getColumn(idx + 1).width = computed;
  });

  // AutoFilter on Row 5
  ws.autoFilter = {
    from: { row: 5, column: 1 },
    to: { row: maxRow, column: HEADERS.length },
  };

  const buffer = await wb.xlsx.writeBuffer();
  return new Uint8Array(buffer);
}
