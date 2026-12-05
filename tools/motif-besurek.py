# Membuat ubin latar bermotif batik besurek Bengkulu: guratan kaligrafi (abstrak, bukan tulisan
# yang bisa dibaca), bunga rafflesia, relung paku, burung kuau, dan rembulan. Ubin 320x320, bisa diulang.
import math, os
OUT = os.path.join(os.path.dirname(__file__), "..", "public", "motif")

def spiral(cx, cy, r0, turns, flip=1):
    n = int(turns * 40); pts = []
    for k in range(n + 1):
        t = k / 40 * 2 * math.pi; r = r0 * (1 - k / n) + 1.5
        pts.append((cx + flip * r * math.cos(t), cy + r * math.sin(t)))
    return "M" + " L".join(f"{x:.1f} {y:.1f}" for x, y in pts)

def relung(x, y, s, flip=1):
    stem = f'M{x} {y+s*1.6} C {x-flip*s*0.9} {y+s*0.9}, {x-flip*s*0.2} {y-s*0.1}, {x} {y}'
    daun = ''.join(f'<path d="M{x-flip*s*(0.15+0.18*i):.1f} {y+s*(0.35+0.3*i):.1f} q {-flip*s*0.28:.1f} {-s*0.05:.1f} {-flip*s*0.34:.1f} {-s*0.28:.1f}"/>' for i in range(3))
    return f'<path d="{stem}"/><path d="{spiral(x+flip*s*0.32, y-s*0.05, s*0.34, 1.6, flip)}"/>' + daun

def bunga(cx, cy, r):
    out = []
    for i in range(5):
        a = math.radians(i * 72); px, py = cx + math.sin(a) * r * 0.62, cy - math.cos(a) * r * 0.62
        out.append(f'<ellipse cx="{px:.1f}" cy="{py:.1f}" rx="{r*0.44:.1f}" ry="{r*0.33:.1f}" transform="rotate({i*72} {px:.1f} {py:.1f})"/>')
    out.append(f'<circle cx="{cx}" cy="{cy}" r="{r*0.26:.1f}" fill-opacity="0"/>')
    return ''.join(out)

def bulan(cx, cy, r):
    return f'<path d="M{cx} {cy-r} A {r} {r} 0 1 0 {cx} {cy+r} A {r*0.72} {r*0.82} 0 1 1 {cx} {cy-r} Z"/>'

def wajik(cx, cy, s):  # titik belah ketupat khas guratan kaligrafi
    return f'<path d="M{cx} {cy-s} L{cx+s*0.7} {cy} L{cx} {cy+s} L{cx-s*0.7} {cy} Z"/>'

def kaligrafi(x, y, w):
    # guratan dasar panjang + tiang tegak + lengkung, meniru irama kaligrafi pada besurek (tidak membentuk kata)
    g = [f'M{x} {y} C {x+w*0.25} {y+14}, {x+w*0.7} {y+14}, {x+w} {y-6}',
         f'M{x+w*0.18} {y+4} L{x+w*0.18} {y-34}',
         f'M{x+w*0.34} {y+8} C {x+w*0.34} {y-12}, {x+w*0.48} {y-14}, {x+w*0.5} {y-2}',
         f'M{x+w*0.62} {y+7} L{x+w*0.62} {y-26} q 6 -6 12 0',
         f'M{x+w*0.82} {y+2} c 10 -4 12 -18 0 -20 c -10 -1 -10 12 0 10']
    return ''.join(f'<path d="{d}"/>' for d in g)

def kuau(x, y, s):  # burung kuau sederhana dengan ekor panjang
    return (f'<path d="M{x} {y} c {s*0.3} {-s*0.4} {s*0.9} {-s*0.4} {s*1.1} 0 c {-s*0.2} {s*0.3} {-s*0.7} {s*0.4} {-s*1.1} 0 Z"/>'
            f'<path d="M{x+s*1.05} {y-s*0.05} q {s*0.25} {-s*0.35} {s*0.45} {-s*0.15}" fill="none"/>'
            f'<path d="M{x} {y} C {x-s*0.6} {y+s*0.2}, {x-s*1.2} {y-s*0.1}, {x-s*1.6} {y+s*0.35}" fill="none"/>'
            f'<path d="M{x} {y+2} C {x-s*0.5} {y+s*0.45}, {x-s*1.0} {y+s*0.35}, {x-s*1.4} {y+s*0.7}" fill="none"/>')

def tile(col, op):
    garis = relung(52, 70, 36) + relung(268, 232, 32, -1) + kaligrafi(120, 120, 150) + kaligrafi(18, 268, 120) + \
            '<path d="M0 182 q 20 -12 40 0 t 40 0 t 40 0"/><path d="M200 300 q 20 -12 40 0 t 40 0 t 40 0"/>'
    isi = bunga(250, 50, 22) + bunga(70, 205, 16) + bulan(175, 225, 13) + kuau(200, 168, 26) + \
          ''.join(wajik(cx, cy, 4.5) for cx, cy in [(150, 92), (168, 98), (236, 96), (60, 246), (96, 240), (300, 140), (20, 20), (128, 300)])
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="0 0 320 320">'
            f'<!-- Motif terinspirasi batik besurek Bengkulu. Guratan kaligrafinya abstrak, bukan teks. -->'
            f'<g fill="none" stroke="{col}" stroke-opacity="{op}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">{garis}</g>'
            f'<g fill="{col}" fill-opacity="{op}" stroke="{col}" stroke-opacity="{op}" stroke-width="2">{isi}</g></svg>')

os.makedirs(OUT, exist_ok=True)
open(os.path.join(OUT, "besurek.svg"), "w").write(tile("#17124a", "0.13"))
open(os.path.join(OUT, "besurek-terang.svg"), "w").write(tile("#f1ece6", "0.08"))
print("ok")
