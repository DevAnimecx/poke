#!/usr/bin/env python3
"""Generate the binary fixtures used by scripts/smoke.mjs.

Usage: python3 scripts/smoke-fixtures.py /tmp/poke-smoke
"""
import io
import json
import math
import os
import random
import struct
import subprocess
import sys
import wave
import zipfile

from PIL import Image, ImageDraw, ImageFont

T = sys.argv[1] if len(sys.argv) > 1 else "/tmp/poke-smoke"
os.makedirs(T, exist_ok=True)

# ---- images ----
im = Image.new("RGB", (800, 600), (132, 204, 22))
d = ImageDraw.Draw(im)
for i in range(0, 800, 40):
    d.line([(i, 0), (i, 600)], fill=(26, 46, 5), width=3)
im.save(os.path.join(T, "photo.png"))
im.save(os.path.join(T, "photo.jpg"), quality=95)

# a noisy photo-like PNG that is genuinely large and compressible
random.seed(42)
noise = Image.new("RGB", (600, 400))
px = noise.load()
for y in range(400):
    for x in range(600):
        px[x, y] = ((x * 3 + random.randint(0, 9)) % 256, (y * 2 + random.randint(0, 9)) % 256, ((x + y) + random.randint(0, 9)) % 256)
noise.save(os.path.join(T, "noisy.png"))

# a text image for OCR
ocr_img = Image.new("RGB", (900, 160), "white")
odo = ImageDraw.Draw(ocr_img)
try:
    font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 48)
except Exception:
    font = ImageFont.load_default()
odo.text((30, 50), "Hello Poke OCR 2026", fill="black", font=font)
ocr_img.save(os.path.join(T, "ocr-text.png"))
Image.new("RGB", (64, 64), (200, 50, 50)).save(os.path.join(T, "small.png"))

# white background with a red square in the middle (remove-background / color-picker)
bgi = Image.new("RGB", (120, 120), (255, 255, 255))
bgd = ImageDraw.Draw(bgi)
bgd.rectangle([35, 35, 85, 85], fill=(220, 30, 30))
bgi.save(os.path.join(T, "bg.png"))

# ---- archives / data ----
with zipfile.ZipFile(os.path.join(T, "test.zip"), "w", zipfile.ZIP_DEFLATED) as z:
    z.writestr("hello.txt", "hello from zip")
    z.writestr("nested/data.json", json.dumps({"ok": True}))
open(os.path.join(T, "data.csv"), "w").write("name,score\nAda,99\nAlan,87\n")
open(os.path.join(T, "data.json"), "w").write("{'a':1, 'b':[1,2,3]}")
# csv with a case-insensitive duplicate row (data-dedup)
open(os.path.join(T, "dedup.csv"), "w").write("name,email\nAda,ada@example.com\nAlan,alan@example.com\nAda, ADA@example.com\n")

# ---- docx (docx-to-html etc.) ----
from docx import Document

doc = Document()
doc.add_heading("Poke Test Document", level=1)
doc.add_paragraph("Hello from a Word file. This is the second sentence.")
tb = doc.add_table(rows=2, cols=2)
tb.cell(0, 0).text = "Name"
tb.cell(0, 1).text = "Score"
tb.cell(1, 0).text = "Ada"
tb.cell(1, 1).text = "99"
doc.save(os.path.join(T, "letter.docx"))

# ---- xlsx with a duplicate row (data-dedup) ----
from openpyxl import Workbook

wb = Workbook()
ws = wb.active
ws.append(["name", "score"])
ws.append(["Ada", 99])
ws.append(["Alan", 87])
ws.append(["Ada", 99])
wb.save(os.path.join(T, "scores.xlsx"))

# ---- wav tones (audio tools) ----
def tone(path, freq, secs, rate=22050):
    w = wave.open(path, "w")
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(rate)
    w.writeframes(b"".join(struct.pack("<h", int(12000 * math.sin(2 * math.pi * freq * i / rate))) for i in range(int(rate * secs))))
    w.close()


tone(os.path.join(T, "tone.wav"), 440, 1.0)
tone(os.path.join(T, "tone2.wav"), 660, 0.5)

# ---- epub with two chapters ----
CONTAINER_XML = '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'
CONTENT_OPF = '<?xml version="1.0" encoding="utf-8"?><package xmlns="http://www.idpf.org/2007/opf" unique-identifier="id" version="3.0"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">urn:uuid:11111111-1111-1111-1111-111111111111</dc:identifier><dc:title>Poke Test Book</dc:title><dc:creator>Ada Lovelace</dc:creator><dc:language>en</dc:language></metadata><manifest><item id="c1" href="ch1.xhtml" media-type="application/xhtml+xml"/><item id="c2" href="ch2.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="c1"/><itemref idref="c2"/></spine></package>'
CH1 = '<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>One</title></head><body><h1>Chapter One</h1><p>The first chapter body text.</p></body></html>'
CH2 = '<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>Two</title></head><body><h1>Chapter Two</h1><p>The second chapter body text.</p></body></html>'
with zipfile.ZipFile(os.path.join(T, "book.epub"), "w") as z:
    z.writestr("mimetype", "application/epub+zip", compress_type=zipfile.ZIP_STORED)
    z.writestr("META-INF/container.xml", CONTAINER_XML)
    z.writestr("OEBPS/content.opf", CONTENT_OPF)
    z.writestr("OEBPS/ch1.xhtml", CH1)
    z.writestr("OEBPS/ch2.xhtml", CH2)

# ---- mobi: uncompressed PalmDOC/MOBI 6, two chapters split by a pagebreak marker ----
mtitle = b"Poke Test Book"
mtext = b"<h1>Chapter One</h1><p>Hello from a tiny MOBI file.</p><mbp:pagebreak/><h1>Chapter Two</h1><p>Second chapter text.</p>"
mrec0 = bytearray(16 + 232)
struct.pack_into(">H", mrec0, 0, 1)          # compression: none
struct.pack_into(">I", mrec0, 4, len(mtext))  # text length
struct.pack_into(">H", mrec0, 8, 1)           # text records
struct.pack_into(">H", mrec0, 10, 4096)       # record size
mrec0[16:20] = b"MOBI"
struct.pack_into(">I", mrec0, 0x14, 232)
struct.pack_into(">I", mrec0, 0x1c, 65001)
struct.pack_into(">I", mrec0, 0x24, 6)
struct.pack_into(">I", mrec0, 0x50, 2)        # first non-text record
struct.pack_into(">I", mrec0, 0x54, 16 + 232)  # title offset (record-0 relative)
struct.pack_into(">I", mrec0, 0x58, len(mtitle))
struct.pack_into(">I", mrec0, 0x6c, 2)
mrec0 += mtitle
mrecs = [bytes(mrec0), mtext]
mnum = len(mrecs)
mdata_start = 78 + mnum * 8 + 2
moffs = []
mpos = mdata_start
for r in mrecs:
    moffs.append(mpos)
    mpos += len(r)
mout = bytearray(mpos)
mout[0:32] = mtitle.ljust(32, b"\0")
mout[60:68] = b"BOOKMOBI"
struct.pack_into(">H", mout, 76, mnum)
for i, off in enumerate(moffs):
    struct.pack_into(">I", mout, 78 + i * 8, off)
mbody = b"".join(mrecs)
mout[mdata_start:mdata_start + len(mbody)] = mbody
open(os.path.join(T, "book.mobi"), "wb").write(bytes(mout))

# ---- rtf ----
rtf = "{\\rtf1\\ansi\\deff0 {\\fonttbl {\\f0 Helvetica;}}\\f0\\fs24 Hello RTF world.\\par Second paragraph here.}"
open(os.path.join(T, "rtf-test.rtf"), "w").write(rtf)

# ---- tiny VP8 webm for the video tools (Playwright's bundled ffmpeg; strip down build) ----
ff = os.path.expanduser("~/.cache/ms-playwright/ffmpeg-1011/ffmpeg-linux")
if os.path.exists(ff):
    pipe = b""
    for i in range(10):
        fr = Image.new("RGB", (160, 120), (30 * i % 256, 60, 200 - 15 * i))
        bfr = io.BytesIO()
        fr.save(bfr, "JPEG")
        pipe += bfr.getvalue()
    fp = os.path.join(T, "frames.mjpg")
    open(fp, "wb").write(pipe)
    subprocess.run(
        [ff, "-hide_banner", "-loglevel", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", "10", "-i", fp, "-c:v", "libvpx", "-b:v", "100k", "-y", os.path.join(T, "clip.webm")],
        check=False,
    )
    try:
        os.remove(fp)
    except OSError:
        pass

# ---- TTF font (copy of DejaVuSans for the font tools) ----
import shutil
ttf_src = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
if os.path.exists(ttf_src):
    shutil.copyfile(ttf_src, os.path.join(T, "font.ttf"))

# ---- stego.png: photo.png with an LSB message (matches Poke's R,B scheme + 32-bit length prefix) ----
STEGO_MSG = b"Poke secret 42"
st = im.convert("RGB")
spx = st.load()
bits = "".join(format(b, "08b") for b in struct.pack(">I", len(STEGO_MSG)) + STEGO_MSG)
bi = 0
for yy in range(st.height):
    for xx in range(st.width):
        r, g, b = spx[xx, yy]
        if bi < len(bits):
            r = (r & 0xFE) | int(bits[bi]); bi += 1
        if bi < len(bits):
            b = (b & 0xFE) | int(bits[bi]); bi += 1
        spx[xx, yy] = (r, g, b)
    if bi >= len(bits):
        break
st.save(os.path.join(T, "stego.png"))

print("fixtures written to", T)
