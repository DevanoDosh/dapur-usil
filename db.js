require("dotenv").config();
const { Pool } = require("pg");
// Online (Neon/Supabase/Render): cukup isi DATABASE_URL. Lokal: pakai DB_HOST dst.
module.exports = process.env.DATABASE_URL
  ? new Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.DB_SSL === "false" ? false : { rejectUnauthorized: false }, max: 3 })
  : new Pool({
      host: process.env.DB_HOST || "localhost",
      port: Number(process.env.DB_PORT || 5432),
      database: process.env.DB_NAME || "dapur_usil",
      user: process.env.DB_USER || "postgres",
      password: process.env.DB_PASSWORD,
    });
