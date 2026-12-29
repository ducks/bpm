# Bedside Monitor

This is the static site for Moist’s independent Blood Package Manager. Run commands from the repository root. The renderer uses Node built-ins and Bash. Tested with Node 24.14.1. The CLI build requires no website tools.

## Build and preview

```sh
make site SURVEY=
make site-preview SURVEY= PORT=8080
```

Open http://127.0.0.1:8080/ and stop the preview with Ctrl-C. Each build replaces the generated dist/site directory. The preview rebuilds before serving. Omit SURVEY to use dist/survey when present and the three example packages otherwise. An explicit empty SURVEY always selects examples.

For an inventory-only build, enter `nix develop` with Node on PATH and specify the export explicitly. This ensures missing data fails the build.

```sh
make site SURVEY=dist/survey
make site-preview SURVEY=dist/survey
```

The build runs the native Milestone 6 validator before rendering a sealed schema 1 export. Only selected fields reach the pages. The renderer ignores Markdown, logs and external links from the input. Synthetic exports stay labeled. In inventory-only builds the monitor uses labeled example data and abbreviated commands. It never changes survey observations. Missing Pulse reports leave compatibility unknown.

For an incomplete index use `make site PARTIAL=1 SURVEY=build/index-only` with only a schema 1 packages.json in that directory. Treat this as an unverified preview. Package evidence remains unknown. A damaged complete export must be regenerated.

## Refresh the survey

Follow docs/blood-count.md to provision the pinned Blood archive, extract it and set BLOOD_ARCHIVE and BLOOD_SRC in the development shell. Use fresh run and export paths each time.

```sh
make survey-integration RUN=build/bedside-count
make survey-report RUN=build/bedside-count
make survey-export RUN=build/bedside-count SURVEY_EXPORT=dist/bedside-count
make site SURVEY=dist/bedside-count
```

Review coverage, revision, observation time and unknown fields on the generated pages. The date comes from the export. Rebuilding identical inputs preserves file contents.

## GPD Soft Serve

site/assets/GPD.css defines the shared layout and type roles across all pages. For the local design preview, copy BPM-GPD/site/private-fonts from the supplied BPM-GPD.zip into site/private-fonts/ before starting the server. The preview uses Vault Alarm for display, Atkinson Hyperlegible for reading and Berkeley Mono for technical text. This directory is ignored by Git. The renderer excludes these files from dist/site.

Use `make site-preview GPD_FONTS=0` to see the distributable Public Sans and system monospace fallbacks. Confirm webfont rights for bpm.getmoist.dev before separately provisioning any private fonts for the domain. Keep the proof archive private.

## Verify

Provision the locked browser tools once. Playwright needs its browser libraries on the host.

```sh
npm --prefix site ci
(cd site && npx playwright install chromium firefox)
make site-test SURVEY=dist/survey
make site-overlay REFERENCE=/path/to/BPM-GPD/previews
```

Use the same SURVEY as the intended build. The tests exercise fixture imports separately, rebuild the requested site, crawl internal links and run Chromium and Firefox. The optional comparison needs ImageMagick 7 and the 1536 × 1024 light and dark previews from BPM-GPD.zip. Look in build/bedside for both themes at eleven widths and the 1536px overlays. Keep the archive outside dist/site.

## Hosting

Serve only the contents of dist/site at the origin root of https://bpm.getmoist.dev/. Keep the bundled font licenses. Configure directory indexes and preserve HTTP 404 for missing paths, including nested packages. For nginx, put the following in the host’s server block.

```nginx
root /srv/bpm;
index index.html;
location / { try_files $uri $uri/ =404; }
error_page 404 /404.html;
location = /404.html { internal; }
```

Check /packages/ and a missing /packages/unknown-id/ with scripts disabled. Publication and DNS are separate owner actions.

The monitor artwork and interaction design come from the supplied Bedside Monitor bundle. Public Sans 2.001 is bundled locally under the SIL Open Font License. See site/assets/OFL.txt and site/assets/LICENSE.md.

## Research candidate

Follow docs/first-pulse.md for the measured site. Use `make launch-preview` to serve dist/first-pulse/site. This selected snapshot is independent of dist/site. The launch build requires a sealed real inventory and its matching evidence bundle. With verified observations, Pulse opens first. The red switch advances packages and the left dial changes views. Demo preserves the reversible example separately. Without scripts the selected package and report remain ordinary links. The technical report, structured downloads and measurements are accessible from /research/.
