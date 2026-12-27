#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
export PYTHONDONTWRITEBYTECODE=1
tmpdir=$(mktemp -d)
c++ -std=c++17 -O3 revb/pcb/route.cpp -o "$tmpdir/router"
python3 revb/pcb/build.py "$tmpdir/router"
python3 revb/pcb/verify.py > revb/data/copper.json
python3 -m revb.limits > revb/data/budget.json
sh check.sh
python3 -m revb.trials make
python3 -m revb.trials predict
python3 -m revb.trials score
python3 -m revb.render
node revb/web/check.mjs
echo 'Rev B checks passed'
