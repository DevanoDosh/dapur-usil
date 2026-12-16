-- Skema dari laporan Dapur Usil (PostgreSQL). Aman dijalankan berulang.
CREATE TABLE IF NOT EXISTS users (
  username VARCHAR(20),
  nama_pencatat VARCHAR(50) NOT NULL,
  password VARCHAR(100) NOT NULL,
  PRIMARY KEY (username));
CREATE TABLE IF NOT EXISTS supplier (
  id_supplier VARCHAR(5),
  nama_supplier VARCHAR(50) NOT NULL UNIQUE,
  PRIMARY KEY (id_supplier));
CREATE TABLE IF NOT EXISTS jenis_barang (
  jenis VARCHAR(30),
  kategori VARCHAR(10) NOT NULL CHECK (kategori IN ('food', 'nonfood')),
  PRIMARY KEY (jenis));
CREATE TABLE IF NOT EXISTS barang (
  kode_barang VARCHAR(5),
  nama_barang VARCHAR(50) NOT NULL UNIQUE,
  jenis VARCHAR(30) NOT NULL,
  PRIMARY KEY (kode_barang),
  FOREIGN KEY (jenis) REFERENCES jenis_barang);
CREATE TABLE IF NOT EXISTS penerimaan (
  no_penerimaan VARCHAR(6),
  tanggal DATE NOT NULL DEFAULT CURRENT_DATE,
  id_supplier VARCHAR(5) NOT NULL,
  username VARCHAR(20),
  PRIMARY KEY (no_penerimaan),
  FOREIGN KEY (id_supplier) REFERENCES supplier,
  FOREIGN KEY (username) REFERENCES users ON DELETE SET NULL);
CREATE TABLE IF NOT EXISTS detail_penerimaan (
  no_penerimaan VARCHAR(6),
  kode_barang VARCHAR(5),
  jumlah INTEGER NOT NULL CHECK (jumlah > 0),
  satuan VARCHAR(10) NOT NULL,
  PRIMARY KEY (no_penerimaan, kode_barang),
  FOREIGN KEY (no_penerimaan) REFERENCES penerimaan ON DELETE CASCADE,
  FOREIGN KEY (kode_barang) REFERENCES barang);
-- Kolom password diperlebar untuk hash bcrypt (60 karakter), kalau tabel sudah ada dari laporan.
ALTER TABLE users ALTER COLUMN password TYPE VARCHAR(100);
