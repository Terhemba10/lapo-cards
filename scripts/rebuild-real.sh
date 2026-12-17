set -e
export CARGO_BUILD_JOBS=2
cd /root/pink-slips
cp /mnt/c/dev/pink-slips/programs/pink-slips/Cargo.toml programs/pink-slips/Cargo.toml
cp /mnt/c/dev/pink-slips/programs/pink-slips/src/*.rs programs/pink-slips/src/
cargo test -p pink-slips --lib 2>&1 | grep -E "^error|test result|-->" | head
cargo build-sbf --arch v3 --tools-version v1.56 2>&1 | tail -2
anchor idl build -o target/idl/pink_slips.json 2>&1 | tail -1
ls -la target/deploy/pink_slips.so
cd scripts && cp /mnt/c/dev/pink-slips/scripts/deploy-program.mjs . && node deploy-program.mjs 2>&1 | tail -4
