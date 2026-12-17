set -e
export CARGO_BUILD_JOBS=2
mkdir -p /root/rollback
solana program dump FumJ9JdqKD2LoVM1uP85dFtNZWwrdyeepvAanFWDNaft /root/rollback/pink_slips_before_crank.so --url https://rpc.magicblock.app/devnet
ls -la /root/rollback; sha256sum /root/rollback/pink_slips_before_crank.so /root/pink-slips/target/deploy/pink_slips.so
cd /root/pink-slips
cargo build-sbf --arch v3 --tools-version v1.56 2>&1 | tail -5
ls -la target/deploy/pink_slips.so
anchor idl build -o target/idl/pink_slips.json 2>&1 | tail -3
grep -c "schedule_settle\|init_fuel\|crank_settle" target/idl/pink_slips.json
