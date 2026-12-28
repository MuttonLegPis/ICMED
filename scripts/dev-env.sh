# Source this before cargo commands: source scripts/dev-env.sh && cargo ...
command -v cargo >/dev/null 2>&1 || export PATH="$HOME/.cargo/bin:$PATH"
if ! command -v cargo >/dev/null 2>&1; then
  echo "cargo not found: Rust must be installed (plan 01-11, Task 1)." >&2
  return 1
fi
