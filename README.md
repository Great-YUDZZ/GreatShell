# GreatShell

Satu ekstensi GNOME Shell dengan satu pusat kendali. Semua fitur tampilan dan
produktivitas adalah modul di dalamnya, bukan ekstensi terpisah yang dikelola
dari luar.

**Status: v0.1 — Pusat kendali (F1 + F2).** Kerangka modul, registry, dan
jendela preferences sudah jadi dan teruji. Dock (v0.2), blur dan animasi (v0.3),
serta modul panel (v0.4) menyusul.

| | |
| --- | --- |
| Target | GNOME Shell **48** (satu versi, ketat) |
| Diuji pada | Debian 13, gnome-shell 48.7, gjs 1.82.3, Wayland |
| Bahasa | TypeScript strict → ESM, dikompilasi ke JavaScript untuk GJS |
| Lisensi | MIT |

## Prasyarat

- `node` ≥ 20, `npm`, `make`, `glib-compile-schemas` (bawaan `libglib2.0-bin`).
- Akses registry npm sekali untuk memasang `typescript` dan `@girs/gnome-shell`.

## Mulai cepat

```bash
make build     # kompil TS ke build/, salin metadata, kompil skema
make test      # uji logika registry dan pusat kendali, tanpa GNOME Shell
make install   # salin ke ~/.local/share/gnome-shell/extensions/ + skema + .desktop + ikon
```

> **Penting:** GNOME Shell yang sedang berjalan **tidak** memindai folder
> ekstensi baru. Setelah `make install`, ekstensi baru dikenal Shell setelah
> **logout lalu login kembali** (di Wayland Shell tidak bisa di-restart dari
> Looking Glass). Setelah itu:
>
> ```bash
> make enable          # atau: gnome-extensions enable greatshell@greatyudzz
> make prefs           # buka pusat kendali
> make logs            # ikuti log Shell
> ```
>
> Pusat kendali juga muncul sebagai aplikasi "GreatShell" di daftar aplikasi,
> karena `make install` memasang `data/greatshell.desktop` dan ikonnya.

## Target Makefile

| Target | Fungsi |
| --- | --- |
| `deps` | `npm install --no-bin-links` (lihat catatan exFAT di bawah) |
| `build` | `tsc` → `build/`, salin `metadata.json`, kompil skema GSettings |
| `test` | `tests/registry.test.mjs` + `tests/prefs.test.mjs` lewat `gjs -m` |
| `install` | Sinkron `build/` ke folder ekstensi user, pasang skema, `.desktop`, ikon |
| `enable` / `disable` / `prefs` | Pembungkus `gnome-extensions` |
| `logs` | `journalctl /usr/bin/gnome-shell -f -p 3` |
| `uninstall` | Hapus folder ekstensi, `.desktop`, ikon (dconf tidak disentuh) |
| `zip` | Bungkus `build/` jadi `greatshell.zip` (jalur `gnome-extensions install`) |
| `clean` | Hapus `build/` |

## Arsitektur

```text
src/
  extension.ts        # hanya menyalakan dan mematikan registry
  prefs.ts            # ExtensionPreferences; mengisi Adw.PreferencesWindow
  core/module.ts      # kontrak Module + tipe descriptor setting (murni)
  core/catalog.ts     # daftar modul (murni, dipakai dua proses)
  core/registry.ts    # rekonsiliasi idempoten + isolasi error
  core/settings.ts    # pembungkus Gio.Settings
  pages/              # home, module-page, about (hanya GTK4/libadwaita)
  modules/<id>/       # satu folder per modul
schemas/              # org.gnome.shell.extensions.greatshell.gschema.xml
data/                 # .desktop + ikon
tests/                # uji gjs tanpa GNOME Shell + fixture modul
```

Tiga aturan yang dijaga kode ini (aturan review resmi GNOME + PRD):

1. **Isolasi proses.** `extension.js` tidak pernah mengimpor Gtk/Gdk/Adw;
   `prefs.js` tidak pernah mengimpor St/Clutter/Meta/Shell. Diperiksa otomatis
   di bagian "Audit" bawah.
2. **Tidak ada objek sebelum `enable()`.** Semua widget, signal, dan timer
   dibuat di `enable()` dan dilepas penuh di `disable()`.
3. **API publik.** Indikator panel dipasang lewat `Main.panel.addToStatusArea()`
   (publik sejak GNOME 45), bukan `panel._rightBox`.

### Registry: kenapa sakelar cepat tidak menghasilkan elemen dobel

Registry **tidak** bereaksi per-event. Setiap perubahan sakelar memanggil
`#sync()` yang membandingkan keadaan yang *diinginkan* (dibaca langsung dari
GSettings saat itu) dengan keadaan yang *benar-benar terpasang*, lalu menambal
selisihnya. Sumber kebenaran adalah nilai GSettings terakhir, bukan antrean
event — jadi 20 kali tekan cepat digabung jadi satu pemasangan, dan layar
terkunci lalu dibuka membangun ulang dari keadaan bersih.

Modul yang `enable()`-nya melempar error dicatat di `failed-modules`, ditulis
ke log, dan **modul lain tetap berjalan**. Status error sesi lama dibersihkan
saat ekstensi aktif kembali.

### Menambah modul baru (tanpa mengubah halaman Beranda)

1. Buat `src/modules/<id>/index.ts` yang `export default` kelas pemenuh
   kontrak `Module` (`enable()` / `disable()`).
2. Tambah satu entri di `src/core/catalog.ts` (id, nama, deskripsi, path,
   descriptor setting).
3. Tambah key `<id>-enabled` (dan setting lain bila ada) di
   `schemas/org.gnome.shell.extensions.greatshell.gschema.xml`.

`make build && make install`, logout-login, selesai.

## Key GSettings

| Key | Tipe | Default | Ditulis oleh |
| --- | --- | --- | --- |
| `modules-enabled` | b | `true` | Pusat kendali (sakelar utama) |
| `<id>-enabled` | b | per modul | Pusat kendali |
| `dummy-show-label` | b | `true` | Pusat kendali |
| `dummy-padding` | i | `0` | Pusat kendali |
| `failed-modules` | as | `[]` | Extension |

Baca langsung dari terminal:

```bash
gsettings list-recursively org.gnome.shell.extensions.greatshell
```

## Modul bawaan v0.1

Dua modul contoh ada untuk menguji kontrak, bukan sebagai fitur:

- **dummy** — sehat; memasang label "GS" di panel, bereaksi terhadap
  `dummy-show-label` dan `dummy-padding`.
- **failing** — sengaja melempar error saat `enable()`; membuktikan isolasi
  error. Barisnya tampil bertanda error di Beranda, `dummy` tetap jalan.

## Uji

`make test` menjalankan dua suite lewat `gjs -m`, memakai kode hasil build yang
sama seperti saat dipasang ke Shell:

- **registry** (S1–S6): isolasi error, burst 20× on/off tanpa instance dobel,
  sakelar utama mati/nyala, pembersihan error basi, `stop()` bersih.
- **prefs** (P1–P8): semua halaman terbangun, sakelar terbit dari katalog,
  bind dua arah, penanda error reaktif, spin button, tombol Reset, dan
  `close-request` melepas semua signal serta bind (tanpa kebocoran).

Butuh skema terdaftar: jalankan `make install` sekali dulu.

## Audit kepatuhan aturan review GNOME

Dijalankan terhadap output `build/`, bukan hanya sumbernya:

```bash
grep -rn "gi://Gtk\|gi://Gdk\|gi://Adw" build/extension.js build/core build/modules   # harus kosong
grep -rn "gi://St\|gi://Clutter\|gi://Meta\|gi://Shell" build/prefs.js build/pages     # harus kosong
grep -rn "require(\|imports\.gi\|Me\." build --include='*.js'                          # harus kosong
```

Hasil periksa terakhir: ketiganya kosong; `metadata.json` hanya berisi field
resmi (`uuid`, `name`, `description`, `shell-version`, `version`,
`settings-schema`, `session-modes`). `gschemas.compiled` adalah artefak build
dan tidak di-commit.

## Baseline memori

Target PRD: tambahan `VmRSS` gnome-shell di bawah 20 MB dengan modul v1.0
aktif. v0.1 baru punya dua modul contoh, jadi angka ini baseline awal untuk
dibandingkan di rilis berikutnya.

```bash
# sebelum enable (gnome-shell 48.7, sesi biasa):
grep VmRSS /proc/$(pgrep -x gnome-shell | head -1)/status
# VmRSS:  334968 kB   ← dicatat 2026-12-05, GreatShell belum aktif

# setelah enable, bandingkan selisihnya
```

## Catatan lingkungan

- Repo ini berada di **exFAT** (`/media/yudz/FLASHDISK`), yang tidak mendukung
  symlink. Karena itu `npm install` memakai `--no-bin-links` dan `tsc`
  dipanggil lewat `node node_modules/typescript/bin/tsc`, bukan dari
  `node_modules/.bin`.
- `@girs/*` dan `typescript` adalah devDependency saja; tidak ada satu pun yang
  masuk ke kode yang dijalankan Shell.

## Di luar lingkup v0.1

Dock, blur, animasi jendela, monitor sistem, kontrol media, Rain Clock,
alt-tab, ikon desktop; impor/ekspor setting; gettext/multi-bahasa;
ESLint/Prettier; dukungan versi Shell lain.

## Lisensi

MIT — lihat `LICENSE`. v0.1 tidak menyalin kode dari ekstensi lain; hanya
mengikuti pola API publik. Bila nanti ada potongan yang diadaptasi dari
ekstensi lain (v0.2+), atribusi ditulis di header file dan di sini.