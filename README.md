# Borang Permohonan Cuti Digital — PAS Kawasan Bakri

Salinan borang cuti Markaz (asal di Google Sites) yang dihoskan di GitHub Pages.
Data kakitangan **tidak** disimpan dalam repo ini — ia dibaca terus dari Google Sheet "data kakitangan" melalui Apps Script.

## Aliran
1. Staf masukkan No. Kad Pengenalan → sistem papar nama, emel dan baki cuti (Tahunan / Sakit / Lain-lain) serta 5 permohonan terakhir.
2. Pilih jenis cuti, tarikh mula/tamat (jumlah hari dikira automatik), isi sebab.
3. Tekan **Hantar & Jana PDF ke WhatsApp** → rekod masuk tab `Permohonan` (status *Menunggu Kelulusan*), PDF borang dijana dalam Drive, dan mesej WhatsApp siap dengan pautan PDF.

## Fail
| Fail | Fungsi |
|---|---|
| `index.html` | Borang (frontend) |
| `config.js` | Tetapan: `API_URL`, nombor WhatsApp penerima, senarai jenis cuti |
| `apps-script/Code.gs` | Backend — tampal ke Apps Script Google Sheet |
| `assets/` | Logo PAS Kawasan Bakri |

## Pasang backend (sekali sahaja)
1. Buka Google Sheet **data kakitangan** → *Extensions → Apps Script*.
2. Padam kod sedia ada, tampal `apps-script/Code.gs`, simpan.
3. Jalankan fungsi `ujiKebenaran` sekali → benarkan akses.
4. *Deploy → New deployment → Web app* — Execute as **Me**, Who has access **Anyone** → salin URL `/exec`.
5. Tampal URL tu dalam `config.js` → `API_URL`. (Isi juga `WA_NUMBER` jika borang perlu terus ke nombor admin.)

## Struktur Sheet
- **Kakitangan**: `NO IC | NAMA PENUH | EMEL | BAKI CUTI TAHUNAN | BAKI CUTI SAKIT (MC) | BAKI CUTI LAIN-LAIN`
- **Permohonan**: `Masa | IC | Nama | Emel | Jenis | Mula | Tamat | Sebab | Status`
