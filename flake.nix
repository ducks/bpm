{
  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
  outputs = { self, nixpkgs }:
    let
      system = "x86_64-linux";
      p = nixpkgs.legacyPackages.${system};
      blood = p.callPackage ./blood.nix {};
      tools = [ blood p.gnumake p.jq p.patchelf ];
      bpm = p.stdenv.mkDerivation {
        pname = "bpm";
        version = "20261228";
        src = p.lib.cleanSourceWith {
          src = ./.;
          filter = path: type: !(builtins.elem (baseNameOf path) [ "site" "runs" ".work" "build" "dist" "result" ".git" "docs" ".github" "README.md" "ROADMAP.md" "CONTRIBUTING.md" "AGENTS.md" ]);
        };
        nativeBuildInputs = tools;
        buildPhase = ''
          export HOME=$TMPDIR BLOOD_CACHE_DIR=$TMPDIR/cache BPM_BLOOD=${blood}/bin/blood
          make release
          cp build/release/bpm build/bpm
          bash tests/replay.sh
          bash tests/bank.sh
          bash tests/donor.sh
          bash tests/survey.sh
          bash tests/pulse.sh
        '';
        installPhase = ''
          install -Dm755 build/release/bpm "$out/bin/bpm"
          patchelf --set-rpath ${p.glibc}/lib "$out/bin/bpm"
        '';
        doInstallCheck = true;
        installCheckPhase = ''
          cd "$TMPDIR"
          env -i "$out/bin/bpm" --version | grep 20261228
        '';
      };
    in {
      packages.${system} = { default = bpm; inherit blood; nixos-test = import ./tests/nixos.nix { pkgs = p; inherit bpm; }; };
      checks.${system}.default = bpm;
      devShells.${system}.default = p.mkShell {
        packages = tools ++ [ p.git p.time ];
        PULSE_CLANG = "${p.clang}";
        PULSE_GIT = "${p.git}";
        PULSE_CORE = "${p.coreutils}";
        PULSE_LIB = "${p.glibc}";
        BPM_BLOOD = "${blood}/bin/blood";
        BLOOD_OFFLINE = "1";
      };
    };
}
