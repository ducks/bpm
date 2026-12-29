VERSION := 20261228
ARCHIVE := bpm-$(VERSION)-x86_64-linux
export BLOOD_OFFLINE := 1
export BLOOD_CACHE_DIR ?= $(HOME)/.cache/bpm/blood
export BPM_BLOOD ?= $(shell command -v blood)
.PHONY: help build release test test-integration check fmt-check demo doctor circulation ci dist docker-build docker-test pulse-test pulse-provision pulse-demo clean
help:
	@echo "site site-preview site-test site-overlay"
	@echo "survey-plan survey-smoke survey-first-party survey-dogfood survey-stress survey-report survey-export survey-validate survey-test survey-integration"
	@echo 'make build release doctor test test-integration check fmt-check demo circulation ci dist docker-build docker-test pulse-test pulse-provision pulse-demo clean'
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
	bash tests/bank.sh
	bash tests/donor.sh
	bash tests/survey.sh
	bash tests/pulse.sh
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

# Rust and Docker are optional for the BPM client.
pulse-test:
	cargo fmt --manifest-path pulse/Cargo.toml --check
	cargo test --locked --manifest-path pulse/Cargo.toml
pulse-provision:
	cargo fetch --locked --manifest-path pulse/Cargo.toml
	bash pulse/provision.sh
pulse-demo: build
	cargo build --locked --offline --manifest-path pulse/Cargo.toml
	bash pulse/demo.sh

RUN ?= build/survey-first
SURVEY_EXPORT ?= dist/survey
NATIVE ?=
export NATIVE BLOOD_SRC
.PHONY: survey-plan survey-smoke survey-first-party survey-dogfood survey-stress survey-report survey-export survey-validate survey-test survey-integration
survey-plan: build
	build/bpm survey plan --source "$(BLOOD_SRC)" --profile first-party --output "$(RUN)"
survey-smoke: build
	build/bpm survey run --source fixtures/C --profile smoke --output build/survey-smoke
survey-first-party: build
	bash scripts/count-campaign.sh "$(RUN)"
survey-dogfood: build
	bash scripts/count-dogfood.sh build/survey-dogfood
survey-stress: build
	bash scripts/count-stress.sh build/survey-stress
survey-report: build
	build/bpm survey report "$(RUN)" || test $$? = 3
survey-export: build
	mkdir -p dist
	build/bpm survey export "$(RUN)" --output "$(SURVEY_EXPORT)"
survey-validate: build
	build/bpm survey validate "$(SURVEY_EXPORT)"
survey-test: build
	bash tests/survey.sh
survey-integration: build
	bash scripts/count-native.sh "$(BLOOD_ARCHIVE)" "$(RUN).native"
	NATIVE="$(RUN).native" bash scripts/count-campaign.sh "$(RUN)"
	jq -e '.data.survey | .compared==.eligible and .agreed==.comparable' "$(RUN)/summary.json"

# The static renderer needs only Node. Full survey imports also use the native validator.
.PHONY: site site-preview site-test site-overlay
site: $(if $(if $(filter undefined,$(origin SURVEY)),$(wildcard dist/survey),$(SURVEY)),build)
	bash site/render.sh
site-preview: site
	node site/server.mjs
site-test: build
	bash site/check-data.sh
	bash site/render.sh
	node site/test.mjs
site-overlay:
	bash site/overlay.sh "$(REFERENCE)"
