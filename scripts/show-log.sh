awk '/attempt 2/{f=1} f' /root/proof3.log | cut -c1-400
pgrep -f battle-proof >/dev/null && echo running || echo finished
