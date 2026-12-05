// Uji ModuleRegistry (F1) tanpa GNOME Shell.
//
// Kode produksi diimpor dari folder hasil build, hanya modul dummy dan failing
// yang diganti fixture di tests/fixtures/. Yang diperiksa adalah kontrak
// registry, sesuai kriteria selesai PRD:
//   S1 isolasi error          — satu modul gagal, modul lain tetap jalan
//   S2 20x on/off cepat       — tidak ada instance dobel, tidak ada sisa
//   S3 sakelar utama mati     — semua modul dilepas, pilihan tiap modul tersimpan
//   S4 sakelar utama hidup    — modul dipasang ulang tepat sekali
//   S5 start baru             — status error sesi lama dibersihkan
//   S6 stop                   — tidak ada modul dimuat setelahnya
//
// Jalankan lewat `make test`. Butuh skema GreatShell terdaftar di GSettings
// (dipasang oleh `make install`).
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

const BUILT = GLib.getenv('GS_BUILT');
const FIXTURES = GLib.getenv('GS_FIXTURES');

const { ModuleRegistry } = await import(`file://${BUILT}/core/registry.js`);
const settings = new Gio.Settings({ schema_id: 'org.gnome.shell.extensions.greatshell' });

const settle = (ms = 150) => new Promise(resolve => {
    GLib.timeout_add(GLib.PRIORITY_DEFAULT, ms, () => {
        resolve();
        return GLib.SOURCE_REMOVE;
    });
});

let failures = 0;
function check(label, cond, detail = '') {
    if (cond) {
        log(`PASS  ${label}`);
    } else {
        failures++;
        log(`FAIL  ${label}${detail ? '  [' + detail + ']' : ''}`);
    }
}
const stats = () => globalThis.__gsStats ??
    { installs: 0, disables: 0, live: 0, double: 0 };

for (const k of settings.list_keys())
    settings.reset(k);

const reg = new ModuleRegistry({ settings, dir: FIXTURES });

// --- S1: isolasi error ----------------------------------------------------
reg.start();
await settle();
check('S1 dummy terpasang tepat sekali',
    stats().installs === 1 && stats().live === 1, JSON.stringify(stats()));
check('S1 failing tercatat di failed-modules',
    settings.get_strv('failed-modules').includes('failing'),
    settings.get_strv('failed-modules').join(','));
check('S1 modul lain tetap jalan meski ada yang gagal', stats().live === 1);

// --- S2: 20x on/off ditekan cepat ----------------------------------------
const burstBase = stats().installs;
for (let i = 0; i < 20; i++) {
    settings.set_boolean('dummy-enabled', false);
    settings.set_boolean('dummy-enabled', true);
}
await settle(400);
check('S2 tidak ada instance dobel', stats().double === 0, `double=${stats().double}`);
check('S2 enable dan disable seimbang',
    stats().installs === stats().disables + 1, JSON.stringify(stats()));
check('S2 dummy tetap hidup tepat satu', stats().live === 1);
check('S2 burst digabung, bukan 20 pemasangan',
    stats().installs - burstBase <= 2, `delta=${stats().installs - burstBase}`);

// --- S3: sakelar utama mati ----------------------------------------------
settings.set_boolean('modules-enabled', false);
await settle(300);
check('S3 semua modul dilepas', stats().live === 0, JSON.stringify(stats()));
check('S3 pilihan tiap modul tetap tersimpan',
    settings.get_boolean('dummy-enabled') === true);

// --- S4: sakelar utama hidup lagi ----------------------------------------
const beforeMaster = stats().installs;
settings.set_boolean('modules-enabled', true);
await settle(300);
check('S4 dummy dipasang ulang tepat sekali setelah sakelar utama',
    stats().live === 1 && stats().installs === beforeMaster + 1,
    `${JSON.stringify(stats())} base=${beforeMaster}`);

// --- S5: status error sesi lama dibersihkan saat start -------------------
reg.stop();
settings.set_strv('failed-modules', ['sisa-sesi-lama']);
reg.start();
await settle();
check('S5 error basi hilang saat ekstensi aktif kembali',
    !settings.get_strv('failed-modules').includes('sisa-sesi-lama'),
    settings.get_strv('failed-modules').join(','));
check('S5 failing yang nyata tetap tercatat',
    settings.get_strv('failed-modules').includes('failing'));

// --- S6: stop bersih, tidak ada muat setelahnya --------------------------
reg.stop();
await settle(200);
check('S6 stop melepas semua modul', stats().live === 0, JSON.stringify(stats()));
const atStop = stats().installs;
settings.set_boolean('dummy-enabled', false);
settings.set_boolean('dummy-enabled', true);
await settle(200);
check('S6 tidak ada modul dimuat setelah stop',
    stats().installs === atStop, `${stats().installs} vs ${atStop}`);

for (const k of settings.list_keys())
    settings.reset(k);

log(failures === 0 ? 'registry: SEMUA UJI LOLOS' : `registry: ${failures} UJI GAGAL`);
if (failures > 0)
    throw new Error(`${failures} uji registry gagal`);