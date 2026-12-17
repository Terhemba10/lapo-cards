set -e
export CARGO_BUILD_JOBS=2
mkdir -p /root/pink-slips/programs/pink-slips/src
cd /root/pink-slips
cp /mnt/c/dev/pink-slips/programs/pink-slips/Cargo.toml programs/pink-slips/Cargo.toml
cp /mnt/c/dev/pink-slips/programs/pink-slips/src/*.rs programs/pink-slips/src/
cargo test -p pink-slips --lib 2>&1 | tail -25
