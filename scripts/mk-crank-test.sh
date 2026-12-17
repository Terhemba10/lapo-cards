set -e
mkdir -p /root/crank-test/src && cd /root/crank-test
cat > Cargo.toml <<'T'
[package]
name = "crank-test"
version = "0.1.0"
edition = "2021"
[lib]
crate-type = ["cdylib", "lib"]
[features]
default = []
idl-build = ["anchor-lang/idl-build"]
[dependencies]
anchor-lang = "=1.0.2"
ephemeral-rollups-sdk = { version = "=0.18.2", features = ["anchor", "crank"] }
T
echo 'pub fn _x(){}' > src/lib.rs
cp /root/pink-slips/Cargo.lock . 2>/dev/null || true
CARGO_BUILD_JOBS=2 cargo fetch 2>&1 | tail -5
ls -d ~/.cargo/registry/src/*/hydra* 
