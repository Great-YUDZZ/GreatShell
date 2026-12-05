// Preview pusat kendali GreatShell tanpa GNOME Shell.
//
// Dipakai untuk melihat tampilan (dan menguji interaksi) jendela preferences
// dari proses gjs biasa, tanpa perlu ekstensi terdaftar di GNOME Shell.
//
// Run:
//   gjs -m src/preview.ts
//   gjs -m build/preview.js
import Adw from 'gi://Adw';
import GLib from 'gi://GLib';

import { createSettings } from './core/settings.js';
import { buildGreatShellWindow } from './window-factory.js';

Adw.init();

const settings = createSettings();
const window = new Adw.PreferencesWindow();

buildGreatShellWindow(window, settings, {
    version: '0.1.0 (preview)',
    shellVersion: '48',
    uuid: 'greatshell@greatyudzz',
});

window.set_title('GreatShell — Pusat Kendali (preview)');
window.present();

const loop = GLib.MainLoop.new(null, false);
window.connect('close-request', () => {
    loop.quit();
    return false;
});
loop.run();