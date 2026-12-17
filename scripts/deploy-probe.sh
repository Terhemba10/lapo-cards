cd /root/pink-slips/scripts
cp /mnt/c/dev/pink-slips/scripts/deploy-any.mjs .
SO=/root/crank-test/target/deploy/crank_probe.so PROGKEY=/root/crank-test/probe-keypair.json BUFFERFILE=/root/crank-test/buffer.json node deploy-any.mjs 2>&1 | tail -12
