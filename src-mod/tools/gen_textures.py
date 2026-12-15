"""Sinh texture pixel-art cho mod Huyen Binh.

Chay:  python3 tools/gen_textures.py
Ket qua ghi vao src/main/resources/assets/mysticarsenal/textures/
"""
import math
import os
from PIL import Image

ROOT = os.path.join(os.path.dirname(__file__), '..', 'src', 'main', 'resources', 'assets', 'mysticarsenal', 'textures')
ITEM = os.path.join(ROOT, 'item')
ENTITY = os.path.join(ROOT, 'entity')
os.makedirs(ITEM, exist_ok=True)
os.makedirs(ENTITY, exist_ok=True)

SQ2 = math.sqrt(2)


def lerp(a, b, f):
    f = max(0.0, min(1.0, f))
    return tuple(int(round(a[i] + (b[i] - a[i]) * f)) for i in range(len(a)))


def rgba(c, a=255):
    return c if len(c) == 4 else (c[0], c[1], c[2], a)


class Canvas:
    """Luoi pixel co nhan (base) va lop phat sang (glow)."""

    def __init__(self, w, h=None):
        self.w, self.h = w, h or w
        self.px = {}
        self.glow = {}

    def set(self, x, y, c, glow=False):
        if 0 <= x < self.w and 0 <= y < self.h:
            self.px[(x, y)] = rgba(c)
            if glow:
                self.glow[(x, y)] = rgba(c)
            else:
                self.glow.pop((x, y), None)

    def outline(self, color, diagonal=False):
        out = []
        nb = [(1, 0), (-1, 0), (0, 1), (0, -1)]
        if diagonal:
            nb += [(1, 1), (1, -1), (-1, 1), (-1, -1)]
        for y in range(self.h):
            for x in range(self.w):
                if (x, y) in self.px:
                    continue
                if any((x + dx, y + dy) in self.px for dx, dy in nb):
                    out.append((x, y))
        for p in out:
            self.px[p] = rgba(color)

    def image(self, glow_only=False):
        im = Image.new('RGBA', (self.w, self.h), (0, 0, 0, 0))
        if glow_only:
            src = self.glow
        else:
            src = {p: c for p, c in self.px.items() if p not in self.glow}
        for (x, y), c in src.items():
            im.putpixel((x, y), c)
        return im

    def full_image(self):
        im = Image.new('RGBA', (self.w, self.h), (0, 0, 0, 0))
        for (x, y), c in self.px.items():
            im.putpixel((x, y), c)
        return im


def diag_coords(x, y, ox, oy):
    """Toa do doc theo duong cheo (s: huong len-phai) va ngang (t: huong xuong-phai)."""
    cx, cy = x + 0.5 - ox, y + 0.5 - oy
    s = (cx - cy) / SQ2
    t = (cx + cy) / SQ2
    return s, t


def seg_dist(px, py, ax, ay, bx, by):
    vx, vy = bx - ax, by - ay
    wx, wy = px - ax, py - ay
    L = vx * vx + vy * vy
    f = 0 if L == 0 else max(0, min(1, (wx * vx + wy * vy) / L))
    dx, dy = ax + vx * f - px, ay + vy * f - py
    return math.hypot(dx, dy), f


# ---------------------------------------------------------------- Kiem Bong Ma
def phantom_blade():
    c = Canvas(32)
    ox, oy = 9.0, 23.0
    OUT = (22, 8, 40)
    for y in range(32):
        for x in range(32):
            s, t = diag_coords(x, y, ox, oy)
            k = round(t * SQ2)  # chi so duong cheo ngang (-3..3)
            # --- Luoi kiem
            if 1.2 <= s <= 27.6:
                hw = 3 if s < 19 else (3 if s < 21.5 else (2 if s < 24 else (1 if s < 26.2 else 0)))
                notch = 5 < s < 18 and (int(s * SQ2) % 5 == 0)
                lim_dark = hw - (1 if notch else 0)
                if -hw <= k <= lim_dark:
                    f = (s - 1.2) / 26.4
                    if k == 0:
                        c.set(x, y, lerp((90, 255, 240), (255, 110, 245), f), glow=True)
                    elif k == -hw:
                        c.set(x, y, lerp((238, 232, 255), (255, 240, 255), f))
                    elif k < 0:
                        c.set(x, y, lerp((165, 150, 235), (190, 160, 245), f))
                    elif k == lim_dark:
                        c.set(x, y, lerp((58, 28, 120), (88, 34, 140), f))
                    elif k == 1:
                        c.set(x, y, lerp((70, 50, 150), (95, 45, 160), f))
                    else:
                        c.set(x, y, lerp((120, 90, 210), (150, 95, 220), f))
                    continue
            # --- Chuoi kiem (canh vu cong len)
            at = abs(t)
            if at <= 6.0 and (-0.9 + 0.32 * at) <= s <= (1.3 + 0.32 * at):
                if at < 1.1 and -0.6 < s < 1.2:
                    c.set(x, y, (110, 250, 255), glow=True)  # ngoc giua
                elif t < 0:
                    c.set(x, y, (168, 156, 210) if s > 0.35 * at + 0.2 else (110, 98, 150))
                else:
                    c.set(x, y, (88, 72, 128) if s > 0.35 * at + 0.2 else (58, 44, 92))
                continue
            # --- Can cam
            if -7.6 <= s < -0.9 and at <= 1.05:
                band = int((s + 8) * SQ2 * 0.75) % 2
                base = (98, 62, 140) if band else (52, 30, 74)
                if t < -0.3:
                    base = lerp(base, (150, 120, 190), 0.35)
                c.set(x, y, base)
                continue
            # --- Ngoc chuoi
            if abs(s + 9.2) + at <= 2.05:
                if abs(s + 9.2) + at <= 0.8:
                    c.set(x, y, (255, 200, 255), glow=True)
                elif t < 0 or s > -9.2:
                    c.set(x, y, (205, 120, 255), glow=True)
                else:
                    c.set(x, y, (120, 50, 190))
    c.outline(OUT)
    # Manh hon ma bay quanh luoi kiem
    for (x, y, a) in [(25, 11, 170), (22, 15, 120), (27, 8, 110), (19, 18, 90), (29, 5, 140)]:
        if (x, y) not in c.px:
            c.px[(x, y)] = (190, 140, 255, a)
            c.glow[(x, y)] = (190, 140, 255, a)
    c.image().save(os.path.join(ITEM, 'phantom_blade.png'))
    c.image(glow_only=True).save(os.path.join(ITEM, 'phantom_blade_glow.png'))


# ---------------------------------------------------------------- Cung Thoi Gian
def bezier(a, b, ctrl, f):
    return ((1 - f) ** 2 * a[0] + 2 * (1 - f) * f * ctrl[0] + f * f * b[0],
            (1 - f) ** 2 * a[1] + 2 * (1 - f) * f * ctrl[1] + f * f * b[1])


CHRONO_PAL = dict(name='chrono_bow', out=(40, 22, 10), tip=(140, 245, 255), hi=(255, 226, 120), mid=(224, 168, 52), lo=(150, 92, 30),
                  vein=(120, 230, 255), string=(150, 245, 255), atip=(170, 255, 255), anock=(235, 250, 255), ashaft=(210, 170, 80),
                  afeather=(120, 210, 240), ahead=(90, 200, 230), clock=True, gem=(180, 255, 255), ring=(255, 214, 90), ring2=(190, 130, 40), ringin=(40, 120, 150))


def chrono_bow(stage, pal=CHRONO_PAL):
    """stage: -1 = dung yen, 0..2 = dang keo."""
    c = Canvas(32)
    k = stage + 1
    A = (28.5 - 0.5 * k, 3.0 + 1.0 * k)   # dau tren
    B = (3.0 + 1.0 * k, 28.5 - 0.5 * k)   # dau duoi
    C = (4.0 + 0.3 * k, 4.0 + 0.3 * k)    # diem dieu khien (phinh ve tren-trai)
    OUT = pal['out']

    # Day cung
    if stage < 0:
        pull = ((A[0] + B[0]) / 2 + 0.3, (A[1] + B[1]) / 2 + 0.3)
    else:
        d = [18.0, 19.5, 21.0][stage]
        pull = (d, d)
    string_px = set()
    for y in range(32):
        for x in range(32):
            p = (x + 0.5, y + 0.5)
            d1, _ = seg_dist(*p, A[0] - 0.8, A[1] + 0.8, *pull)
            d2, _ = seg_dist(*p, B[0] + 0.8, B[1] - 0.8, *pull)
            if min(d1, d2) <= 0.55:
                string_px.add((x, y))

    # Than cung (duong cong day dan)
    samples = [bezier(A, B, C, i / 400) for i in range(401)]
    grip = bezier(A, B, C, 0.5)
    for y in range(32):
        for x in range(32):
            p = (x + 0.5, y + 0.5)
            best, bf = 99, 0
            for i, q in enumerate(samples):
                dd = math.hypot(q[0] - p[0], q[1] - p[1])
                if dd < best:
                    best, bf = dd, i / 400
            mid = 1 - abs(bf - 0.5) * 2  # 1 o giua, 0 o dau
            thick = 0.75 + 1.05 * mid
            if best <= thick:
                # mat ngoai (tren-trai) sang, mat trong toi
                q = bezier(A, B, C, bf)
                side = (p[0] - q[0]) + (p[1] - q[1])
                tipness = min(bf, 1 - bf)
                if tipness < 0.06:
                    c.set(x, y, pal['tip'], glow=True)  # dau pha le
                elif side < -0.6:
                    c.set(x, y, pal['hi'])
                elif side < 0.3:
                    c.set(x, y, pal['mid'])
                else:
                    c.set(x, y, pal['lo'])
                # vach khac tren than
                if 0.12 < bf < 0.88 and abs((bf * 40) % 4 - 2) < 0.25 and side < 0.3:
                    c.set(x, y, pal['vein'], glow=True)

    # Day cung ve sau than (khong de len than)
    for (x, y) in string_px:
        if (x, y) not in c.px:
            c.set(x, y, pal['string'], glow=True)

    # Mui ten khi keo
    if stage >= 0:
        L = 16.5
        nock = pull
        tip = (nock[0] - L, nock[1] - L)
        for y in range(32):
            for x in range(32):
                p = (x + 0.5, y + 0.5)
                dd, f = seg_dist(*p, *tip, *nock)
                if dd <= 0.55 and (x, y) not in string_px:
                    if f < 0.14:
                        c.set(x, y, pal['atip'], glow=True)
                    elif f > 0.86:
                        c.set(x, y, pal['anock'])
                    else:
                        c.set(x, y, pal['ashaft'])
                # long vu
                if f > 0.8 and 0.55 < dd <= 1.5:
                    c.set(x, y, pal['afeather'])
                # dau mui ten rong hon
                if f < 0.07 and 0.55 < dd <= 1.3:
                    c.set(x, y, pal['ahead'], glow=True)

    # Mat dong ho o tay cam
    gx, gy = grip[0] + 0.6, grip[1] + 0.6
    for y in range(32):
        for x in range(32):
            r = math.hypot(x + 0.5 - gx, y + 0.5 - gy)
            if r <= 3.3:
                ang = math.atan2(y + 0.5 - gy, x + 0.5 - gx)
                if r > 2.4:
                    tooth = (math.degrees(ang) % 45) < 22
                    c.set(x, y, pal['ring'] if tooth else pal['ring2'])
                elif r > 1.6:
                    c.set(x, y, pal['ringin'])
                else:
                    c.set(x, y, pal['gem'], glow=True)
    # kim dong ho
    if pal['clock']:
        c.set(int(gx), int(gy) - 1, (30, 40, 70))
        c.set(int(gx), int(gy), (30, 40, 70))
        c.set(int(gx) + 1, int(gy), (30, 40, 70))

    c.outline(OUT)
    # day cung khong can vien qua day: xoa vien bao quanh day
    name = pal['name'] if stage < 0 else f"{pal['name']}_pulling_{stage}"
    c.image().save(os.path.join(ITEM, name + '.png'))
    c.image(glow_only=True).save(os.path.join(ITEM, name + '_glow.png'))


# ---------------------------------------------------------------- Mui ten (entity)
def chrono_arrow():
    im = Image.new('RGBA', (32, 32), (0, 0, 0, 0))
    gold, gold_d = (236, 190, 80, 255), (160, 110, 40, 255)
    tip, tip_l = (90, 220, 245, 255), (200, 255, 255, 255)
    feather, feather_d = (170, 240, 255, 255), (90, 170, 220, 255)
    # Than mui ten (hang 2), dau o ben trai
    for x in range(0, 16):
        im.putpixel((x, 2), gold if x % 3 else gold_d)
    # Dau mui ten pha le
    for (x, y) in [(0, 0), (1, 0), (2, 0), (1, 1), (2, 1), (3, 1), (1, 3), (2, 3), (3, 3), (0, 4), (1, 4), (2, 4)]:
        im.putpixel((x, y), tip)
    for (x, y) in [(0, 2), (1, 2), (2, 2), (3, 2)]:
        im.putpixel((x, y), tip_l)
    # Long vu
    for (x, y) in [(12, 1), (13, 1), (14, 1), (12, 3), (13, 3), (14, 3)]:
        im.putpixel((x, y), feather if x != 12 else feather_d)
    # Mat sau (chu thap)
    for y in range(5, 10):
        im.putpixel((2, y), feather)
    for x in range(0, 5):
        im.putpixel((x, 7), feather)
    im.putpixel((2, 7), tip_l)
    im.save(os.path.join(ENTITY, 'chrono_arrow.png'))


# ---------------------------------------------------------------- Bua Trong Luc (3D)
def metal_panel(im, x0, y0, w, h, base, light, dark, rivets=False, rune=False):
    for y in range(h):
        for x in range(w):
            c = base
            n = ((x * 7 + y * 13 + x * y) % 5) - 2  # nhieu nhe
            c = tuple(max(0, min(255, v + n * 3)) for v in c)
            if y == 0 or x == 0:
                c = light
            elif y == h - 1 or x == w - 1:
                c = dark
            elif y == 1 or x == 1:
                c = lerp(c, light, 0.4)
            elif y == h - 2 or x == w - 2:
                c = lerp(c, dark, 0.4)
            im.putpixel((x0 + x, y0 + y), rgba(c))
    if rivets:
        for (rx, ry) in [(3, 3), (w - 4, 3), (3, h - 4), (w - 4, h - 4)]:
            im.putpixel((x0 + rx, y0 + ry), rgba(light))
            im.putpixel((x0 + rx + 1, y0 + ry + 1), rgba(dark))
    if rune:
        cx, cy = x0 + w // 2, y0 + h // 2
        for i in range(-3, 4):
            im.putpixel((cx + i, cy), rgba((90, 60, 150)))
            im.putpixel((cx, cy + i), rgba((90, 60, 150)))
        for i in (-2, 2):
            im.putpixel((cx + i, cy + i), rgba((90, 60, 150)))
            im.putpixel((cx + i, cy - i), rgba((90, 60, 150)))


def gravity_hammer():
    im = Image.new('RGBA', (64, 64), (0, 0, 0, 0))
    steel, steel_l, steel_d = (72, 78, 96), (150, 160, 185), (30, 32, 44)
    cap, cap_l, cap_d = (56, 52, 80), (130, 120, 175), (24, 20, 38)
    # Mat dai cua dau bua (22x14)
    metal_panel(im, 0, 0, 22, 14, steel, steel_l, steel_d, rivets=True)
    # Mat tren/duoi (22x12)
    metal_panel(im, 0, 14, 22, 12, lerp(steel, steel_l, 0.15), steel_l, steel_d)
    # Mat dau bua (14x16), co ky hieu
    metal_panel(im, 22, 0, 14, 16, cap, cap_l, cap_d, rune=True)
    # Canh mat dau (3x16) va mat tren canh (3x14)
    metal_panel(im, 36, 0, 3, 16, cap, cap_l, cap_d)
    metal_panel(im, 39, 0, 3, 14, cap, cap_l, cap_d)
    # Can bua (3x38): go den bo vien vang
    for y in range(38):
        for x in range(3):
            c = (58, 36, 30) if x != 0 else (92, 60, 46)
            if y % 9 == 0:
                c = (220, 170, 70)
            im.putpixel((x, 26 + y), rgba(c))
    # Doan quan da (4x12)
    for y in range(12):
        for x in range(4):
            c = (100, 56, 40) if (x + y) % 4 < 2 else (70, 38, 28)
            if x == 0:
                c = lerp(c, (160, 110, 80), 0.4)
            im.putpixel((4 + x, 26 + y), rgba(c))
    # Chuoi bua (5x4 + 5x5)
    metal_panel(im, 8, 26, 5, 4, (200, 150, 60), (255, 220, 120), (120, 80, 30))
    metal_panel(im, 8, 30, 5, 5, (200, 150, 60), (255, 220, 120), (120, 80, 30))
    # Vong co (6x2 + 6x6)
    metal_panel(im, 14, 26, 6, 2, (200, 150, 60), (255, 220, 120), (120, 80, 30))
    metal_panel(im, 14, 28, 6, 6, (200, 150, 60), (255, 220, 120), (120, 80, 30))
    # Gai tren (4x3)
    metal_panel(im, 20, 26, 4, 3, cap, cap_l, cap_d)
    # Dau can (3x3)
    metal_panel(im, 24, 26, 3, 3, (200, 150, 60), (255, 220, 120), (120, 80, 30))
    im.save(os.path.join(ITEM, 'gravity_hammer_parts.png'))

    # Loi trong luc (phat sang) 16x32 -> 2 ban: binh thuong / dang tu luc
    for name, bright in (('gravity_hammer_core', 0.0), ('gravity_hammer_core_charged', 1.0)):
        core = Image.new('RGBA', (16, 16), (0, 0, 0, 255))
        for y in range(16):
            for x in range(16):
                cx, cy = x - 7.5, y - 7.5
                r = math.hypot(cx, cy)
                ang = math.atan2(cy, cx)
                swirl = (math.sin(ang * 3 + r * 0.9) + 1) / 2
                c = lerp((60, 20, 120), (170, 90, 255), swirl)
                c = lerp(c, (120, 255, 255), max(0, 1 - r / 4.5))
                if bright:
                    c = lerp(c, (230, 250, 255), 0.35 + 0.3 * swirl)
                if x in (0, 15) or y in (0, 15):
                    c = lerp(c, (30, 10, 60), 0.6)
                core.putpixel((x, y), rgba(c))
        core.save(os.path.join(ITEM, name + '.png'))


# ---------------------------------------------------------------- Luoi Hai Linh Hon
def soul_scythe(level):
    """level: 0 = chua co linh hon, 1 = co it, 2 = day (10)."""
    c = Canvas(32)
    OUT = (10, 18, 24)
    edge = [(60, 140, 140), (90, 235, 225), (190, 255, 250)][level]
    # Can (tu duoi-trai len tren-phai)
    A, B = (5.5, 29.5), (23.5, 5.5)
    for y in range(32):
        for x in range(32):
            d, f = seg_dist(x + 0.5, y + 0.5, *A, *B)
            if d <= 0.95:
                band = int(f * 30) % 6 == 0
                if band:
                    c.set(x, y, (225, 215, 190))
                else:
                    side = (x + 0.5 - (A[0] + (B[0] - A[0]) * f)) + (y + 0.5 - (A[1] + (B[1] - A[1]) * f))
                    c.set(x, y, (98, 70, 72) if side < 0 else (58, 38, 46))
    # Luoi hai hinh luoi liem
    C1, R1 = (14.0, 19.5), 15.5
    C2, R2 = (12.2, 23.8), 15.6
    for y in range(32):
        for x in range(32):
            px, py = x + 0.5, y + 0.5
            d1 = math.hypot(px - C1[0], py - C1[1])
            d2 = math.hypot(px - C2[0], py - C2[1])
            if d1 <= R1 and d2 > R2 and py < 15.5 and px < 24.5:
                inner = d2 - R2       # 0 = canh trong (canh sac)
                outer = R1 - d1       # 0 = lung luoi
                if inner < 0.9:
                    c.set(x, y, edge, glow=level > 0)
                elif outer < 0.8:
                    c.set(x, y, (52, 66, 78))
                elif inner < 1.9:
                    c.set(x, y, (178, 205, 210))
                else:
                    c.set(x, y, (112, 132, 146))
                    # chu khac linh hon tren than luoi
                    if level == 2 and int(px * 1.3) % 3 == 0:
                        c.set(x, y, (120, 255, 235), glow=True)
    # Khop noi luoi-can va ngoc linh hon
    for y in range(4, 9):
        for x in range(21, 26):
            if abs(x - 23) + abs(y - 6) <= 2:
                c.set(x, y, (70, 76, 90))
    gem = [(70, 150, 150), (110, 245, 235), (220, 255, 255)][level]
    for (x, y) in [(23, 6), (22, 6), (23, 5), (23, 7), (24, 6)]:
        c.set(x, y, gem if (x, y) == (23, 6) or level else lerp(gem, (40, 60, 70), 0.4), glow=True)
    # Dau can bang xuong
    for (x, y) in [(3, 30), (4, 30), (3, 29), (4, 29), (5, 30), (3, 31), (4, 28)]:
        c.set(x, y, (232, 224, 200))
    c.set(4, 29, (40, 30, 40))
    c.outline(OUT)
    if level == 2:
        for (x, y, a) in [(6, 4, 150), (10, 2, 120), (4, 8, 110), (15, 2, 90)]:
            if (x, y) not in c.px:
                c.px[(x, y)] = (140, 255, 240, a)
                c.glow[(x, y)] = (140, 255, 240, a)
    c.image().save(os.path.join(ITEM, f'soul_scythe_{level}.png'))
    c.image(glow_only=True).save(os.path.join(ITEM, f'soul_scythe_{level}_glow.png'))


# ---------------------------------------------------------------- Kiem Huyet Nguyen
def blood_blade(hungry):
    c = Canvas(32)
    ox, oy = 9.0, 23.0
    OUT = (20, 2, 6)
    vein = (255, 70, 90) if hungry else (175, 18, 36)
    for y in range(32):
        for x in range(32):
            s, t = diag_coords(x, y, ox, oy)
            k = round(t * SQ2)
            at = abs(t)
            # Luoi rong, cong nhe, mui nhon
            if 1.0 <= s <= 27.2:
                hw = 4 if s < 15 else (3 if s < 20 else (2 if s < 23.5 else (1 if s < 25.8 else 0)))
                lo = -hw + (1 if 8 < s < 20 and int(s * SQ2) % 4 == 0 else 0)  # rang cua o lung kiem
                if lo <= k <= hw:
                    f = (s - 1) / 26
                    if k == 0 or (hungry and k == 1 and int(s * SQ2) % 3 == 0) or (k == -1 and int(s * SQ2) % 5 == 0):
                        c.set(x, y, lerp(vein, (255, 150, 160) if hungry else (210, 40, 60), f * 0.5), glow=True)
                    elif k == hw:
                        c.set(x, y, (230, 200, 205))      # canh sac sang
                    elif k == lo:
                        c.set(x, y, (40, 6, 12))
                    elif k > 0:
                        c.set(x, y, lerp((140, 22, 34), (170, 30, 44), f))
                    else:
                        c.set(x, y, lerp((84, 10, 22), (110, 14, 28), f))
                    continue
            # Chuoi kiem canh doi (canh doi)
            if at <= 6.5 and -1.2 <= s <= 1.0 + 0.25 * at and not (at > 4.5 and s > 0.5 + 0.1 * at):
                if at < 1.2 and -0.8 < s < 0.9:
                    c.set(x, y, (255, 210, 80) if hungry else (230, 40, 50), glow=True)  # con mat
                else:
                    c.set(x, y, (40, 34, 40) if t < 0 else (22, 18, 24))
                continue
            # Can kiem
            if -7.2 <= s < -1.2 and at <= 1.05:
                band = int((s + 8) * SQ2) % 2
                c.set(x, y, (120, 20, 30) if band else (60, 8, 16))
                continue
            # Mui chuoi nhon
            if -10.2 <= s < -7.2 and at <= (s + 10.2) * 0.45:
                c.set(x, y, (60, 52, 60))
    c.outline(OUT)
    name = 'blood_blade_hungry' if hungry else 'blood_blade'
    c.image().save(os.path.join(ITEM, name + '.png'))
    c.image(glow_only=True).save(os.path.join(ITEM, name + '_glow.png'))


# ---------------------------------------------------------------- Giao Sam Set (3D)
def thunder_spear():
    im = Image.new('RGBA', (64, 64), (0, 0, 0, 0))
    # Thep luoi giao (0,0)-(16,16)
    metal_panel(im, 0, 0, 16, 16, (150, 172, 196), (225, 240, 255), (60, 74, 100))
    # Dong (16,0)-(32,16)
    metal_panel(im, 16, 0, 16, 16, (200, 112, 60), (250, 180, 120), (110, 56, 30))
    for (x, y) in [(20, 4), (27, 9), (23, 12), (29, 3)]:
        im.putpixel((x, y), (70, 170, 150, 255))  # dong bi xanh (oxi hoa)
    # Can giao (32,0)-(36,64): go xanh dam, dai dong
    for y in range(64):
        for x in range(4):
            col = (34, 44, 80) if x not in (0,) else (60, 74, 120)
            if y % 12 in (0, 1):
                col = (220, 130, 70)
            im.putpixel((32 + x, y), rgba(col))
    # Quan tay (36,0)-(40,32)
    for y in range(32):
        for x in range(4):
            col = (40, 40, 52) if (x + y) % 4 < 2 else (24, 24, 34)
            if x == 0:
                col = lerp(col, (120, 120, 150), 0.4)
            im.putpixel((36 + x, y), rgba(col))
    im.save(os.path.join(ITEM, 'thunder_spear_parts.png'))
    # Tia dien phat sang
    sp = Image.new('RGBA', (16, 16), (0, 0, 0, 255))
    for y in range(16):
        for x in range(16):
            zig = abs(((y * 3) % 8) - 4) + 6
            d = abs(x - zig)
            col = (40, 70, 160)
            if d < 1:
                col = (255, 255, 220)
            elif d < 2:
                col = (140, 230, 255)
            elif d < 4:
                col = (70, 140, 240)
            sp.putpixel((x, y), rgba(col))
    sp.save(os.path.join(ITEM, 'thunder_spear_spark.png'))


# ---------------------------------------------------------------- Kiem Hu Khong
def void_blade():
    c = Canvas(32)
    ox, oy = 9.0, 23.0
    stars = {(14, 16), (18, 12), (22, 9), (16, 13), (25, 6), (20, 11), (12, 18), (23, 7)}
    for y in range(32):
        for x in range(32):
            s, t = diag_coords(x, y, ox, oy)
            k = round(t * SQ2)
            at = abs(t)
            if 1.0 <= s <= 27.8:
                hw = 3 if s < 21 else (2 if s < 24 else (1 if s < 26.4 else 0))
                jag = 0
                if -hw - jag <= k <= hw + jag:
                    if abs(k) >= hw:
                        c.set(x, y, (200, 120, 255) if k < 0 else (120, 50, 200), glow=k < 0 and jag == 0)
                    elif (x, y) in stars or (abs(k) <= 1 and (x * 7 + y * 3) % 11 == 0):
                        c.set(x, y, (255, 240, 255), glow=True)
                    elif k == 0:
                        c.set(x, y, (40, 14, 70))
                    else:
                        c.set(x, y, (16, 8, 30) if k < 0 else (8, 4, 16))
                    continue
            # chuoi gai
            if at <= 6.5 and -1.0 <= s <= 0.8 + 0.5 * at and (at < 2 or int(at * 2) % 2 == 0):
                if at < 1.1 and -0.5 < s < 1.0:
                    c.set(x, y, (230, 140, 255), glow=True)
                else:
                    c.set(x, y, (70, 40, 110) if t < 0 else (40, 20, 70))
                continue
            if -7.4 <= s < -1.0 and at <= 1.05:
                c.set(x, y, (60, 30, 90) if int((s + 8) * SQ2) % 2 else (25, 12, 40))
                continue
            if abs(s + 8.9) + at <= 1.9:
                c.set(x, y, (200, 110, 255), glow=True)
    c.outline((6, 0, 14))
    for (x, y, a) in [(28, 2, 150), (26, 9, 110), (21, 5, 120), (29, 7, 90)]:
        if (x, y) not in c.px:
            c.px[(x, y)] = (220, 170, 255, a); c.glow[(x, y)] = (220, 170, 255, a)
    c.image().save(os.path.join(ITEM, 'void_blade.png'))
    c.image(glow_only=True).save(os.path.join(ITEM, 'void_blade_glow.png'))


# ---------------------------------------------------------------- Long Nha Dao (katana)
def dragon_fang():
    c = Canvas(32)
    ox, oy = 8.0, 24.0
    for y in range(32):
        for x in range(32):
            s, t = diag_coords(x, y, ox, oy)
            tc = t + 0.012 * max(0.0, s - 1) ** 2 * 0.9 - 0.0  # cong nhe
            k = round(tc * SQ2)
            at = abs(t)
            if 1.0 <= s <= 27.5:
                hw = 2 if s < 23 else (1 if s < 26 else 0)
                if -hw <= k <= hw - (1 if s > 3 else 0):
                    f = (s - 1) / 26.5
                    if k == -hw:
                        c.set(x, y, lerp((255, 200, 90), (255, 240, 170), f), glow=True)     # luoi sac boc lua
                    elif k == -hw + 1 and int(s * 1.6) % 3 != 0:
                        c.set(x, y, lerp((255, 110, 40), (255, 160, 60), f), glow=True)      # van hamon lua
                    elif k >= hw - 1:
                        c.set(x, y, (70, 14, 14))                                           # song dao
                    else:
                        c.set(x, y, lerp((190, 40, 30), (150, 26, 22), f))
                    continue
            # tsuba tron vang
            if -0.9 <= s <= 1.0 and at <= 2.3:
                c.set(x, y, (255, 205, 90) if t < 0 else (190, 130, 40))
                continue
            # can dai boc den-do
            if -10.5 <= s < -0.9 and at <= 1.05:
                diamond = int((s + 11) * SQ2) % 3 == 1 and at < 0.6
                c.set(x, y, (210, 40, 40) if diamond else (24, 18, 22))
                continue
            if -12.0 <= s < -10.5 and at <= 1.1:
                c.set(x, y, (255, 205, 90))
    c.outline((22, 4, 4))
    c.image().save(os.path.join(ITEM, 'dragon_fang.png'))
    c.image(glow_only=True).save(os.path.join(ITEM, 'dragon_fang_glow.png'))


# ---------------------------------------------------------------- Quyen Truong Sao Bang
def starfall_scepter():
    c = Canvas(32)
    A, B = (4.5, 29.5), (19.5, 13.5)
    for y in range(32):
        for x in range(32):
            d, f = seg_dist(x + 0.5, y + 0.5, *A, *B)
            if d <= 1.0:
                band = int(f * 24) % 5 == 0
                c.set(x, y, (60, 30, 90) if band else ((255, 215, 110) if (x + y) % 2 == 0 else (215, 160, 60)))
    # Nguyet nang do ngoi sao
    cx, cy = 22.5, 9.5
    for y in range(32):
        for x in range(32):
            px, py = x + 0.5, y + 0.5
            r = math.hypot(px - cx, py - cy)
            ang = math.degrees(math.atan2(py - cy, px - cx))
            if 6.2 <= r <= 7.6 and (45 < ang < 225 or ang < -170):
                c.set(x, y, (240, 190, 80) if r < 6.9 else (170, 110, 40))
    # Ngoi sao 4 canh
    R = 6.5
    for y in range(32):
        for x in range(32):
            dx, dy = abs(x + 0.5 - cx), abs(y + 0.5 - cy)
            if math.sqrt(dx) + math.sqrt(dy) <= math.sqrt(R):
                rr = math.hypot(dx, dy) / R
                c.set(x, y, lerp((255, 255, 240), (255, 190, 70), rr * 1.3) if rr > 0.18 else (190, 250, 255), glow=True)
    for (x, y) in [(14, 4), (28, 16), (29, 3)]:
        c.set(x, y, (140, 230, 255), glow=True)
    c.outline((40, 20, 10))
    c.image().save(os.path.join(ITEM, 'starfall_scepter.png'))
    c.image(glow_only=True).save(os.path.join(ITEM, 'starfall_scepter_glow.png'))


def black_hole():
    core = Image.new('RGBA', (16, 16))
    shell = Image.new('RGBA', (16, 16))
    for y in range(16):
        for x in range(16):
            n = ((x * 7 + y * 13 + x * y) % 5)
            core.putpixel((x, y), (6 + n, 2, 12 + n * 2, 255))
            e = min(x, y, 15 - x, 15 - y)
            a = 200 if e == 0 else (140 if e == 1 else 40)
            col = (190, 90, 255) if e <= 1 else (90, 30, 160)
            if (x + y) % 5 == 0 and e > 1:
                col, a = (230, 180, 255), 120
            shell.putpixel((x, y), col + (a,))
    core.save(os.path.join(ENTITY, 'black_hole_core.png'))
    shell.save(os.path.join(ENTITY, 'black_hole_shell.png'))


if __name__ == '__main__':
    phantom_blade()
    for st in (-1, 0, 1, 2):
        chrono_bow(st)
    chrono_arrow()
    gravity_hammer()
    for lv in (0, 1, 2):
        soul_scythe(lv)
    blood_blade(False)
    blood_blade(True)
    thunder_spear()
    void_blade()
    dragon_fang()
    starfall_scepter()
    black_hole()
    print('done')
