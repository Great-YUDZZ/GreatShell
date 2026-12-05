// Halaman detail satu modul, dirender generik dari descriptor setting di
// katalog. Modul baru dengan setting switch/spin tidak perlu kode halaman.
import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';

import { enabledKey, type ModuleEntry } from '../core/catalog.js';
import type { PageDeps } from './home.js';

export function buildModulePage(
    entry: ModuleEntry,
    deps: PageDeps,
): Adw.PreferencesPage {
    const { settings, connections, bindings } = deps;

    const page = new Adw.PreferencesPage({
        title: entry.name,
        icon_name: 'application-x-executable-symbolic',
    });

    // Sakelar on/off modul ini (key yang sama dengan baris di Beranda,
    // jadi keduanya sinkron otomatis lewat GSettings).
    const enableGroup = new Adw.PreferencesGroup();
    const enableRow = new Adw.SwitchRow({
        title: 'Aktifkan modul ini',
        subtitle: entry.description,
    });
    enableGroup.add(enableRow);
    page.add(enableGroup);
    settings.bind(enabledKey(entry.id), enableRow, 'active', Gio.SettingsBindFlags.DEFAULT);
    bindings.push({ object: enableRow, property: 'active' });

    if (entry.settings.length === 0) {
        page.add(new Adw.PreferencesGroup({
            description: 'Modul ini tidak punya pengaturan tambahan.',
        }));
        return page;
    }

    const group = new Adw.PreferencesGroup({ title: 'Pengaturan' });

    for (const def of entry.settings) {
        if (def.type === 'switch') {
            const row = new Adw.SwitchRow({
                title: def.title,
                subtitle: def.subtitle,
            });
            group.add(row);
            settings.bind(def.key, row, 'active', Gio.SettingsBindFlags.DEFAULT);
            bindings.push({ object: row, property: 'active' });
            continue;
        }

        // type === 'spin'
        const row = new Adw.ActionRow({
            title: def.title,
            subtitle: def.subtitle,
        });
        const spin = new Gtk.SpinButton();
        spin.set_range(def.min, def.max);
        spin.set_increments(def.step, Math.max(def.step * 5, 1));
        spin.set_value(settings.get_int(def.key));
        spin.set_numeric(true);
        spin.set_valign(Gtk.Align.CENTER);
        row.add_suffix(spin);
        if (def.suffix) {
            // Gtk.SpinButton tidak punya suffix text di GTK 4.18, jadi satuan
            // dipasang sebagai label tersendiri di sebelah kanan.
            const unit = new Gtk.Label({ label: def.suffix });
            unit.add_css_class('dim-label');
            unit.set_valign(Gtk.Align.CENTER);
            row.add_suffix(unit);
        }
        row.activatable_widget = spin;
        group.add(row);

        // Sinkronisasi dua arah dengan guard: tulisan ulang nilai yang sama
        // dicegah supaya tidak berputar antar-handler.
        connections.push(spin.connect('value-changed', () => {
            const v = Math.round(spin.get_value());
            if (v !== settings.get_int(def.key))
                settings.set_int(def.key, v);
        }));
        connections.push(settings.connect(`changed::${def.key}`, () => {
            const v = settings.get_int(def.key);
            if (Math.round(spin.get_value()) !== v)
                spin.set_value(v);
        }));
    }

    page.add(group);
    return page;
}