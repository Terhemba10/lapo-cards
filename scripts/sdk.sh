d=$(ls -d ~/.cargo/registry/src/*/ephemeral-rollups-sdk-0.18.2 | head -1); echo $d
grep -n "crank\|hydra" $d/Cargo.toml | head -20
ls $d/src $d/src/crank 2>/dev/null | head -30
ls -d ~/.cargo/registry/src/*/hydra* 2>/dev/null
df -h /root | tail -1
