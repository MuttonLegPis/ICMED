# ICMED

## Versioning

Current: `1.0.1-beta`. The user chooses each version number.

- The version is written only in `[workspace.package]` in the root `Cargo.toml`. Both crates inherit it, and Tauri reads it for the installer. Do not add a `version` to `tauri.conf.json` or `package.json`.
- Change it only when releasing, and never reuse a released version. `Cargo.lock` goes in the same commit.
- Release tags are the version with a `v` prefix: `v1.0.1-beta`.
- GSD milestone names (such as `v1.0`) are planning labels, not app versions.
