// Modul contoh yang sehat.
//
// Tugasnya hanya membuktikan kontrak siklus hidup: memasang satu indikator ke
// panel saat enable(), melepasnya bersih saat disable(), dan bereaksi terhadap
// setting miliknya sendiri. Tidak ada state global, tidak ada monkey-patch.
import St from 'gi://St';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';

import type { Module, ModuleContext } from '../../core/module.js';

/** Nama role di status area. Harus unik antar-ekstensi. */
const ROLE = 'greatshell-dummy';

class DummyModule implements Module {
    #ctx: ModuleContext;
    #button: PanelMenu.Button | null = null;
    #label: St.Label | null = null;
    #signalId = 0;

    constructor(ctx: ModuleContext) {
        this.#ctx = ctx;
    }

    enable(): void {
        // PanelMenu.Button(align, nameText, dontCreateMenu) — tidak ada menu
        // popup di v0.1, jadi indikator ringan.
        this.#button = new PanelMenu.Button(0.0, ROLE, true);
        this.#label = new St.Label({
            text: '',
        });
        this.#button.add_child(this.#label);

        // addToStatusArea adalah API publik (bukan _rightBox), tersedia sejak
        // GNOME 45. Box ketiga dibiarkan default agar Shell memilih sisi kanan.
        Main.panel.addToStatusArea(ROLE, this.#button);

        this.#applySettings();

        // Reaktif terhadap perubahan setting tanpa menunggu modul dipasang ulang.
        this.#signalId = this.#ctx.settings.connect('changed', (_s, key: string) => {
            if (key.startsWith('dummy-'))
                this.#applySettings();
        });
    }

    disable(): void {
        if (this.#signalId) {
            this.#ctx.settings.disconnect(this.#signalId);
            this.#signalId = 0;
        }

        // destroy() melepas anak dari status area sekaligus; tidak perlu
        // removeFromStatusArea terpisah di GNOME 48.
        this.#label?.destroy();
        this.#label = null;

        this.#button?.destroy();
        this.#button = null;
    }

    #applySettings(): void {
        if (!this.#label || !this.#button)
            return;

        const showText = this.#ctx.settings.get_boolean('dummy-show-label');
        this.#label.text = showText ? 'GS' : '\u2022';

        const padding = this.#ctx.settings.get_int('dummy-padding');
        this.#button.style = `padding: 0 ${padding}px;`;
    }
}

export default DummyModule;