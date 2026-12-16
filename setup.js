// Menyiapkan database: buat tabel, isi data contoh, lalu hash semua password yang masih plaintext.
const fs = require("fs");
const path = require("path");
const bcrypt = require("bcryptjs");
const pool = require("./db");

(async () => {
  const run = f => pool.query(fs.readFileSync(path.join(__dirname, f), "utf8"));
  await run("schema.sql");
  await run("seed.sql");
  const { rows } = await pool.query("SELECT username, password FROM users WHERE password NOT LIKE '$2%'");
  for (const u of rows) {
    await pool.query("UPDATE users SET password=$1 WHERE username=$2", [await bcrypt.hash(u.password, 10), u.username]);
  }
  console.log(`Database siap. ${rows.length} password di-hash.`);
  await pool.end();
})().catch(e => { console.error("Setup gagal:", e.message); process.exit(1); });
