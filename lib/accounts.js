// Daftar akun di akun.json: aturan nama, tambah/hapus, dan ringkasan status untuk dasbor admin.
// Fungsi murni supaya bisa diuji, dan dipakai ulang oleh worker (GitHub Actions) dan rute admin.
export const MAX_ACCOUNTS = 100;

// Nama pengguna Instagram: huruf, angka, titik, dan garis bawah, maksimal 30. Mengembalikan null kalau tidak sah.
export function cleanUsername(raw) {
  const u = String(raw ?? "").trim().replace(/^@/, "").toLowerCase();
  return /^[a-z0-9._]{1,30}$/.test(u) && !u.includes("..") ? u : null;
}

// Kategori bebas, tapi hanya huruf, angka, spasi, dan tanda baca ringan, maksimal 30.
export function cleanCategory(raw) {
  const c = String(raw ?? "").replace(/\s+/g, " ").trim();
  return /^[\p{L}\p{N} .&_-]{1,30}$/u.test(c) ? c : "";
}

const nameOf = (a) => String(a?.username ?? "").replace(/^@/, "").trim().toLowerCase();

export function addAccount(list, { username, category }) {
  const u = cleanUsername(username);
  if (!u) return { list, status: "invalid" };
  if (list.some((a) => nameOf(a) === u)) return { list, status: "exists" };
  if (list.filter((a) => a?.username).length >= MAX_ACCOUNTS) return { list, status: "full" };
  return { list: [...list, { username: u, category: cleanCategory(category) || "Lainnya" }], status: "added" };
}

export function removeAccount(list, username) {
  const u = cleanUsername(username);
  if (!u || !list.some((a) => nameOf(a) === u)) return { list, status: "missing" };
  return { list: list.filter((a) => nameOf(a) !== u), status: "removed" };
}

export const categoriesOf = (list) => [...new Set(list.map((a) => a?.category).filter(Boolean))].sort((a, b) => a.localeCompare(b));

// Satu baris per akun. Yang bermasalah (gagal berulang atau belum pernah berhasil) tampil paling atas.
export function summarizeAccounts(list, stateAccounts = {}) {
  const rows = list
    .filter((a) => a?.username)
    .map((a) => {
      const username = nameOf(a);
      const s = stateAccounts[username];
      const lastOk = Number(s?.lastOk) || 0;
      const fails = Number(s?.fails) || 0;
      let status = "ok";
      if (!s) status = "baru";
      else if (fails > 0 && lastOk === 0) status = "belum";
      else if (fails > 0) status = "gagal";
      else if (lastOk === 0) status = "baru";
      return { username, category: a.category || "Lainnya", status, lastOk, fails };
    });
  const weight = { belum: 0, gagal: 1, baru: 2, ok: 3 };
  return rows.sort((a, b) => weight[a.status] - weight[b.status] || b.fails - a.fails || a.username.localeCompare(b.username));
}

// Format akun.json: satu objek per baris, seperti yang sudah ada sekarang.
export function formatAccounts(list) {
  const line = (o) => `  { ${Object.entries(o).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(", ")} }`;
  return `[\n${list.map(line).join(",\n")}\n]\n`;
}
