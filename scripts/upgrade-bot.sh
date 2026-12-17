set -e
export PATH=/root/.cargo/bin:/root/.local/share/solana/install/active_release/bin:/usr/local/bin:/usr/bin:/bin
solana program extend FumJ9JdqKD2LoVM1uP85dFtNZWwrdyeepvAanFWDNaft 95000 --url https://rpc.magicblock.app/devnet 2>&1 | tail -3
cd /root/pink-slips/scripts
cp /mnt/c/dev/pink-slips/scripts/deploy-program.mjs .
node deploy-program.mjs 2>&1 | tail -8
