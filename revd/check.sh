#!/bin/sh
# Always run in a working copy. Rebuilds generated D assets and reports only.
set -eu
cd "$(dirname "$0")/.."
export PYTHONDONTWRITEBYTECODE=1
opt=""
if [ "$#" -gt 0 ]; then opt="$1"; fi
case "$opt" in
  --legacy) python3 revd/checks/legacy.py ;;
  --quick|'') ;;
  *) printf '%s\n' 'Usage: sh revd/check.sh [--quick|--legacy]' >&2; exit 2 ;;
esac
work=$(mktemp -d)
if [ "$opt" != '--quick' ]; then
  c++ -O3 -std=c++17 revd/hardware/router.cpp -o "$work/router"
  python3 revd/hardware/route.py "$work/router"
  python3 revd/hardware/export.py
  python3 revd/hardware/parts.py
  python3 revd/hardware/mechanics.py
fi
python3 revd/hardware/inspect_cam.py > "$work/cam.json"
cp "$work/cam.json" revd/data/cam.json
python3 revd/build.py
python3 revd/checks/silk.py
python3 revd/checks/matrix.py
python3 revd/checks/receiver.py
python3 revd/hi_z.py
python3 revd/checks/calibration.py
python3 revd/checks/hardware.py
python3 revd/checks/review.py
python3 revd/build.py
node revd/checks/examples.cjs
python3 revd/build.py
python3 revd/checks/handoff.py
python3 revd/checks/margins.py
node revd/checks/budget.cjs
python3 -m revd.receiver revd/data/sdk-inspection.json revd/data/sdk-raw.json "$work/converted.json"
python3 -c 'import json,sys;assert json.load(open(sys.argv[1]))==json.load(open(sys.argv[2]))' "$work/converted.json" revd/examples/ad2.json
if [ "$opt" != '--quick' ]; then
  python3 revd/checks/challenge.py
  node revd/checks/evaluate.cjs classify
fi
node revd/checks/evaluate.cjs grade
for check in workflow onboarding adversarial match station notebook transfer optics io firmware-loop mount systems spec probes logic markings cli; do
  node "revd/checks/$check.cjs"
done
if [ "$opt" != '--quick' ]; then
  node revd/checks/mini.cjs
  node revd/checks/sketch.cjs
  node revd/checks/convergence.cjs
  node revd/checks/screens.cjs "$work/views"
  python3 revd/checks/contrast.py "$work/views" > revd/data/contrast.json
fi
echo 'BenchGuide D offline checks complete. Physical outputs inhibited.'
