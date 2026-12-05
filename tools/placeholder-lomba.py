# Membuat foto pengganti (placeholder) lomba di public/lomba/: abstrak, tanpa teks.
# Ganti file-file ini dengan foto asli (nama sama, atau ubah fotoLomba() di src/data/katalog.js).
import math, random, os
OUT = os.path.join(os.path.dirname(__file__), "..", "public", "lomba")
PAL = {  # [gelap, tengah, terang]
  "funrun": ["#3a1410", "#a3402c", "#f0c9a8"], "taekwondo": ["#121a3d", "#34509a", "#d9e1f5"],
  "mewarnai": ["#3d1426", "#a8456e", "#f6d2df"], "lcc": ["#3a2a08", "#b48722", "#f6e6b8"],
  "cosplay": ["#26123d", "#6a44a8", "#e2d6f5"], "beyblade": ["#0f2b22", "#2f7d5f", "#cfeadf"],
}
def motif(i, n, r, c):
  g, m, t = c; s = []
  if i == "funrun":
    for k in range(7): s.append(f'<path d="M-50 {420+k*34+n*8} C 160 {300+k*30}, 380 {520-k*20}, 650 {260+k*36}" fill="none" stroke="{t}" stroke-opacity=".{18+k*3}" stroke-width="{10+k}"/>')
    s.append(f'<circle cx="{420-n*60}" cy="170" r="70" fill="{t}" opacity=".22"/>')
  elif i == "taekwondo":
    for k in range(6): s.append(f'<circle cx="{300+n*40}" cy="300" r="{60+k*48}" fill="none" stroke="{t}" stroke-opacity=".{12+k*4}" stroke-width="14"/>')
    s.append(f'<rect x="-40" y="{280+n*20}" width="700" height="44" fill="{g}" opacity=".7" transform="rotate(-14 300 300)"/>')
  elif i == "mewarnai":
    for k in range(9):
      y = 60 + k*62; s.append(f'<path d="M{-20+r.random()*40} {y} q 150 {-40+r.random()*80} 300 0 t 320 0" fill="none" stroke="{[t,m,"#fff"][k%3]}" stroke-opacity=".3" stroke-width="{22+r.random()*18}" stroke-linecap="round"/>')
  elif i == "lcc":
    for x in range(0, 600, 60):
      for y in range(0, 600, 60):
        if r.random() < .35: s.append(f'<rect x="{x+8}" y="{y+8}" width="44" height="44" rx="8" fill="{t}" opacity=".{12+int(r.random()*20)}"/>')
  elif i == "cosplay":
    # kolase properti kostum: mahkota, sepasang pedang, sayap, topeng, tongkat bintang, jubah
    T = lambda x, y, sk, rot, isi: f'<g transform="translate({x} {y}) rotate({rot}) scale({sk})">{isi}</g>'
    mahkota = f'<path d="M-60 30 L-70 -30 L-35 0 L0 -45 L35 0 L70 -30 L60 30Z" fill="{t}" opacity=".3"/><circle cx="0" cy="-45" r="8" fill="{t}" opacity=".4"/><path d="M-60 40h120" stroke="{t}" stroke-opacity=".3" stroke-width="10"/>'
    pedang = f'<g stroke="{t}" stroke-opacity=".32" stroke-linecap="round"><path d="M0 60V-110" stroke-width="12"/><path d="M-28 50h56" stroke-width="11"/><path d="M0 60v32" stroke-width="14"/></g><path d="M-6 -110 L0 -128 L6 -110Z" fill="{t}" opacity=".32"/>'
    sepasang = pedang + f'<g transform="rotate(70)">{pedang}</g>'
    sayap1 = ''.join(f'<path d="M0 0 C -30 {-20-k*8} {-80-k*20} {-30+k*10} {-120-k*16} {k*22-6} C {-80-k*10} {6+k*8} -30 {10} 0 0Z" fill="{t}" opacity=".{14+k*4}"/>' for k in range(4))
    sayap = sayap1 + f'<g transform="scale(-1 1)">{sayap1}</g>'
    topeng = f'<path fill-rule="evenodd" d="M-80 -20 C-50 -40 -20 -36 0 -18 C20 -36 50 -40 80 -20 C78 20 50 40 28 40 C14 40 6 30 0 20 C-6 30 -14 40 -28 40 C-50 40 -78 20 -80 -20Z M-50 0 c10 -10 26 -10 32 2 c-8 10 -24 10 -32 -2Z M50 0 c-10 -10 -26 -10 -32 2 c8 10 24 10 32 -2Z" fill="{t}" opacity=".3"/>'
    bintang = lambda r: f'<path d="M0 {-r} L{r*.29} {-r*.4} L{r*.95} {-r*.31} L{r*.47} {r*.15} L{r*.59} {r*.81} L0 {r*.5} L{-r*.59} {r*.81} L{-r*.47} {r*.15} L{-r*.95} {-r*.31} L{-r*.29} {-r*.4}Z" fill="{t}"/>'
    tongkat = f'<path d="M0 0 L0 150" stroke="{t}" stroke-opacity=".3" stroke-width="9" stroke-linecap="round"/><g opacity=".38">{bintang(34)}</g>'
    jubah = f'<path d="M-40 -160 C-90 -40 -150 80 -230 170 C-90 200 90 200 230 170 C150 80 90 -40 40 -160Z" fill="{g}" opacity=".32"/>'
    taburan = ''.join(T(r.random()*600, r.random()*600, 1, r.random()*90, f'<g opacity=".{18+int(r.random()*20)}">{bintang(6+r.random()*8)}</g>') for _ in range(14))
    susun = [
      [T(300, 330, 1.25, 0, jubah), T(150, 150, 1.1, -14, mahkota), T(450, 430, 1.1, 20, sepasang), T(300, 330, 1.2, -4, topeng), T(120, 430, 1, -30, tongkat)],
      [T(300, 300, 1.4, 0, sayap), T(300, 330, 1.1, 0, topeng), T(470, 150, .9, 22, mahkota), T(130, 470, 1, -10, sepasang)],
      [T(300, 360, 1.3, 8, jubah), T(460, 220, 1, 25, tongkat), T(160, 230, 1.1, -18, topeng), T(320, 500, 1, 6, mahkota), T(470, 470, .9, -15, sepasang)],
    ][n-1]
    s.append(''.join(susun) + taburan)
  elif i == "beyblade":
    for k in range(40):
      a = k*0.5 + n; rr = 10 + k*7
      s.append(f'<circle cx="{300+math.cos(a)*rr:.1f}" cy="{300+math.sin(a)*rr:.1f}" r="{4+k*0.5:.1f}" fill="{t}" opacity=".{15+k%5*5}"/>')
  return "".join(s)
os.makedirs(OUT, exist_ok=True)
for i, c in PAL.items():
  for n in range(1, 4):
    r = random.Random(f"{i}{n}"); g, m, t = c
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="800" height="800">'
      f'<!-- FOTO PENGGANTI: ganti file ini dengan foto lomba {i} ke-{n} (jpg/webp 800x800). -->'
      f'<defs><radialGradient id="g" cx="{30+n*15}%" cy="35%" r="85%"><stop offset="0" stop-color="{m}"/><stop offset="1" stop-color="{g}"/></radialGradient>'
      f'<filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 .08 0"/></filter></defs>'
      f'<rect width="600" height="600" fill="url(#g)"/>{motif(i, n, r, c)}<rect width="600" height="600" filter="url(#n)"/></svg>')
    open(os.path.join(OUT, f"{i}-{n}.svg"), "w").write(svg)
print("ok")
