// Titik masuk GreatShell di dalam GNOME Shell.
//
// Aturan yang dijaga di file ini:
//  - TIDAK pernah mengimpor Gtk/Gdk/Adw (itu wilayah prefs.js).
//  - TIDAK membuat objek Shell apa pun sebelum enable().
//  - Tidak ada logika modul di sini; semua keputusan dipasang-atau-tidak
//    diserahkan ke ModuleRegistry.
import { Extension } from 'resource:///org/gnome/shell/extensions/extension.js';

import { ModuleRegistry } from './core/registry.js';

export default class GreatShellExtension extends Extension {
    #registry: ModuleRegistry | null = null;

    enable(): void {
        // getSettings() membaca settings-schema dari metadata.json, jadi id
        // skema tidak perlu ditulis di sini.
        this.#registry = new ModuleRegistry({
            settings: this.getSettings(),
            dir: this.path,
        });
        this.#registry.start();
    }

    disable(): void {
        this.#registry?.stop();
        this.#registry = null;
    }
}