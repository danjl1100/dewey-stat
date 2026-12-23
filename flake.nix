{
  # Thin entry point: everything is in `default.nix`, for use without flakes.
  description = "Map which folders are mirrored and backed up, and where storage goes";

  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";

  outputs = {nixpkgs, ...}: let
    systems = ["x86_64-linux" "aarch64-linux"];
    forEachSystem = f: nixpkgs.lib.genAttrs systems (system: f nixpkgs.legacyPackages.${system});
  in {
    packages = forEachSystem (pkgs: {default = pkgs.callPackage ./default.nix {};});
  };
}
