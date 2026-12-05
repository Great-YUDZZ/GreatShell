// Registry modul: satu-satunya tempat yang memutuskan modul mana terpasang.
//
// Prinsip inti: JANGAN reaksi-per-event. Semua perubahan sakelar memanggil
// #sync() yang membandingkan keadaan yang DIINGINKAN (baca langsung dari
// GSettings saat itu juga) dengan keadaan yang BENAR-BENAR terpasang, lalu
// menambal selisihnya. Dari sinilah kriteria PRD "20x on/off tanpa elemen
// dobel" dan "layar terkunci lalu dibuka" dipenuhi: sumber kebenaran adalah
// nilai GSettings terakhir, bukan antrean event.

import Gio from 'gi://Gio';

import type { Module, ModuleContext } from './module.js';
import {
    MODULES,
    MASTER_KEY,
    FAILED_KEY,
    enabledKey,
    type ModuleEntry,
} from './catalog.js';

export interface RegistryDeps {
    /** Gio.Settings skema GreatShell, dibuat oleh extension memakai getSettings(). */
    settings: Gio.Settings;
    /** Path folder instalasi ekstensi. */
    dir: string;
}

export class ModuleRegistry {
    #settings: Gio.Settings;
    #dir: string;

    /** Modul yang sudah selesai dipasang dan aktif. */
    #loaded = new Map<string, Module>();
    /** Modul yang sedang dalam proses import/enable (mencegah muat dobel). */
    #pending = new Set<string>();
    /** Id signal GSettings, supaya bisa dilepas bersih di stop(). */
    #signalId = 0;
    /** Registry hanya bekerja saat extension aktif. */
    #running = false;

    constructor(deps: RegistryDeps) {
        this.#settings = deps.settings;
        this.#dir = deps.dir;
    }

    /** Pasang pendengar sakelar, bersihkan status error lama, lalu sinkron. */
    start(): void {
        if (this.#running)
            return;
        this.#running = true;

        // Edge case PRD: status error sesi sebelumnya tidak boleh tertinggal.
        this.#writeFailed([]);

        // Satu pendengar umum, bukan per-key: menambah modul baru tidak perlu
        // menyentuh kode ini.
        this.#signalId = this.#settings.connect('changed', (_settings, key: string) => {
            if (key === MASTER_KEY || key.endsWith('-enabled'))
                this.#sync();
        });

        this.#sync();
    }

    /** Lepas semua modul dan hentikan pendengar. Idempoten. */
    stop(): void {
        if (!this.#running)
            return;
        this.#running = false;

        if (this.#signalId) {
            this.#settings.disconnect(this.#signalId);
            this.#signalId = 0;
        }

        // Salin kunci dulu: #unload mengubah map saat iterasi berlangsung.
        for (const id of [...this.#loaded.keys()])
            this.#unload(id);

        this.#pending.clear();
    }

    // ---- keadaan yang diinginkan ------------------------------------------

    #masterOn(): boolean {
        return this.#settings.get_boolean(MASTER_KEY);
    }

    /** Sakelar utama DAN sakelar modul. Pilihan tiap modul tidak ikut terhapus. */
    #wanted(id: string): boolean {
        return this.#masterOn() && this.#settings.get_boolean(enabledKey(id));
    }

    // ---- rekonsiliasi ------------------------------------------------------

    #sync(): void {
        if (!this.#running)
            return;

        for (const entry of MODULES) {
            const wanted = this.#wanted(entry.id);
            const loaded = this.#loaded.has(entry.id);
            const pending = this.#pending.has(entry.id);

            if (wanted && !loaded && !pending)
                this.#load(entry);
            else if (!wanted && loaded)
                this.#unload(entry.id);
        }
    }

    async #load(entry: ModuleEntry): Promise<void> {
        this.#pending.add(entry.id);
        let mod: Module | null = null;

        try {
            const url = Gio.File.new_for_path(this.#dir)
                .get_child(entry.modulePath)
                .get_uri();

            const imported = await import(url) as {
                default: new (ctx: ModuleContext) => Module;
            };
            mod = new imported.default({
                id: entry.id,
                dir: this.#dir,
                settings: this.#settings,
            });
            await mod.enable();
        } catch (err) {
            // Isolasi error: modul ini ditandai gagal, modul lain tetap jalan.
            logError(err, `GreatShell: modul "${entry.id}" gagal dipasang`);
            this.#markFailed(entry.id);
            if (mod)
                this.#safeDisable(entry.id, mod);
            return;
        } finally {
            this.#pending.delete(entry.id);
        }

        // Sakelar bisa berubah selama import asinkron berlangsung. Cek ulang
        // sebelum menyatakan modul ini aktif.
        if (!this.#running || !this.#wanted(entry.id)) {
            if (mod)
                this.#safeDisable(entry.id, mod);
            return;
        }

        this.#loaded.set(entry.id, mod);
        this.#clearFailed(entry.id);
        log(`GreatShell: modul "${entry.id}" aktif`);
    }

    #unload(id: string): void {
        const mod = this.#loaded.get(id);
        if (!mod)
            return;
        this.#loaded.delete(id);
        this.#safeDisable(id, mod);
    }

    /** disable() yang tidak boleh menjatuhkan registry, apa pun yang terjadi. */
    #safeDisable(id: string, mod: Module): void {
        try {
            mod.disable();
        } catch (err) {
            logError(err, `GreatShell: modul "${id}" error saat dilepas`);
        }
    }

    // ---- daftar modul gagal ------------------------------------------------

    #writeFailed(list: string[]): void {
        this.#settings.set_strv(FAILED_KEY, list);
    }

    #markFailed(id: string): void {
        const list = this.#settings.get_strv(FAILED_KEY);
        if (!list.includes(id)) {
            list.push(id);
            this.#writeFailed(list);
        }
    }

    #clearFailed(id: string): void {
        const list = this.#settings.get_strv(FAILED_KEY);
        const next = list.filter(x => x !== id);
        if (next.length !== list.length)
            this.#writeFailed(next);
    }
}