#!/usr/bin/env python3
"""Render the curated moodboard preset images (original artwork, no external assets).

Each image is rendered supersampled (2x) with numpy, then downsampled with a
Lanczos filter for clean edges, and finished with a fine film grain so the
gradients never band on device. Palette follows the Deckoviz tokens: navy
#0C1F3F / #132B52, icy teal #2BB8C4 / #5CE1E6 / #8CEEF2, porcelain #F6F9FC.

Usage:  python3 scripts/render_moodboard.py [output_dir]
"""
from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

W, H = 1600, 1100  # final size (aspect matches the 320x220 originals)
SS = 2  # supersampling factor
RNG = np.random.default_rng(7)


def hexrgb(h: str) -> np.ndarray:
    h = h.lstrip('#')
    return np.array([int(h[i : i + 2], 16) / 255.0 for i in (0, 2, 4)])


NAVY_DEEP = hexrgb('0C1F3F')
NAVY_MID = hexrgb('132B52')
NAVY_TWILIGHT = hexrgb('1B3E73')
TEAL_DEEP = hexrgb('2BB8C4')
TEAL_GLOW = hexrgb('5CE1E6')
TEAL_SOFT = hexrgb('8CEEF2')
PORCELAIN = hexrgb('F6F9FC')
ALABASTER = hexrgb('EFE9E1')
WARM_PLASTER = hexrgb('E6DCCF')
WARM_LIGHT = hexrgb('FFF4E3')


def grid(w: int, h: int):
    y, x = np.mgrid[0:h, 0:w].astype(np.float64)
    return x / w, y / h


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def mix(a, b, t):
    t = np.asarray(t)[..., None] if np.ndim(t) else t
    return a * (1.0 - t) + b * t


def value_noise(w: int, h: int, scale: float, octaves: int = 4, seed: int = 0) -> np.ndarray:
    """Smooth fractal value noise in [0, 1]."""
    rng = np.random.default_rng(seed)
    out = np.zeros((h, w))
    amp, total = 1.0, 0.0
    for o in range(octaves):
        cells = max(2, int(scale * (2**o)))
        gh, gw = cells + 1, int(cells * w / h) + 2
        lattice = rng.random((gh, gw))
        img = Image.fromarray((lattice * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC)
        out += amp * (np.asarray(img, dtype=np.float64) / 255.0)
        total += amp
        amp *= 0.5
    return out / total


def finish(rgb: np.ndarray, grain: float = 0.018, vignette: float = 0.12) -> Image.Image:
    h, w, _ = rgb.shape
    x, y = grid(w, h)
    r = np.sqrt((x - 0.5) ** 2 * 1.2 + (y - 0.52) ** 2)
    rgb = rgb * (1.0 - vignette * smoothstep(0.35, 0.85, r))[..., None]
    img = Image.fromarray((np.clip(rgb, 0, 1) * 255).astype(np.uint8))
    img = img.resize((W, H), Image.LANCZOS)
    arr = np.asarray(img, dtype=np.float64) / 255.0
    arr += RNG.normal(0.0, grain, arr.shape[:2])[..., None]
    return Image.fromarray((np.clip(arr, 0, 1) * 255).astype(np.uint8))


# ---------------------------------------------------------------------------
# 1. Alabaster archway: sunlit plaster wall, deep arched reveal, sea-glass view
# ---------------------------------------------------------------------------
def render_arch() -> Image.Image:
    w, h = W * SS, H * SS
    x, y = grid(w, h)
    aspect = w / h
    px = (x - 0.5) * aspect  # centred, aspect-correct coords

    plaster_tex = value_noise(w, h, 6, 5, seed=11)
    fine_tex = value_noise(w, h, 60, 3, seed=12)

    # Wall: warm plaster lit from upper-left, falling off to the right
    light = 0.9 + 0.12 * (1.0 - x) - 0.06 * y
    wall = mix(WARM_PLASTER, ALABASTER, smoothstep(0.0, 1.0, 1.0 - y * 0.7))
    wall = wall * light[..., None]
    wall = wall * (0.94 + 0.08 * plaster_tex + 0.03 * fine_tex)[..., None]

    def arch_sdf(cx, half_w, spring_y, bottom_y):
        """Signed distance (negative inside) to an arch: rectangle + semicircle."""
        dx = np.abs(px - cx) - half_w
        # Only the sides and bottom bound the rectangle (the semicircle covers
        # everything above the spring line), so there is no seam at spring_y.
        rect = np.maximum(dx, y - bottom_y)
        circ = np.sqrt((px - cx) ** 2 + ((y - spring_y) * 1.0) ** 2) - half_w
        return np.where(y < spring_y, circ, rect)

    # Sized so the whole arch survives the compact journal's wide (~2.2:1)
    # centre crop, which keeps roughly y ∈ [0.17, 0.83].
    floor_y = 0.88
    outer = arch_sdf(0.0, 0.25, 0.46, floor_y)
    # Opening offset to the right of the outer arch → the left reveal shows
    # the wall's thickness (light comes from the upper left).
    inner = arch_sdf(0.046, 0.198, 0.475, floor_y)

    # View through the opening: sea-glass sky over a calm navy sea
    horizon = 0.70
    sky = mix(TEAL_SOFT * 0.95 + 0.05, PORCELAIN, smoothstep(0.15, horizon, y))
    sun = np.exp(-(((px - 0.12) / 0.16) ** 2 + ((y - 0.60) / 0.10) ** 2))
    sky = sky + (WARM_LIGHT - sky) * (0.55 * sun)[..., None]
    sea_t = smoothstep(horizon, 1.0, y)
    sea = mix(TEAL_DEEP * 0.85, NAVY_MID, sea_t)
    ripple_n = value_noise(w, h, 40, 3, seed=5)
    ripple = smoothstep(0.55, 0.8, ripple_n) * (1 - sea_t)
    sea = sea + (TEAL_SOFT - sea) * (0.12 * ripple)[..., None]
    view = np.where((y < horizon)[..., None], sky, sea)
    haze = np.exp(-((y - horizon) / 0.025) ** 2)
    view = view + (PORCELAIN - view) * (0.55 * haze)[..., None]

    # Reveal (the thickness of the wall inside the arch), shaded darker on the
    # side facing away from the light, with soft ambient occlusion at edges.
    reveal_shade = 0.70 + 0.18 * smoothstep(-0.3, 0.3, -px)
    reveal = WARM_PLASTER * reveal_shade[..., None] * (0.95 + 0.06 * plaster_tex)[..., None]
    reveal = mix(reveal, reveal * 0.86, smoothstep(0.0, 0.03, -outer) * (1 - smoothstep(0.0, 0.02, -inner)))

    aa = 1.5 / h
    m_outer = smoothstep(aa, -aa, outer)
    m_inner = smoothstep(aa, -aa, inner)
    img = mix(wall, reveal, m_outer)
    img = mix(img, view, m_inner)

    # Contact shadow on the wall just outside the arch edge (depth cue)
    edge_ao = np.exp(-np.maximum(outer, 0) / 0.012) * (1 - m_outer)
    img = img * (1.0 - 0.10 * edge_ao)[..., None]

    # Diagonal sunbeam raking across the wall from the upper left
    beam_axis = (x * 0.8 + y * 0.6)
    beam = smoothstep(0.30, 0.42, beam_axis) * (1 - smoothstep(0.62, 0.80, beam_axis))
    img = img + (WARM_LIGHT - img) * (0.16 * beam * (1 - m_inner))[..., None]

    # Floor plane: pale stone with light from the opening spilling in as a
    # soft trapezoid, and a crisp threshold edge where wall meets floor.
    fy = np.clip((y - floor_y) / (1 - floor_y), 0, 1)
    floor = mix(ALABASTER * 0.96, WARM_PLASTER * 0.80, fy)
    spill_w = 0.24 + fy * 0.16
    spill = smoothstep(spill_w, spill_w - 0.08, np.abs(px - 0.06 - fy * 0.04)) * (1 - fy * 0.5)
    floor = floor + (WARM_LIGHT - floor) * (0.30 * spill)[..., None]
    floor = floor + (TEAL_SOFT - floor) * (0.10 * spill)[..., None]
    m_floor = smoothstep(floor_y - aa, floor_y + aa, y)
    img = mix(img, floor, m_floor)
    threshold_line = np.exp(-((y - floor_y) / 0.004) ** 2)
    img = img * (1.0 - 0.12 * threshold_line)[..., None]

    return finish(img, grain=0.014, vignette=0.10)


# ---------------------------------------------------------------------------
# 2. Sea-glass horizon: coastal mist over layered navy water
# ---------------------------------------------------------------------------
def render_horizon() -> Image.Image:
    w, h = W * SS, H * SS
    x, y = grid(w, h)
    aspect = w / h
    px = (x - 0.5) * aspect

    horizon = 0.56
    # Sky: icy teal at the zenith dissolving into porcelain haze
    sky = mix(TEAL_GLOW * 0.82 + 0.10, PORCELAIN, smoothstep(0.0, horizon, y) ** 0.8)
    clouds = value_noise(w, h, 3, 5, seed=21)
    streak = smoothstep(0.52, 0.75, clouds) * smoothstep(0.05, 0.45, y) * (1 - smoothstep(0.45, horizon, y))
    sky = sky + (np.ones(3) - sky) * (0.35 * streak)[..., None]
    sun = np.exp(-(((px + 0.18) / 0.10) ** 2 + ((y - horizon + 0.06) / 0.07) ** 2))
    glow = np.exp(-(((px + 0.18) / 0.55) ** 2 + ((y - horizon) / 0.30) ** 2))
    sky = sky + (WARM_LIGHT - sky) * (0.75 * sun + 0.25 * glow)[..., None]

    # Distant headland: a low, hazy silhouette on the right, mostly lost in mist
    profile = value_noise(w, 1, 5, 4, seed=3)[0]
    ridge = horizon - (0.012 + 0.05 * profile) * smoothstep(0.58, 0.95, x[0])
    land = smoothstep(ridge[None, :] - 0.0015, ridge[None, :] + 0.0015, y) * (y < horizon)
    land_col = mix(NAVY_TWILIGHT, PORCELAIN, 0.55 + 0.25 * smoothstep(ridge[None, :] - 1e-3, horizon, y))
    sky = mix(sky, land_col, land * 0.85)

    # Water: perspective-compressed ripples, lighter near the horizon
    depth = np.clip((y - horizon) / (1 - horizon), 0, 1)
    water = mix(mix(TEAL_SOFT, TEAL_DEEP, 0.35), NAVY_MID, smoothstep(0.0, 1.0, depth) ** 0.9)
    # Wave texture: anisotropic noise (long horizontally, thin vertically),
    # sampled in perspective so ripples compress toward the horizon.
    persp = 1.0 / (depth + 0.05)
    def wave_field(seed, rows_per_unit, freq_x):
        # Smoothly interpolated lattice noise addressed by (perspective row, x)
        rng = np.random.default_rng(seed)
        v = persp * rows_per_unit
        lat = rng.random((int(v.max()) + 3, int(freq_x) + 3))
        r = v
        c = x * freq_x
        r0 = np.floor(r).astype(int)
        c0 = np.floor(c).astype(int)
        fr = smoothstep(0.0, 1.0, r - r0)
        fc = smoothstep(0.0, 1.0, c - c0)
        a = lat[r0, c0]
        b = lat[r0, c0 + 1]
        cc = lat[r0 + 1, c0]
        d = lat[r0 + 1, c0 + 1]
        return (a * (1 - fc) + b * fc) * (1 - fr) + (cc * (1 - fc) + d * fc) * fr
    wave = wave_field(8, 9.0, 22)
    wave2 = wave_field(9, 16.0, 70)
    water = water + (TEAL_SOFT - water) * (0.14 * smoothstep(0.55, 0.9, wave) * (1 - depth * 0.6))[..., None]
    water = water * (1.0 - 0.12 * smoothstep(0.6, 0.1, wave2) * depth)[..., None]
    # Sun glitter: many tiny horizontal flecks inside a column under the sun
    column = np.exp(-((px + 0.18) / (0.04 + depth * 0.20)) ** 2)
    flecks = smoothstep(0.80, 0.93, wave2) * smoothstep(0.55, 0.85, wave)
    glitter = np.clip(column * (flecks * 1.1 * (1 - depth * 0.75) + 0.12 * (1 - depth)), 0, 1)
    water = water + (WARM_LIGHT - water) * glitter[..., None]

    img = np.where((y < horizon)[..., None], sky, water)

    # Low mist band hugging the horizon
    mist = np.exp(-((y - horizon) / 0.035) ** 2) * (0.75 + 0.25 * value_noise(w, h, 5, 3, seed=31))
    img = img + (PORCELAIN - img) * (0.65 * mist)[..., None]

    return finish(img, grain=0.016, vignette=0.14)


# ---------------------------------------------------------------------------
# 3. Midnight linen: woven indigo with soft folds and a warm ambient glow
# ---------------------------------------------------------------------------
def aniso_noise(w: int, h: int, cells_x: int, cells_y: int, seed: int) -> np.ndarray:
    """Noise stretched along one axis: few cells on one axis, many on the other."""
    rng = np.random.default_rng(seed)
    lat = rng.random((cells_y + 1, cells_x + 1))
    img = Image.fromarray((lat * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC)
    return np.asarray(img, dtype=np.float64) / 255.0


def render_linen() -> Image.Image:
    """Navy linen drape (curtain) lit by a cool key light and a warm lamp."""
    w, h = W * SS, H * SS
    x, y = grid(w, h)
    aspect = w / h
    px = x * aspect

    # Drape height field: vertical folds, gathered (higher frequency) at the
    # top and relaxing toward the hem, with a gentle sway so they're not ruled.
    gather = 1.0 + 0.35 * (1.0 - y)
    sway = 0.025 * np.sin(y * 4.0 + px * 2.0) + 0.02 * (value_noise(w, h, 2.0, 2, seed=61) - 0.5)
    u = (px + sway) * gather
    folds = (
        0.55 * np.sin(u * 2 * np.pi * 2.1 + 0.3)
        + 0.30 * np.sin(u * 2 * np.pi * 3.7 + 1.9)
        + 0.15 * np.sin(u * 2 * np.pi * 6.3 + 0.7)
    )
    gy, gx = np.gradient(folds)
    gx *= h / 10.0
    gy *= h / 10.0
    nlen = np.sqrt(gx**2 + gy**2 + 1.0)
    nx, ny, nz = -gx / nlen, -gy / nlen, 1.0 / nlen

    # Key light (cool, from the upper left) and fold occlusion in the valleys
    key = np.clip(nx * -0.70 + ny * -0.25 + nz * 0.67, 0, 1)
    valley = smoothstep(0.4, -0.9, folds)
    occlusion = 1.0 - 0.45 * valley

    # Linen texture: irregular threads (tone/thickness vary per thread)
    threads_x, threads_y = 220, 150
    warp_tone = aniso_noise(w, h, threads_x, 5, seed=51)
    weft_tone = aniso_noise(w, h, 7, threads_y, seed=52)
    slub = aniso_noise(w, h, 70, 30, seed=53)
    tu, tv = u * threads_x / aspect, y * threads_y
    over = ((np.floor(tu) + np.floor(tv)) % 2) < 1
    thread = np.where(
        over,
        np.sin(np.pi * (tu % 1.0)) * (0.75 + 0.35 * warp_tone),
        np.sin(np.pi * (tv % 1.0)) * (0.75 + 0.35 * weft_tone),
    )
    texture = 0.86 + 0.16 * thread + 0.10 * (slub - 0.5)

    albedo = mix(NAVY_MID, NAVY_TWILIGHT, 0.55) * texture[..., None]

    # Warm lamp just off-frame lower right: light falls off with distance and
    # hits fold faces turned toward it.
    lamp_x, lamp_y = 1.06 * aspect, 0.92  # just off-frame
    ldx, ldy = lamp_x - px, lamp_y - y
    ldist = np.sqrt(ldx**2 + ldy**2) + 1e-6
    facing = np.clip((nx * ldx + ny * ldy) / ldist * 0.8 + nz * 0.45, 0, 1)
    falloff = np.exp(-(ldist / 0.70) ** 2)
    warm = hexrgb('FFC98A')

    light = (
        0.36  # ambient
        + 0.90 * key[..., None] * hexrgb('DCEBFF')
        + 3.2 * (falloff * facing)[..., None] * warm
    ) * occlusion[..., None]
    img = albedo * light

    # Subtle teal sheen on the brightest fold crests
    crest = np.clip((key - 0.78) / 0.22, 0, 1) ** 2
    img = img + (TEAL_DEEP * 0.55 - img) * (0.18 * crest)[..., None]

    # Soft bloom from the lamp itself bleeding into the frame corner
    # Warm haze in the air in front of the drape (added light, so it stays
    # golden instead of greying out against the navy)
    haze = np.exp(-(((px - lamp_x) ** 2 + (y - lamp_y) ** 2) / 0.09))
    img = img + warm * (0.30 * haze)[..., None]

    return finish(img, grain=0.016, vignette=0.20)


def main() -> None:
    out_dir = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parent.parent / 'assets' / 'moodboard'
    out_dir.mkdir(parents=True, exist_ok=True)
    for name, fn in (
        ('alabaster-arch', render_arch),
        ('seaglass-horizon', render_horizon),
        ('navy-linen', render_linen),
    ):
        img = fn().filter(ImageFilter.UnsharpMask(radius=1.2, percent=40, threshold=2))
        path = out_dir / f'{name}.jpg'
        img.save(path, quality=88, optimize=True, progressive=True)
        print(f'wrote {path} ({path.stat().st_size // 1024} KB)')


if __name__ == '__main__':
    main()
