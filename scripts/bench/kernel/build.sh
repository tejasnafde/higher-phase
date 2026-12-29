#!/bin/sh
# Builds the proof kernel into $1: Rust, C and Blood to WebAssembly, and Rust and C as programs. For GitHub's Linux runners.
cd "$(dirname "$0")"
out=$1
mkdir -p "$out"
rustup target add wasm32-unknown-unknown
rustc --version; clang --version | head -1
rustc --edition 2021 -C opt-level=3 -C lto=fat -C codegen-units=1 -C panic=abort -C strip=symbols --crate-type cdylib --target wasm32-unknown-unknown owed.rs -o "$out/rust.wasm"
rustc --edition 2021 -C opt-level=3 -C codegen-units=1 -C panic=abort owed.rs -o "$out/rust-native"
ld=$(ls "/usr/lib/llvm-$(clang -dumpversion | cut -d. -f1)/bin/wasm-ld" "$HOME"/.rustup/toolchains/*/lib/rustlib/*/bin/gcc-ld/wasm-ld 2>/dev/null | head -1)
echo "linker: $ld"
clang --target=wasm32 -O3 -mbulk-memory -c owed.c -o "$out/owed.o" && "$ld" --no-entry --export-memory --strip-all "$out/owed.o" -o "$out/c.wasm"
# Blood may fail on any day: it is pre-alpha. The rest goes on without it.
curl -fsSL https://raw.githubusercontent.com/anomalyco/blood/v0.0.26/tools/install/install.sh -o "$out/install.sh" && sh "$out/install.sh" --version 0.0.26
(cd blood && BLOOD_WASM_LD=$ld "$HOME/.blood/bin/blood" build owed --target wasm32-unknown-unknown --emit cdylib -o "$out/blood.wasm" 2>&1 | head -60)
ls -l "$out"
