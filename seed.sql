-- Data contoh dari laporan. Password diisi plaintext lalu di-hash oleh `npm run setup`.
INSERT INTO users (username, nama_pencatat, password) VALUES ('admin','Admin','admin123'), ('dina','Dina Putri','dina123') ON CONFLICT DO NOTHING;
INSERT INTO supplier VALUES ('S1','Pasar Besar'), ('S2','CV Kemasan Jaya') ON CONFLICT DO NOTHING;
INSERT INTO jenis_barang VALUES ('Sayur','food'),('Daging','food'),('Bahan pokok','food'),('Kemasan','nonfood') ON CONFLICT DO NOTHING;
INSERT INTO barang VALUES ('K01','Wortel','Sayur'),('K02','Ayam','Daging'),('K03','Box nasi','Kemasan'),('K04','Minyak goreng','Bahan pokok') ON CONFLICT DO NOTHING;
INSERT INTO penerimaan VALUES ('PN001','2026-12-01','S1','admin'),('PN002','2026-12-02','S2','dina'),('PN003','2026-12-03','S1','admin'),('PN004','2026-12-04','S1','dina') ON CONFLICT DO NOTHING;
INSERT INTO detail_penerimaan VALUES ('PN001','K01',20,'kg'),('PN001','K02',15,'kg'),('PN002','K03',200,'pcs'),('PN003','K01',10,'kg'),('PN003','K04',12,'liter'),('PN004','K02',8,'kg') ON CONFLICT DO NOTHING;
