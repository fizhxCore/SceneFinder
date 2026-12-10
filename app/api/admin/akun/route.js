import { NextResponse } from "next/server";
import akun from "../../../../akun.json";
import { isAdmin } from "../../../../lib/adminSession.js";
import { cleanCategory, cleanUsername } from "../../../../lib/accounts.js";

export const dynamic = "force-dynamic";

const fail = (error, status) => NextResponse.json({ error }, { status });
const has = (u) => akun.some((a) => String(a?.username ?? "").replace(/^@/, "").trim().toLowerCase() === u);

// { action: "tambah" | "ambil" | "hapus", username, category }. Yang dikerjakan workflow di GitHub, bukan server ini.
export async function POST(req) {
  const { ADMIN_KEY, GH_DISPATCH_TOKEN, GITHUB_REPO } = process.env;
  if (!ADMIN_KEY || !GH_DISPATCH_TOKEN || !GITHUB_REPO) return fail("Fitur ini belum diatur di server (ADMIN_KEY, GH_DISPATCH_TOKEN, GITHUB_REPO).", 503);

  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host")) return fail("Permintaan ditolak.", 403);
  if (!(await isAdmin(req))) return fail("Sesi admin habis. Muat ulang halaman, lalu masuk lagi.", 401);

  const body = await req.json().catch(() => ({}));
  const mode = String(body.action ?? "");
  if (!["tambah", "ambil", "hapus"].includes(mode)) return fail("Aksi tidak dikenal.", 400);
  const username = cleanUsername(body.username);
  if (!username) return fail("Username tidak sah. Pakai huruf, angka, titik, atau garis bawah (maks. 30).", 400);
  const category = cleanCategory(body.category);
  if (mode === "tambah" && has(username)) return fail("Akun itu sudah ada di daftar.", 409);
  if (mode === "hapus" && !has(username)) return fail("Akun itu tidak ada di daftar.", 404);

  const res = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/actions/workflows/scrape.yml/dispatches`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${GH_DISPATCH_TOKEN}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "scene-finder-admin",
    },
    body: JSON.stringify({ ref: process.env.GITHUB_REF_NAME || "main", inputs: { mode, username, category } }),
  }).catch(() => null);

  if (!res) return fail("Tidak bisa menghubungi GitHub.", 502);
  if (res.status === 204) return NextResponse.json({ ok: true, mode, username });
  if (res.status === 401 || res.status === 403) return fail("Token GitHub ditolak. Periksa GH_DISPATCH_TOKEN (izin Actions: Read and write).", 502);
  if (res.status === 404) return fail("Repo atau workflow tidak ditemukan. Periksa GITHUB_REPO.", 502);
  if (res.status === 422) return fail("Workflow belum punya input mode. Pasang scrape.yml yang terbaru.", 502);
  return fail(`GitHub membalas ${res.status}.`, 502);
}
