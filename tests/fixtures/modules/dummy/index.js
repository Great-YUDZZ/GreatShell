// Fixture untuk uji registry: meniru kontrak Module tanpa menyentuh GNOME Shell.
//
// Path dan bentuknya sengaja sama dengan modul produksi
// (modules/dummy/index.js) supaya registry memuatnya lewat jalur yang sama.
// Statistik dipasang di globalThis agar uji bisa membacanya tanpa impor apa pun.

globalThis.__gsStats ||= { installs: 0, disables: 0, live: 0, double: 0 };

export default class DummyFixture {
    #ctx;

    constructor(ctx) {
        this.#ctx = ctx;
    }

    enable() {
        const s = globalThis.__gsStats;
        s.installs++;
        s.live++;
        // Bukti nyata "elemen dobel": dua instance hidup bersamaan.
        if (s.live > 1)
            s.double++;
    }

    disable() {
        const s = globalThis.__gsStats;
        s.disables++;
        s.live--;
        void this.#ctx;
    }
}