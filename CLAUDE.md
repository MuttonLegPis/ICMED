# ICMED

## Versioning

SemVer 2.0.0 (`MAJOR.MINOR.PATCH[-prerelease]`). Current: `1.0.0-beta`.

- The version is written only in `[workspace.package]` in the root `Cargo.toml`. Both crates inherit it, and Tauri reads it for the installer. Do not add a `version` to `tauri.conf.json` or `package.json`.
- Change it only when releasing, and never reuse a released version. `Cargo.lock` goes in the same commit.
- Pre-releases: `1.0.0-beta`, `1.0.0-beta.1`, `1.0.0-beta.2`, ..., optionally `1.0.0-rc.1`, then `1.0.0`.
- After `1.0.0`: PATCH for bug fixes, MINOR for backward-compatible features, MAJOR for breaking changes (data or sync format that older installs cannot use).
- Release tags are the version with a `v` prefix: `v1.0.0-beta`.
- GSD milestone names (such as `v1.0`) are planning labels, not app versions.
