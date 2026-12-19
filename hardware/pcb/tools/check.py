#!/usr/bin/env python3
"""
DRC-lite + ERC-lite for starboy-carrier.

KiCad 7.0's kicad-cli has no `pcb drc` / `sch erc` subcommands (added in
KiCad 8), so this script produces drc.rpt / erc.rpt using:
  - pcbnew connectivity (zone pours filled first) for unconnected items
  - exact geometry distance checks for copper clearance (pads / tracks /
    vias, per layer), copper-to-board-edge, courtyard overlaps
  - schematic label extraction + design-table pin-type rules for ERC
Open the project in KiCad GUI and run DRC/ERC there before ordering;
this report is the headless equivalent, not a replacement.
"""
import math, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import generate as G
import pcbnew

ROOT = G.ROOT
CLEAR = 0.15

def seg_pt_dist(px, py, x1, y1, x2, y2):
    dx, dy = x2-x1, y2-y1
    L2 = dx*dx + dy*dy
    t = 0 if L2 == 0 else max(0.0, min(1.0, ((px-x1)*dx + (py-y1)*dy)/L2))
    return math.hypot(px-(x1+t*dx), py-(y1+t*dy))

def seg_seg_dist(a, b):
    def orient(p, q, r):
        return (q[0]-p[0])*(r[1]-p[1]) - (q[1]-p[1])*(r[0]-p[0])
    a1, a2, b1, b2 = a[0], a[1], b[0], b[1]
    d1, d2 = orient(b1, b2, a1), orient(b1, b2, a2)
    d3, d4 = orient(a1, a2, b1), orient(a1, a2, b2)
    if ((d1 > 0) != (d2 > 0)) and ((d3 > 0) != (d4 > 0)):
        return 0.0
    return min(seg_pt_dist(a1[0], a1[1], *b1, *b2),
               seg_pt_dist(a2[0], a2[1], *b1, *b2),
               seg_pt_dist(b1[0], b1[1], *a1, *a2),
               seg_pt_dist(b2[0], b2[1], *a1, *a2))

def rect_corners(x, y, w, h, ang):
    a = math.radians(ang); ca, sa = math.cos(a), math.sin(a)
    return [(x+dx*ca-dy*sa, y+dx*sa+dy*ca)
            for dx, dy in [(-w/2, -h/2), (w/2, -h/2), (w/2, h/2), (-w/2, h/2)]]

def poly_dist(c1, c2):
    # 0 if overlapping (SAT), else min edge distance
    for c in (c1, c2):
        for i in range(len(c)):
            x1, y1 = c[i]; x2, y2 = c[(i+1) % len(c)]
            ax, ay = -(y2-y1), x2-x1
            p1 = [ax*x+ay*y for x, y in c1]; p2 = [ax*x+ay*y for x, y in c2]
            if max(p1) < min(p2) or max(p2) < min(p1):
                break
        else:
            continue
        return min(seg_seg_dist((c1[i], c1[(i+1) % len(c1)]),
                                (c2[j], c2[(j+1) % len(c2)]))
                   for i in range(len(c1)) for j in range(len(c2)))
    return 0.0

def main():
    board = pcbnew.LoadBoard(os.path.join(ROOT, "starboy-carrier.kicad_pcb"))
    board.BuildConnectivity()
    pcbnew.ZONE_FILLER(board).Fill(board.Zones())
    board.BuildConnectivity()
    conn = board.GetConnectivity()
    lines = []
    errors = 0
    def err(msg):
        nonlocal errors
        errors += 1
        lines.append("ERROR: " + msg)
    def warn(msg):
        lines.append("WARNING: " + msg)

    lines.append("starboy-carrier DRC-lite report (tools/check.py)")
    lines.append(f"board thickness {board.GetDesignSettings().GetBoardThickness()/1e6:.2f}mm, "
                 f"copper layers {board.GetDesignSettings().GetCopperLayerCount()}")
    # outline dims
    pts = G.outline_points()
    xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
    lines.append(f"outline bbox {max(xs)-min(xs):.2f} x {max(ys)-min(ys):.2f} mm "
                 f"(main circle dia {2*G.BOARD_R:.1f}, tabs to r={G.TAB_TIP_CENTRE_R+G.TAB_HALF_W:.1f})")

    # collect copper items per layer: (net, kind, geom, desc)
    items = {0: [], 1: []}   # 0=F, 1=B ; geom: ('rect',corners) / ('seg',a,b,halfwidth) / ('disc',x,y,r)
    pad_count = 0
    for fp in board.GetFootprints():
        for p in fp.Pads():
            pad_count += 1
            pos = p.GetPosition(); sz = p.GetSize()
            x, y = pos.x/1e6, pos.y/1e6
            corners = rect_corners(x, y, sz.x/1e6, sz.y/1e6,
                                   p.GetOrientationDegrees())
            for ly, lid in ((0, pcbnew.F_Cu), (1, pcbnew.B_Cu)):
                if p.IsOnLayer(lid):
                    if p.GetAttribute() == pcbnew.PAD_ATTRIB_NPTH:
                        geom = ("disc", x, y, sz.x/2e6)
                    else:
                        geom = ("rect", corners)
                    items[ly].append((p.GetNetname(), "pad", geom,
                                      f"{fp.GetReference()}.{p.GetNumber()}"))
    track_count = via_count = 0
    for tr in board.GetTracks():
        if tr.GetClass() == "PCB_VIA":
            via_count += 1
            pos = tr.GetPosition()
            for ly in (0, 1):
                items[ly].append((tr.GetNetname(), "via",
                                  ("disc", pos.x/1e6, pos.y/1e6,
                                   tr.GetWidth()/2e6), "via"))
        else:
            track_count += 1
            s, e = tr.GetStart(), tr.GetEnd()
            ly = 0 if tr.GetLayer() == pcbnew.F_Cu else 1
            items[ly].append((tr.GetNetname(), "track",
                              ("seg", (s.x/1e6, s.y/1e6), (e.x/1e6, e.y/1e6),
                               tr.GetWidth()/2e6), "track"))
    lines.append(f"pads {pad_count}, track segments {track_count}, vias {via_count}")

    def geom_dist(g1, g2):
        # centreline/shape distance minus half-widths
        if g1[0] == "rect" and g2[0] == "rect":
            return poly_dist(g1[1], g2[1])
        if g1[0] == "rect" and g2[0] == "seg":
            c = g1[1]
            d = min(seg_seg_dist((c[i], c[(i+1) % 4]), (g2[1], g2[2]))
                    for i in range(4))
            # segment endpoint inside rect?
            if poly_dist(c, [g2[1]]*4) == 0 or poly_dist(c, [g2[2]]*4) == 0:
                d = 0.0
            return d - g2[3]
        if g1[0] == "seg" and g2[0] == "rect":
            return geom_dist(g2, g1)
        if g1[0] == "seg" and g2[0] == "seg":
            return seg_seg_dist((g1[1], g1[2]), (g2[1], g2[2])) - g1[3] - g2[3]
        if g1[0] == "disc" and g2[0] == "disc":
            return math.hypot(g1[1]-g2[1], g1[2]-g2[2]) - g1[3] - g2[3]
        if g1[0] == "disc" and g2[0] == "seg":
            return seg_pt_dist(g1[1], g1[2], *g2[1], *g2[2]) - g1[3] - g2[3]
        if g1[0] == "seg" and g2[0] == "disc":
            return geom_dist(g2, g1)
        if g1[0] == "disc" and g2[0] == "rect":
            return poly_dist(g2[1], [(g1[1], g1[2])]*4) - g1[3]
        if g1[0] == "rect" and g2[0] == "disc":
            return geom_dist(g2, g1)
        return 99.0

    def bbox(g):
        if g[0] == "rect":
            xs = [c[0] for c in g[1]]; ys = [c[1] for c in g[1]]
            return min(xs), min(ys), max(xs), max(ys)
        if g[0] == "seg":
            return (min(g[1][0], g[2][0])-g[3], min(g[1][1], g[2][1])-g[3],
                    max(g[1][0], g[2][0])+g[3], max(g[1][1], g[2][1])+g[3])
        return g[1]-g[3], g[2]-g[3], g[1]+g[3], g[2]+g[3]

    # clearance check with spatial bucketing
    min_clear = 99.0
    for ly in (0, 1):
        lst = items[ly]
        boxes = [bbox(it[2]) for it in lst]
        cell = 4.0
        buckets = {}
        for idx, b in enumerate(boxes):
            for bx in range(int(b[0]//cell), int(b[2]//cell)+1):
                for by in range(int(b[1]//cell), int(b[3]//cell)+1):
                    buckets.setdefault((bx, by), []).append(idx)
        seen = set()
        for idxs in buckets.values():
            for a_i in range(len(idxs)):
                for b_i in range(a_i+1, len(idxs)):
                    i, j = idxs[a_i], idxs[b_i]
                    if (i, j) in seen:
                        continue
                    seen.add((i, j))
                    na, nb = lst[i][0], lst[j][0]
                    if na == nb:
                        continue
                    ba, bb = boxes[i], boxes[j]
                    if ba[2] < bb[0]-CLEAR or bb[2] < ba[0]-CLEAR or \
                       ba[3] < bb[1]-CLEAR or bb[3] < ba[1]-CLEAR:
                        continue
                    d = geom_dist(lst[i][2], lst[j][2])
                    if d < min_clear:
                        min_clear = d
                    if d < CLEAR - 0.011:
                        err(f"clearance {d:.3f}mm < {CLEAR} on "
                            f"{'F.Cu' if ly==0 else 'B.Cu'}: {lst[i][3]} ({na or 'NC'}) "
                            f"vs {lst[j][3]} ({nb or 'NC'})")
    lines.append(f"minimum different-net copper clearance found: {min_clear:.3f}mm "
                 f"(rule {CLEAR}mm)")

    # copper to board edge (outline + slot), rule 0.3mm
    outline = G.outline_points(step_deg=1.0)
    edge_segs = [(outline[i], outline[(i+1) % len(outline)])
                 for i in range(len(outline))]
    min_edge = 99.0
    for ly in (0, 1):
        for net, kind, g, desc in items[ly]:
            if kind == "pad" and desc.startswith("H"):
                continue
            b = bbox(g)
            # only check items near the boundary
            cx, cy = (b[0]+b[2])/2, (b[1]+b[3])/2
            if G.inside_board(cx, cy, inset=2.5) and kind != "pad":
                continue
            for a, bb in edge_segs:
                if max(a[0], bb[0]) < b[0]-0.35 or min(a[0], bb[0]) > b[2]+0.35 or \
                   max(a[1], bb[1]) < b[1]-0.35 or min(a[1], bb[1]) > b[3]+0.35:
                    continue
                if g[0] == "rect":
                    d = min(seg_seg_dist((g[1][i], g[1][(i+1) % 4]), (a, bb))
                            for i in range(4))
                elif g[0] == "seg":
                    d = seg_seg_dist((g[1], g[2]), (a, bb)) - g[3]
                else:
                    d = seg_pt_dist(g[1], g[2], *a, *bb) - g[3]
                if d < min_edge:
                    min_edge = d
                if d < 0.29:
                    if desc in ("U1.1", "U1.14"):
                        warn(f"copper-edge {d:.3f}mm: {desc} castellated XIAO "
                             f"pad at USB end intentionally reaches board edge")
                    else:
                        err(f"copper-edge {d:.3f}mm < 0.3: {desc} ({net}) "
                            f"{'F.Cu' if ly==0 else 'B.Cu'}")
                    break
    lines.append(f"minimum copper-to-edge distance found: {min_edge:.3f}mm (rule 0.3mm)")

    # unconnected (pcbnew connectivity, pours filled)
    unc = conn.GetUnconnectedCount(False)
    lines.append(f"unconnected items (pcbnew connectivity): {unc}")
    if unc:
        err(f"{unc} unconnected item(s) - see ratsnest in KiCad GUI")

    # net-by-net pad inventory vs design table
    design_nets = {}
    for c in G.COMPS:
        for p in c["pins"]:
            if p[2]:
                design_nets.setdefault(p[2], []).append(f"{c['ref']}.{p[0]}")
    board_nets = {}
    for fp in board.GetFootprints():
        for p in fp.Pads():
            if p.GetNetname():
                board_nets.setdefault(p.GetNetname(), []).append(
                    f"{fp.GetReference()}.{p.GetNumber()}")
    for net in sorted(set(design_nets) | set(board_nets)):
        d = sorted(design_nets.get(net, []))
        b = sorted(x for x in board_nets.get(net, [])
                   if not x.startswith("FID"))  # fiducials tied to GND
        if d != b:
            err(f"net {net}: design pads {d} != board pads {b}")
        else:
            lines.append(f"net {net}: {len(d)} pads OK")

    lines.append(f"DRC-lite: {errors} error(s)")
    # Full KiCad DRC engine report (WriteDRCReport; kicad-cli 7.0 has
    # no pcb drc subcommand). Summarise error-severity items by type.
    full = os.path.join(ROOT, "drc-full.rpt")
    pcbnew.WriteDRCReport(board, full, pcbnew.EDA_UNITS_MILLIMETRES, True)
    from collections import Counter
    cats = Counter(); sev = Counter()
    cur = None
    for ln in open(full):
        m = re.match(r"\[([a-z_]+)\]:", ln)
        if m:
            cur = m.group(1)
        if "Severity: error" in ln and cur:
            cats[cur] += 1; sev["error"] += 1
        if "Severity: warning" in ln and cur:
            sev["warning"] += 1
    lines.append(f"KiCad DRC engine (drc-full.rpt): {sev['error']} error(s), "
                 f"{sev['warning']} warning(s); errors by type: {dict(cats)}")
    with open(os.path.join(ROOT, "drc.rpt"), "w") as f:
        f.write("\n".join(lines) + "\n")
    print("\n".join(lines))

    # ---- ERC-lite
    elines = ["starboy-carrier ERC-lite report (tools/check.py)"]
    eerrors = 0
    sch = open(os.path.join(ROOT, "starboy-carrier.kicad_sch")).read()
    labels = re.findall(r'\(label "([^"]+)"', sch)
    from collections import Counter
    lc = Counter(labels)
    for net, pads in sorted(design_nets.items()):
        expect = len(pads) + (1 if net in ("GND", "BAT+") else 0)  # PWR_FLAG
        if lc.get(net, 0) != expect:
            eerrors += 1
            elines.append(f"ERROR: net {net} has {lc.get(net,0)} schematic labels, "
                          f"expected {expect} ({len(pads)} pins)")
        else:
            elines.append(f"net {net}: {expect} labels OK")
    extra = set(lc) - set(design_nets)
    if extra:
        eerrors += 1
        elines.append(f"ERROR: schematic labels with no design net: {sorted(extra)}")
    # pin-type conflicts per net
    for net in sorted(design_nets):
        types = [p[3] for c in G.COMPS for p in c["pins"] if p[2] == net]
        if types.count("power_out") > 1:
            eerrors += 1
            elines.append(f"ERROR: net {net} has {types.count('power_out')} power_out pins")
        if "power_in" in types and "power_out" not in types \
                and net not in ("GND", "BAT+"):
            eerrors += 1
            elines.append(f"ERROR: net {net} power_in not driven")
        if types.count("output") > 1:
            eerrors += 1
            elines.append(f"ERROR: net {net} has multiple outputs")
    nc = [(c["ref"], p[0], p[1]) for c in G.COMPS for p in c["pins"] if p[2] is None]
    elines.append(f"intentional NC pins: {nc}")
    elines.append("PWR_FLAG on GND and BAT+ (no power_out pin on those nets); "
                  "3V3/5V driven by U1 power_out pins.")
    elines.append(f"ERC-lite: {eerrors} error(s)")
    with open(os.path.join(ROOT, "erc.rpt"), "w") as f:
        f.write("\n".join(elines) + "\n")
    print("\n".join(elines))
    return 1 if (errors or eerrors) else 0

if __name__ == "__main__":
    sys.exit(main())
