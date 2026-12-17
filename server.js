require("dotenv").config();
const path = require("path");
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const pool = require("./db");

const SECRET = process.env.JWT_SECRET;
if (!SECRET || SECRET.length < 16) { console.error("Isi JWT_SECRET (minimal 16 karakter) di file .env"); process.exit(1); }

const app = express();
app.use(express.json());
// CORS: web di GitHub Pages (domain lain) boleh memanggil API ini. Isi ALLOWED_ORIGIN, mis. https://devanodosh.github.io
const ORIGINS = (process.env.ALLOWED_ORIGIN || "").split(",").map(x => x.trim()).filter(Boolean);
app.use("/api", (req, res, next) => {
  const o = req.headers.origin;
  if (o && ORIGINS.includes(o)) {
    res.set({ "Access-Control-Allow-Origin": o, "Vary": "Origin", "Access-Control-Allow-Headers": "Content-Type, Authorization", "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS" });
  }
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});
// Web ikut disajikan dari server yang sama. Hanya file web yang boleh diakses (bukan server.js, .env, dll).
const WEB = /^\/(index\.html|sistem\.html|config\.js|meta\.js|logo2?\.png|scene\.glb\.part\d)$/;
app.use((req, res, next) => {
  if (req.method !== "GET") return next();
  const p = req.path === "/" ? "/index.html" : req.path;
  if (WEB.test(p)) return res.sendFile(path.join(__dirname, p));
  next();
});

const wrap = fn => (req, res) => fn(req, res).catch(e => {
  if (e.status) return res.status(e.status).json({ error: e.message });
  console.error(e); res.status(500).json({ error: "Kesalahan server." });
});
const bad = (status, message) => Object.assign(new Error(message), { status });

function auth(req, res, next) {
  const t = (req.headers.authorization || "").replace(/^Bearer /, "");
  try { req.user = jwt.verify(t, SECRET); next(); }
  catch { res.status(401).json({ error: "Sesi habis. Masuk lagi." }); }
}
const token = u => jwt.sign({ username: u.username, name: u.nama_pencatat }, SECRET, { expiresIn: "8h" });

/* ---------- akun ---------- */
app.post("/api/register", wrap(async (req, res) => {
  const u = String(req.body.username || "").trim().toLowerCase(), p = String(req.body.password || "");
  const name = String(req.body.name || "").trim().slice(0, 50) || u;
  if (!/^[a-z0-9_.]{3,20}$/.test(u)) throw bad(400, "Username 3–20 karakter: huruf kecil, angka, titik atau garis bawah.");
  if (p.length < 6) throw bad(400, "Password minimal 6 karakter.");
  const r = await pool.query("INSERT INTO users (username, nama_pencatat, password) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING RETURNING *", [u, name, await bcrypt.hash(p, 10)]);
  if (!r.rowCount) throw bad(409, "Username sudah dipakai. Pilih yang lain.");
  res.status(201).json({ token: token(r.rows[0]), user: { username: u, name } });
}));

app.post("/api/login", wrap(async (req, res) => {
  const u = String(req.body.username || "").trim().toLowerCase(), p = String(req.body.password || "");
  const r = await pool.query("SELECT * FROM users WHERE username=$1", [u]);
  const row = r.rows[0];
  if (!row || !(await bcrypt.compare(p, row.password))) throw bad(401, "Username atau password salah.");
  res.json({ token: token(row), user: { username: row.username, name: row.nama_pencatat } });
}));

/* ---------- barang (satu item = satu baris detail_penerimaan) ---------- */
const SELECT_ITEMS = `
  SELECT p.no_penerimaan || '|' || d.kode_barang AS id, b.nama_barang AS name, j.kategori AS cat, b.jenis,
         s.nama_supplier AS supplier, d.jumlah || ' ' || d.satuan AS qty,
         (extract(epoch FROM p.tanggal) * 1000)::bigint AS at, u.nama_pencatat AS dicatat
  FROM detail_penerimaan d
  JOIN penerimaan p USING (no_penerimaan)
  JOIN barang b USING (kode_barang)
  JOIN jenis_barang j USING (jenis)
  JOIN supplier s USING (id_supplier)
  LEFT JOIN users u USING (username)`;

const mapRow = r => ({ id: r.id, name: r.name, cat: r.cat, jenis: r.jenis, supplier: r.supplier, qty: r.qty, at: Number(r.at), by: r.dicatat });

function parseInput(b) {
  const name = String(b.name || "").trim(), jenis = String(b.jenis || "").trim(), supplier = String(b.supplier || "").trim();
  const cat = b.cat === "nonfood" ? "nonfood" : b.cat === "food" ? "food" : "";
  const m = String(b.qty || "").trim().match(/^(\d+)\s*(\S.{0,9})?$/);
  if (!name || !jenis || !supplier || !cat) throw bad(400, "Nama, jenis, kategori, dan supplier wajib diisi.");
  if (name.length > 50 || jenis.length > 30 || supplier.length > 50) throw bad(400, "Teks terlalu panjang.");
  if (!m || Number(m[1]) <= 0) throw bad(400, "Quantity harus diawali bilangan bulat lebih dari 0, misalnya 2 kg.");
  return { name, jenis, supplier, cat, jumlah: Number(m[1]), satuan: (m[2] || "unit").trim() };
}

// id berikutnya, misalnya PN005. Kunci advisory mencegah dua pencatat mengambil nomor yang sama.
async function nextId(c, table, col, prefix, width) {
  await c.query("SELECT pg_advisory_xact_lock(7001)");
  const r = await c.query(`SELECT COALESCE(MAX(SUBSTRING(${col} FROM ${prefix.length + 1})::int), 0) + 1 AS n FROM ${table} WHERE ${col} ~ $1`, ["^" + prefix + "[0-9]+$"]);
  return prefix + String(r.rows[0].n).padStart(width, "0");
}

async function ensureRefs(c, it) {
  const j = await c.query("SELECT kategori FROM jenis_barang WHERE jenis=$1", [it.jenis]);
  if (!j.rowCount) await c.query("INSERT INTO jenis_barang VALUES ($1,$2)", [it.jenis, it.cat]);
  else if (j.rows[0].kategori !== it.cat) throw bad(409, `Jenis "${it.jenis}" sudah tercatat sebagai ${j.rows[0].kategori === "food" ? "Food" : "Non Food"}.`);

  let s = await c.query("SELECT id_supplier FROM supplier WHERE nama_supplier=$1", [it.supplier]);
  if (!s.rowCount) s = await c.query("INSERT INTO supplier VALUES ($1,$2) RETURNING id_supplier", [await nextId(c, "supplier", "id_supplier", "S", 1), it.supplier]);

  let b = await c.query("SELECT kode_barang, jenis FROM barang WHERE nama_barang=$1", [it.name]);
  if (!b.rowCount) b = await c.query("INSERT INTO barang VALUES ($1,$2,$3) RETURNING kode_barang, jenis", [await nextId(c, "barang", "kode_barang", "K", 2), it.name, it.jenis]);
  else if (b.rows[0].jenis !== it.jenis) throw bad(409, `Barang "${it.name}" sudah terdaftar dengan jenis "${b.rows[0].jenis}".`);
  return { id_supplier: s.rows[0].id_supplier, kode_barang: b.rows[0].kode_barang };
}

async function tx(fn) {
  const c = await pool.connect();
  try { await c.query("BEGIN"); const r = await fn(c); await c.query("COMMIT"); return r; }
  catch (e) { await c.query("ROLLBACK").catch(() => {}); throw e; }
  finally { c.release(); }
}

// Ringkasan publik untuk halaman depan: total jumlah per barang (hanya nama, jenis, satuan, total).
app.get("/api/stok", wrap(async (req, res) => {
  const r = await pool.query(`
    SELECT b.nama_barang AS name, b.jenis, d.satuan, SUM(d.jumlah)::int AS total
    FROM detail_penerimaan d JOIN barang b USING (kode_barang)
    GROUP BY b.nama_barang, b.jenis, d.satuan
    ORDER BY total DESC, b.nama_barang LIMIT 8`);
  res.set("Cache-Control", "no-store").json(r.rows);
}));

app.get("/api/items", auth, wrap(async (req, res) => {
  const r = await pool.query(SELECT_ITEMS + " ORDER BY p.tanggal DESC, p.no_penerimaan DESC, b.nama_barang");
  res.json(r.rows.map(mapRow));
}));

app.post("/api/items", auth, wrap(async (req, res) => {
  const it = parseInput(req.body);
  const id = await tx(async c => {
    const ref = await ensureRefs(c, it);
    const no = await nextId(c, "penerimaan", "no_penerimaan", "PN", 3);
    await c.query("INSERT INTO penerimaan (no_penerimaan, id_supplier, username) VALUES ($1,$2,$3)", [no, ref.id_supplier, req.user.username]);
    await c.query("INSERT INTO detail_penerimaan VALUES ($1,$2,$3,$4)", [no, ref.kode_barang, it.jumlah, it.satuan]);
    return no + "|" + ref.kode_barang;
  });
  const r = await pool.query(SELECT_ITEMS + " WHERE p.no_penerimaan || '|' || d.kode_barang = $1", [id]);
  res.status(201).json(mapRow(r.rows[0]));
}));

app.put("/api/items/:id", auth, wrap(async (req, res) => {
  const [no, kode] = req.params.id.split("|");
  const it = parseInput(req.body);
  const id = await tx(async c => {
    const cur = await c.query("SELECT 1 FROM detail_penerimaan WHERE no_penerimaan=$1 AND kode_barang=$2 FOR UPDATE", [no, kode]);
    if (!cur.rowCount) throw bad(404, "Barang tidak ditemukan.");
    const ref = await ensureRefs(c, it);
    await c.query("UPDATE penerimaan SET id_supplier=$1 WHERE no_penerimaan=$2", [ref.id_supplier, no]);
    try { await c.query("UPDATE detail_penerimaan SET kode_barang=$1, jumlah=$2, satuan=$3 WHERE no_penerimaan=$4 AND kode_barang=$5", [ref.kode_barang, it.jumlah, it.satuan, no, kode]); }
    catch (e) { if (e.code === "23505") throw bad(409, "Penerimaan ini sudah memuat barang tersebut."); throw e; }
    return no + "|" + ref.kode_barang;
  });
  const r = await pool.query(SELECT_ITEMS + " WHERE p.no_penerimaan || '|' || d.kode_barang = $1", [id]);
  res.json(mapRow(r.rows[0]));
}));

app.delete("/api/items/:id", auth, wrap(async (req, res) => {
  const [no, kode] = req.params.id.split("|");
  await tx(async c => {
    const d = await c.query("DELETE FROM detail_penerimaan WHERE no_penerimaan=$1 AND kode_barang=$2", [no, kode]);
    if (!d.rowCount) throw bad(404, "Barang tidak ditemukan.");
    await c.query("DELETE FROM penerimaan p WHERE p.no_penerimaan=$1 AND NOT EXISTS (SELECT 1 FROM detail_penerimaan d WHERE d.no_penerimaan=p.no_penerimaan)", [no]);
  });
  res.status(204).end();
}));

module.exports = app;   // dipakai Vercel (fungsi serverless)
if (require.main === module) {   // dijalankan langsung: npm start
  const PORT = Number(process.env.PORT || 3000);
  app.listen(PORT, () => console.log(`Dapur Usil jalan di http://localhost:${PORT}`));
}
