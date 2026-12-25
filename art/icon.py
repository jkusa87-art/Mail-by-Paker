#!/usr/bin/env python3
"""Ikona Poczty by Paker: jasna koperta w pomarańczowym pierścieniu i tarcza (ochrona przed oszustwami).
Klatki animacji: koperta lekko się unosi, a tarcza lekko pulsuje. Wynik: art/ikona-1.webp … ikona-5.webp (potem scripts/ikony.py w repozytorium strony)."""
import io, math, subprocess
from pathlib import Path
from PIL import Image

OUT = Path(__file__).resolve().parent


def svg(i):
    t = i / 5
    C, R = (236, 236), 176
    mer = ""
    for k in range(5):  # południki przesuwają się w prawo, więc koperta lekko się unosi
        x = math.sin(math.radians(-90 + 36 * (k + t)))
        mer += f'<ellipse cx="{C[0]}" cy="{C[1]}" rx="{abs(x) * R:.1f}" ry="{R}" clip-path="url(#{"r" if x > 0 else "l"})"/>'
    s = 1 + 0.045 * math.sin(2 * math.pi * t)
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><defs>
<radialGradient id="g" cx=".36" cy=".3" r=".85"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#dcecfb"/><stop offset="1" stop-color="#8fbce6"/></radialGradient>
<linearGradient id="o" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffb454"/><stop offset="1" stop-color="#e8590c"/></linearGradient>
<linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff9d3c"/><stop offset="1" stop-color="#e8590c"/></linearGradient>
<clipPath id="l"><rect x="0" y="0" width="{C[0]}" height="512"/></clipPath><clipPath id="r"><rect x="{C[0]}" y="0" width="300" height="512"/></clipPath></defs>
<circle cx="{C[0]}" cy="{C[1]}" r="212" fill="url(#o)"/><circle cx="{C[0]}" cy="{C[1]}" r="188" fill="url(#g)"/>
<g transform="translate(0 {-7 * math.sin(2 * math.pi * t):.1f})" stroke-linejoin="round"><rect x="104" y="150" width="264" height="184" rx="22" fill="#fff" stroke="#2f6fb0" stroke-width="13"/><path d="M112 164L236 262L360 164" fill="none" stroke="#2f6fb0" stroke-width="13" stroke-linecap="round"/><path d="M114 322L198 244M358 322L274 244" stroke="#8fbce6" stroke-width="9" stroke-linecap="round"/></g>
<g transform="translate(366 362) scale({s:.3f})"><path d="M0-128L104-88V-6C104 62 62 108 0 134C-62 108-104 62-104-6V-88Z" fill="url(#s)" stroke="#fff" stroke-width="18" stroke-linejoin="round"/>
<path d="M-46 2L-12 38L50-34" fill="none" stroke="#fff" stroke-width="28" stroke-linecap="round" stroke-linejoin="round"/></g></svg>'''


for n in range(5):
    png = subprocess.run(["rsvg-convert", "-w", "512", "-h", "512"], input=svg(n).encode(), stdout=subprocess.PIPE, check=True).stdout
    Image.open(io.BytesIO(png)).convert("RGBA").save(OUT / f"ikona-{n + 1}.webp", quality=92, method=6)
