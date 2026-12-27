#!/bin/sh
# All outputs are generated fixture data. Always use a clean working copy.
set -eu
cd "$(dirname "$0")/.."
export PYTHONDONTWRITEBYTECODE=1
if [ "${1:-}" = "--legacy" ]; then
  sh revb/check.sh > revc/data/legacy-run.txt 2>&1 || { cat revc/data/legacy-run.txt; exit 1; }
fi
work=$(mktemp -d)
c++ -O3 -std=c++17 revb/pcb/route.cpp -o "$work/route"
python3 revc/hardware/build.py "$work/route"
python3 revc/hardware/verify.py > revc/data/copper.json
python3 revc/hardware/kitting.py
python3 revc/hardware/stencil.py
python3 revc/hardware/guard.py
python3 revc/checks/guard.py > revc/data/guard.json
python3 revc/checks/physical.py > revc/data/physical.txt 2>&1 || { cat revc/data/physical.txt; exit 1; }
python3 -m revc.markers --artwork
python3 revc/checks/markers.py
python3 revc/examples/impedance.py
python3 revc/checks/replay.py
python3 revc/build.py
python3 revc/checks/receiver.py > revc/data/receiver.txt 2>&1 || { cat revc/data/receiver.txt; exit 1; }
python3 revc/checks/cold.py > revc/data/cold.txt 2>&1 || { cat revc/data/cold.txt; exit 1; }
python3 revc/checks/study.py
python3 revc/checks/challenge.py
node revc/checks/evaluate.cjs classify
node revc/checks/evaluate.cjs grade
node revc/checks/robustness.cjs
node revc/checks/adversarial.cjs
node revc/checks/link.cjs
node revc/checks/station.cjs
node revc/checks/shell.cjs
node revc/checks/inplace.cjs
node revc/checks/imports.cjs
node revc/checks/workflow.cjs
node revc/checks/screens.cjs
echo 'Rev C offline checks complete'
