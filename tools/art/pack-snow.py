# python tools/art/pack-snow.py <bake dir> assets : red = sun, green = sky
import sys, numpy as np; from PIL import Image
d, o = sys.argv[1], sys.argv[2]; W, H = map(int, open(d + '/snow.txt').read().split()); a = np.fromfile(d + '/snow.rg', np.uint8).reshape(H, W, 2)
Image.fromarray(np.dstack([a, np.full((H, W, 1), 128, np.uint8)])).save(o + '/snow.jpg', quality=88, subsampling=0)
