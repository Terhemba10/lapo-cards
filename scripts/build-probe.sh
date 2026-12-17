set -e
export CARGO_BUILD_JOBS=2
mkdir -p /root/crank-test && cd /root/crank-test
rm -rf src; cp -r /mnt/c/dev/pink-slips/probe/src . ; cp /mnt/c/dev/pink-slips/probe/Cargo.toml .
[ -f probe-keypair.json ] || solana-keygen new --no-bip39-passphrase --silent -o probe-keypair.json >/dev/null
ID=$(solana-keygen pubkey probe-keypair.json); echo "program id $ID"
sed -i "s/declare_id!(\"[A-Za-z0-9]*\")/declare_id!(\"$ID\")/" src/lib.rs
cargo build-sbf --arch v3 --tools-version v1.56 2>&1 | tail -40
ls -la target/deploy 2>/dev/null
