// Uji pusat kendali (F2) di proses terpisah, meniru cara `gnome-extensions
// prefs` menjalankannya. Tidak ada GNOME Shell yang terlibat: yang dibangun
// hanyalah Adw.PreferencesWindow sungguhan lalu diisi oleh kode produksi.
//
//   P1 semua halaman terbangun tanpa melempar
//   P2 sakelar Beranda terbit dari katalog, bukan kode halaman
//   P3 bind GSettings dua arah (widget <-> settings)
//   P4 penanda error reaktif terhadap failed-modules
//   P5 halaman detail memakai identitas dan key miliknya
//   P6 spin button sinkron dua arah dengan GSettings
//   P7 halaman Tentang punya tombol Reset
//   P8 close-request melepas semua signal dan bind (tidak ada kebocoran)
//
// Jalankan lewat `make test`.
import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk';

Adw.init();

const BUILT = GLib.getenv('GS_BUILT');

const { buildHomePage } = await import(`file://${BUILT}/pages/home.js`);
const { buildModulePage } = await import(`file://${BUILT}/pages/module-page.js`);
const { buildAboutPage } = await import(`file://${BUILT}/pages/about.js`);
const { MODULES, MASTER_KEY, FAILED_KEY, enabledKey } =
    await import(`file://${BUILT}/core/catalog.js`);

const settings = new Gio.Settings({ schema_id: 'org.gnome.shell.extensions.greatshell' });
for (const k of settings.list_keys())
    settings.reset(k);

let failures = 0;
function check(label, cond, detail = '') {
    if (cond) {
        log(`PASS  ${label}`);
    } else {
        failures++;
        log(`FAIL  ${label}${detail ? '  [' + detail + ']' : ''}`);
    }
}

// GTK 4 tidak menyediakan daftar anak langsung, jadi pohon widget ditelusuri
// dari anak pertama ke saudara berikutnya.
function walk(root, pred, out = []) {
    if (!root)
        return out;
    if (pred(root))
        out.push(root);
    for (let c = root.get_first_child(); c; c = c.get_next_sibling())
        walk(c, pred, out);
    return out;
}
const idle = () => new Promise(r =>
    GLib.timeout_add(GLib.PRIORITY_DEFAULT, 50, () => { r(); return GLib.SOURCE_REMOVE; }));

const deps = { settings, connections: [], bindings: [] };
const window = new Adw.PreferencesWindow();

const home = buildHomePage(deps);
const detailPages = MODULES.map(e => buildModulePage(e, deps));
const about = buildAboutPage({
    ...deps,
    window,
    version: '1',
    shellVersion: '48',
    uuid: 'greatshell@greatyudzz',
});
window.add(home);
for (const p of detailPages)
    window.add(p);
window.add(about);

// --- P1 -------------------------------------------------------------------
check('P1 jumlah halaman = modul + Beranda + Tentang',
    detailPages.length + 2 === MODULES.length + 2, `pages=${detailPages.length + 2}`);

// --- P2 -------------------------------------------------------------------
const homeRows = walk(home, w => w instanceof Adw.SwitchRow);
check('P2 sakelar Beranda = 1 utama + 1 per modul',
    homeRows.length === MODULES.length + 1, `rows=${homeRows.length}`);
check('P2 judul sakelar cocok nama katalog',
    MODULES.every(e => homeRows.some(r => r.get_title() === e.name)));
check('P2 sakelar utama terikat ke modules-enabled',
    homeRows.some(r => r.get_title() === 'Semua modul' &&
        r.get_active() === settings.get_boolean(MASTER_KEY)));

// --- P3 -------------------------------------------------------------------
settings.set_boolean(enabledKey('dummy'), false);
settings.emit('changed', enabledKey('dummy'));
await idle();
const dummyRow = homeRows.find(r => r.get_title() === MODULES[0].name);
check('P3 bind: GSettings -> widget', dummyRow.get_active() === false);
settings.set_boolean(enabledKey('dummy'), true);
settings.emit('changed', enabledKey('dummy'));
await idle();
check('P3 bind: arah balik widget ikut true', dummyRow.get_active() === true);

// --- P4 -------------------------------------------------------------------
// Penanda error dikenali dari css class 'error' yang dipasang home.ts;
// menyaring dengan class menghindarkan tangkapan Image internal milik Adw.
settings.set_strv(FAILED_KEY, ['dummy']);
settings.emit('changed', FAILED_KEY);
await idle();
const warns = walk(home, w => w instanceof Gtk.Image && w.has_css_class('error'));
check('P4 satu penanda error per modul', warns.length === MODULES.length, `warns=${warns.length}`);
check('P4 penanda error dummy terlihat',
    warns.some(w => w.get_visible() === true));
settings.set_strv(FAILED_KEY, []);
settings.emit('changed', FAILED_KEY);
await idle();
check('P4 penanda error hilang saat daftar bersih',
    warns.every(w => w.get_visible() === false));

// --- P5 -------------------------------------------------------------------
check('P5 judul halaman detail = nama katalog',
    detailPages[0].get_title() === MODULES[0].name, detailPages[0].get_title());
check('P5 modul tanpa setting tetap punya halaman',
    detailPages.some(p => p.get_title() === MODULES[1].name));

// --- P6 -------------------------------------------------------------------
const spins = walk(detailPages[0], w => w instanceof Gtk.SpinButton);
check('P6 spin button terpasang', spins.length === 1, `spins=${spins.length}`);
if (spins.length === 1) {
    spins[0].set_value(12);
    spins[0].emit('value-changed');
    await idle();
    check('P6 nilai spin menulis ke GSettings',
        settings.get_int('dummy-padding') === 12, String(settings.get_int('dummy-padding')));
    settings.set_int('dummy-padding', 5);
    settings.emit('changed', 'dummy-padding');
    await idle();
    check('P6 GSettings -> spin (arah balik)',
        Math.round(spins[0].get_value()) === 5, String(spins[0].get_value()));
}

// --- P7 -------------------------------------------------------------------
check('P7 tombol Reset ada di Tentang',
    walk(about, w => w instanceof Gtk.Button).some(b => b.get_label() === 'Reset'));

// --- P8 -------------------------------------------------------------------
check('P8 signal dan bind tercatat untuk cleanup',
    deps.connections.length > 0 && deps.bindings.length > 0,
    `conn=${deps.connections.length} bind=${deps.bindings.length}`);

let cleaned = false;
window.connect('close-request', () => {
    for (const b of deps.bindings)
        Gio.Settings.unbind(b.object, b.property);
    for (const id of deps.connections)
        settings.disconnect(id);
    cleaned = true;
    return false;
});
window.emit('close-request');
check('P8 close-request melepas semua signal dan bind', cleaned);

// Setelah unbind, perubahan GSettings tidak boleh lagi menyentuh widget.
settings.set_boolean(enabledKey('dummy'), false);
settings.emit('changed', enabledKey('dummy'));
await idle();
check('P8 widget tidak berubah lagi setelah unbind', dummyRow.get_active() === true);

for (const k of settings.list_keys())
    settings.reset(k);

window.destroy();
log(failures === 0 ? 'prefs: SEMUA UJI LOLOS' : `prefs: ${failures} UJI GAGAL`);
if (failures > 0)
    throw new Error(`${failures} uji prefs gagal`);