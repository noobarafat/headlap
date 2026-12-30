"""Draws the stone grain that sits over every slate on the roof.

The result tiles in both directions: the noise is shaped in frequency space, so it has no seams.
Light and dark flecks are stored as white and black with alpha, which means the slate's own
colour can fade underneath without any blend mode (blend modes are slow on phones).

    python3 scripts/slate-texture.py src/ui/slate.webp
"""
import sys
import numpy as np
from PIL import Image

W, H = 460, 230
rng = np.random.default_rng(19)


def noise(sx, sy, power, seed_shift=0):
    """Periodic noise. sx, sy stretch the grain: a big sx gives long, flat ripples."""
    fx = np.fft.fftfreq(W)[None, :] * W / sx
    fy = np.fft.fftfreq(H)[:, None] * H / sy
    r = np.hypot(fx, fy)
    r[0, 0] = 1
    spec = np.fft.fft2(rng.normal(size=(H, W))) / r ** power
    spec[0, 0] = 0
    n = np.real(np.fft.ifft2(spec))
    return n / n.std()


mottle = noise(1.0, 1.0, 1.7)            # broad cloudy patches
cleft = noise(0.35, 2.4, 1.25)           # the long ripples where the stone split
ridge = -np.abs(noise(0.5, 1.7, 1.45))   # thin steps between layers
ridge = (ridge - ridge.mean()) / ridge.std()
grain = rng.normal(size=(H, W))          # dust

v = 0.42 * mottle + 0.50 * cleft + 0.46 * ridge + 0.20 * grain
v /= v.std()
# light from the upper left: the slope of the surface decides what catches it
gy, gx = np.gradient(0.55 * cleft + 0.75 * ridge + 0.25 * mottle)
lit = -(gx + 1.6 * gy)
lit /= lit.std()
v = 0.55 * v + 0.75 * lit

alpha = np.clip(np.abs(v) / 3.2, 0, 1) ** 1.05
alpha = np.where(v < 0, alpha * 0.62, alpha * 0.40)
rgba = np.zeros((H, W, 4), np.uint8)
rgba[..., :3] = np.where(v < 0, 0, 255)[..., None]
rgba[..., 3] = (alpha * 255).astype(np.uint8)
Image.fromarray(rgba, "RGBA").save(sys.argv[1], quality=40, method=6, alpha_quality=28)
