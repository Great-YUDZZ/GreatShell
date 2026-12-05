// Fixture untuk uji isolasi error: sengaja melempar saat enable().
// Sama seperti modul failing produksi, tetapi tanpa impor GNOME.

export default class FailingFixture {
    enable() {
        throw new Error('GreatShell: modul "failing" memang dirancang untuk gagal.');
    }

    disable() {
        // Tidak ada apa pun yang pernah terpasang.
    }
}