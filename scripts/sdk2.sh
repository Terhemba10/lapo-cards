d=$(ls -d ~/.cargo/registry/src/*/ephemeral-rollups-sdk-0.18.2 | head -1)
sed -n 1,200p $d/src/crank/hydra.rs
echo ------; sed -n 1,60p $d/src/crank/verify.rs
echo ------; sed -n 150,175p $d/Cargo.toml
