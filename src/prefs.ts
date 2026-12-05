// Pusat kendali GreatShell.
//
// File ini berjalan di proses TERPISAH dari GNOME Shell (dijalankan oleh
// `gnome-extensions prefs`). Aturan arsitektur PRD dan aturan review GNOME:
// di sini hanya boleh mengimpor Gtk/Gdk/Adw/Gio — TIDAK pernah St, Clutter,
// Meta, atau Shell.
import Adw from 'gi://Adw';
import Gio from 'gi://Gio';

import { ExtensionPreferences } from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

import { MODULES } from './core/catalog.js';
import { buildHomePage, type PageDeps } from './pages/home.js';
import { buildModulePage } from './pages/module-page.js';
import { buildAboutPage } from './pages/about.js';

export default class GreatShellPreferences extends ExtensionPreferences {
    async fillPreferencesWindow(window: Adw.PreferencesWindow): Promise<void> {
        // getSettings() membaca settings-schema dari metadata.json.
        const settings = this.getSettings();

        // Semua connect() dan bind() dicatat supaya dilepas saat jendela
        // ditutup — tidak ada sinyal yang bocor antar-pembukaan jendela.
        const deps: PageDeps = {
            settings,
            connections: [],
            bindings: [],
        };

        window.add(buildHomePage(deps));

        // Satu halaman per modul, dibangkitkan dari katalog. Menambah modul
        // baru tidak mengubah file ini maupun halaman Beranda.
        for (const entry of MODULES)
            window.add(buildModulePage(entry, deps));

        window.add(buildAboutPage({
            ...deps,
            window,
            version: String(this.metadata.version ?? 1),
            shellVersion: (this.metadata['shell-version'] ?? []).join(', '),
            uuid: this.uuid,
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
}