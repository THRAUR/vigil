# SwiftPM's default build engine can drop the swift-testing macro plugin, so pass it explicitly,
# from whichever toolchain xcode-select points at (Command Line Tools or Xcode).
TESTING_PLUGINS := $(abspath $(dir $(shell xcrun --find swift))../lib/swift/host/plugins/testing)
TEST_FLAGS := $(if $(wildcard $(TESTING_PLUGINS)),-Xswiftc -plugin-path -Xswiftc $(TESTING_PLUGINS))

.PHONY: build test app icon site-images release install uninstall clean

build:
	swift build -c release

test:
	swift test $(TEST_FLAGS)

app:
	./scripts/build-app.sh

# Regenerates Resources/Vigil.icns and the website's icons from scripts/make-icon.swift.
icon:
	swiftc -O scripts/make-icon.swift -o .build/make-icon
	rm -rf .build/Vigil.iconset && .build/make-icon .build/Vigil.iconset
	iconutil -c icns .build/Vigil.iconset -o Resources/Vigil.icns
	cp .build/Vigil.iconset/icon_256x256@2x.png docs/icon.png
	cp .build/Vigil.iconset/icon_32x32@2x.png docs/assets/favicon.png

# Re-renders the README's pictures and the link preview from the website (needs Node and Chrome or Edge).
site-images:
	node scripts/site-images.mjs

release:
	./scripts/release.sh

install: app
	./install.sh

uninstall:
	./uninstall.sh

clean:
	rm -rf .build build.noindex
