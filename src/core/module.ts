// Kontrak modul GreatShell.
//
// Kontrak bersama untuk registry dan pusat kendali.
//
// File ini SENGAJA tidak mengimpor apa pun dari GNOME saat runtime, supaya bisa
// dipakai oleh dua proses yang berbeda: extension.js (di dalam Shell) dan
// prefs.js (proses terpisah). Ini aturan arsitektur PRD dan aturan review GNOME.
// Import di bawah hanya `import type`, jadi hilang saat dikompilasi.
import type Gio from 'gi://Gio';

/** Konteks yang diberikan registry ke tiap modul saat dipasang. */
export interface ModuleContext {
    /** id modul, sama dengan key di katalog dan awalan key GSettings. */
    readonly id: string;
    /** folder instalasi ekstensi sebagai path string. */
    readonly dir: string;
    /** Gio.Settings skema GreatShell. Registry yang membuat, modul hanya memakai. */
    readonly settings: Gio.Settings;
}

/** Satu modul GreatShell. */
export interface Module {
    /** Pasang widget, signal, dan timer. Harus idempoten terhadap dirinya sendiri. */
    enable(): void | Promise<void>;
    /** Lepas semua yang dibuat enable(). Setelah ini modul tidak boleh menyentuh Shell lagi. */
    disable(): void;
}

/** Konstruktor modul yang dimuat lewat import() dinamis. */
export type ModuleFactory = new (ctx: ModuleContext) => Module;

/** Jenis setting yang bisa dirender generik oleh halaman detail. */
export type SettingKind =
    | { type: 'switch'; key: string; title: string; subtitle?: string }
    | {
          type: 'spin';
          key: string;
          title: string;
          subtitle?: string;
          min: number;
          max: number;
          step: number;
          suffix?: string;
      };