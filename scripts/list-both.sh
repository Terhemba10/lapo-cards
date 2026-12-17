cd /root/pink-slips/scripts
for a in BeZdEVa29b4Q6Gg3wfCPt6TELTpv8NUSzEGDcLvWN7mV EqR2p2WVvK4msR3UpEuA94rFtGbKem9brPejWZDSxFbH; do
  echo "== $a"
  node --experimental-strip-types list-txs.mjs "$a" 3
done
