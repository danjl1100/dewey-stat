{
  pkgs ? import <nixpkgs> {},
  lib ? pkgs.lib,
}: let
  version = (lib.importTOML ./Cargo.toml).package.version;

  web = pkgs.buildNpmPackage {
    pname = "dewey-stat-web";
    inherit version;
    src = lib.fileset.toSource {
      root = ./web;
      fileset = lib.fileset.difference ./web (lib.fileset.unions [
        (lib.fileset.maybeMissing ./web/dist)
        (lib.fileset.maybeMissing ./web/node_modules)
      ]);
    };
    # no hash to update: reads the integrity values in the lock file
    npmDeps = pkgs.importNpmLock {npmRoot = ./web;};
    npmConfigHook = pkgs.importNpmLock.npmConfigHook;
    installPhase = ''
      runHook preInstall
      cp -r dist $out
      runHook postInstall
    '';
  };
in
  pkgs.rustPlatform.buildRustPackage {
    pname = "dewey-stat";
    inherit version;
    src = lib.fileset.toSource {
      root = ./.;
      fileset = lib.fileset.unions [
        ./Cargo.toml
        ./Cargo.lock
        ./build.rs
        ./src
        ./tests
        ./xtask
      ];
    };
    cargoLock.lockFile = ./Cargo.lock;
    env.DEWEY_STAT_WEB_DIST = web;
    passthru = {inherit web;};
    meta = {
      license = lib.licenses.gpl3Plus;
      mainProgram = "dewey-stat";
    };
  }
