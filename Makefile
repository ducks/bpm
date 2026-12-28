VERSION := 20261228
ARCHIVE := bpm-$(VERSION)-x86_64-linux
export BLOOD_OFFLINE := 1
export BLOOD_CACHE_DIR ?= $(HOME)/.cache/bpm/blood
export BPM_BLOOD ?= $(shell command -v blood)
.PHONY: help build release test test-integration check fmt-check demo doctor circulation ci dist docker-build docker-test clean
help:
	@echo 'make build release doctor test test-integration check fmt-check demo circulation ci dist docker-build docker-test clean'
build: build/bpm
build/bpm: $(wildcard *.blood cli/*.blood) Makefile
	mkdir -p build
	blood build -o $@
release: build/release/bpm
build/release/bpm: $(wildcard *.blood cli/*.blood) Makefile
	mkdir -p build/release
	blood build --release -o $@
	loader=$$(patchelf --print-interpreter $@) && patchelf --set-rpath "$$(dirname "$$loader")" $@
doctor: build
	build/bpm doctor
test: build
	blood test
	bash tests/replay.sh
test-integration: build
	bash tests/native.sh
check:
	blood check
	blood lint
fmt-check:
	@if grep -nE '[[:blank:]]+$$|^	' *.blood cli/*.blood; then exit 1; fi
	blood check
demo: build
	@bash tests/demo.sh
circulation: build
	bash tests/circulation.sh
ci: fmt-check check test test-integration release demo
dist: release
	mkdir -p dist
	tar --sort=name --mtime=@0 --owner=0 --group=0 -czf dist/$(ARCHIVE).tar.gz README.md LICENSE -C build/release bpm
	cd dist && sha256sum $(ARCHIVE).tar.gz >$(ARCHIVE).tar.gz.sha256 && sha256sum -c $(ARCHIVE).tar.gz.sha256
docker-build: release
	bash tests/image.sh
	docker build --network=none -f Dockerfile -t bpm:$(VERSION) build/image
docker-test: docker-build
	docker run --rm --network none --read-only -v "$(CURDIR)/fixtures:/data:ro" bpm:$(VERSION) diff --from /data/A --to /data/C
clean:
	rm -rf build dist
