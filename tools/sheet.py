"""Contact sheet: python3 -I sheet.py <out.png> <width> <maxheight> files..."""
import sys
from PIL import Image, ImageDraw
out, w, mh = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
files = sys.argv[4:]
ims = []
for f in files:
    im = Image.open(f).convert('RGB'); r = w / im.width; im = im.resize((w, int(im.height * r)))
    ims.append((f.split('/')[-1][:-4], im.crop((0, 0, w, min(im.height, mh)))))
h = max(i.height for _, i in ims) + 30
sheet = Image.new('RGB', (len(ims) * (w + 12) + 12, h + 12), (60, 60, 60))
d = ImageDraw.Draw(sheet)
x = 12
for n, im in ims:
    d.text((x, 6), n, fill=(255, 255, 255)); sheet.paste(im, (x, 28)); x += w + 12
sheet.save(out)
