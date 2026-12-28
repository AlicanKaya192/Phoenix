"""Makes the brain in the middle of the vault's ring: one hemisphere, one half of
the cerebellum and the stem, as points on spheres that the window can rebuild.

    python make_brain.py <beyinVerisi.ts> [preview.png]

It needs numpy, and nothing else.

Everything comes from the formulas below: the outline from a few smooth
ellipsoids, the folds from a pattern that grows on the surface by itself
(Swift and Hohenberg's equation), as those of a real cortex do while it grows.
x points outwards from the middle, y up, z to the forehead; the brain is about
two units long.
"""

import base64
import struct
import sys
import zlib

import numpy as np


# --- a sphere of triangles -------------------------------------------------

def icosphere(level):
    p = (1 + 5 ** 0.5) / 2
    v = [(-1, p, 0), (1, p, 0), (-1, -p, 0), (1, -p, 0), (0, -1, p), (0, 1, p),
         (0, -1, -p), (0, 1, -p), (p, 0, -1), (p, 0, 1), (-p, 0, -1), (-p, 0, 1)]
    f = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4),
         (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8),
         (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]
    v = [np.array(a, float) / np.linalg.norm(a) for a in v]
    for _ in range(level):
        middle, faces = {}, []

        def mid(a, b):
            key = (min(a, b), max(a, b))
            if key not in middle:
                m = v[a] + v[b]
                v.append(m / np.linalg.norm(m))
                middle[key] = len(v) - 1
            return middle[key]

        for a, b, c in f:
            ab, bc, ca = mid(a, b), mid(b, c), mid(c, a)
            faces += [(a, ab, ca), (b, bc, ab), (c, ca, bc), (ab, bc, ca)]
        f = faces
    return np.array(v), np.array(f)


def neighbours(count, faces):
    near = [set() for _ in range(count)]
    for a, b, c in faces:
        near[a] |= {b, c}
        near[b] |= {a, c}
        near[c] |= {a, b}
    table = np.array([list(n) + [i] * (6 - len(n)) for i, n in enumerate(near)])
    return table, np.array([len(n) for n in near])


def normals(points, faces):
    a, b, c = (points[faces[:, i]] for i in range(3))
    face = np.cross(b - a, c - a)
    n = np.zeros_like(points)
    for i in range(3):
        np.add.at(n, faces[:, i], face)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)


# --- outlines ----------------------------------------------------------------

def ellipsoid(p, middle, size, turn=0.0):
    """About the distance to an ellipsoid turned around x."""
    q = p - np.array(middle)
    c, s = np.cos(turn), np.sin(turn)
    q = np.stack([q[:, 0], c * q[:, 1] - s * q[:, 2], s * q[:, 1] + c * q[:, 2]], 1)
    size = np.array(size)
    k0 = np.linalg.norm(q / size, axis=1)
    k1 = np.linalg.norm(q / size ** 2, axis=1)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-9)


def join(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def cut(a, b, k):
    return -join(-a, -b, k)


def cerebrum(p):
    front = ellipsoid(p, (0.27, 0.10, 0.46), (0.43, 0.52, 0.54), 0.10)
    crown = ellipsoid(p, (0.30, 0.17, -0.12), (0.53, 0.59, 0.66))
    back = ellipsoid(p, (0.24, 0.00, -0.60), (0.42, 0.45, 0.42), -0.15)
    upper = join(join(front, crown, 0.16), back, 0.18)
    # Flat below, where the skull's floor is.
    upper = cut(upper, -(p[:, 1] + 0.24 + 0.10 * p[:, 2]), 0.12)
    temple = ellipsoid(p, (0.44, -0.27, 0.08), (0.235, 0.215, 0.56), 0.20)
    temple_end = ellipsoid(p, (0.42, -0.24, 0.42), (0.20, 0.19, 0.24))
    low_back = ellipsoid(p, (0.36, -0.18, -0.42), (0.30, 0.22, 0.42), 0.12)
    lower = join(join(temple, temple_end, 0.10), low_back, 0.14)
    # A small blend leaves the deep furrow between the temple and the rest.
    whole = join(upper, lower, 0.035)
    # The inner side is a wall beside the other hemisphere.
    return cut(whole, 0.014 - p[:, 0], 0.07)


def cerebellum(p):
    a = ellipsoid(p, (0.25, -0.44, -0.58), (0.36, 0.215, 0.33), 0.25)
    b = ellipsoid(p, (0.02, -0.43, -0.58), (0.20, 0.17, 0.27), 0.25)
    return cut(join(a, b, 0.08), -p[:, 0] - 0.002, 0.02)


def stem(p):
    pons = ellipsoid(p, (0, -0.43, -0.10), (0.18, 0.17, 0.155))
    t = np.clip((-0.38 - p[:, 1]) / 0.62, 0, 1)
    r = 0.125 - 0.045 * t
    line = np.sqrt(p[:, 0] ** 2 + (p[:, 2] + 0.16 + 0.16 * t) ** 2) - r
    column = cut(cut(line, p[:, 1] + 0.10, 0.03), -(p[:, 1] + 1.0), 0.05)
    return join(pons, column, 0.07)


def onto(shape, sphere, middle):
    """The outermost point of the shape in every direction from a point inside."""
    middle = np.array(middle)
    far = np.full(len(sphere), 1.7)
    for _ in range(160):
        d = shape(middle + sphere * far[:, None])
        far = np.maximum(far - np.clip(d, 0.0, 0.05) * 0.8, 0.0)
    return middle + sphere * far[:, None]


def gradient(shape, p, e=1e-3):
    g = np.stack([shape(p + e * axis) - shape(p - e * axis) for axis in np.eye(3)], 1)
    return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)


def even_out(shape, points, near, rounds):
    """Moves the points along the surface until they are about as far from each other."""
    for _ in range(rounds):
        aim = points[near].mean(1)
        n = gradient(shape, points)
        step = aim - points
        points = points + 0.6 * (step - (step * n).sum(1, keepdims=True) * n)
        d = shape(points)
        points = points - n * np.clip(d, -0.02, 0.02)[:, None]
    return points


# --- folds -------------------------------------------------------------------

def furrow(points, line, width):
    """1 on a line through the given places, 0 away from it."""
    line = np.array(line, float)
    best = np.full(len(points), 9.0)
    for a, b in zip(line[:-1], line[1:]):
        t = np.clip(((points - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)
        best = np.minimum(best, np.linalg.norm(points - a - t[:, None] * (b - a), axis=1))
    return np.exp(-(best / width) ** 2)


def folds(points, near, waves, hold, seed, rounds=130):
    """Every place grows with what is close to it and is held back by what is a
    little farther away; ridges of one width come out and find their own way.
    Their width goes from one of `waves` to the other over the surface."""
    apart = np.linalg.norm(points[near] - points[:, None], axis=2)
    step = np.sqrt((apart ** 2).mean() / 2)
    sizes = []
    for wave in waves:
        close = max(1, round((wave / 5.72 / step) ** 2))
        sizes.append((close, round((1.6 * wave / 5.72 / step) ** 2)))
    print("  smoothing", sizes, flush=True)

    def smooth(u, times):
        for _ in range(times):
            u = u[near].mean(1)
        return u

    def grown(u, close, wide):
        inner = smooth(u, close)
        return inner - smooth(inner, wide - close)

    share = np.clip(0.5 + 0.8 * noise(points, 2.6, seed + 50), 0, 1)
    u = smooth(np.random.default_rng(seed).normal(0, 1, len(points)), sizes[0][0])
    u /= u.std()
    for _ in range(rounds):
        fine, broad = (grown(u, *size) for size in sizes)
        u = np.tanh(6 * (share * fine + (1 - share) * broad) + 0.10) - 1.3 * hold
        u = np.clip(u, -1, 1)
    return smooth(u, 2)


def noise(p, scale, seed):
    r = np.random.default_rng(seed)
    out = np.zeros(len(p))
    for _ in range(24):
        k = r.normal(0, scale, 3)
        out += np.cos(p @ k + r.uniform(0, 6.283))
    return out / 24 ** 0.5


def ridges(u):
    """Broad round ridges, and narrow deep furrows between them."""
    lo, hi = np.percentile(u, [3, 90])
    t = np.clip((u - lo) / (hi - lo), 0, 1)
    return np.sqrt(np.clip(1 - (1 - t) ** 2.2, 0, 1))


def lifted(points, n, fold, middle, height):
    return points + n * ((fold - middle) * height)[:, None]


# The window lifts the points in the same way; the numbers there are these.
CORTEX = (0.72, 0.056)
LEAVES = (0.60, 0.022)


def room(points):
    """Beside the other hemisphere there is no room to swell."""
    return np.clip((points[:, 0] - 0.02) / 0.10, 0.25, 1)


def main():
    out = sys.argv[1]
    level = int(sys.argv[3]) if len(sys.argv) > 3 else 6

    sphere, faces = icosphere(level)
    near, _ = neighbours(len(sphere), faces)
    p = even_out(cerebrum, onto(cerebrum, sphere, (0.30, 0.02, -0.04)), near, 60)
    n = normals(p, faces)
    sides = []
    for side in range(2):
        # The furrows every brain has: beside the temple, between the front and
        # the crown, and before the back of the head. No two sides are alike.
        off = np.random.default_rng(90 + side)

        def line(*places):
            return [np.array(a) + off.normal(0, 0.018, 3) for a in places]

        known = np.maximum.reduce([
            furrow(p, line((0.62, -0.16, 0.46), (0.72, -0.08, 0.16), (0.74, 0.03, -0.16), (0.68, 0.14, -0.38)), 0.034),
            furrow(p, line((0.05, 0.76, -0.16), (0.36, 0.66, -0.06), (0.62, 0.42, 0.06), (0.72, 0.14, 0.14)), 0.02),
            furrow(p, line((0.02, 0.42, -0.78), (0.24, 0.40, -0.74)), 0.02),
            furrow(p, line((0.58, -0.36, 0.40), (0.67, -0.27, 0.05), (0.64, -0.16, -0.35)), 0.018),
        ])
        sides.append(ridges(folds(p, near, (0.112, 0.150), known, 11 + side)))

    s5, f5 = icosphere(level - 1)
    near5, _ = neighbours(len(s5), f5)
    q = even_out(cerebellum, onto(cerebellum, s5, (0.20, -0.44, -0.58)), near5, 40)
    # Thin leaves, one above the other, that bend around the back.
    bent = q[:, 1] + 0.32 * (q[:, 2] + 0.58) + 0.10 * q[:, 0] + 0.010 * noise(q, 6, 5)
    leaves = np.sqrt(0.5 + 0.5 * np.cos(98 * bent))

    s4, f4 = icosphere(level - 2)
    near4, _ = neighbours(len(s4), f4)
    r = even_out(stem, onto(stem, s4, (0, -0.45, -0.16)), near4, 40)

    parts = [(level, p, sides), (level - 1, q, [leaves]), (level - 2, r, [np.full(len(r), 0.8)])]
    body = b"".join(np.round(points * 24000).astype("<i2").tobytes() for _, points, _ in parts)
    body += b"".join(np.round(np.clip(fold, 0, 1) * 255).astype("u1").tobytes()
                     for _, _, values in parts for fold in values)
    with open(out, "w", encoding="utf-8", newline="\n") as file:
        file.write("// Made by tools/make_brain.py, which says what is in it; not to be changed by hand.\n"
                   f'export const BEYIN_VERISI =\n  "{base64.b64encode(body).decode()}";\n')
    print("written", out, [(lvl, len(x)) for lvl, x, _ in parts], flush=True)

    if len(sys.argv) > 2 and sys.argv[2] != "-":
        flip = np.array([-1, 1, 1])
        whole = [lifted(p, n, fold, CORTEX[0], CORTEX[1] * room(p)) for fold in sides]
        small = lifted(q, normals(q, f5), leaves, *LEAVES)
        preview(sys.argv[2], [
            (whole[0], faces, sides[0]), (whole[1] * flip, faces[:, ::-1], sides[1]),
            (small, f5, leaves), (small * flip, f5[:, ::-1], leaves),
            (r, f4, np.full(len(r), 0.8))])


def preview(path, meshes, size=420):
    """Draws it from three sides, point by point, to be looked at."""
    views = [(0.0, 0.66), (1.25, 0.25), (np.pi / 2, 0.0), (0.5, 1.2)]
    sheet = np.zeros((size, size * len(views), 3))
    for k, (turn, tilt) in enumerate(views):
        image = np.zeros((size, size, 3))
        depth = np.full((size, size), -9.0)
        c, s, ct, st = np.cos(turn), np.sin(turn), np.cos(tilt), np.sin(tilt)
        for points, faces, fold in meshes:
            n = normals(points, faces)
            # Four points on each triangle are dense enough at this size.
            for w in [(1, 0, 0), (0, 1, 0), (0, 0, 1), (1 / 3, 1 / 3, 1 / 3), (.5, .5, 0), (0, .5, .5), (.5, 0, .5)]:
                pp = sum(points[faces[:, i]] * w[i] for i in range(3))
                nn = sum(n[faces[:, i]] * w[i] for i in range(3))
                ff = sum(fold[faces[:, i]] * w[i] for i in range(3))

                def look(a):
                    x = c * a[:, 0] - s * a[:, 2]
                    z = s * a[:, 0] + c * a[:, 2]
                    return x, ct * a[:, 1] - st * z, st * a[:, 1] + ct * z

                x, y, z = look(pp)
                nx, ny, nz = look(nn)
                light = np.clip(0.35 * nx + 0.65 * ny + 0.65 * nz, 0, 1)
                shade = (0.15 + 0.85 * light) * (0.25 + 0.75 * ff)
                i = np.clip(((0.5 - y / 2.3) * size).astype(int), 0, size - 2)
                j = np.clip(((0.5 + x / 2.3) * size).astype(int), 0, size - 2)
                i = np.concatenate([i, i, i + 1, i + 1])
                j = np.concatenate([j, j + 1, j, j + 1])
                z, shade, nz = np.tile(z, 4), np.tile(shade, 4), np.tile(nz, 4)
                order = np.argsort(z)
                i, j, z, shade, nz = i[order], j[order], z[order], shade[order], nz[order]
                keep = nz > 0
                i, j, z, shade = i[keep], j[keep], z[keep], shade[keep]
                nearer = z > depth[i, j]
                i, j, z, shade = i[nearer], j[nearer], z[nearer], shade[nearer]
                depth[i, j] = z
                image[i, j] = shade[:, None] * [0.55, 0.85, 1.0]
        sheet[:, k * size:(k + 1) * size] = image
    data = (np.clip(sheet, 0, 1) ** 0.8 * 255).astype("u1")
    rows = b"".join(b"\0" + row.tobytes() for row in data)

    def chunk(kind, body):
        return struct.pack(">I", len(body)) + kind + body + struct.pack(">I", zlib.crc32(kind + body))

    head = struct.pack(">IIBBBBB", data.shape[1], data.shape[0], 8, 2, 0, 0, 0)
    with open(path, "wb") as file:
        file.write(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", head) + chunk(b"IDAT", zlib.compress(rows)) + chunk(b"IEND", b""))


if __name__ == "__main__":
    main()
