d=$(ls -d ~/.cargo/registry/src/*/hydra-api-0.2.2)
sed -n 20,46p $d/src/instruction.rs
sed -n 129,200p $d/src/instruction.rs
sed -n 286,380p $d/src/instruction.rs
grep -n "pub fn find_ephemeral_base_crank_pda" -B3 -A12 $d/src/state.rs
