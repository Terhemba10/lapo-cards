d=$(ls -d ~/.cargo/registry/src/*/hydra-api-0.2.2)
sed -n 177,260p $d/src/cpi.rs
grep -n "ephemeral_rent\|crank_account_size\|region_len_for\|EPHEMERAL_VAULT\|pub const" $d/src/*.rs | head -30
