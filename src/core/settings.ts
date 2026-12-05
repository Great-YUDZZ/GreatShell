// Pembungkus kecil GSettings untuk GreatShell.
//
// Baik extension.js maupun prefs.js memanggil ini. Skema dibaca dari metadata,
// jadi tidak ada string id skema yang tersebar di kode.
import Gio from 'gi://Gio';

export const SCHEMA_ID = 'org.gnome.shell.extensions.greatshell';

/** Buat objek Gio.Settings untuk skema GreatShell. */
export function createSettings(): Gio.Settings {
    return new Gio.Settings({ schema_id: SCHEMA_ID });
}