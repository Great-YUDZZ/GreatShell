// Pusat kendali GreatShell.
//
// File ini berjalan di proses TERPISAH dari GNOME Shell (dijalankan oleh
// `gnome-extensions prefs`). Aturan arsitektur PRD dan aturan review GNOME:
// di sini hanya boleh mengimpor Adw/Gio — TIDAK pernah St, Clutter, Meta,
// atau Shell. Isi jendela ada di window-factory.ts supaya bisa dipakai ulang
// oleh preview tanpa kelas ExtensionPreferences.
import Adw from 'gi://Adw';

import { ExtensionPreferences } from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

import { buildGreatShellWindow } from './window-factory.js';

export default class GreatShellPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window: Adw.PreferencesWindow): Promise<void> {
        buildGreatShellWindow(window, this.getSettings(), {
            version: String(this.metadata.version ?? 1),
            shellVersion: (this.metadata['shell-version'] ?? []).join(', '),
            uuid: this.uuid,
        });
        return Promise.resolve();
    }
}