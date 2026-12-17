set -e
export CARGO_BUILD_JOBS=2
W=/root/crank-ws; rm -rf $W/programs $W/Anchor.toml; mkdir -p $W/programs/crank-probe; cd $W
cp -r /root/crank-test/src /root/crank-test/Cargo.toml $W/programs/crank-probe/
cp /root/crank-test/Cargo.lock $W/
printf '[workspace]\nmembers = ["programs/*"]\nresolver = "2"\n' > Cargo.toml
printf '[toolchain]\nanchor_version = "1.0.2"\n[programs.devnet]\ncrank_probe = "gBUkQ5zdsc5ojmcNcEEKes6WmAEJwgBM18x5suG4PUm"\n[provider]\ncluster = "devnet"\nwallet = "~/.config/solana/id.json"\n' > Anchor.toml
mkdir -p target/deploy && cp /root/crank-test/probe-keypair.json target/deploy/crank_probe-keypair.json
anchor idl build -p crank-probe -o /root/crank-test/crank_probe.json 2>&1 | tail -5
ls -la /root/crank-test/crank_probe.json
