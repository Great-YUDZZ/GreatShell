// Katalog modul GreatShell.
//
// File ini murni: tidak mengimpor GNOME, tidak membuat objek Shell, tidak
// membaca GSettings. Hanya data statis yang dipakai bersama oleh registry
// (extension.js) dan pusat kendali (prefs.js).
//
// Menambah modul baru = tambah satu entri di sini + satu key <id>-enabled di
// skema GSettings. Halaman Beranda dan Detail tidak perlu diubah.

import type { SettingKind } from './module.js';

export interface ModuleEntry {
    /** id unik, jadi awalan key GSettings (<id>-enabled). */
    id: string;
    /** nama yang tampil di pusat kendali. */
    name: string;
    /** satu kalimat penjelasan, tampil sebagai subtitle. */
    description: string;
    /** path relatif dari folder instalasi, mis. "modules/dummy/index.js". */
    modulePath: string;
    /** setting tambahan untuk halaman detail; kosong berarti tidak ada halaman. */
    settings: SettingKind[];
}

export const MODULES: ModuleEntry[] = [
    {
        id: 'dummy',
        name: 'Contoh: Label Panel',
        description: 'Memasang label kecil di panel atas. Ada untuk membuktikan siklus hidup modul: pasang, lepas, dan pasang ulang tanpa sisa.',
        modulePath: 'modules/dummy/index.js',
        settings: [
            {
                type: 'switch',
                key: 'dummy-show-label',
                title: 'Tampilkan teks',
                subtitle: 'Saat mati, indikator hanya menampilkan titik.',
            },
            {
                type: 'spin',
                key: 'dummy-padding',
                title: 'Padding horizontal',
                subtitle: 'Ruang di dalam indikator, dalam piksel.',
                min: 0,
                max: 24,
                step: 1,
                suffix: 'px',
            },
        ],
    },
    {
        id: 'failing',
        name: 'Contoh: Modul Rusak',
        description: 'Sengaja melempar error saat diaktifkan. Ada untuk menguji bahwa satu modul gagal tidak menghentikan modul lain dan tidak menjatuhkan Shell.',
        modulePath: 'modules/failing/index.js',
        settings: [],
    },
];

/** Key GSettings untuk sakelar utama. */
export const MASTER_KEY = 'modules-enabled';
/** Key GSettings untuk daftar modul yang gagal. */
export const FAILED_KEY = 'failed-modules';
/** Key GSettings per modul: <id>-enabled. */
export const enabledKey = (id: string): string => `${id}-enabled`;