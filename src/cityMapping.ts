/**
 * Pemetaan resmi Kota -> Daftar Properti (berdasarkan sheet Master D'Paragon / Djuragan Kamar).
 */
export const CITY_TO_PROPERTIES: Record<string, string[]> = {
  Banjarmasin: [
    "D'PARAGON VETERAN",
    "DJURAGAN KAMAR GATSU",
  ],
  Jakarta: [
    "D'PARAGON KEBONJERUK",
    "DJURAGAN KAMAR SLIPI",
    "D'PARAGON MENTENG",
    "D'PARAGON MATRAMAN",
    "D'PARAGON GAJAH MADA",
    "D'PARAGON SENOPATI",
  ],
  Malang: [
    "D'PARAGON BUKIT DIENG",
    "DJURAGAN KAMAR BANDAHARA",
    "DJURAGAN KAMAR BALAWAN",
    "DJURAGAN KAMAR SUHAT",
  ],
  Palembang: [
    "D'PARAGON TRIKORA",
    "D'PARAGON DWIKORA",
  ],
  Semarang: [
    "D'PARAGON BUKIT SARI",
    "DJURAGAN KAMAR AMALFI PAPANDAYAN",
    "DJURAGAN KAMAR AMALFI LINGGA",
    "D'PARAGON KIJANG UTARA",
    "D'PARAGON JALAN JOGJA",
    "DJURAGAN KAMAR AMALFI RESIDENCE LABUHAN",
  ],
  Solo: [
    "D'PARAGON SUMBER",
    "D'PARAGON MANDURO",
    "D'PARAGON KERTEN",
  ],
  Surabaya: [
    "D'PARAGON KALIJUDAN",
    "DJURAGAN KAMAR GUNUNG ANYAR",
  ],
  Yogyakarta: [
    "D'PARAGON POGUNG F",
    "D'PARAGON POGUNG B",
    "D'PARAGON MALIOBORO",
    "D'PARAGON UPN",
    "D'PARAGON BEO",
    "D'PARAGON SETURAN 3",
    "D'PARAGON SETURAN 2",
    "D'PARAGON PERUMNAS",
    "D'PARAGON WAHID HASYIM",
    "D'PARAGON PRINGWULUNG",
    "D'PARAGON PAMELA 4",
    "D'PARAGON PAMELA 1",
    "D'PARAGON KARANGMALANG",
    "D'KRATON VILLA",
  ],
};

const PROPERTY_TO_CITY_MAP: Record<string, string> = {};
Object.entries(CITY_TO_PROPERTIES).forEach(([city, props]) => {
  props.forEach((p) => {
    PROPERTY_TO_CITY_MAP[p.trim().toUpperCase()] = city;
  });
});

export function getCityForProperty(properti: string): string {
  const key = (properti || "").trim().toUpperCase();
  return PROPERTY_TO_CITY_MAP[key] || "Lainnya";
}

export function getAllCities(): string[] {
  return Object.keys(CITY_TO_PROPERTIES).sort();
}

/**
 * Pemetaan Properti -> Nama Inspektur Penanggung Jawab (berdasarkan daftar 12 Inspektur Teknis).
 */
const PROPERTY_TO_INSPECTOR_MAP: Record<string, string> = {
  // Yogyakarta
  "D'PARAGON POGUNG B": "Pikki Afrianto",
  "D'PARAGON POGUNG F": "Pikki Afrianto",
  "D'PARAGON MALIOBORO": "Pikki Afrianto",
  "D'PARAGON PERUMNAS": "Pikki Afrianto",
  "D'PARAGON SETURAN 3": "Abdyn Munif",
  "D'PARAGON SETURAN 2": "Abdyn Munif",
  "D'PARAGON UPN": "Abdyn Munif",
  "D'PARAGON BEO": "Abdyn Munif",
  "D'PARAGON WAHID HASYIM": "Muhamad Kholil",
  "D'PARAGON PRINGWULUNG": "Muhamad Kholil",
  "D'PARAGON PAMELA 4": "Muh. Ikhwan",
  "D'PARAGON PAMELA 1": "Muh. Ikhwan",
  "D'PARAGON KARANGMALANG": "Muh. Ikhwan",
  "D'KRATON VILLA": "Muh. Ikhwan",
  // Jakarta
  "DJURAGAN KAMAR SLIPI": "Imam Maulana",
  "D'PARAGON MATRAMAN": "Imam Maulana",
  "D'PARAGON KEBONJERUK": "Imam Maulana",
  "D'PARAGON MENTENG": "Syarif Hidayatullah",
  "D'PARAGON GAJAH MADA": "Syarif Hidayatullah",
  "D'PARAGON SENOPATI": "Syarif Hidayatullah",
  // Malang
  "D'PARAGON BUKIT DIENG": "Handy Prasetyo",
  "DJURAGAN KAMAR BANDAHARA": "Handy Prasetyo",
  "DJURAGAN KAMAR BALAWAN": "Handy Prasetyo",
  "DJURAGAN KAMAR SUHAT": "Handy Prasetyo",
  // Semarang
  "D'PARAGON BUKIT SARI": "Aris Setiyawan",
  "DJURAGAN KAMAR AMALFI PAPANDAYAN": "Aris Setiyawan",
  "DJURAGAN KAMAR AMALFI LINGGA": "Aris Setiyawan",
  "D'PARAGON KIJANG UTARA": "Aris Setiyawan",
  "D'PARAGON JALAN JOGJA": "Aris Setiyawan",
  "DJURAGAN KAMAR AMALFI RESIDENCE LABUHAN": "Aris Setiyawan",
  // Solo
  "D'PARAGON SUMBER": "Donny Eka Pratama",
  "D'PARAGON MANDURO": "Donny Eka Pratama",
  "D'PARAGON KERTEN": "Donny Eka Pratama",
  // Surabaya
  "D'PARAGON KALIJUDAN": "Firman Adhi",
  "DJURAGAN KAMAR GUNUNG ANYAR": "Firman Adhi",
  // Banjarmasin
  "D'PARAGON VETERAN": "Rizki Aditya",
  "DJURAGAN KAMAR GATSU": "Rizki Aditya",
  // Palembang
  "D'PARAGON TRIKORA": "Tommy Aryadin",
  "D'PARAGON DWIKORA": "Tommy Aryadin",
};

export function getInspectorForProperty(properti: string): string {
  const key = (properti || "").trim().toUpperCase();
  return PROPERTY_TO_INSPECTOR_MAP[key] || "Inspektur Lainnya";
}

export function getAllInspectors(): string[] {
  return Array.from(new Set(Object.values(PROPERTY_TO_INSPECTOR_MAP))).sort((a, b) =>
    a.localeCompare(b, "id")
  );
}
