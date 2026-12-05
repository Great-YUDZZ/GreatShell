// Halaman Beranda: sakelar utama + daftar modul dengan sakelar dan status.
//
// Seluruh isi halaman ini dibangkitkan dari katalog (core/catalog.ts).
// Menambah modul = menambah entri katalog, tanpa menyentuh file ini.
import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import GObject from 'gi://GObject';
import Gtk from 'gi://Gtk';

import { MODULES, MASTER_KEY, FAILED_KEY, enabledKey } from '../core/catalog.js';

/** Dependency yang dipakai bersama semua halaman prefs. */
export interface PageDeps {
    settings: Gio.Settings;
    /** id hasil settings.connect(); dilepas saat jendela ditutup. */
    connections: number[];
    /** pasangan (objek, property) hasil settings.bind(); dilepas saat jendela ditutup. */
    bindings: { object: GObject.Object; property: string }[];
}

export function buildHomePage(deps: PageDeps): Adw.PreferencesPage {
    const { settings, connections, bindings } = deps;

    const page = new Adw.PreferencesPage({
        title: 'Beranda',
        icon_name: 'applications-system-symbolic',
    });

    // --- Sakelar utama -----------------------------------------------------
    const masterGroup = new Adw.PreferencesGroup({
        title: 'Sakelar utama',
        description: 'Matikan untuk melepas semua modul sekaligus. Pilihan tiap modul tetap tersimpan.',
    });
    const masterRow = new Adw.SwitchRow({ title: 'Semua modul' });
    masterGroup.add(masterRow);
    page.add(masterGroup);
    settings.bind(MASTER_KEY, masterRow, 'active', Gio.SettingsBindFlags.DEFAULT);
    bindings.push({ object: masterRow, property: 'active' });

    // --- Daftar modul ------------------------------------------------------
    const modulesGroup = new Adw.PreferencesGroup({
        title: 'Modul',
        description: 'Tiap modul punya halaman detail sendiri di sidebar.',
    });

    const warnIcons = new Map<string, Gtk.Image>();

    for (const entry of MODULES) {
        const row = new Adw.SwitchRow({
            title: entry.name,
            subtitle: entry.description,
        });

        // Penanda error; hanya terlihat kalau registry mencatat modul ini
        // di failed-modules. Perbarui reaktif lewat changed::failed-modules.
        const warn = Gtk.Image.new_from_icon_name('dialog-warning-symbolic');
        warn.set_tooltip_text('Modul gagal diaktifkan pada sesi berjalan. Lihat log Shell (make logs).');
        warn.add_css_class('error');
        warn.set_visible(false);
        row.add_suffix(warn);
        warnIcons.set(entry.id, warn);

        modulesGroup.add(row);
        settings.bind(enabledKey(entry.id), row, 'active', Gio.SettingsBindFlags.DEFAULT);
        bindings.push({ object: row, property: 'active' });
    }
    page.add(modulesGroup);

    const refreshFailed = () => {
        const failed = settings.get_strv(FAILED_KEY);
        for (const [id, icon] of warnIcons)
            icon.set_visible(failed.includes(id));
    };
    refreshFailed();
    connections.push(settings.connect(`changed::${FAILED_KEY}`, refreshFailed));

    // Catatan untuk edge case PRD: pusat kendali dibuka saat ekstensi
    // nonaktif. Setting tetap tersimpan; fitur belum berjalan.
    const noteGroup = new Adw.PreferencesGroup({
        description: 'Perubahan berlaku langsung tanpa logout, selama ekstensi GreatShell aktif.',
    });
    page.add(noteGroup);

    return page;
}