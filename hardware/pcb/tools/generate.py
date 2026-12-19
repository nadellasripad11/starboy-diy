#!/usr/bin/env python3
"""
starboy-diy v2 carrier PCB generator.

Single source of truth for the design tables below; regenerates:
  starboy.kicad_sym, starboy.pretty/*.kicad_mod,
  starboy-carrier.kicad_sch, starboy-carrier.kicad_pcb,
  BOM.csv, CPL.csv
Gerbers / DRC / ERC / renders are produced by tools/export.sh (kicad-cli).

Board coordinates: mm, origin at carrier centre, x east, y SOUTH (KiCad).
Angles quoted in docs are math angles viewed from the FRONT (F.Cu):
0deg = +X (keyring), 90deg = north (-y), 144deg = NW temp tab,
180deg = -X (USB), 288deg = SSE mic tab.
Front F.Cu faces the display module; back B.Cu faces XIAO / battery.
"""
import math, os, sys, uuid, heapq, csv, json

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SYS_FP = "/usr/share/kicad/footprints"

def U():
    return str(uuid.uuid4())

# ----------------------------------------------------------------------------
# Design tables
# pin: (number, name, net or None, electrical type, side L/R in schematic)
# pos: (x, y, rotation_deg, side 'F'/'B', flip 'LR'/'TB'/None)
# ----------------------------------------------------------------------------
COMPS = []
def comp(ref, value, footprint, pins, pos, sch, lcsc="", desc="", bom=True, cpl=True):
    COMPS.append(dict(ref=ref, value=value, footprint=footprint, pins=pins,
                      pos=pos, sch=sch, lcsc=lcsc, desc=desc, bom=bom, cpl=cpl))

def P(num, name, net, typ="passive", side="L"):
    return (str(num), name, net, typ, side)

R0603 = "Resistor_SMD:R_0603_1608Metric"
C0603 = "Capacitor_SMD:C_0603_1608Metric"
def R(ref, val, n1, n2, pos, sch, desc=""):
    comp(ref, val, R0603, [P(1, "~", n1, "passive", "L"), P(2, "~", n2, "passive", "R")],
         pos, sch, desc=desc)
def C(ref, val, n1, n2, pos, sch, desc=""):
    comp(ref, val, C0603, [P(1, "~", n1, "passive", "L"), P(2, "~", n2, "passive", "R")],
         pos, sch, desc=desc)
def TP(ref, net, pos, sch):
    comp(ref, net, "starboy:TestPoint_1.0mm_B", [P(1, net, net, "passive", "L")],
         pos, sch, desc="test point, do not populate", bom=False, cpl=False)

# U1 XIAO ESP32-C3. Pad numbers = Seeed official footprint.
# 1-7 = D0-D6 (north row, D0 nearest USB), 8-14 = D7,D8,D9,D10,3V3,GND,5V
# (south row, 5V nearest USB), 21 = BAT+, 22 = BAT- (verified: pad 22 is
# 8.25mm from USB edge = BAT-, pad 21 is 10.16mm = BAT+).
# JTAG pads 15-20 deliberately omitted (keepout under module instead).
comp("U1", "XIAO-ESP32C3", "starboy:XIAO-ESP32-C3-carrier-B", [
    P(1, "D0/GPIO2", "D0", "bidirectional", "L"),
    P(2, "D1/GPIO3", "MIC_ADC", "bidirectional", "L"),
    P(3, "D2/GPIO4", "DISP_BL", "bidirectional", "L"),
    P(4, "D3/GPIO5", "DISP_CS", "bidirectional", "L"),
    P(5, "D4/GPIO6", "SDA", "bidirectional", "L"),
    P(6, "D5/GPIO7", "SCL", "bidirectional", "L"),
    P(7, "D6/GPIO21", "DISP_DC", "bidirectional", "L"),
    P(21, "BAT+", "BAT+", "power_in", "L"),
    P(22, "BAT-", "GND", "power_in", "L"),
    P(14, "5V", "5V", "power_out", "R"),
    P(13, "GND", "GND", "power_in", "R"),
    P(12, "3V3", "3V3", "power_out", "R"),
    P(11, "D10/GPIO10", "DISP_DIN", "bidirectional", "R"),
    P(10, "D9/GPIO9", "D9", "bidirectional", "R"),
    P(9, "D8/GPIO8", "DISP_CLK", "bidirectional", "R"),
    P(8, "D7/GPIO20", "DQ", "bidirectional", "R"),
], (-10.0, 0.0, 0, "B", None), (75, 75),
     desc="Seeed XIAO ESP32-C3 module, castellated SMD, USB toward -X")

# J1 display, Waveshare-type round GC9A01 module, PH2.0 solder tab, 2.0mm pitch.
# Pin 1 (VCC) north. CHECK MODULE PINOUT BEFORE SOLDERING (variants exist).
comp("J1", "GC9A01-Waveshare-PH2.0", "starboy:Display_PH2.0_8P", [
    P(1, "VCC", "3V3", "power_in", "L"),
    P(2, "GND", "GND", "power_in", "L"),
    P(3, "DIN", "DISP_DIN", "input", "L"),
    P(4, "CLK", "DISP_CLK", "input", "L"),
    P(5, "CS", "DISP_CS", "input", "L"),
    P(6, "DC", "DISP_DC", "input", "L"),
    P(7, "RST", "DISP_RST", "input", "L"),
    P(8, "BL", "DISP_BL", "input", "L"),
], (16.5, 0.0, 0, "F", None), (345, 55),
     desc="1.28in round GC9A01 module solder tab, Waveshare pinout ONLY")

# U2 QMI8658A IMU, I2C addr 0x6B (SA0=GND, CS=3V3 = I2C mode)
comp("U2", "QMI8658A", "starboy:QMI8658A_LGA14", [
    P(1, "SA0", "GND", "input", "L"),
    P(2, "SDx", None, "passive", "L"),
    P(3, "SCx", None, "passive", "L"),
    P(4, "INT1", "INT1", "output", "L"),
    P(13, "SCL", "SCL", "bidirectional", "L"),
    P(14, "SDA", "SDA", "bidirectional", "L"),
    P(12, "CS", "3V3", "power_in", "R"),
    P(8, "VDD", "3V3", "power_in", "R"),
    P(5, "VDDIO", "3V3", "power_in", "R"),
    P(6, "GND", "GND", "power_in", "R"),
    P(7, "GND", "GND", "power_in", "R"),
    P(9, "INT2", "INT2", "output", "R"),
    P(10, "RESV", None, "passive", "R"),
    P(11, "RESV", None, "passive", "R"),
], (6.1, -8.0, 0, "B", "LR"), (345, 125), lcsc="C3021082",
     desc="6-axis IMU LGA-14 3.0x2.5mm, I2C 0x6B")

# U3 MAX4467 mic preamp, gain = 1 + RFB/RIN = 1 + 100k/2k = 51 (34dB)
comp("U3", "MAX4467EKA+T", "Package_TO_SOT_SMD:SOT-23-8", [
    P(1, "GND", "GND", "power_in", "L"),
    P(2, "IN+", "MIC_INP", "input", "L"),
    P(3, "IN-", "MIC_INM", "input", "L"),
    P(4, "MIC_BIAS", "MIC_BIAS", "output", "L"),
    P(8, "OUT", "MIC_OUT", "output", "R"),
    P(7, "VCC", "3V3", "power_in", "R"),
    P(6, "SHDN", "GND", "input", "R"),
    P(5, "NC", None, "passive", "R"),
], (0.0, 12.5, 0, "B", "LR"), (110, 215), lcsc="C490742",
     desc="mic preamp SOT-23-8, SHDN=GND (enabled)")

comp("MK1", "GMI6027P-2C44DB", "starboy:Electret_6mm_TH", [
    P(1, "+", "MIC_CAPSULE", "passive", "L"),
    P(2, "-", "GND", "passive", "R"),
], (7.26, 22.35, 0, "F", None), (215, 215), lcsc="C233905", cpl=False,
     desc="electret capsule dia6x2.7 TH on mic tab, body on F.Cu facing port")

comp("U4", "DS18B20", "starboy:DS18B20_TO92_TH", [
    P(1, "GND", "GND", "power_in", "L"),
    P(2, "DQ", "DQ", "bidirectional", "L"),
    P(3, "VDD", "3V3", "power_in", "R"),
], (-17.8, -12.93, 0, "F", None), (345, 205), lcsc="C376006", cpl=False,
     desc="temp sensor TO-92 (UMW) on 144deg tab, body toward vent")

comp("J2", "JST-PH-2P", "Connector_JST:JST_PH_B2B-PH-K_1x02_P2.00mm_Vertical", [
    P(1, "BAT+", "BAT+", "passive", "L"),
    P(2, "BAT-", "GND", "passive", "R"),
], (9.5, 6.0, 90, "B", "LR"), (75, 175), cpl=False,
     desc="battery JST-PH 2.0mm TH (B2B-PH-K-S type), pin1=+, pin2=-; no power switch by design")

# Passives (0603). Positions are B.Cu unless noted.
R("R1", "4.7k", "3V3", "SDA", (9.5, -11.5, 0, "B", "LR"), (255, 110), "I2C SDA pull-up")
R("R2", "4.7k", "3V3", "SCL", (6.8, -13.0, 90, "B", "LR"), (255, 125), "I2C SCL pull-up")
R("R3", "4.7k", "3V3", "DQ", (-11.0, -13.5, 0, "B", "LR"), (255, 205), "DS18B20 DQ pull-up")
R("R4", "10k", "3V3", "DISP_CLK", (2.5, 8.0, 0, "B", "LR"), (255, 55),
  "GPIO8 strapping pull-up (must be high at boot)")
R("R5", "0R", "3V3", "DISP_RST", (11.8, 0.8, 90, "B", "LR"), (255, 70),
  "display RST tie to 3V3 (0 ohm; remove to drive RST)")
R("R6", "2.2k", "MIC_BIAS", "MIC_CAPSULE", (4.5, 15.0, 180, "B", "LR"), (160, 195), "mic bias feed RBIAS")
R("R7", "1M", "3V3", "MIC_INP", (6.6, 9.4, 0, "B", "LR"), (160, 225), "IN+ bias to 3V3")
R("R8", "1M", "MIC_INP", "GND", (7.5, 13.5, 270, "B", "LR"), (160, 240), "IN+ bias to GND (IN+ at 1.65V)")
R("R9", "2k", "MIC_INM", "MIC_INM_GND", (-2.5, 15.5, 0, "B", "LR"), (60, 240), "RIN, gain set")
R("R10", "100k", "MIC_OUT", "MIC_INM", (-2.5, 10.3, 180, "B", "LR"), (60, 225), "RFB, gain = 1+100k/2k = 51")
R("R11", "100R", "MIC_OUT", "MIC_ADC", (-6.5, 11.8, 0, "B", "LR"), (60, 210), "ADC series / isolation")

C("C1", "100nF", "3V3", "GND", (3.2, -11.5, 0, "B", "LR"), (255, 140), "QMI VDD decoupling")
C("C2", "100nF", "3V3", "GND", (8.0, -4.2, 0, "B", "LR"), (255, 155), "QMI VDDIO decoupling")
C("C3", "100nF", "3V3", "GND", (-4.2, 13.6, 0, "B", "LR"), (110, 190), "MAX4467 VCC decoupling")
C("C4", "100nF", "3V3", "GND", (-8.0, -15.0, 0, "B", "LR"), (255, 220), "DS18B20 VDD decoupling")
C("C5", "10uF", "3V3", "GND", (-12.5, 12.0, 90, "B", "LR"), (75, 130), "3V3 bulk near XIAO")
C("C6", "100nF", "3V3", "GND", (-9.0, 12.0, 90, "B", "LR"), (75, 145), "3V3 HF near XIAO")
C("C7", "10nF", "MIC_CAPSULE", "MIC_INP", (7.0, 16.8, 0, "B", "LR"), (185, 195), "CIN mic AC coupling")
C("C8", "1uF", "MIC_INM_GND", "GND", (-5.5, 15.5, 0, "B", "LR"), (60, 255),
  "IN- DC block: gain is 51 AC, unity DC")
C("C9", "1nF", "MIC_ADC", "GND", (-8.8, 14.8, 0, "B", "LR"), (60, 195), "ADC node HF shunt")
C("C10", "100pF", "MIC_OUT", "MIC_INM", (3.8, 10.6, 180, "B", "LR"), (85, 225),
  "across RFB, pole ~15.9kHz")

TP("TP1", "3V3", (13.0, -3.0, 0, "B", None), (300, 235))
TP("TP2", "GND", (13.0, 0.0, 0, "B", None), (315, 235))
TP("TP3", "BAT+", (13.5, 11.0, 0, "B", None), (330, 235))
TP("TP4", "SDA", (11.5, -13.5, 0, "B", None), (345, 235))
TP("TP5", "SCL", (8.5, -15.0, 0, "B", None), (360, 235))
TP("TP6", "DQ", (-14.5, -11.0, 0, "B", None), (375, 235))
TP("TP7", "MIC_ADC", (-11.5, 15.0, 0, "B", None), (300, 250))
TP("TP8", "INT1", (11.5, -6.0, 0, "B", None), (315, 250))
TP("TP9", "INT2", (5.5, -15.5, 0, "B", None), (330, 250))
TP("TP10", "DISP_RST", (13.5, 7.5, 0, "B", None), (345, 250))
TP("TP11", "D0", (-13.2, -13.2, 0, "B", None), (360, 250))
TP("TP12", "D9", (-7.6, 10.2, 0, "B", None), (375, 250))
TP("TP13", "5V", (-14.0, 12.0, 0, "B", None), (390, 235))

# Mounting holes: r=17.5 at 36 / 90 / 265 deg. Spec said ~180 for the west
# hole, but 180deg r17.5 is underneath the XIAO module + USB; moved to 90deg
# (north, clear of XIAO, tabs and display row). See README deviations.
MOUNT_HOLES = [(14.16, -10.29), (0.0, -17.5), (-1.53, 17.43)]

TAB_ANGLES = [144.0, 288.0]   # temp, mic (math deg, front view)
BOARD_R = 20.0
TAB_HALF_W = 5.0
TAB_TIP_CENTRE_R = 22.0       # semicircular end r=5 -> tip at r=27

def tab_dir(deg):
    a = math.radians(deg)
    return (math.cos(a), -math.sin(a))   # KiCad y is south

def outline_points(step_deg=2.0):
    """Board outline polygon (KiCad coords), CCW in math sense."""
    tabs = []
    for deg in TAB_ANGLES:
        u = tab_dir(deg); n = (-u[1], u[0])
        t = math.sqrt(BOARD_R**2 - TAB_HALF_W**2)
        # intersection angles of the two tab side lines with the circle
        angs = []
        for s in (+1, -1):
            px, py = t*u[0] + s*TAB_HALF_W*n[0], t*u[1] + s*TAB_HALF_W*n[1]
            angs.append(math.degrees(math.atan2(-py, px)) % 360)
        tabs.append((deg, u, n, t, min(angs, key=lambda a: (a-deg) % 360),
                     max(angs, key=lambda a: (a-deg) % 360)))
    # sort tab angular spans; walk circle CCW (math angle increasing)
    spans = []
    for deg, u, n, t, a0, a1 in tabs:
        # a0 = entry (smaller math angle), a1 = exit, handling wrap
        lo = deg - math.degrees(math.asin(TAB_HALF_W/BOARD_R))
        hi = deg + math.degrees(math.asin(TAB_HALF_W/BOARD_R))
        spans.append((lo, hi, u, n, t))
    spans.sort()
    pts = []
    ang = 0.0
    # start just after last span to avoid wrap complexity: start at angle 0,
    # spans are 129.5-158.5 and 273.5-302.5, no wrap.
    while ang < 360.0:
        hit = [s for s in spans if s[0] - 1e-9 <= ang < s[1] - 1e-9]
        if hit:
            lo, hi, u, n, t = hit[0]
            # entry point on circle at lo: side line with +n or -n?
            # math CCW entry is the side towards decreasing angle.
            # Determine sign: point t*u + s*5*n has math angle lo for s=?
            for s in (+1, -1):
                px, py = t*u[0] + s*TAB_HALF_W*n[0], t*u[1] + s*TAB_HALF_W*n[1]
                a = math.degrees(math.atan2(-py, px)) % 360
                if abs((a - lo + 180) % 360 - 180) < 1.0:
                    s_entry = s
            pts.append((t*u[0] + s_entry*TAB_HALF_W*n[0],
                        t*u[1] + s_entry*TAB_HALF_W*n[1]))
            # out along side to tip centre line
            pts.append((TAB_TIP_CENTRE_R*u[0] + s_entry*TAB_HALF_W*n[0],
                        TAB_TIP_CENTRE_R*u[1] + s_entry*TAB_HALF_W*n[1]))
            # semicircular tip
            cx, cy = TAB_TIP_CENTRE_R*u[0], TAB_TIP_CENTRE_R*u[1]
            for k in range(1, 18):
                th = math.pi * k / 18.0
                # rotate from s_entry*n through u to -s_entry*n
                vx = math.cos(th)*s_entry*n[0] + math.sin(th)*u[0]
                vy = math.cos(th)*s_entry*n[1] + math.sin(th)*u[1]
                pts.append((cx + TAB_HALF_W*vx, cy + TAB_HALF_W*vy))
            pts.append((TAB_TIP_CENTRE_R*u[0] - s_entry*TAB_HALF_W*n[0],
                        TAB_TIP_CENTRE_R*u[1] - s_entry*TAB_HALF_W*n[1]))
            pts.append((t*u[0] - s_entry*TAB_HALF_W*n[0],
                        t*u[1] - s_entry*TAB_HALF_W*n[1]))
            ang = hi
            continue
        a = math.radians(ang)
        pts.append((BOARD_R*math.cos(a), -BOARD_R*math.sin(a)))
        ang += step_deg
    return pts

# Thermal isolation slot across temp tab (leaves ~1.6mm bridges each side)
def thermal_slot_points():
    u = tab_dir(144.0); n = (-u[1], u[0])
    rc, half_len, half_w = 19.6, 3.0, 0.6
    pts = []
    for (dr, dn) in [(-half_w, -half_len), (-half_w, half_len),
                     (half_w, half_len), (half_w, -half_len)]:
        r = rc + dr
        pts.append((r*u[0] + dn*n[0], r*u[1] + dn*n[1]))
    return pts

def inside_board(x, y, inset=0.0):
    r = math.hypot(x, y)
    if r <= BOARD_R - inset:
        inside = True
    else:
        inside = False
        for deg in TAB_ANGLES:
            u = tab_dir(deg); n = (-u[1], u[0])
            t = x*u[0] + y*u[1]; d = x*n[0] + y*n[1]
            if abs(d) <= TAB_HALF_W - inset and 10.0 <= t <= TAB_TIP_CENTRE_R:
                inside = True
            if math.hypot(x - TAB_TIP_CENTRE_R*u[0],
                          y - TAB_TIP_CENTRE_R*u[1]) <= TAB_HALF_W - inset:
                inside = True
    return inside

# ----------------------------------------------------------------------------
# Custom footprints (KiCad 7 format)
# ----------------------------------------------------------------------------
def fp_header(name, layer, attr="smd", descr=""):
    return [f'(footprint "{name}" (version 20221018) (generator starboy-gen)',
            f'  (layer "{layer}") (descr "{descr}") (attr {attr})']

def fp_text(kind, txt, x, y, layer, size=1.0, mirror=False, hide=False):
    mir = " (justify mirror)" if mirror else ""
    hid = " hide" if hide else ""
    return (f'  (fp_text {kind} "{txt}" (at {x:.3f} {y:.3f}) (layer "{layer}"){hid}'
            f' (effects (font (size {size} {size}) (thickness {size*0.15:.3f})){mir}))')

def fp_line(x1, y1, x2, y2, layer, w=0.12):
    return (f'  (fp_line (start {x1:.3f} {y1:.3f}) (end {x2:.3f} {y2:.3f})'
            f' (layer "{layer}") (width {w}))')

def fp_rect(x1, y1, x2, y2, layer, w=0.12):
    return [fp_line(x1, y1, x2, y1, layer, w), fp_line(x2, y1, x2, y2, layer, w),
            fp_line(x2, y2, x1, y2, layer, w), fp_line(x1, y2, x1, y1, layer, w)]

def fp_circle(cx, cy, r, layer, w=0.12):
    return (f'  (fp_circle (center {cx:.3f} {cy:.3f}) (end {cx+r:.3f} {cy:.3f})'
            f' (layer "{layer}") (width {w}) (fill none))')

def pad_smd(num, x, y, w, h, side="F", shape="roundrect"):
    rr = " (roundrect_rratio 0.25)" if shape == "roundrect" else ""
    return (f'  (pad "{num}" smd {shape} (at {x:.4f} {y:.4f}) (size {w:.3f} {h:.3f})'
            f' (layers "{side}.Cu" "{side}.Mask" "{side}.Paste"){rr})')

def pad_th(num, x, y, w, h, drill, shape="circle"):
    return (f'  (pad "{num}" thru_hole {shape} (at {x:.4f} {y:.4f}) (size {w:.3f} {h:.3f})'
            f' (drill {drill}) (layers "*.Cu" "*.Mask"))')

def write_fp(name, lines):
    path = os.path.join(ROOT, "starboy.pretty", name + ".kicad_mod")
    with open(path, "w") as f:
        f.write("\n".join(lines) + "\n)\n")

def make_footprints():
    os.makedirs(os.path.join(ROOT, "starboy.pretty"), exist_ok=True)
    # --- XIAO carrier footprint, B.Cu, origin at module centre, USB toward -X.
    # Derived from Seeed official XIAO-ESP32-C3-SMD.kicad_mod pad geometry
    # (2.75x2.0 castellated lands, 2.54 pitch, BAT pads 2.5x1.1) rotated so
    # USB faces -X and mirrored for back-side mounting: D0-D6 row north,
    # 5V/GND/3V3/D10/D9/D8/D7 row south, BAT pads offset north of centreline.
    # JTAG pads 15-20 omitted on purpose (short risk under module).
    L = fp_header("XIAO-ESP32-C3-carrier-B", "B.Cu",
                  descr="Seeed XIAO ESP32-C3 castellated SMD on carrier back, USB -X, JTAG pads omitted")
    L.append(fp_text("reference", "REF**", 0, -11.2, "B.SilkS", 1.0, mirror=True))
    L.append(fp_text("value", "XIAO-ESP32C3", 0, 11.2, "B.Fab", 1.0, mirror=True))
    L += fp_rect(-10.5, -8.9, 10.5, 8.9, "B.SilkS")
    L += fp_rect(-10.75, -9.65, 10.75, 9.65, "B.CrtYd", 0.05)
    L.append(fp_circle(-7.62, -10.3, 0.35, "B.SilkS"))       # pin 1 / D0 mark
    L.append(fp_text("user", "USB", -11.8, 0, "B.SilkS", 1.0, mirror=True))
    for i in range(7):   # north row D0..D6, pins 1..7
        L.append(pad_smd(i+1, -7.62 + 2.54*i, -8.065, 2.0, 2.75, "B"))
    for i, num in enumerate([14, 13, 12, 11, 10, 9, 8]):  # south row
        L.append(pad_smd(num, -7.62 + 2.54*i, 8.065, 2.0, 2.75, "B"))
    L.append(pad_smd(21, -0.382, -4.455, 1.1, 2.5, "B"))   # BAT+
    L.append(pad_smd(22, -2.287, -4.455, 1.1, 2.5, "B"))   # BAT-
    write_fp("XIAO-ESP32-C3-carrier-B", L)

    # --- QMI8658A LGA-14, F.Cu top-view as datasheet p.83 (flipped to B on board)
    centres = {1: (-1.1625, -0.75), 2: (-1.1625, -0.25), 3: (-1.1625, 0.25),
               4: (-1.1625, 0.75), 5: (-0.5, 0.9125), 6: (0.0, 0.9125),
               7: (0.5, 0.9125), 8: (1.1625, 0.75), 9: (1.1625, 0.25),
               10: (1.1625, -0.25), 11: (1.1625, -0.75), 12: (0.5, -0.9125),
               13: (0.0, -0.9125), 14: (-0.5, -0.9125)}
    L = fp_header("QMI8658A_LGA14", "F.Cu",
                  descr="QMI8658A LGA-14 3.0x2.5mm, datasheet land, toe extended 0.1mm")
    L.append(fp_text("reference", "REF**", 0, -2.2, "F.SilkS", 0.8))
    L.append(fp_text("value", "QMI8658A", 0, 2.2, "F.Fab", 0.8))
    L += fp_rect(-1.5, -1.25, 1.5, 1.25, "F.SilkS")
    L += fp_rect(-1.85, -1.6, 1.85, 1.6, "F.CrtYd", 0.05)
    L.append(fp_circle(-1.85, -1.6, 0.22, "F.SilkS"))       # pin 1
    for num, (x, y) in centres.items():
        if num in (1, 2, 3, 4, 8, 9, 10, 11):   # west/east sides
            L.append(pad_smd(num, x + math.copysign(0.0875, x), y, 0.65, 0.25, "F", "rect"))
        else:                                    # north/south sides
            L.append(pad_smd(num, x, y + math.copysign(0.0875, y), 0.25, 0.65, "F", "rect"))
    write_fp("QMI8658A_LGA14", L)

    # --- Display PH2.0 8-pad solder tab, F.Cu, pin1 north, pads 2.6x1.6
    L = fp_header("Display_PH2.0_8P", "F.Cu",
                  descr="Waveshare-type GC9A01 module PH2.0 tab 8P 2.0mm pitch, pin1=VCC north")
    L.append(fp_text("reference", "REF**", 0, -9.5, "F.SilkS", 1.0))
    L.append(fp_text("value", "GC9A01", 0, 9.5, "F.Fab", 1.0))
    L += fp_rect(-1.6, -8.2, 1.6, 8.2, "F.SilkS")
    L += fp_rect(-1.85, -8.45, 1.85, 8.45, "F.CrtYd", 0.05)
    L.append(fp_circle(-2.2, -7.0, 0.35, "F.SilkS"))
    for i in range(8):
        L.append(pad_smd(i+1, 0, -7.0 + 2.0*i, 2.6, 1.6, "F"))
    write_fp("Display_PH2.0_8P", L)

    # --- Electret capsule dia6 TH, pins 2.54 apart tangential to mic tab.
    # Pin spacing/polarity of GMI6027P-2C44DB not verified against a datasheet
    # drawing in refs; flagged in README. Pin1 = +, pin2 = - (case).
    u = tab_dir(288.0); n = (-u[1], u[0])
    L = fp_header("Electret_6mm_TH", "F.Cu", attr="through_hole",
                  descr="electret capsule dia6x2.7 TH, pins 2.54 tangential, pin1=+ (VERIFY)")
    L.append(fp_text("reference", "REF**", 0, -4.2, "F.SilkS", 1.0))
    L.append(fp_text("value", "MIC", 0, 4.2, "F.Fab", 1.0))
    L.append(fp_circle(0, 0, 3.1, "F.SilkS"))
    L.append(fp_circle(0, 0, 3.4, "F.CrtYd", 0.05))
    p1 = (1.27*n[0], 1.27*n[1]); p2 = (-1.27*n[0], -1.27*n[1])
    L.append(pad_th(1, p1[0], p1[1], 1.6, 1.6, 0.8))
    L.append(pad_th(2, p2[0], p2[1], 1.6, 1.6, 0.8))
    L.append(fp_text("user", "+", p1[0]*1.9, p1[1]*1.9, "F.SilkS", 1.2))
    write_fp("Electret_6mm_TH", L)

    # --- DS18B20 TO-92 TH, pads tangential to temp tab, body outward (+u).
    # Pin order viewed from flat side: 1 GND, 2 DQ, 3 VDD. Flat side faces
    # outward (toward vent); verify against UMW part marking before soldering.
    u = tab_dir(144.0); n = (-u[1], u[0])
    L = fp_header("DS18B20_TO92_TH", "F.Cu", attr="through_hole",
                  descr="DS18B20 TO-92 TH, 2.54 pitch tangential, body toward vent")
    L.append(fp_text("reference", "REF**", -u[0]*4.5, -u[1]*4.5, "F.SilkS", 1.0))
    L.append(fp_text("value", "DS18B20", 0, 0, "F.Fab", 0.8))
    # body outline: 4.6 wide (tangential) x 3.6 (radial), centre at +2.6u
    bc = (2.6*u[0], 2.6*u[1])
    corners = []
    for (dr, dn) in [(-1.8, -2.3), (-1.8, 2.3), (1.8, 2.3), (1.8, -2.3)]:
        corners.append((bc[0] + dr*u[0] + dn*n[0], bc[1] + dr*u[1] + dn*n[1]))
    for i in range(4):
        a, b = corners[i], corners[(i+1) % 4]
        L.append(fp_line(a[0], a[1], b[0], b[1], "F.SilkS"))
    # flat-side mark: line along outward face
    a = (bc[0] + 1.8*u[0] - 2.3*n[0], bc[1] + 1.8*u[1] - 2.3*n[1])
    b = (bc[0] + 1.8*u[0] + 2.3*n[0], bc[1] + 1.8*u[1] + 2.3*n[1])
    L.append(fp_line(a[0], a[1], b[0], b[1], "F.SilkS", 0.25))
    for i, dn in enumerate([-2.54, 0.0, 2.54]):
        L.append(pad_th(i+1, dn*n[0], dn*n[1], 1.6, 1.6, 0.8))
    write_fp("DS18B20_TO92_TH", L)

    # --- Test point, dia1.0 pad on B.Cu
    L = fp_header("TestPoint_1.0mm_B", "B.Cu", descr="test point dia1.0 B.Cu, do not populate")
    L.append(fp_text("reference", "REF**", 0, -1.1, "B.SilkS", 0.7, mirror=True))
    L.append(fp_text("value", "TP", 0, 1.1, "B.Fab", 0.7, mirror=True))
    L.append(fp_circle(0, 0, 0.75, "B.SilkS", 0.1))
    L.append(pad_smd(1, 0, 0, 1.0, 1.0, "B", "circle"))
    write_fp("TestPoint_1.0mm_B", L)

    # --- Mounting hole M2 NPTH dia2.2
    L = fp_header("MountingHole_M2_2.2mm", "F.Cu", attr="through_hole",
                  descr="M2 mounting hole NPTH dia2.2")
    L.append(fp_text("reference", "REF**", 0, -2.0, "F.SilkS", 0.8))
    L.append(fp_text("value", "M2", 0, 2.0, "F.Fab", 0.8))
    L.append(fp_circle(0, 0, 1.6, "F.SilkS"))
    L.append(fp_circle(0, 0, 1.6, "B.SilkS"))
    L.append('  (pad "" np_thru_hole circle (at 0 0) (size 2.2 2.2) (drill 2.2)'
             ' (layers "*.Cu" "*.Mask"))')
    write_fp("MountingHole_M2_2.2mm", L)

    # --- Fiducial B.Cu
    L = fp_header("Fiducial_B", "B.Cu", descr="fiducial dia1.0 mask opening dia2.0")
    L.append(fp_text("reference", "REF**", 0, -1.6, "B.SilkS", 0.7, mirror=True))
    L.append(fp_text("value", "FID", 0, 1.6, "B.Fab", 0.7, mirror=True))
    L.append('  (pad "" smd circle (at 0 0) (size 1.0 1.0)'
             ' (layers "B.Cu" "B.Mask") (solder_mask_margin 0.5))')
    write_fp("Fiducial_B", L)

# ----------------------------------------------------------------------------
# Symbols + schematic (label-driven)
# ----------------------------------------------------------------------------
def symbol_geometry(c):
    left = [p for p in c["pins"] if p[4] == "L"]
    right = [p for p in c["pins"] if p[4] == "R"]
    rows = max(len(left), len(right), 1)
    w = 15.24 if max(len(left), len(right)) > 2 else 7.62
    if c["ref"].startswith("TP"):
        w = 7.62
    h = rows * 2.54 + 2.54
    pinpos = {}
    for i, p in enumerate(left):
        pinpos[p[0]] = (-w/2 - 2.54, h/2 - 2.54*(i+1), 0, "L")
    for i, p in enumerate(right):
        pinpos[p[0]] = (w/2 + 2.54, h/2 - 2.54*(i+1), 180, "R")
    return w, h, pinpos

def symbol_def(c, lib_prefix=""):
    w, h, pinpos = symbol_geometry(c)
    name = c["ref"] + "_" + "".join(ch if ch.isalnum() else "_" for ch in c["value"])
    c["sym_name"] = name
    L = [f'    (symbol "{lib_prefix}{name}" (pin_names (offset 1.016)) (in_bom yes) (on_board yes)']
    L.append(f'      (property "Reference" "{c["ref"][0]}" (at 0 {h/2+1.27:.2f} 0)'
             f' (effects (font (size 1.27 1.27))))')
    L.append(f'      (property "Value" "{c["value"]}" (at 0 {-h/2-1.27:.2f} 0)'
             f' (effects (font (size 1.27 1.27))))')
    L.append(f'      (property "Footprint" "{c["footprint"]}" (at 0 0 0)'
             f' (effects (font (size 1.27 1.27)) hide))')
    L.append(f'      (property "Datasheet" "" (at 0 0 0)'
             f' (effects (font (size 1.27 1.27)) hide))')
    L.append(f'      (symbol "{name}_0_1"')
    L.append(f'        (rectangle (start {-w/2:.2f} {h/2:.2f}) (end {w/2:.2f} {-h/2:.2f})'
             f' (stroke (width 0.254) (type default)) (fill (type background)))')
    L.append('      )')
    L.append(f'      (symbol "{name}_1_1"')
    for p in c["pins"]:
        x, y, ang, side = pinpos[p[0]]
        L.append(f'        (pin {p[3]} line (at {x:.2f} {y:.2f} {ang}) (length 2.54)'
                 f' (name "{p[1]}" (effects (font (size 1.016 1.016))))'
                 f' (number "{p[0]}" (effects (font (size 1.016 1.016)))))')
    L.append('      )')
    L.append('    )')
    return L

PWR_FLAG = dict(ref="#FLG", value="PWR_FLAG", footprint="",
                pins=[P(1, "~", None, "power_out", "R")])

def pwr_flag_def(lib_prefix=""):
    return [f'    (symbol "{lib_prefix}PWR_FLAG" (power) (pin_names (offset 0)) (in_bom no) (on_board yes)',
            '      (property "Reference" "#FLG" (at 0 3.81 0) (effects (font (size 1.27 1.27)) hide))',
            '      (property "Value" "PWR_FLAG" (at 0 3.81 0) (effects (font (size 1.27 1.27))))',
            '      (property "Footprint" "" (at 0 0 0) (effects (font (size 1.27 1.27)) hide))',
            '      (property "Datasheet" "" (at 0 0 0) (effects (font (size 1.27 1.27)) hide))',
            '      (symbol "PWR_FLAG_0_1"',
            '        (polyline (pts (xy 0 0) (xy 0 2.54)) (stroke (width 0) (type default)) (fill (type none)))',
            '        (polyline (pts (xy -1.27 2.54) (xy 0 3.81) (xy 1.27 2.54))'
            ' (stroke (width 0) (type default)) (fill (type none)))',
            '      )',
            '      (symbol "PWR_FLAG_1_1"',
            '        (pin power_out line (at 0 0 90) (length 0) (name "~"'
            ' (effects (font (size 1.27 1.27)))) (number "1" (effects (font (size 1.27 1.27)))))',
            '      )',
            '    )']

def make_symbol_lib():
    L = ['(kicad_symbol_lib (version 20220914) (generator starboy-gen)']
    for c in COMPS:
        L += [s[4:] if s.startswith("    ") else s for s in symbol_def(c)]
    L += [s[4:] if s.startswith("    ") else s for s in pwr_flag_def()]
    L.append(')')
    with open(os.path.join(ROOT, "starboy.kicad_sym"), "w") as f:
        f.write("\n".join(L) + "\n")

def make_schematic():
    sheet_uuid = U()
    L = ['(kicad_sch (version 20230121) (generator starboy-gen)',
         f'  (uuid "{sheet_uuid}")',
         '  (paper "A3")',
         '  (title_block (title "starboy-diy v2 carrier") (rev "v2")'
         ' (company "starboy-diy")'
         ' (comment 1 "Label-driven schematic; net names match PCB exactly.")'
         ' (comment 2 "Display J1: Waveshare GC9A01 pinout ONLY - check module."))',
         '  (lib_symbols']
    for c in COMPS:
        L += symbol_def(c, lib_prefix="starboy:")
    L += pwr_flag_def(lib_prefix="starboy:")
    L.append('  )')
    notes = [
        (15, 25, "starboy-diy v2 carrier - XIAO ESP32-C3 + GC9A01 + QMI8658A + MAX4467 + DS18B20"),
        (15, 32, "Firmware pin map unchanged: DIN=D10 CLK=D8 CS=D3 DC=D6 BL=D2, SDA=D4 SCL=D5, DQ=D7, MIC=D1"),
        (15, 39, "Mic gain = 1 + RFB/RIN = 1 + 100k/2k = 51 (34 dB), AC only (C8 blocks DC gain)"),
        (15, 46, "No power switch by design: JST disconnect = off (a switch in BAT+ would block USB charging)"),
        (255, 25, "J1 DISPLAY (Waveshare pinout - CHECK MODULE)"),
        (255, 100, "U2 IMU + I2C"),
        (30, 165, "BATTERY / POWER"),
        (255, 190, "TEMP SENSOR (144deg tab)"),
        (30, 185, "MIC PREAMP (gain 51)"),
        (160, 185, "MIC CAPSULE (288deg tab)"),
        (285, 245, "TEST POINTS (B.Cu)"),
    ]
    for x, y, t in notes:
        L.append(f'  (text "{t}" (at {x} {y} 0) (effects (font (size 2.2 2.2)) (justify left)) (uuid "{U()}"))')
    for c in COMPS:
        w, h, pinpos = symbol_geometry(c)
        sx, sy = c["sch"]
        L.append(f'  (symbol (lib_id "starboy:{c["sym_name"]}") (at {sx} {sy} 0) (unit 1)'
                 f' (in_bom {"yes" if c["bom"] else "no"}) (on_board yes) (dnp no)'
                 f' (uuid "{U()}")')
        L.append(f'    (property "Reference" "{c["ref"]}" (at {sx} {sy-h/2-3.5:.2f} 0)'
                 f' (effects (font (size 1.27 1.27))))')
        L.append(f'    (property "Value" "{c["value"]}" (at {sx} {sy+h/2+3.5:.2f} 0)'
                 f' (effects (font (size 1.27 1.27))))')
        L.append(f'    (property "Footprint" "{c["footprint"]}" (at {sx} {sy} 0)'
                 f' (effects (font (size 1.27 1.27)) hide))')
        L.append(f'    (property "Datasheet" "" (at {sx} {sy} 0)'
                 f' (effects (font (size 1.27 1.27)) hide))')
        for p in c["pins"]:
            L.append(f'    (pin "{p[0]}" (uuid "{U()}"))')
        L.append(f'    (instances (project "starboy-carrier" (path "/{sheet_uuid}"'
                 f' (reference "{c["ref"]}") (unit 1) (value "{c["value"]}")'
                 f' (footprint "{c["footprint"]}"))))')
        L.append('  )')
        for p in c["pins"]:
            px, py, ang, side = pinpos[p[0]]
            ax, ay = sx + px, sy - py     # schematic coords, y down
            if p[2] is None:
                L.append(f'  (no_connect (at {ax:.2f} {ay:.2f}) (uuid "{U()}"))')
                continue
            ex = ax - 5.08 if side == "L" else ax + 5.08
            L.append(f'  (wire (pts (xy {ax:.2f} {ay:.2f}) (xy {ex:.2f} {ay:.2f}))'
                     f' (stroke (width 0) (type default)) (uuid "{U()}"))')
            just = "right" if side == "L" else "left"
            L.append(f'  (label "{p[2]}" (at {ex:.2f} {ay:.2f} 0)'
                     f' (effects (font (size 1.27 1.27)) (justify {just} bottom))'
                     f' (uuid "{U()}"))')
    # power flags for nets with no power_out pin (GND, BAT+)
    for i, net in enumerate(["GND", "BAT+"]):
        sx, sy = 40 + 30*i, 200
        L.append(f'  (symbol (lib_id "starboy:PWR_FLAG") (at {sx} {sy} 0) (unit 1)'
                 f' (in_bom no) (on_board yes) (dnp no) (uuid "{U()}")')
        L.append(f'    (property "Reference" "#FLG0{i+1}" (at {sx} {sy-3.81} 0)'
                 f' (effects (font (size 1.27 1.27)) hide))')
        L.append(f'    (property "Value" "PWR_FLAG" (at {sx} {sy-3.81} 0)'
                 f' (effects (font (size 1.27 1.27))))')
        L.append(f'    (property "Footprint" "" (at {sx} {sy} 0)'
                 f' (effects (font (size 1.27 1.27)) hide))')
        L.append(f'    (property "Datasheet" "" (at {sx} {sy} 0)'
                 f' (effects (font (size 1.27 1.27)) hide))')
        L.append(f'    (pin "1" (uuid "{U()}"))')
        L.append(f'    (instances (project "starboy-carrier" (path "/{sheet_uuid}"'
                 f' (reference "#FLG0{i+1}") (unit 1) (value "PWR_FLAG") (footprint ""))))')
        L.append('  )')
        L.append(f'  (wire (pts (xy {sx} {sy}) (xy {sx} {sy+5.08}))'
                 f' (stroke (width 0) (type default)) (uuid "{U()}"))')
        L.append(f'  (label "{net}" (at {sx} {sy+5.08} 0)'
                 f' (effects (font (size 1.27 1.27)) (justify left bottom)) (uuid "{U()}"))')
    L.append('  (sheet_instances (path "/" (page "1")))')
    L.append(')')
    with open(os.path.join(ROOT, "starboy-carrier.kicad_sch"), "w") as f:
        f.write("\n".join(L) + "\n")

# ----------------------------------------------------------------------------
# PCB build + A* autorouter (2 layer, grid 0.2mm)
# ----------------------------------------------------------------------------
GRID = 0.1
GX0, GY0, GN = -28.05, -28.05, 562   # grid origin / size (cells per axis)
CLEAR = 0.15
VIA_D, VIA_DRILL = 0.6, 0.3

def cell_xy(i, j):
    return (GX0 + i*GRID, GY0 + j*GRID)
def xy_cell(x, y):
    return (round((x-GX0)/GRID), round((y-GY0)/GRID))

# via keepout rectangles (x1,y1,x2,y2): XIAO body, display tab, antenna, bodies
VIA_KEEPOUTS = [(-20.6, -9.0, 0.6, 9.0),      # under XIAO (JTAG/centre pad)
                (14.4, -8.6, 18.6, 8.6),       # display solder tab row
                (0.8, -3.6, 5.6, 3.6),         # XIAO antenna keepout (also tracks)
                (4.0, -10.0, 8.0, -6.0),       # QMI body
                (-2.2, 10.3, 2.2, 14.7),       # MAX body
                (7.0, 2.5, 13.5, 9.5)]         # JST body approx
ANTENNA_RECT = (0.8, -3.6, 5.6, 3.6)
XIAO_RECT = (-20.6, -9.0, 0.6, 9.0)

class Router:
    def __init__(self, pads):
        # pads: list of dicts {ref,num,net,x,y,w,h,angle,layers:set(0=F,1=B),th}
        self.pads = pads
        # Hand-placed escape stubs for pads the sequential router walls
        # off (verified clear of neighbouring pads; other nets route
        # around them as obstacles).
        self.segments = [
            ("MIC_BIAS", 1, 1.137, 13.475, 2.6, 13.475, 0.25),
            ("MIC_BIAS", 1, 2.6, 13.475, 2.6, 15.0, 0.25),
            ("MIC_BIAS", 1, 2.6, 15.0, 3.675, 15.0, 0.25),
            ("3V3", 1, 4.85, -7.25, 3.4, -7.25, 0.3),
            ("3V3", 1, 3.4, -7.25, 3.4, -10.5, 0.3),
            ("3V3", 1, 3.4, -10.5, 4.025, -11.5, 0.3),
            ("3V3", 1, 6.6, -7.0, 6.6, -5.5, 0.3),
            ("3V3", 1, 6.6, -5.5, 8.775, -5.5, 0.3),
            ("3V3", 1, 8.775, -5.5, 8.775, -4.2, 0.3),
            ("3V3", 1, 3.4, -7.25, 3.4, -5.5, 0.3),
            ("3V3", 0, 3.4, -5.5, 6.6, -5.5, 0.3),
            ("3V3", 1, 5.6, -9.0, 5.3, -10.2, 0.3),
            ("3V3", 0, 5.3, -10.2, 7.175, -10.2, 0.3),
            ("3V3", 0, 7.175, -10.2, 7.175, -5.5, 0.3),
            ("GND", 1, 1.137, 11.525, 2.6, 11.525, 0.3),
            ("GND", 1, -1.137, 12.825, -2.6, 12.825, 0.3),
            ("GND", 1, 7.35, -8.75, 8.6, -8.75, 0.3),
            ("GND", 1, 2.375, -11.5, 0.0, -11.5, 0.3),
            ("GND", 1, 0.0, -11.5, 0.0, -13.5, 0.3),
            ("MIC_INM", 1, -1.675, 10.3, -1.675, 11.0, 0.25),
            ("MIC_INM", 1, -1.675, 11.0, 0.15, 11.0, 0.25),
            ("MIC_INM", 1, 0.15, 11.0, 0.15, 12.825, 0.25),
            ("MIC_INM", 1, 0.15, 12.825, 1.137, 12.825, 0.25),
            ("MIC_INP", 1, 1.137, 12.175, 2.3, 12.175, 0.25),
            ("MIC_INP", 1, 2.3, 12.175, 2.3, 13.0, 0.25),
            ("MIC_INP", 1, 2.3, 13.0, 7.5, 13.0, 0.25),
            ("MIC_INP", 1, 7.5, 13.0, 7.5, 12.675, 0.25),
            ("SCL", 1, 6.1, -9.0, 6.1, -10.8, 0.25),
            ("SCL", 0, 6.1, -10.8, 1.5, -10.8, 0.25),
            ("INT2", 1, 4.85, -7.75, 4.2, -7.75, 0.25),
            ("INT2", 1, 4.2, -7.75, 4.2, -10.6, 0.25),
            ("INT2", 1, 4.2, -10.6, 4.85, -10.6, 0.25),
            ("INT2", 1, 4.85, -10.6, 4.85, -14.5, 0.25),
            ("INT2", 1, 4.85, -14.5, 5.5, -14.5, 0.25),
            ("INT2", 1, 5.5, -14.5, 5.5, -15.5, 0.25),
        ]
        self.vias = [("GND", 2.6, 11.525), ("GND", -2.6, 12.825),
                     ("GND", 8.6, -8.75), ("GND", 0.0, -13.5),
                     ("3V3", 5.3, -10.2), ("3V3", 7.175, -5.5), ("3V3", 6.6, -5.5), ("3V3", 3.4, -5.5), ("SCL", 6.1, -10.8), ("SCL", 1.5, -10.8)]
        self.inside = [bytearray(GN) for _ in range(GN)]
        for j in range(GN):
            for i in range(GN):
                x, y = cell_xy(i, j)
                if inside_board(x, y, inset=0.42):
                    self.inside[j][i] = 1
        # hole obstacles (mount holes + NPTH): both layers, radius
        self.holes = [(x, y, 1.1) for (x, y) in MOUNT_HOLES]
        self.edge_pen = bytearray(GN*GN)
        for j in range(GN):
            for i in range(GN):
                if self.inside[j][i]:
                    x, y = cell_xy(i, j)
                    if not inside_board(x, y, inset=0.85):
                        self.edge_pen[j*GN+i] = 1
        self.base_blocked = bytearray(GN*GN)
        self.base_via = bytearray(GN*GN)
        for j in range(GN):
            row = self.inside[j]
            base = j*GN
            for i in range(GN):
                if not row[i]:
                    self.base_blocked[base+i] = 1
                    self.base_via[base+i] = 1
        x1, y1, x2, y2 = ANTENNA_RECT
        i0, j0 = xy_cell(x1-0.4, y1-0.4); i1, j1 = xy_cell(x2+0.4, y2+0.4)
        for j in range(j0, j1+1):
            for i in range(i0, i1+1):
                self.base_blocked[j*GN+i] = 1
                self.base_via[j*GN+i] = 1
        for (x1, y1, x2, y2) in VIA_KEEPOUTS:
            i0, j0 = xy_cell(x1-0.35, y1-0.35); i1, j1 = xy_cell(x2+0.35, y2+0.35)
            for j in range(max(0, j0), min(GN, j1+1)):
                for i in range(max(0, i0), min(GN, i1+1)):
                    self.base_via[j*GN+i] = 1

    def _mark_disc(self, blocked, cx, cy, r, layers):
        i0, j0 = xy_cell(cx-r, cy-r); i1, j1 = xy_cell(cx+r, cy+r)
        for j in range(max(0, j0), min(GN, j1+1)):
            for i in range(max(0, i0), min(GN, i1+1)):
                x, y = cell_xy(i, j)
                if math.hypot(x-cx, y-cy) <= r:
                    for ly in layers:
                        blocked[ly][j*GN+i] = 1

    def _mark_rect(self, blocked, cx, cy, w, h, ang_deg, infl, layers):
        a = math.radians(ang_deg); ca, sa = math.cos(a), math.sin(a)
        R = math.hypot(w, h)/2 + infl + GRID
        i0, j0 = xy_cell(cx-R, cy-R); i1, j1 = xy_cell(cx+R, cy+R)
        for j in range(max(0, j0), min(GN, j1+1)):
            for i in range(max(0, i0), min(GN, i1+1)):
                x, y = cell_xy(i, j)
                dx, dy = x-cx, y-cy
                lx = dx*ca + dy*sa; ly = -dx*sa + dy*ca
                if abs(lx) <= w/2 + infl and abs(ly) <= h/2 + infl:
                    for ly2 in layers:
                        blocked[ly2][j*GN+i] = 1

    def _mark_segment(self, blocked, x1, y1, x2, y2, r, layers):
        length = math.hypot(x2-x1, y2-y1)
        steps = max(1, int(length/0.1))
        for k in range(steps+1):
            t = k/steps
            self._mark_disc(blocked, x1+(x2-x1)*t, y1+(y2-y1)*t, r, layers)

    def build_masks(self, net, width, extra_clear_nets=None):
        """blocked[2] for track centreline; via_blocked for via centres."""
        infl = CLEAR + width/2 + 0.05     # + grid corner-cut margin
        blocked = [bytearray(self.base_blocked), bytearray(self.base_blocked)]
        via_blocked = bytearray(self.base_via)
        # pads of other nets (+ NC pads)
        for p in self.pads:
            if p["net"] == net:
                continue
            self._mark_rect(blocked, p["x"], p["y"], p["w"], p["h"],
                            p["angle"],
                            infl + (0.1 if p["net"] in (None, "NC", "") else 0.0),
                            p["layers"])
            # via must clear every pad (incl. own net pads: via in pad = bad)
            self._mark_rect([via_blocked], p["x"], p["y"], p["w"], p["h"],
                            p["angle"], CLEAR + VIA_D/2 + 0.03, [0])
        for p in self.pads:
            if p["net"] == net:
                self._mark_rect([via_blocked], p["x"], p["y"], p["w"], p["h"],
                                p["angle"], CLEAR + VIA_D/2 + 0.03, [0])
        # holes
        for (hx, hy, hr) in self.holes:
            self._mark_disc(blocked, hx, hy, hr + infl + 0.15, [0, 1])
            self._mark_disc([via_blocked], hx, hy, hr + CLEAR + VIA_D/2, [0])
        # existing tracks/vias of other nets
        for (n, ly, x1, y1, x2, y2, w) in self.segments:
            if n == net:
                continue
            extra = 0.15 if (extra_clear_nets and n in extra_clear_nets) else 0.0
            self._mark_segment(blocked, x1, y1, x2, y2,
                               CLEAR + width/2 + w/2 + 0.05 + extra, [ly])
            self._mark_segment([via_blocked], x1, y1, x2, y2,
                               CLEAR + VIA_D/2 + w/2 + 0.03, [0])
        for (n, vx, vy) in self.vias:
            if n == net:
                continue
            self._mark_disc(blocked, vx, vy, CLEAR + width/2 + VIA_D/2 + 0.05, [0, 1])
            self._mark_disc([via_blocked], vx, vy, CLEAR + VIA_D + 0.03, [0])
        return blocked, via_blocked

    def target_cells(self, net, routed_pads):
        """Cells that count as 'connected to existing net copper'."""
        tgt = [set(), set()]
        for p in routed_pads:
            i0, j0 = xy_cell(p["x"]-p["w"]/2, p["y"]-p["h"]/2)
            i1, j1 = xy_cell(p["x"]+p["w"]/2, p["y"]+p["h"]/2)
            a = math.radians(p["angle"]); ca, sa = math.cos(a), math.sin(a)
            for j in range(max(0, j0), min(GN, j1+1)):
                for i in range(max(0, i0), min(GN, i1+1)):
                    x, y = cell_xy(i, j)
                    dx, dy = x-p["x"], y-p["y"]
                    if abs(dx*ca+dy*sa) <= p["w"]/2 and abs(-dx*sa+dy*ca) <= p["h"]/2:
                        for ly in p["layers"]:
                            tgt[ly].add(j*GN+i)
        # fixed stubs (first 30) only count as target copper when their
        # stub component touches a routed pad; otherwise a branch could
        # "connect" to its own stub island
        stub_idx = [k for k, sg in enumerate(self.segments[:30])
                    if sg[0] == net]
        def _sd(px, py, sg):
            dx, dy = sg[4]-sg[2], sg[5]-sg[3]
            t = 0.0 if dx == dy == 0 else max(0.0, min(1.0,
                ((px-sg[2])*dx + (py-sg[3])*dy) / (dx*dx + dy*dy)))
            return math.hypot(px-(sg[2]+t*dx), py-(sg[3]+t*dy))
        live_stub = set()
        changed = True
        while changed:
            changed = False
            for k in stub_idx:
                if k in live_stub:
                    continue
                sg = self.segments[k]
                if any(_sd(p["x"], p["y"], sg) < 0.3 for p in routed_pads) or \
                   any(_sd(sg[2], sg[3], self.segments[m]) < 0.3 or
                       _sd(sg[4], sg[5], self.segments[m]) < 0.3
                       for m in live_stub):
                    live_stub.add(k); changed = True
        for k, (n, ly, x1, y1, x2, y2, w) in enumerate(self.segments):
            if n != net:
                continue
            if k < 30 and k not in live_stub:
                continue
            length = math.hypot(x2-x1, y2-y1)
            steps = max(1, int(length/0.1))
            for k in range(steps+1):
                t = k/steps
                i, j = xy_cell(x1+(x2-x1)*t, y1+(y2-y1)*t)
                if 0 <= i < GN and 0 <= j < GN:
                    tgt[ly].add(j*GN+i)
        for (n, vx, vy) in self.vias:
            if n == net:
                i, j = xy_cell(vx, vy)
                tgt[0].add(j*GN+i); tgt[1].add(j*GN+i)
        return tgt

    def route_branch(self, net, width, start_pad, routed_pads, penalty=None,
                     extra_clear_nets=None, use_segment_targets=True):
        blocked, via_blocked = self.build_masks(net, width, extra_clear_nets)
        tgt = self.target_cells(net, routed_pads) if use_segment_targets \
            else self.target_cells("__none__", routed_pads)
        si, sj = xy_cell(start_pad["x"], start_pad["y"])
        # heuristic anchor points: routed pad centres
        anchors = [(p["x"], p["y"]) for p in routed_pads]
        def heur(i, j):
            x, y = cell_xy(i, j)
            return min(math.hypot(x-ax, y-ay) for ax, ay in anchors)
        # A* state (i,j,layer)
        openh = []
        gscore = {}
        came = {}
        for ly in start_pad["layers"]:
            st = (si, sj, ly)
            gscore[st] = 0.0
            heapq.heappush(openh, (heur(si, sj), 0.0, st))
        goal = None
        dirs = [(1, 0, 1.0), (-1, 0, 1.0), (0, 1, 1.0), (0, -1, 1.0),
                (1, 1, 1.414), (1, -1, 1.414), (-1, 1, 1.414), (-1, -1, 1.414)]
        while openh:
            f, g, st = heapq.heappop(openh)
            if g > gscore.get(st, 1e18) + 1e-9:
                continue
            i, j, ly = st
            if (j*GN+i) in tgt[ly] and g > 1.0:
                goal = st
                break
            # via
            if not via_blocked[j*GN+i]:
                nst = (i, j, 1-ly)
                ng = g + 1.4 + (3.0 if self.edge_pen[j*GN+i] else 0.0)
                if ng < gscore.get(nst, 1e18):
                    gscore[nst] = ng; came[nst] = st
                    heapq.heappush(openh, (ng + heur(i, j), ng, nst))
            for di, dj, dc in dirs:
                ni, nj = i+di, j+dj
                if not (0 <= ni < GN and 0 <= nj < GN):
                    continue
                if blocked[ly][nj*GN+ni]:
                    continue
                if di and dj and (blocked[ly][j*GN+ni] or blocked[ly][nj*GN+i]):
                    continue   # no diagonal corner cutting
                x, y = cell_xy(ni, nj)
                pen = penalty(x, y) if penalty else 1.0
                if self.edge_pen[nj*GN+ni]:
                    pen *= 4.0
                # prefer not to run under the XIAO module (masked, but keep
                # exposed-copper risk area clear where possible)
                if XIAO_RECT[0] <= x <= XIAO_RECT[2] and XIAO_RECT[1] <= y <= XIAO_RECT[3]:
                    pen *= 2.5
                ng = g + dc*GRID*pen
                nst = (ni, nj, ly)
                if ng < gscore.get(nst, 1e18):
                    gscore[nst] = ng; came[nst] = st
                    heapq.heappush(openh, (ng + heur(ni, nj), ng, nst))
        if goal is None:
            return False
        # reconstruct
        path = [goal]
        while path[-1] in came:
            path.append(came[path[-1]])
        path.reverse()
        # emit segments + vias, merging collinear runs
        pts = [(start_pad["x"], start_pad["y"], path[0][2])]
        for (i, j, ly) in path:
            x, y = cell_xy(i, j)
            pts.append((x, y, ly))
        # simplify: drop points that don't change direction/layer
        simp = [pts[0]]
        for k in range(1, len(pts)-1):
            x0, y0, l0 = simp[-1]; x1, y1, l1 = pts[k]; x2, y2, l2 = pts[k+1]
            if l1 != l0 or l2 != l1:
                simp.append(pts[k]); continue
            cross = (x1-x0)*(y2-y1) - (y1-y0)*(x2-x1)
            if abs(cross) > 1e-6:
                simp.append(pts[k])
        simp.append(pts[-1])
        # extend into a routed pad centre so the endpoint truly overlaps
        ex, ey, el = simp[-1]
        for p in routed_pads:
            if el in p["layers"] and abs(ex-p["x"]) <= p["w"]/2 + 0.3 \
                    and abs(ey-p["y"]) <= p["h"]/2 + 0.3:
                if math.hypot(ex-p["x"], ey-p["y"]) > 0.05:
                    simp.append((p["x"], p["y"], el))
                break
        for k in range(len(simp)-1):
            x1, y1, l1 = simp[k]; x2, y2, l2 = simp[k+1]
            if l1 != l2:
                self.vias.append((net, x1, y1))
                continue
            if math.hypot(x2-x1, y2-y1) < 1e-6:
                continue
            self.segments.append((net, l1, x1, y1, x2, y2, width))
        return True

    def branch_width(self, width, pad):
        # taper power branches into fine-pitch pads (QMI LGA, SOT-23-8):
        # a 0.5mm track cannot clear adjacent pads at 0.5/0.65mm pitch.
        if min(pad["w"], pad["h"]) < 0.55:
            return min(width, 0.3)
        if pad["ref"] == "U4":
            return min(width, 0.35)   # thermal-slot bridge crossing
        return width

    def route_net(self, net, width, penalty=None, extra_clear_nets=None):
        pads = [p for p in self.pads if p["net"] == net]
        if len(pads) < 2:
            return []
        # seed with the XIAO pad if present (hardest escape), else hub-nearest
        seed_ref = {"3V3": "J1", "GND": "J2", "MIC_OUT": "U3",
                    "MIC_INM": "U3", "MIC_INP": "U3",
                    "MIC_BIAS": "U3"}.get(net, "U1")
        u1 = [p for p in pads if p["ref"] == seed_ref]
        routed = [u1[0]] if u1 else \
            [min(pads, key=lambda p: math.hypot(p["x"]-4, p["y"]))]
        # pads already joined to the seed by hand-placed stub segments
        # count as routed (stub corridors may be inside other-pad
        # inflation, so A* cannot always traverse them)
        stub_segs = [sg for sg in self.segments[:30] if sg[0] == net]
        def seg_dist(px, py, sg):
            _, _, x1, y1, x2, y2, _ = sg
            dx, dy = x2-x1, y2-y1
            t = 0.0 if dx == dy == 0 else max(0.0, min(1.0,
                ((px-x1)*dx + (py-y1)*dy) / (dx*dx + dy*dy)))
            return math.hypot(px-(x1+t*dx), py-(y1+t*dy))
        changed = True
        while changed:
            changed = False
            for p in pads:
                if p in routed:
                    continue
                for sg in stub_segs:
                    if seg_dist(p["x"], p["y"], sg) < 0.3 and any(
                            seg_dist(q["x"], q["y"], sg) < 0.3
                            or any(seg_dist(sg[2], sg[3], s2) < 0.3 or
                                   seg_dist(sg[4], sg[5], s2) < 0.3
                                   for s2 in stub_segs
                                   if any(seg_dist(q["x"], q["y"], s2) < 0.3
                                          for q in routed))
                            for q in routed):
                        routed.append(p); changed = True; break
        # stub components not touching the seed: route seed -> stub pad
        for p in list(pads):
            if p in routed:
                continue
            if any(seg_dist(p["x"], p["y"], sg) < 0.3 for sg in stub_segs):
                if self.route_branch(net, self.branch_width(width, routed[0]),
                                     routed[0], [p], penalty,
                                     extra_clear_nets):
                    routed.append(p)
        failed = []
        remaining = [p for p in pads if p not in routed]
        while remaining:
            def dmin(p):
                return min(math.hypot(p["x"]-q["x"], p["y"]-q["y"]) for q in routed)
            remaining.sort(key=dmin)
            p = remaining.pop(0)
            ok = self.route_branch(net, self.branch_width(width, p), p, routed,
                                   penalty, extra_clear_nets)
            routed.append(p)
            if not ok:
                failed.append(p)
        return failed

    def retry_failed(self, plan, failed_map):
        """Second pass over failed branches, target = all other pads of net."""
        still = {}
        for net, width, pen, extra in plan:
            for p in failed_map.get(net, []):
                seed_ref = {"3V3": "J1", "GND": "J2", "MIC_OUT": "U3",
                    "MIC_INM": "U3", "MIC_INP": "U3",
                    "MIC_BIAS": "U3"}.get(net, "U1")
                seed = [q for q in self.pads if q["net"] == net
                        and q["ref"] == seed_ref]
                if not seed:
                    seed = [min((q for q in self.pads if q["net"] == net),
                                key=lambda q: math.hypot(q["x"]-4, q["y"]))]
                if seed[0] is p:
                    seed = [q for q in self.pads if q["net"] == net
                            and q is not p][:1]
                ok = self.route_branch(net, self.branch_width(width, p), p,
                                       seed, pen, extra,
                                       use_segment_targets=False)
                if not ok:
                    still.setdefault(net, []).append(p)
        return still

def make_pcb():
    import pcbnew
    board = pcbnew.BOARD()
    ds = board.GetDesignSettings()
    ds.SetCopperLayerCount(2)
    ds.SetBoardThickness(pcbnew.FromMM(1.0))
    ds.m_MinClearance = pcbnew.FromMM(CLEAR)
    ds.m_TrackMinWidth = pcbnew.FromMM(0.2)
    ds.m_ViasMinSize = pcbnew.FromMM(VIA_D)
    ds.m_CopperEdgeClearance = pcbnew.FromMM(0.3)
    ds.m_SilkClearance = pcbnew.FromMM(0.1)
    ds.m_MinSilkTextHeight = pcbnew.FromMM(0.6)
    ds.m_NetSettings.m_DefaultNetClass.SetClearance(pcbnew.FromMM(CLEAR))
    ds.m_NetSettings.m_DefaultNetClass.SetTrackWidth(pcbnew.FromMM(0.25))
    ds.m_NetSettings.m_DefaultNetClass.SetViaDiameter(pcbnew.FromMM(VIA_D))
    ds.m_NetSettings.m_DefaultNetClass.SetViaDrill(pcbnew.FromMM(VIA_DRILL))

    # nets
    net_objs = {}
    def net_obj(name):
        if name not in net_objs:
            n = pcbnew.NETINFO_ITEM(board, name)
            board.Add(n)
            net_objs[name] = n
        return net_objs[name]
    for c in COMPS:
        for p in c["pins"]:
            if p[2]:
                net_obj(p[2])

    # footprints
    pad_records = []
    placed = {}
    for c in COMPS:
        lib, name = c["footprint"].split(":")
        libpath = os.path.join(ROOT, "starboy.pretty") if lib == "starboy" \
            else os.path.join(SYS_FP, lib + ".pretty")
        fp = pcbnew.FootprintLoad(libpath, name)
        if fp is None:
            raise RuntimeError(f"footprint not found: {c['footprint']}")
        fp.SetReference(c["ref"])
        fp.SetValue(c["value"])
        board.Add(fp)
        x, y, rot, side, flip = c["pos"]
        fp.SetPosition(pcbnew.VECTOR2I_MM(x, y))
        if flip == "LR":
            fp.Flip(fp.GetPosition(), True)
        elif flip == "TB":
            fp.Flip(fp.GetPosition(), False)
        if rot == 180 and flip:
            fp.SetOrientationDegrees((fp.GetOrientationDegrees() + 180) % 360)
        elif rot:
            fp.SetOrientationDegrees(rot)
        # reference text small; value hidden
        fp.Reference().SetTextSize(pcbnew.VECTOR2I_MM(0.8, 0.8))
        if c["ref"].startswith("TP"):
            fp.Reference().SetVisible(False)
        fp.Reference().SetTextThickness(pcbnew.FromMM(0.12))
        fp.Value().SetVisible(False)
        placed[c["ref"]] = fp
        pin_net = {p[0]: p[2] for p in c["pins"]}
        for pad in fp.Pads():
            num = pad.GetNumber()
            net = pin_net.get(num)
            if net:
                pad.SetNet(net_obj(net))
            pos = pad.GetPosition()
            size = pad.GetSize()
            layers = set()
            if pad.IsOnLayer(pcbnew.F_Cu):
                layers.add(0)
            if pad.IsOnLayer(pcbnew.B_Cu):
                layers.add(1)
            pad_records.append(dict(
                ref=c["ref"], num=num, net=net,
                x=pos.x/1e6, y=pos.y/1e6,
                w=size.x/1e6, h=size.y/1e6,
                angle=pad.GetOrientationDegrees(),
                layers=layers, th=pad.GetAttribute() == pcbnew.PAD_ATTRIB_PTH))
    # mounting holes + fiducials (PCB only, not in schematic/BOM)
    for i, (hx, hy) in enumerate(MOUNT_HOLES):
        fp = pcbnew.FootprintLoad(os.path.join(ROOT, "starboy.pretty"),
                                  "MountingHole_M2_2.2mm")
        fp.SetReference(f"H{i+1}"); fp.SetValue("M2")
        board.Add(fp)
        fp.SetPosition(pcbnew.VECTOR2I_MM(hx, hy))
        fp.Reference().SetVisible(False); fp.Value().SetVisible(False)
    for i, (fx, fy) in enumerate([(-2.0, -16.5), (13.0, -12.5)]):
        fp = pcbnew.FootprintLoad(os.path.join(ROOT, "starboy.pretty"), "Fiducial_B")
        fp.SetReference(f"FID{i+1}"); fp.SetValue("FID")
        board.Add(fp)
        fp.SetPosition(pcbnew.VECTOR2I_MM(fx, fy))
        fp.Reference().SetVisible(False); fp.Value().SetVisible(False)
        for pad in fp.Pads():
            pad.SetNet(net_obj("GND"))
            pos = pad.GetPosition(); size = pad.GetSize()
            pad_records.append(dict(ref=f"FID{i+1}", num="", net="GND",
                                    x=pos.x/1e6, y=pos.y/1e6, w=size.x/1e6,
                                    h=size.y/1e6, angle=0, layers={1}, th=False))

    # outline
    pts = outline_points()
    for i in range(len(pts)):
        a, b = pts[i], pts[(i+1) % len(pts)]
        seg = pcbnew.PCB_SHAPE(board, pcbnew.SHAPE_T_SEGMENT)
        seg.SetStart(pcbnew.VECTOR2I_MM(a[0], a[1]))
        seg.SetEnd(pcbnew.VECTOR2I_MM(b[0], b[1]))
        seg.SetLayer(pcbnew.Edge_Cuts)
        seg.SetWidth(pcbnew.FromMM(0.1))
        board.Add(seg)
    # NOTE: thermal isolation slot across temp tab was removed - DQ/3V3/GND
    # cannot all cross the two bridges with 0.15mm clearance (see README).

    # ---- routing
    mic_nets = {"MIC_INP", "MIC_INM", "MIC_CAPSULE", "MIC_BIAS", "MIC_OUT",
                "MIC_ADC", "MIC_INM_GND"}
    spi_nets = {"DISP_DIN", "DISP_CLK", "DISP_CS", "DISP_DC", "DISP_BL"}
    def analogue_penalty(x, y):
        # keep analogue in south/west, out of display/SPI east region
        return 3.0 if x > 9 else 1.0
    def spi_penalty(x, y):
        # keep SPI out of mic analogue region (south-centre)
        return 3.0 if (y > 9 and x < 9) else 1.0
    mic_plan = [
        ("MIC_OUT", 0.25, analogue_penalty, spi_nets),
        ("MIC_INM", 0.25, analogue_penalty, spi_nets),
        ("MIC_INP", 0.25, analogue_penalty, spi_nets),
        ("MIC_BIAS", 0.25, analogue_penalty, spi_nets),
        ("MIC_CAPSULE", 0.25, analogue_penalty, spi_nets),
        ("MIC_INM_GND", 0.25, analogue_penalty, None),
        ("MIC_ADC", 0.25, analogue_penalty, spi_nets),
    ]
    def sda_penalty(x, y):
        # keep SCL escape corridor (x~6.0 north of QMI) clear
        return 6.0 if (5.65 < x < 6.35 and -12.5 < y < -8.8) else 1.0
    def scl_penalty(x, y):
        return 6.0 if (6.2 < x < 6.85 and -12.5 < y < -8.8) else 1.0
    sig_plan = [
        ("BAT+", 0.5, None, None),
        ("D0", 0.25, None, None),
        ("D9", 0.25, None, None),
        ("SCL", 0.25, scl_penalty, None),
        ("SDA", 0.25, sda_penalty, None),
        ("DQ", 0.25, None, None),
        ("INT1", 0.25, None, None),
        ("INT2", 0.25, None, None),
        ("DISP_RST", 0.25, None, None),
        ("DISP_DIN", 0.25, spi_penalty, mic_nets),
        ("DISP_CLK", 0.25, spi_penalty, mic_nets),
        ("DISP_CS", 0.25, spi_penalty, mic_nets),
        ("DISP_DC", 0.25, spi_penalty, mic_nets),
        ("DISP_BL", 0.25, spi_penalty, mic_nets),
        ("5V", 0.5, None, None),
    ]
    def pwr_penalty(x, y):
        # keep SCL/SDA escape corridors north of QMI clear
        return 6.0 if (5.8 < x < 6.95 and -12.5 < y < -8.8) else 1.0
    pwr_plan = [("3V3", 0.5, pwr_penalty, None), ("GND", 0.5, pwr_penalty, None)]
    # deterministic multi-attempt: keep the routing with fewest failed
    # branches (GND failures weighted low: pour connects most GND pads)
    attempts = [sig_plan + [pwr_plan[0]] + mic_plan + [pwr_plan[1]],
                sig_plan[:1] + [pwr_plan[0]] + sig_plan[1:] + mic_plan + [pwr_plan[1]],
                sig_plan + pwr_plan + mic_plan,
                mic_plan + sig_plan + pwr_plan]
    best = None
    for ai, plan in enumerate(attempts):
        r = Router(pad_records)
        failed_map = {}
        for net, width, pen, extra in plan:
            f = r.route_net(net, width, pen, extra)
            if f:
                failed_map[net] = f
        still = r.retry_failed(plan, failed_map)
        score = sum((0.3 if k == "GND" else 0.5 if p["ref"].startswith("TP")
                     else 1.0)
                    for k, v in still.items() for p in v)
        print(f"attempt {ai}: score={score:.1f} failed=" +
              str({k: [f"{p['ref']}.{p['num']}" for p in v]
                   for k, v in still.items()}), flush=True)
        if best is None or score < best[0]:
            best = (score, r, still)
        if score == 0:
            break
    _, router, still = best
    all_failed = [(net, p) for net, v in still.items() for p in v]

    for (net, ly, x1, y1, x2, y2, w) in router.segments:
        tr = pcbnew.PCB_TRACK(board)
        tr.SetStart(pcbnew.VECTOR2I_MM(x1, y1))
        tr.SetEnd(pcbnew.VECTOR2I_MM(x2, y2))
        tr.SetWidth(pcbnew.FromMM(w))
        tr.SetLayer(pcbnew.F_Cu if ly == 0 else pcbnew.B_Cu)
        tr.SetNet(net_obj(net))
        board.Add(tr)
    for (net, vx, vy) in router.vias:
        via = pcbnew.PCB_VIA(board)
        via.SetPosition(pcbnew.VECTOR2I_MM(vx, vy))
        via.SetWidth(pcbnew.FromMM(VIA_D))
        via.SetDrill(pcbnew.FromMM(VIA_DRILL))
        via.SetLayerPair(pcbnew.F_Cu, pcbnew.B_Cu)
        via.SetNet(net_obj(net))
        board.Add(via)

    # GND stitching vias where clear of non-GND copper
    def clear_for_stitch(x, y):
        if not inside_board(x, y, inset=1.2):
            return False
        for (x1, y1, x2, y2) in VIA_KEEPOUTS:
            if x1-0.4 <= x <= x2+0.4 and y1-0.4 <= y <= y2+0.4:
                return False
        for (n, vx, vy) in router.vias:
            if math.hypot(x-vx, y-vy) < 1.2:
                return False
        for p in pad_records:
            if p["net"] == "GND":
                continue
            if math.hypot(x-p["x"], y-p["y"]) < max(p["w"], p["h"])/2 + 0.75:
                return False
        for (n, ly, x1, y1, x2, y2, w) in router.segments:
            if n == "GND":
                continue
            # point-segment distance
            dx, dy = x2-x1, y2-y1
            L2 = dx*dx + dy*dy
            t = 0 if L2 == 0 else max(0, min(1, ((x-x1)*dx + (y-y1)*dy)/L2))
            if math.hypot(x-(x1+t*dx), y-(y1+t*dy)) < w/2 + 0.6:
                return False
        for (hx, hy) in MOUNT_HOLES:
            if math.hypot(x-hx, y-hy) < 2.6:
                return False
        return True
    stitch = 0
    for gx in range(-18, 19, 3):
        for gy in range(-18, 19, 3):
            x, y = gx + (1.5 if (gy//3) % 2 else 0), gy + 0.7
            if clear_for_stitch(x, y):
                via = pcbnew.PCB_VIA(board)
                via.SetPosition(pcbnew.VECTOR2I_MM(x, y))
                via.SetWidth(pcbnew.FromMM(VIA_D))
                via.SetDrill(pcbnew.FromMM(VIA_DRILL))
                via.SetLayerPair(pcbnew.F_Cu, pcbnew.B_Cu)
                via.SetNet(net_obj("GND"))
                board.Add(via)
                stitch += 1
    print(f"stitching vias: {stitch}")

    # rule areas: keepout under XIAO on B.Cu (no vias/pour; masked tracks
    # allowed for pad escape), antenna keepout both layers (no tracks/vias/pour)
    def rule_area(layer, rect, tracks, vias, pour):
        z = pcbnew.ZONE(board)
        z.SetLayer(layer)
        z.SetIsRuleArea(True)
        z.SetDoNotAllowTracks(tracks)
        z.SetDoNotAllowVias(vias)
        z.SetDoNotAllowPads(False)
        z.SetDoNotAllowCopperPour(pour)
        z.SetDoNotAllowFootprints(False)
        z.Outline().NewOutline()
        x1, y1, x2, y2 = rect
        for (px, py) in [(x1, y1), (x2, y1), (x2, y2), (x1, y2)]:
            z.Outline().Append(pcbnew.FromMM(px), pcbnew.FromMM(py))
        board.Add(z)
    rule_area(pcbnew.B_Cu, XIAO_RECT, tracks=False, vias=True, pour=True)
    rule_area(pcbnew.F_Cu, ANTENNA_RECT, tracks=True, vias=True, pour=True)
    rule_area(pcbnew.B_Cu, ANTENNA_RECT, tracks=True, vias=True, pour=True)

    # GND pours both sides
    for layer in (pcbnew.F_Cu, pcbnew.B_Cu):
        z = pcbnew.ZONE(board)
        z.SetLayer(layer)
        z.SetNet(net_obj("GND"))
        z.SetLocalClearance(pcbnew.FromMM(0.2))
        z.SetMinThickness(pcbnew.FromMM(0.2))
        z.SetPadConnection(pcbnew.ZONE_CONNECTION_FULL)
        z.SetIslandRemovalMode(pcbnew.ISLAND_REMOVAL_MODE_ALWAYS)
        z.SetThermalReliefGap(pcbnew.FromMM(0.3))
        z.SetThermalReliefSpokeWidth(pcbnew.FromMM(0.3))
        z.Outline().NewOutline()
        for (px, py) in outline_points(step_deg=3.0):
            z.Outline().Append(pcbnew.FromMM(px), pcbnew.FromMM(py))
        board.Add(z)
    # NOTE: zones saved unfilled; ZONE_FILLER segfaults headless in this
    # KiCad build. KiCad/kicad-cli refill pours on DRC and gerber export.

    # ---- silkscreen
    def silk(txt, x, y, layer, size=1.0, angle=0):
        t = pcbnew.PCB_TEXT(board)
        t.SetText(txt)
        t.SetPosition(pcbnew.VECTOR2I_MM(x, y))
        t.SetLayer(layer)
        t.SetTextSize(pcbnew.VECTOR2I_MM(size, size))
        t.SetTextThickness(pcbnew.FromMM(max(0.1, size*0.15)))
        if layer == pcbnew.B_SilkS:
            t.SetMirrored(True)
        if angle:
            t.SetTextAngleDegrees(angle)
        board.Add(t)
    B, F = pcbnew.B_SilkS, pcbnew.F_SilkS
    silk("starboy diy v2 carrier", 2.0, 15.8, B, 1.0)
    silk("USB", -18.5, 0, F, 1.0)
    silk("KEYRING", 15.5, -13.5, F, 0.9)
    # display pin labels (front, west of pads)
    for i, lab in enumerate(["VCC", "GND", "DIN", "CLK", "CS", "DC", "RST", "BL"]):
        silk(lab, 13.1, -7.0 + 2.0*i, F, 0.8)
    silk("WAVESHARE PINOUT", 5.0, -11.2, F, 0.9)
    silk("CHECK MODULE", 5.0, -9.9, F, 0.9)
    silk("DISPLAY THIS SIDE", 6.0, 12.0, F, 1.0)
    silk("TEMP", -15.2, -16.8, F, 0.9)
    silk("MIC", 9.8, 20.5, F, 0.9)
    silk("ANT KEEPOUT", 3.2, -4.6, F, 0.7)
    # XIAO pin labels on back, outside pad rows
    for i, lab in enumerate(["D0", "D1", "D2", "D3", "D4", "D5", "D6"]):
        silk(lab, -17.62 + 2.54*i, -10.6, B, 0.7)
    for i, lab in enumerate(["5V", "GND", "3V3", "D10", "D9", "D8", "D7"]):
        silk(lab, -17.62 + 2.54*i, 10.6, B, 0.7)
    silk("BAT+", -10.38, -6.6, B, 0.7)
    silk("BAT-", -12.29, -6.6, B, 0.7)
    silk("XIAO THIS SIDE - USB WEST", -6.0, 14.2, B, 0.8)
    # JST polarity (pins after flip/rot: check in render; labels near body)
    silk("BAT + -", 11.0, 10.8, B, 0.9)
    # QMI pin1 + axes note
    silk("U2 QMI 0x6B", 6.0, -13.8, B, 0.8)
    silk("IMU X=E Y=N (front view)", 6.0, -15.2, B, 0.7)
    silk("1", 8.3, -9.6, B, 0.8)
    # test point labels
    tp_labels = {"TP1": "3V3", "TP2": "GND", "TP3": "BAT+", "TP4": "SDA",
                 "TP5": "SCL", "TP6": "DQ", "TP7": "MIC", "TP8": "INT1",
                 "TP9": "INT2", "TP10": "RST", "TP11": "D0", "TP12": "D9",
                 "TP13": "5V"}
    for c in COMPS:
        if c["ref"] in tp_labels:
            x, y = c["pos"][0], c["pos"][1]
            silk(tp_labels[c["ref"]], x, y - 1.35, B, 0.65)

    path = os.path.join(ROOT, "starboy-carrier.kicad_pcb")
    pcbnew.SaveBoard(path, board)
    board = pcbnew.LoadBoard(path)
    board.BuildConnectivity()
    pcbnew.ZONE_FILLER(board).Fill(board.Zones())
    pcbnew.SaveBoard(path, board)
    placed = {fp.GetReference(): fp for fp in board.GetFootprints()}
    print(f"segments={len(router.segments)} vias={len(router.vias)} "
          f"failed_branches={len(all_failed)}")
    return all_failed, placed

def make_bom_cpl(placed):
    with open(os.path.join(ROOT, "BOM.csv"), "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["Ref", "Value", "Footprint", "LCSC", "Notes"])
        for c in COMPS:
            if not c["bom"]:
                continue
            w.writerow([c["ref"], c["value"], c["footprint"], c["lcsc"], c["desc"]])
        for i in range(len(MOUNT_HOLES)):
            w.writerow([f"H{i+1}", "M2 hole dia2.2 NPTH", "starboy:MountingHole_M2_2.2mm",
                        "", "mechanical, no part"])
    with open(os.path.join(ROOT, "CPL.csv"), "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["Designator", "Val", "Package", "Mid X", "Mid Y", "Rotation", "Layer"])
        for c in COMPS:
            if not c["cpl"]:
                continue
            fp = placed[c["ref"]]
            pos = fp.GetPosition()
            w.writerow([c["ref"], c["value"], c["footprint"].split(":")[1],
                        f"{pos.x/1e6:.3f}mm", f"{-pos.y/1e6:.3f}mm",
                        f"{fp.GetOrientationDegrees():.0f}",
                        "Top" if c["pos"][3] == "F" else "Bottom"])

def make_project_files():
    pro = {
        "board": {"design_settings": {"defaults": {}, "diff_pair_dimensions": [],
                                      "drc_exclusions": [], "meta": {"version": 2},
                                      "rule_severities": {}, "rules": {},
                                      "track_widths": [], "via_dimensions": []},
                  "layer_presets": [], "viewports": []},
        "boards": [], "cvpcb": {"equivalence_files": []},
        "erc": {"erc_exclusions": [], "meta": {"version": 0},
                "pin_map": [], "rule_severities": {}},
        "libraries": {"pinned_footprint_libs": [], "pinned_symbol_libs": []},
        "meta": {"filename": "starboy-carrier.kicad_pro", "version": 1},
        "net_settings": {"classes": [{"bus_width": 12, "clearance": 0.15,
                                      "diff_pair_gap": 0.25, "diff_pair_via_gap": 0.25,
                                      "diff_pair_width": 0.2, "line_style": 0,
                                      "microvia_diameter": 0.3, "microvia_drill": 0.1,
                                      "name": "Default", "pcb_color": "rgba(0, 0, 0, 0.000)",
                                      "priority": 2147483647, "schematic_color": "rgba(0, 0, 0, 0.000)",
                                      "track_width": 0.25, "via_diameter": 0.6,
                                      "via_drill": 0.3, "wire_width": 6}],
                         "meta": {"version": 3}, "net_colors": None,
                         "netclass_assignments": None,
                         "netclass_patterns": []},
        "pcbnew": {"last_paths": {}, "page_layout_descr_file": ""},
        "schematic": {"annotate_start_num": 0, "drawing": {}, "legacy_lib_dir": "",
                      "legacy_lib_list": [], "meta": {"version": 1},
                      "net_format_name": "", "page_layout_descr_file": "",
                      "plot_directory": "", "spice_adjust_passive_values": False,
                      "spice_current_sheet_as_root": True, "spice_external_command": "",
                      "subpart_first_id": 65, "subpart_id_separator": 0},
        "sheets": [], "text_variables": {},
    }
    with open(os.path.join(ROOT, "starboy-carrier.kicad_pro"), "w") as f:
        json.dump(pro, f, indent=2)
    with open(os.path.join(ROOT, "fp-lib-table"), "w") as f:
        f.write('(fp_lib_table\n  (lib (name "starboy")(type "KiCad")'
                '(uri "${KIPRJMOD}/starboy.pretty")(options "")(descr "starboy custom"))\n')
        for lib in ("Resistor_SMD", "Capacitor_SMD", "Package_TO_SOT_SMD",
                    "Connector_JST"):
            f.write(f'  (lib (name "{lib}")(type "KiCad")'
                    f'(uri "/usr/share/kicad/footprints/{lib}.pretty")'
                    f'(options "")(descr "KiCad system library"))\n')
        f.write(')\n')
    with open(os.path.join(ROOT, "sym-lib-table"), "w") as f:
        f.write('(sym_lib_table\n  (lib (name "starboy")(type "KiCad")'
                '(uri "${KIPRJMOD}/starboy.kicad_sym")(options "")(descr "starboy custom"))\n)\n')

if __name__ == "__main__":
    make_footprints()
    make_symbol_lib()
    make_schematic()
    make_project_files()
    failed, placed = make_pcb()
    make_bom_cpl(placed)
    if failed:
        print("ROUTING FAILURES:", [(n, p["ref"], p["num"]) for n, p in failed])
        sys.exit(2)
    print("generation complete")
