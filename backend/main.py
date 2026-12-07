"""Menu CLI konsol sederhana sebagai fallback Core Engine PT Sumber Rejeki."""

from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))

from data_uji import buat_data_awal, jalankan_semua_uji
from modul_a import analisis_margin, buat_transaksi, harga_untuk, laporan_produk_terlaris
from modul_b import (
    catat_bayar,
    daftar_umur_piutang,
    eksekusi_mutasi,
    komisi,
    kurangi_stok,
    rekomendasi_mutasi,
)


def _tampilkan_menu() -> None:
    """Menampilkan pilihan menu utama CLI."""
    print("\n=== MINI-ERP PT SUMBER REJEKI (CLI FALLBACK) ===")
    print("1. Lihat Katalog Harga Bertingkat")
    print("2. Simulasi & Buat Transaksi Penjualan")
    print("3. Cek Rekomendasi & Eksekusi Mutasi Stok")
    print("4. Daftar Umur Piutang & Bayar Cicilan")
    print("5. Laporan Terlaris, Margin & Komisi Salesman")
    print("6. Jalankan Pengujian Otomatis (data_uji.py)")
    print("0. Keluar")


def main() -> None:
    """Menjalankan loop menu CLI interaktif berbasis memori."""
    data = buat_data_awal()
    transaksi_list = []
    while True:
        _tampilkan_menu()
        pilih = input("Pilih menu [0-6]: ").strip()
        if pilih == "0":
            print("Sampai jumpa.")
            break
        elif pilih == "1":
            for kode, p in data["produk"].items():
                print(
                    f"{kode} | {p['nama']} | Ritel: {harga_untuk(p, 'Ritel'):,.0f} "
                    f"| Grosir: {harga_untuk(p, 'Grosir'):,.0f} "
                    f"| Dist: {harga_untuk(p, 'Distributor'):,.0f}"
                )
        elif pilih == "2":
            id_plg = input("ID Pelanggan (PLG-01/02/03): ").strip() or "PLG-03"
            kd_gdg = input("Kode Gudang (GDG-JKT/BKS/BGR): ").strip() or "GDG-JKT"
            kd_prd = input("Kode Produk (SNK-01/02/03): ").strip() or "SNK-02"
            qty = int(input("Jumlah unit: ").strip() or "100")
            try:
                data["stok"] = kurangi_stok(data["stok"], kd_gdg, kd_prd, qty)
                trx = buat_transaksi(
                    f"TRX-{len(transaksi_list)+1:03d}",
                    data["pelanggan"][id_plg],
                    [{"kode": kd_prd, "qty": qty}],
                    data["produk"],
                    salesman="Budi",
                )
                transaksi_list.append(trx)
                print(f"Berhasil! No: {trx['no_trx']}, Total: Rp{trx['total']:,.0f}, Status: {trx['status']}")
                if trx["peringatan_kredit"]:
                    print(f"PERINGATAN: {trx['peringatan_kredit']}")
            except Exception as exc:
                print(f"Gagal: {exc}")
        elif pilih == "3":
            kd_asal = input("Gudang yang kekurangan (GDG-JKT): ").strip() or "GDG-JKT"
            kd_prd = input("Kode Produk (SNK-01): ").strip() or "SNK-01"
            qty_butuh = int(input("Qty dibutuhkan: ").strip() or "100")
            gudang_asal = next(g for g in data["gudang"] if g["kode"] == kd_asal)
            rek = rekomendasi_mutasi(gudang_asal, data["gudang"], data["stok"], kd_prd, qty_butuh)
            print("Rekomendasi:", rek)
            if rek["perlu_mutasi"] and rek["kandidat"]:
                sumber = rek["kandidat"][0]["kode_gudang"]
                data["stok"], cat = eksekusi_mutasi(data["stok"], sumber, kd_asal, kd_prd, rek["kekurangan"])
                print("Mutasi otomatis selesai:", cat)
        elif pilih == "4":
            print("Umur Piutang:", daftar_umur_piutang(transaksi_list))
            no_trx = input("Masukkan No Transaksi untuk bayar (kosongkan untuk batal): ").strip()
            if no_trx:
                jml = float(input("Jumlah bayar: ").strip())
                for idx, t in enumerate(transaksi_list):
                    if t["no_trx"] == no_trx:
                        transaksi_list[idx] = catat_bayar(t, jml)
                        print("Updated:", transaksi_list[idx]["status"], "Sisa:", transaksi_list[idx]["sisa_piutang"])
        elif pilih == "5":
            print("Terlaris:", laporan_produk_terlaris(transaksi_list, data["produk"]))
            print("Margin:", analisis_margin(transaksi_list, data["produk"]))
            print("Komisi:", komisi(transaksi_list))
        elif pilih == "6":
            for r in jalankan_semua_uji():
                print(f"[{r['status']}] {r['fitur']} - {r['skenario']}: {r['detail']}")
        else:
            print("Pilihan tidak valid.")


if __name__ == "__main__":
    main()
