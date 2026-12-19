#!/usr/bin/env bash
# Export manufacturing + verification outputs for starboy-carrier.
# Run from hardware/pcb/. Requires kicad-cli 7.x and pdftoppm.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p gerbers

# ERC / DRC reports: KiCad 7.0 kicad-cli has no sch erc / pcb drc
# subcommands (added in KiCad 8); tools/check.py is the headless
# substitute (pcbnew connectivity + geometry clearance checks).
python3 tools/check.py || true

# Gerbers + drill (JLCPCB: upload the whole gerbers/ folder as a zip)
kicad-cli pcb export gerbers --output gerbers/ \
    --layers F.Cu,B.Cu,F.Paste,B.Paste,F.SilkS,B.SilkS,F.Mask,B.Mask,Edge.Cuts \
    --subtract-soldermask starboy-carrier.kicad_pcb
kicad-cli pcb export drill --output gerbers/ --format excellon \
    --excellon-separate-th --generate-map --map-format pdf \
    starboy-carrier.kicad_pcb

# Schematic PDF + PNG
kicad-cli sch export pdf --output schematic.pdf starboy-carrier.kicad_sch
pdftoppm -png -r 150 -singlefile schematic.pdf schematic

# Board renders via PDF plot (top = F side, bottom = B side mirrored
# so it reads as seen looking at the back of the board). Board origin
# is its centre, so plot an offset copy or half the board falls off
# the PDF page; then crop to content.
python3 - <<'PYEOF'
import pcbnew
b = pcbnew.LoadBoard('starboy-carrier.kicad_pcb')
v = pcbnew.VECTOR2I_MM(35, 35)
for fp in b.GetFootprints(): fp.Move(v)
for tr in b.GetTracks(): tr.Move(v)
for z in b.Zones(): z.Move(v)
for d in b.GetDrawings(): d.Move(v)
pcbnew.SaveBoard('/tmp/board-offset.kicad_pcb', b)
PYEOF
kicad-cli pcb export pdf --output /tmp/starboy-top.pdf \
    --layers F.Cu,F.SilkS,Edge.Cuts /tmp/board-offset.kicad_pcb
kicad-cli pcb export pdf --output /tmp/starboy-bottom.pdf \
    --layers B.Cu,B.SilkS,Edge.Cuts --mirror \
    /tmp/board-offset.kicad_pcb
python3 - <<'PYEOF'
from PIL import Image, ImageChops
import subprocess
for name in ['top', 'bottom']:
    subprocess.run(['pdftoppm', '-png', '-r', '400', '-singlefile',
                    f'/tmp/starboy-{name}.pdf', f'/tmp/{name}-full'],
                   check=True)
    im = Image.open(f'/tmp/{name}-full.png').convert('RGB')
    bg = Image.new('RGB', im.size, (255, 255, 255))
    bbox = ImageChops.difference(im, bg).getbbox()
    pad = 60
    box = (max(0, bbox[0]-pad), max(0, bbox[1]-pad),
           min(im.size[0], bbox[2]+pad), min(im.size[1], bbox[3]+pad))
    im.crop(box).save(f'render-{name}.png')
PYEOF

echo "exports done"
ls -la gerbers/
