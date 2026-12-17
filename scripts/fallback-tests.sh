#!/bin/bash
bash /mnt/c/dev/pink-slips/scripts/run-bg.sh /root/cb-manual.log crank-battles.mjs 2 3 manual
bash /mnt/c/dev/pink-slips/scripts/run-bg.sh /root/cb-idle.log crank-battles.mjs 2 2 idle
echo done > /root/cb-fallback.done
