cd /root/pink-slips/scripts
cp /mnt/c/dev/pink-slips/scripts/*.mjs . 2>/dev/null
cp /mnt/c/dev/pink-slips/app/src/rules.ts /root/pink-slips/app/src/
PROBE_OWNER=${PROBE_OWNER:-p2} EXTRA=${EXTRA:-0} node --experimental-strip-types crank-probe.mjs "$@" 2>&1 | cut -c1-400
