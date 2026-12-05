// Pabrik jendela pusat kendali.
//
// Memisahkan logika membangun Adw.PreferencesWindow dari kelas
// ExtensionPreferences. Alasan: ExtensionPreferences (dan resource
// resource:///org/gnome/Shell/...) hanya tersedia di dalam proses yang
// dijalankan `gnome-extensions prefs`. Dengan memisahkan pembangunan jendela,
// tampilan pusat kendali juga bisa dibuka dari proses gjs biasa (skrip
// preview) — berguna sebelum GNOME Shell mengenali ekstensi baru.
import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import GObject from 'gi://GObject';

import { MODULES } from './core/catalog.js';
import { buildHomePage } from './pages/home.js';
import { buildModulePage } from './pages/module-page.js';
import { buildAboutPage } from './pages/about.js';

/** Metadata yang dibutuhkan halaman Tentang. */
export interface WindowMeta {
    version: string;
    shellVersion: string;
    uuid: string;
}

/** Isi `window` dengan seluruh halaman pusat kendali GreatShell. */
export function buildGreatShellWindow(
    window: Adw.PreferencesWindow,
    settings: Gio.Settings,
    meta: WindowMeta,
): void {
    // Semua connect() dan bind() dicatat supaya dilepas saat jendela ditutup
    // — tidak ada sinyal yang bocor antar-pembukaan jendela.
    const deps = {
        settings,
        connections: [] as number[],
        bindings: [] as { object: GObject.Object; property: string }[],
    };

    window.add(buildHomePage(deps));

    // Satu halaman per modul, dibangkitkan dari katalog. Menambah modul baru
    // tidak mengubah file ini maupun halaman Beranda.
    for (const entry of MODULES)
        window.add(buildModulePage(entry, deps));

    window.add(buildAboutPage({
        ...deps,
        window,
        ...meta,
    }));

    window.set_default_size(620, 680);

    window.connect('close-request', () => {
        for (const b of deps.bindings)
            Gio.Settings.unbind(b.object, b.property);
        for (const id of deps.connections)
            settings.disconnect(id);
        return false;
    });
}