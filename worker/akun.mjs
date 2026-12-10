// Dipanggil workflow (dari halaman admin): tambah atau hapus satu akun di akun.json.
// Isinya diambil dari variabel lingkungan, tidak pernah ditempel ke perintah shell.
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { addAccount, cleanUsername, formatAccounts, removeAccount } from "../lib/accounts.js";

const FILE = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), "akun.json");
const mode = String(process.env.MODE || "").trim();
const username = cleanUsername(process.env.ACC_USERNAME);

if (!["tambah", "ambil", "hapus"].includes(mode)) throw new Error(`Mode tidak dikenal: ${mode}`);
if (!username) throw new Error(`Username tidak valid: ${process.env.ACC_USERNAME}`);

if (mode !== "ambil") {
  const list = JSON.parse(await fs.readFile(FILE, "utf8"));
  const res = mode === "tambah" ? addAccount(list, { username, category: process.env.ACC_CATEGORY }) : removeAccount(list, username);
  console.log(`akun @${username}: ${res.status}`);
  if (res.status === "full") throw new Error("Daftar akun sudah penuh.");
  if (res.list !== list) await fs.writeFile(FILE, formatAccounts(res.list));
} else {
  console.log(`akun @${username}: diambil sekali, tidak disimpan di daftar`);
}
