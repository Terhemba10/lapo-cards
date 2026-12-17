set -e
export PATH=/root/.cargo/bin:/root/.local/share/solana/install/active_release/bin:/usr/local/bin:/usr/bin:/bin
export CARGO_BUILD_JOBS=2
cd /root/pink-slips
mkdir -p /root/rollback; cp -n target/deploy/pink_slips.so /root/rollback/pink_slips_before_bot.so || true
cp /mnt/c/dev/pink-slips/programs/pink-slips/Cargo.toml programs/pink-slips/Cargo.toml
cp /mnt/c/dev/pink-slips/programs/pink-slips/src/*.rs programs/pink-slips/src/
cargo test -p pink-slips --lib 2>&1 | grep -E "^error|test result|-->" | head
cargo build-sbf --arch v3 --tools-version v1.56 2>&1 | grep -E "^error|warning: unused|-->|Finished" | head -30
anchor idl build -o target/idl/pink_slips.json 2>&1 | tail -1
ls -la target/deploy/pink_slips.so
