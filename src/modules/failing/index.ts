// Modul contoh yang SENGAJA rusak.
//
// Keberadaannya untuk membuktikan isolasi error (F1, kriteria PRD nomor 3):
// kalau sebuah modul melempar saat enable(), registry menandainya di
// failed-modules, modul lain tetap berjalan, dan Shell tidak jatuh.
//
// File ini sengaja tidak mengimpor apa pun dari GNOME: error terjadi sebelum
// ada objek yang perlu dibersihkan.
import type { Module, ModuleContext } from '../../core/module.js';

class FailingModule implements Module {
    #ctx: ModuleContext;

    constructor(ctx: ModuleContext) {
        this.#ctx = ctx;
    }

    enable(): void {
        throw new Error(
            `GreatShell: modul "${this.#ctx.id}" memang dirancang untuk gagal. ` +
            'Ini alat uji, bukan bug.',
        );
    }

    disable(): void {
        // Tidak ada apa pun yang pernah terpasang.
    }
}

export default FailingModule;