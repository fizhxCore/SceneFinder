"use client";

import { useState } from "react";
import { timeAgo } from "../lib/browse.js";

const NEW_CAT = "__baru";

function chip(a) {
  if (a.status === "ok") return ["st-selesai", `Berhasil ${timeAgo(a.lastOk)}`];
  if (a.status === "gagal") return ["st-dikerjakan", `Gagal ${a.fails}×`];
  if (a.status === "belum") return ["st-tidak", "Belum pernah berhasil"];
  return ["st-menunggu", "Belum dicek"];
}

const DONE = {
  tambah: "Terkirim. Akun masuk daftar setelah bot selesai, sekitar 1–3 menit.",
  ambil: "Terkirim. Hasilnya muncul sekitar 1–3 menit lagi.",
  hapus: "Terkirim. Akun hilang dari daftar setelah bot selesai, sekitar 1–3 menit.",
};

export default function AdminAccounts({ accounts, categories, hidden = false }) {
  const [username, setUsername] = useState("");
  const [cat, setCat] = useState(categories[0] || NEW_CAT);
  const [custom, setCustom] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ ok: null, text: "" });
  const [open, setOpen] = useState("");

  const category = cat === NEW_CAT ? custom : cat;
  const problems = accounts.filter((a) => a.status === "belum" || a.status === "gagal").length;

  async function send(action, name, cate = category) {
    setBusy(true);
    setMsg({ ok: null, text: "" });
    try {
      const res = await fetch("/api/admin/akun", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, username: name, category: cate }) });
      if (res.status === 401) return window.location.reload(); // sesi habis: kembali ke halaman masuk
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        if (action !== "hapus") setUsername("");
        setOpen("");
        setMsg({ ok: true, text: DONE[action] });
      } else setMsg({ ok: false, text: data.error || "Gagal mengirim." });
    } catch {
      setMsg({ ok: false, text: "Tidak bisa terhubung ke server." });
    }
    setBusy(false);
  }

  return (
    <section hidden={hidden} aria-label="Akun Instagram">
      <form className="ad-card" onSubmit={(e) => e.preventDefault()}>
        <h2>Tambah akun</h2>
        <label htmlFor="acc-user">Username Instagram</label>
        <div className="ad-pre">
          <span aria-hidden="true">@</span>
          <input id="acc-user" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="nama akun" autoCapitalize="none" autoComplete="off" spellCheck={false} maxLength={31} />
        </div>
        <label htmlFor="acc-cat" className="ad-gap">Kategori</label>
        <select id="acc-cat" className="ad-input" value={cat} onChange={(e) => setCat(e.target.value)}>
          {categories.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
          <option value={NEW_CAT}>Kategori baru…</option>
        </select>
        {cat === NEW_CAT && <input className="ad-input ad-gap" value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="Nama kategori" maxLength={30} aria-label="Nama kategori baru" />}
        <button type="button" className="ad-go" disabled={busy || !username.trim()} onClick={() => send("tambah", username)}>
          {busy ? "Mengirim…" : "Tambah akun"}
        </button>
        <button type="button" className="ad-go ad-ghost" disabled={busy || !username.trim()} onClick={() => send("ambil", username)}>
          Ambil sekarang saja
        </button>
        <p className="ad-hint">
          <b>Tambah akun:</b> disimpan dan diambil rutin oleh bot. <b>Ambil sekarang saja:</b> sekali ambil, tidak disimpan di daftar.
        </p>
        {msg.text && (
          <p className={msg.ok ? "ad-ok" : "ad-err"} role="status">
            {msg.text}
          </p>
        )}
      </form>

      <div className="ad-acchead">
        <h3>Daftar akun</h3>
        <small>
          {accounts.length} akun{problems > 0 ? ` · ${problems} bermasalah` : ""}
        </small>
      </div>
      <p className="ad-empty">Daftar ini diperbarui setelah bot selesai dan situs dipasang ulang (1–3 menit). Ketuk akun untuk Ambil sekarang atau Hapus.</p>
      <ul className="ad-list">
        {accounts.map((a) => {
          const [cls, label] = chip(a);
          const isOpen = open === a.username;
          return (
            <li key={a.username} className="ad-acc">
              <button type="button" className="ad-acc-row" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? "" : a.username)}>
                <span className="ad-acc-main">
                  <b>@{a.username}</b>
                  <small>{a.category}</small>
                </span>
                <span className={`st ${cls}`}>{label}</span>
              </button>
              {isOpen && (
                <div className="ad-acc-acts">
                  <button type="button" disabled={busy} onClick={() => send("ambil", a.username, a.category)}>
                    Ambil sekarang
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      if (window.confirm(`Hapus @${a.username} dari daftar akun?`)) send("hapus", a.username, a.category);
                    }}
                  >
                    Hapus
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
