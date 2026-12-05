// Halaman Tentang: identitas, informasi versi, dan reset ke default.
import Adw from 'gi://Adw';
import Gtk from 'gi://Gtk';

import type { PageDeps } from './home.js';

export interface AboutDeps extends PageDeps {
    window: Adw.PreferencesWindow;
    version: string;
    shellVersion: string;
    uuid: string;
}

export function buildAboutPage(deps: AboutDeps): Adw.PreferencesPage {
    const { window, settings, version, shellVersion, uuid } = deps;

    const page = new Adw.PreferencesPage({
        title: 'Tentang',
        icon_name: 'help-about-symbolic',
    });

    const infoGroup = new Adw.PreferencesGroup({ title: 'GreatShell' });
    infoGroup.add(new Adw.ActionRow({ title: 'Versi', subtitle: version }));
    infoGroup.add(new Adw.ActionRow({ title: 'GNOME Shell yang didukung', subtitle: shellVersion }));
    infoGroup.add(new Adw.ActionRow({ title: 'UUID', subtitle: uuid }));
    page.add(infoGroup);

    const resetGroup = new Adw.PreferencesGroup({
        title: 'Pemeliharaan',
        description: 'Reset menulis ulang semua key skema GreatShell ke default, termasuk daftar modul gagal. Pilihan tiap modul ikut kembali ke default.',
    });
    const resetRow = new Adw.ActionRow({ title: 'Reset semua pengaturan' });
    const resetButton = new Gtk.Button({ label: 'Reset' });
    resetButton.add_css_class('destructive-action');
    resetButton.set_valign(Gtk.Align.CENTER);
    resetRow.add_suffix(resetButton);
    resetRow.activatable_widget = resetButton;
    resetGroup.add(resetRow);
    page.add(resetGroup);

    resetButton.connect('clicked', () => {
        const dialog = new Adw.MessageDialog({
            heading: 'Reset semua pengaturan?',
            body: 'Semua pilihan modul dan sakelar kembali ke nilai default. Tindakan ini tidak bisa dibatalkan.',
            transient_for: window,
            modal: true,
        });
        dialog.add_response('cancel', 'Batal');
        dialog.add_response('reset', 'Reset');
        dialog.set_response_appearance('reset', Adw.ResponseAppearance.DESTRUCTIVE);
        dialog.set_default_response('cancel');
        dialog.set_close_response('cancel');
        dialog.connect('response', (_d: Adw.MessageDialog, response: string) => {
            if (response === 'reset') {
                for (const key of settings.list_keys())
                    settings.reset(key);
                window.add_toast(new Adw.Toast({
                    title: 'Pengaturan dikembalikan ke default',
                }));
            }
            dialog.destroy();
        });
        dialog.present();
    });

    return page;
}