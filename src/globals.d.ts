// Deklarasi global yang disediakan runtime GNOME Shell (bukan modul ES).
//
// Dideklarasikan sendiri, bukan mengandalkan internal paket typing, supaya
// build tidak pecah hanya karena struktur deklarasi upstream berubah.
//
// Hanya berisi yang benar-benar dipakai GreatShell v0.1.

/** Tulis pesan ke log Journal dengan domain "GreatShell". */
declare function log(message: string): void;

/** Catat error beserta stack trace ke log Journal. */
declare function logError(error: unknown, message?: string): void;