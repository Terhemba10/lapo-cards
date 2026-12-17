# usage: run-bg.sh <logfile> <script> args...
LOG=$1; shift
cd /root/pink-slips/scripts
cp /mnt/c/dev/pink-slips/scripts/*.mjs . 2>/dev/null
cp /mnt/c/dev/pink-slips/app/src/rules.ts /root/pink-slips/app/src/
node --experimental-strip-types "$@" > $LOG 2>&1
