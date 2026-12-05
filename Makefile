# GreatShell — build, instal, dan kendali ekstensi GNOME Shell.
# Semua target dirancang untuk GNOME 48 dan instalasi user (~/.local/share).

UUID    := greatshell@greatyudzz
SCHEMA  := org.gnome.shell.extensions.greatshell
EXTDIR  := $(HOME)/.local/share/gnome-shell/extensions/$(UUID)
PREFIX  := $(HOME)/.local

# tsc dipanggil lewat node langsung: di filesystem tanpa symlink (exFAT)
# node_modules/.bin tidak terbentuk, jadi kita tidak mengandalkannya.
TSC := node node_modules/typescript/bin/tsc

.PHONY: deps build test install preview enable disable prefs logs uninstall zip clean help

help:
	@echo "targets: deps build test preview install enable disable prefs logs uninstall zip clean"

## Pasang toolchain. --no-bin-links supaya tidak gagal di exFAT.
deps: node_modules/.stamp

node_modules/.stamp: package.json
	npm install --no-bin-links
	@touch $@

## Kompil TypeScript ke build/, salin metadata, kompil skema GSettings.
build: deps
	rm -rf build
	$(TSC) -p tsconfig.json
	cp metadata.json build/
	mkdir -p build/schemas
	cp schemas/$(SCHEMA).gschema.xml build/schemas/
	glib-compile-schemas build/schemas/

## Uji logika registry (F1) dan pusat kendali (F2) tanpa GNOME Shell.
## Butuh skema GreatShell terdaftar di GSettings: jalankan `make install` dulu.
test: build
	GS_BUILT=$(CURDIR)/build GS_FIXTURES=$(CURDIR)/tests/fixtures \
		gjs -m tests/registry.test.mjs
	GS_BUILT=$(CURDIR)/build WAYLAND_DISPLAY=$${WAYLAND_DISPLAY:-wayland-0} \
		gjs -m tests/prefs.test.mjs

## Buka pusat kendali langsung (tanpa perlu ekstensi terdaftar di Shell).
preview: build
	gjs -m build/preview.js

## Salin build/ ke folder ekstensi user; pasang .desktop dan ikon.
install: build
	mkdir -p $(EXTDIR)
	rsync -a --delete build/ $(EXTDIR)/
	# Skema juga dipasang ke folder user supaya `gsettings` dan `dconf` bisa
	# dipakai dari terminal untuk verifikasi. GNOME Shell tetap membaca salinan
	# di dalam folder ekstensi saat ekstensi dimuat.
	mkdir -p $(PREFIX)/share/glib-2.0/schemas
	cp schemas/$(SCHEMA).gschema.xml $(PREFIX)/share/glib-2.0/schemas/
	glib-compile-schemas $(PREFIX)/share/glib-2.0/schemas/
	mkdir -p $(PREFIX)/share/applications
	cp data/greatshell.desktop $(PREFIX)/share/applications/
	mkdir -p $(PREFIX)/share/icons/hicolor/scalable/apps
	cp data/icons/scalable/apps/greatshell.svg $(PREFIX)/share/icons/hicolor/scalable/apps/
	gtk-update-icon-cache -q $(PREFIX)/share/icons/hicolor 2>/dev/null || true
	@echo "Terpasang di $(EXTDIR)"

enable:
	gnome-extensions enable $(UUID)

disable:
	gnome-extensions disable $(UUID)

prefs:
	gnome-extensions prefs $(UUID)

## Ikuti log GNOME Shell; pesan log() GreatShell muncul di sini.
logs:
	journalctl /usr/bin/gnome-shell -f -p 3

uninstall: disable
	rm -rf $(EXTDIR)
	rm -f $(PREFIX)/share/applications/greatshell.desktop
	rm -f $(PREFIX)/share/icons/hicolor/scalable/apps/greatshell.svg
	@echo "GreatShell dilepas. dconf tidak disentuh; gunakan tombol Reset di halaman Tentang sebelum melepas permanen."

zip: build
	rm -f greatshell.zip
	cd build && zip -r ../greatshell.zip .

clean:
	rm -rf build
	rm -f node_modules/.stamp