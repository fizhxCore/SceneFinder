import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MAX_ACCOUNTS, addAccount, categoriesOf, cleanCategory, cleanUsername, formatAccounts, removeAccount, summarizeAccounts } from "../lib/accounts.js";

test("cleanUsername menerima nama sah dan menolak yang berbahaya", () => {
  assert.equal(cleanUsername("  @Taedae.SCP "), "taedae.scp");
  assert.equal(cleanUsername("a_b.c9"), "a_b.c9");
  for (const bad of ["", "a b", "a;rm -rf /", "$(id)", "a/b", "a..b", "x".repeat(31), "../etc", "<script>", "é", null, undefined]) {
    assert.equal(cleanUsername(bad), null, String(bad));
  }
});

test("cleanCategory membatasi karakter dan panjang", () => {
  assert.equal(cleanCategory("  K-Drama  "), "K-Drama");
  assert.equal(cleanCategory("Movie Scenepacks"), "Movie Scenepacks");
  assert.equal(cleanCategory("a;b"), "");
  assert.equal(cleanCategory("x".repeat(31)), "");
  assert.equal(cleanCategory("<b>"), "");
  assert.equal(cleanCategory(undefined), "");
});

test("addAccount: tambah, kembar tanpa peduli huruf, tidak sah, dan penuh", () => {
  const list = [{ username: "cdrmscp", category: "K-Drama" }];
  const r = addAccount(list, { username: "@Baru.Akun", category: "K-Pop" });
  assert.equal(r.status, "added");
  assert.deepEqual(r.list.at(-1), { username: "baru.akun", category: "K-Pop" });
  assert.equal(list.length, 1); // daftar asli tidak berubah
  assert.equal(addAccount(list, { username: "CDRMSCP" }).status, "exists");
  assert.equal(addAccount(list, { username: "a b" }).status, "invalid");
  assert.equal(addAccount(list, { username: "x1" }).list.at(-1).category, "Lainnya");
  const full = Array.from({ length: MAX_ACCOUNTS }, (_, i) => ({ username: `u${i}`, category: "X" }));
  assert.equal(addAccount(full, { username: "baru" }).status, "full");
});

test("removeAccount menghapus tanpa peduli huruf dan menolak yang tidak ada", () => {
  const list = [{ username: "a", category: "X" }, { username: "b", category: "Y" }];
  assert.deepEqual(removeAccount(list, "@B").list, [{ username: "a", category: "X" }]);
  assert.equal(removeAccount(list, "zzz").status, "missing");
  assert.equal(removeAccount(list, "a b").status, "missing");
});

test("summarizeAccounts menaruh yang bermasalah di atas dan menilai status dengan benar", () => {
  const list = [
    { username: "bagus", category: "K-Drama" },
    { username: "gagal", category: "K-Pop" },
    { username: "belum", category: "K-Drama" },
    { username: "baru", category: "K-Drama" },
  ];
  const state = { bagus: { lastOk: 5, fails: 0 }, gagal: { lastOk: 3, fails: 2 }, belum: { lastOk: 0, fails: 4 } };
  const rows = summarizeAccounts(list, state);
  assert.deepEqual(rows.map((r) => [r.username, r.status]), [["belum", "belum"], ["gagal", "gagal"], ["baru", "baru"], ["bagus", "ok"]]);
});

test("categoriesOf mengurutkan dan membuang yang kembar", () => {
  assert.deepEqual(categoriesOf([{ category: "K-Pop" }, { category: "C-Drama" }, { category: "K-Pop" }, {}]), ["C-Drama", "K-Pop"]);
});

test("formatAccounts mempertahankan satu objek per baris dan bisa dibaca ulang", () => {
  const list = [{ username: "a", category: "X" }, { username: "b.c", category: "Y Z" }];
  const text = formatAccounts(list);
  assert.equal(text, '[\n  { "username": "a", "category": "X" },\n  { "username": "b.c", "category": "Y Z" }\n]\n');
  assert.deepEqual(JSON.parse(text), list);
});

test("akun.json sekarang tetap terbaca dengan format yang sama setelah dibentuk ulang", () => {
  const raw = readFileSync(new URL("../akun.json", import.meta.url), "utf8");
  const list = JSON.parse(raw);
  assert.deepEqual(JSON.parse(formatAccounts(list)), list);
});

test("workflow: input dari admin hanya lewat variabel lingkungan, tidak ditempel ke perintah", () => {
  const yml = readFileSync(new URL("../.github/workflows/scrape.yml", import.meta.url), "utf8");
  for (const name of ["mode", "username", "category"]) assert.match(yml, new RegExp(`\\n      ${name}:`));
  const bad = yml.split("\n").filter((l) => /inputs\.(mode|username|category|url)/.test(l) && !/^\s+[A-Z_]+: \$\{\{ inputs\./.test(l) && !/^\s+if: /.test(l) && !/^\s+#/.test(l));
  assert.deepEqual(bad, []);
  assert.match(yml, /git add akun\.json data public\/thumbs/);
});
