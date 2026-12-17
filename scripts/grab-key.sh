#!/bin/bash
f=$(ls -t /root/.config/solana/e2e/*.json | head -1)
cp "$f" /mnt/c/dev/pink-slips/app/public/tk.json
basename "$f"
