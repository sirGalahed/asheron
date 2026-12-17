"""Режет листы Qwen на части для игры и собирает art.js (data URI).
Вход: JSON {имя: dataURL}. Выход: out/*.png, contact.png, ../asheron/dist/art.js
"""
import sys, json, base64, io, math
import numpy as np, cv2
from PIL import Image

K = 2.5  # во сколько раз арт крупнее процедурных кадров
PART = {
    'head': (72, 80, 36, 68), 'torso': (84, 136, 42, 94), 'uarm': (34, 62, 17, 9), 'farm': (34, 66, 17, 8),
    'thigh': (38, 64, 19, 8), 'shin': (52, 70, 19, 6), 'weapon': (80, 150, 40, 112), 'shield': (70, 84, 35, 42),
}
OUT = {}
CONTACT = []


def load(src):
    d = json.load(open(src))
    out = {}
    for k, v in d.items():
        b = base64.b64decode(v.split(',', 1)[1])
        out[k] = np.array(Image.open(io.BytesIO(b)).convert('RGB'))
    return out


def key_out(rgb):
    h, w, _ = rgb.shape
    border = np.concatenate([rgb[:6].reshape(-1, 3), rgb[-6:].reshape(-1, 3), rgb[:, :6].reshape(-1, 3), rgb[:, -6:].reshape(-1, 3)])
    bg = np.median(border, axis=0)
    f = rgb.astype(np.float32)
    dist = np.sqrt(((f - bg) ** 2).sum(-1))
    r, g, b = f[..., 0], f[..., 1], f[..., 2]
    greenish = (g - np.maximum(r, b)) > 0.55 * (bg[1] - max(bg[0], bg[2]))
    alpha = np.clip((dist - 38) / 45, 0, 1)
    alpha[greenish & (dist < 110)] = np.minimum(alpha[greenish & (dist < 110)], np.clip((dist[greenish & (dist < 110)] - 60) / 50, 0, 1))
    # подавление зелёного ореола
    spill = g > np.maximum(r, b)
    f[..., 1] = np.where(spill, np.maximum(r, b) + (g - np.maximum(r, b)) * 0.15, g)
    a = (alpha * 255).astype(np.uint8)
    rgba = np.dstack([np.clip(f, 0, 255).astype(np.uint8), a])
    return rgba


def components(rgba, n=None, min_frac=0.0015):
    h, w = rgba.shape[:2]
    m = (rgba[..., 3] > 110).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8))
    cnt, lab, st, cen = cv2.connectedComponentsWithStats(m, 8)
    comps = []
    for i in range(1, cnt):
        x, y, cw, ch, area = st[i]
        if area < min_frac * w * h:
            continue
        if x > 0.78 * w and y > 0.86 * h and ch < 0.12 * h:  # водяной знак Qwen
            continue
        comps.append({'x': x, 'y': y, 'w': cw, 'h': ch, 'area': area, 'cx': cen[i][0], 'cy': cen[i][1], 'mask': lab == i})
    if n:
        comps = sorted(comps, key=lambda c: -c['area'])[:n]
    return comps


def order_rows(comps, rows):
    """Сортировка по строкам сверху вниз, внутри — слева направо."""
    if rows == 1:
        return sorted(comps, key=lambda c: c['cx'])
    ys = sorted(c['cy'] for c in comps)
    # разрыв по наибольшему шагу по y
    gaps = [(ys[i + 1] - ys[i], i) for i in range(len(ys) - 1)]
    cut = ys[max(gaps)[1]] if gaps else 1e9
    top = sorted([c for c in comps if c['cy'] <= cut], key=lambda c: c['cx'])
    bot = sorted([c for c in comps if c['cy'] > cut], key=lambda c: c['cx'])
    return top + bot


def crop(rgba, c, pad=4):
    h, w = rgba.shape[:2]
    x0, y0 = max(0, c['x'] - pad), max(0, c['y'] - pad)
    x1, y1 = min(w, c['x'] + c['w'] + pad), min(h, c['y'] + c['h'] + pad)
    im = rgba[y0:y1, x0:x1].copy()
    mk = c['mask'][y0:y1, x0:x1]
    dil = cv2.dilate(mk.astype(np.uint8), np.ones((5, 5), np.uint8)).astype(bool)
    im[..., 3] = np.where(dil, im[..., 3], 0)
    return im


def tight(im):
    ys, xs = np.where(im[..., 3] > 20)
    if not len(ys):
        return im
    return im[ys.min():ys.max() + 1, xs.min():xs.max() + 1]


def rotate(im, deg):
    h, w = im.shape[:2]
    M = cv2.getRotationMatrix2D((w / 2, h / 2), deg, 1)
    cos, sin = abs(M[0, 0]), abs(M[0, 1])
    nw, nh = int(h * sin + w * cos) + 2, int(h * cos + w * sin) + 2
    M[0, 2] += nw / 2 - w / 2
    M[1, 2] += nh / 2 - h / 2
    return tight(cv2.warpAffine(im, M, (nw, nh), flags=cv2.INTER_CUBIC, borderValue=(0, 0, 0, 0)))


def verticalize(im):
    ys, xs = np.where(im[..., 3] > 100)
    pts = np.stack([xs, ys], 1).astype(np.float32)
    pts -= pts.mean(0)
    cov = np.cov(pts.T)
    ev, evec = np.linalg.eigh(cov)
    vx, vy = evec[:, 1]
    ang = math.degrees(math.atan2(vx, vy))  # угол главной оси от вертикали
    if ang > 90: ang -= 180
    if ang < -90: ang += 180
    return rotate(im, -ang) if abs(ang) > 4 else tight(im)


def end_width(im, top=True, frac=0.22):
    a = im[..., 3] > 100
    h = a.shape[0]
    rows = a[: int(h * frac)] if top else a[int(h * (1 - frac)):]
    return rows.sum(1).mean() if len(rows) else 0


def wide_end(im, want_top):
    """Повернуть на 180°, чтобы широкий конец оказался сверху (want_top) или снизу."""
    t, b = end_width(im, True), end_width(im, False)
    if (t > b) != want_top:
        im = np.ascontiguousarray(im[::-1, ::-1])
    return im


def foot_right(im):
    a = im[..., 3] > 100
    h = a.shape[0]
    bottom = a[int(h * 0.8):]
    ys, xs = np.where(bottom)
    tops = np.where(a[: int(h * 0.4)])[1]
    if len(xs) and len(tops) and xs.mean() < tops.mean():
        im = np.ascontiguousarray(im[:, ::-1])
    return im


def face_right(im):
    f = im[..., :3].astype(int)
    r, g, b = f[..., 0], f[..., 1], f[..., 2]
    skin = (im[..., 3] > 100) & (r > 110) & (r > g) & (g > b) & ((r - b) > 30)
    w = im.shape[1]
    if skin[:, : w // 2].sum() > skin[:, w // 2:].sum() * 1.15:
        im = np.ascontiguousarray(im[:, ::-1])
    return im


def place(im, part, top, bottom, cx=None, max_w=None, align='center', xoff=0):
    """Поместить картинку в кадр части: по вертикали от top до bottom (в единицах кадра)."""
    W, Hh, px, py = PART[part]
    fw, fh = int(W * K), int(Hh * K)
    frame = np.zeros((fh, fw, 4), np.uint8)
    h, w = im.shape[:2]
    target_h = (bottom - top) * K
    s = target_h / h
    if max_w and w * s > max_w * K:
        s = max_w * K / w
    nw, nh = max(1, int(w * s)), max(1, int(h * s))
    im2 = cv2.resize(im, (nw, nh), interpolation=cv2.INTER_AREA if s < 1 else cv2.INTER_CUBIC)
    cx = px if cx is None else cx
    if align == 'top-column':  # выровнять по центру верхней трети (сустав)
        a = im2[..., 3] > 100
        cols = np.where(a[: max(1, nh // 3)])[1]
        ccx = cols.mean() if len(cols) else nw / 2
        x0 = int(cx * K - ccx + xoff * K)
    else:
        x0 = int(cx * K - nw / 2 + xoff * K)
    y0 = int(top * K + (target_h - nh) / 2) if nh < target_h else int(top * K)
    # вставка с обрезкой
    sx0, sy0 = max(0, -x0), max(0, -y0)
    dx0, dy0 = max(0, x0), max(0, y0)
    cw, ch = min(nw - sx0, fw - dx0), min(nh - sy0, fh - dy0)
    if cw > 0 and ch > 0:
        frame[dy0:dy0 + ch, dx0:dx0 + cw] = im2[sy0:sy0 + ch, sx0:sx0 + cw]
    return frame


def icon(im, size=64, pad=4):
    im = tight(im)
    h, w = im.shape[:2]
    s = (size - 2 * pad) / max(h, w)
    im2 = cv2.resize(im, (max(1, int(w * s)), max(1, int(h * s))), interpolation=cv2.INTER_AREA)
    out = np.zeros((size, size, 4), np.uint8)
    y0, x0 = (size - im2.shape[0]) // 2, (size - im2.shape[1]) // 2
    out[y0:y0 + im2.shape[0], x0:x0 + im2.shape[1]] = im2
    return out


def emit(key, arr):
    OUT[key] = arr
    CONTACT.append((key, arr))


def do_parts(cls, rgb):
    rgba = key_out(rgb)
    LAYOUT = {'amazon': (7, ['head', 'torso', 'uarm', 'farmfull', 'thigh', None, 'shin'])}
    n, names = LAYOUT.get(cls, (6, ['head', 'torso', 'uarm', 'farm', 'thigh', 'shin']))
    comps = order_rows(components(rgba, n), 2)
    if len(comps) != n:
        print('WARN', cls, 'parts', len(comps))
    for name, c in zip(names, comps):
        if not name:
            continue
        im = tight(crop(rgba, c))
        if name == 'farmfull':  # вся рука — берём нижнюю половину (предплечье с кистью)
            im = verticalize(im); im = tight(im[int(im.shape[0] * 0.45):]); name = 'farm'
        if name == 'uarm' and cls == 'barbarian':
            im = verticalize(im); im = tight(im[: int(im.shape[0] * 0.5)])
        if name == 'head':
            im = face_right(im)
            emit(f'{cls}_head', place(im, 'head', 14, 74, cx=36, max_w=66))
            emit(f'hero_{cls}', icon(im, 160, 6))
        elif name == 'torso':
            emit(f'{cls}_torso', place(im, 'torso', 10, 100, cx=42, max_w=80))
        elif name == 'uarm':
            im = verticalize(im)
            if im.shape[0] > 3.0 * im.shape[1]:  # нарисована вся рука — оставляем плечо и бицепс
                im = tight(im[: int(im.shape[0] * 0.56)])
            emit(f'{cls}_uarm', place(im, 'uarm', 1, 54, cx=17, max_w=32, align='top-column'))
        elif name == 'farm':
            im = verticalize(im)
            emit(f'{cls}_farm', place(im, 'farm', 2, 62, cx=17, max_w=32, align='top-column'))
        elif name == 'thigh':
            im = verticalize(im)
            emit(f'{cls}_thigh', place(im, 'thigh', 0, 60, cx=19, max_w=36, align='top-column'))
        elif name == 'shin':
            im = foot_right(verticalize(im))
            emit(f'{cls}_shin', place(im, 'shin', 2, 64, cx=19, max_w=50, align='top-column'))


def do_gear(r, rgb):
    rgba = key_out(rgb)
    comps = components(rgba, 5)
    # шлем, панцирь, наруч, поножь, щит — определяем по форме
    comps = order_rows(comps, 1)
    names = ['helm', 'chest', 'gloves', 'boots', 'shield']
    if len(comps) != 5:
        print('WARN gear', r, len(comps))
    for name, c in zip(names, comps):
        im = tight(crop(rgba, c))
        if name == 'helm':
            im = face_right(im) if r == 0 else im
            emit(f'g_helm_{r}', place(im, 'head', 6, 52, cx=35, max_w=62))
        elif name == 'chest':
            emit(f'g_chest_{r}', place(im, 'torso', 8, 98, cx=42, max_w=82))
        elif name == 'gloves':
            im = verticalize(im)
            emit(f'g_gloves_{r}', place(im, 'farm', 14, 64, cx=17, max_w=34, align='top-column'))
        elif name == 'boots':
            im = foot_right(verticalize(im))
            emit(f'g_boots_{r}', place(im, 'shin', 12, 66, cx=19, max_w=52, align='top-column'))
        elif name == 'shield':
            emit(f'g_shield_{r}', place(im, 'shield', 2, 82, cx=35, max_w=66))
        emit(f'it_{name}_{r}', icon(im))


WEAP = [('sword', 118, 0.14), ('axe', 112, 0.16), ('mace', 106, 0.16), ('bow', 140, 0.5), ('spear', 150, 0.33), ('staff', 146, 0.3), ('wand', 64, 0.12), ('dagger', 58, 0.14)]


WEAP_ORDER = {3: ['sword', 'axe', 'mace', 'spear', 'bow', 'staff', 'wand', 'dagger'], 4: ['sword', 'axe', 'mace', 'spear', 'bow', 'staff', 'wand', 'dagger']}


def do_weap(r, rgb):
    rgba = key_out(rgb)
    comps = order_rows(components(rgba, 8, 0.0008), 1)
    if r in WEAP_ORDER:
        byk = dict(zip(WEAP_ORDER[r], comps))
        comps = [byk[k] for k, _, _ in WEAP if k in byk]
    if len(comps) != 8:
        print('WARN weap', r, len(comps))
    W, Hh, px, py = PART['weapon']
    for (kind, L, grip), c in zip(WEAP, comps):
        im = tight(crop(rgba, c))
        if kind in ('sword', 'dagger'):  # гарда должна быть ниже середины
            widths = (im[..., 3] > 100).sum(1)
            if np.argmax(widths) < len(widths) * 0.45:
                im = np.ascontiguousarray(im[::-1, ::-1])
        L = min(L, py / (1 - grip), (Hh - py) / grip if grip else 1e9)
        top, bottom = py - (1 - grip) * L, py + grip * L
        emit(f'g_{kind}_{r}', place(im, 'weapon', top, bottom, cx=px, max_w=78))
        emit(f'it_{kind}_{r}', icon(im))


MONS = {1: ['goblin', 'skeleton', 'orc', 'cultist', 'grosh'], 2: ['drowned', 'witch', 'frogman', 'kikimora', 'hydra'],
        3: ['harpy', 'troll', 'bomber', 'golem', 'giant'], 4: ['ghoul', 'imp', 'salamander', 'elemental', 'emberlord'],
        5: ['wraith', 'deathknight', 'vampire', 'lich', 'guardian']}
ICONS = {'barbarian': ['cleave', 'whirl', 'axe', 'slam', 'cry', 'leap', 'frenzy', 'skin'],
         'amazon': ['shot', 'multi', 'frost', 'fire', 'jab', 'javelin', 'inner', 'evade'],
         'sorceress': ['bolt', 'fireball', 'nova', 'chain', 'meteor', 'blink', 'firewall', 'eshield'],
         'paladin': ['zeal', 'bash', 'hammer', 'holyfire', 'light', 'might', 'fist', 'sanct'],
         'necromancer': ['spear', 'skel', 'corpse', 'cloud', 'armor', 'weaken', 'drain', 'prison']}


def sprite(im, max_h=340):
    im = tight(im)
    h, w = im.shape[:2]
    if h > max_h:
        s = max_h / h
        im = cv2.resize(im, (int(w * s), max_h), interpolation=cv2.INTER_AREA)
    return im


def do_row(rgb, names, prefix, max_h=420, flip=False):
    rgba = key_out(rgb)
    comps = order_rows(components(rgba, len(names), 0.003), 1)
    if len(comps) != len(names):
        print('WARN', prefix, len(comps), 'of', len(names))
    for n, c in zip(names, comps):
        im = sprite(crop(rgba, c), max_h)
        if flip:
            im = np.ascontiguousarray(im[:, ::-1])
        emit(f'{prefix}{n}', im)


def mirror_tile(im):
    return np.ascontiguousarray(np.hstack([im, im[:, ::-1]]))


def do_bg(i, rgb):
    h = rgb.shape[0]
    a = np.dstack([rgb, np.full(rgb.shape[:2], 255, np.uint8)])
    s = 560 / h
    a = cv2.resize(a, (int(a.shape[1] * s), 560), interpolation=cv2.INTER_AREA)
    emit(f'bg_{i}', mirror_tile(a))


def do_near(i, rgb):
    rgba = key_out(rgb)
    ys, xs = np.where(rgba[..., 3] > 20)
    rgba = rgba[ys.min():, :]
    s = 430 / rgba.shape[0]
    rgba = cv2.resize(rgba, (int(rgba.shape[1] * s), 430), interpolation=cv2.INTER_AREA)
    emit(f'near_{i}', mirror_tile(rgba))


def do_icons(cls, rgb):
    h, w = rgb.shape[:2]
    # сетка 4x2: ищем рамки по отличию от цвета фона
    border = np.concatenate([rgb[:4].reshape(-1, 3), rgb[-4:].reshape(-1, 3)])
    bg = np.median(border, 0)
    diff = np.sqrt(((rgb.astype(float) - bg) ** 2).sum(-1)) > 40
    m = cv2.morphologyEx(diff.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    cnt, lab, st, cen = cv2.connectedComponentsWithStats(m, 8)
    boxes = [st[i] for i in range(1, cnt) if st[i][4] > 0.02 * w * h / 8 and 0.6 < st[i][2] / max(1, st[i][3]) < 1.6]
    boxes = sorted(boxes, key=lambda b: -b[2] * b[3])
    keep = []
    for b in boxes:
        if not any(b[0] >= k[0] - 4 and b[1] >= k[1] - 4 and b[0] + b[2] <= k[0] + k[2] + 4 and b[1] + b[3] <= k[1] + k[3] + 4 for k in keep):
            keep.append(b)
    boxes = keep[:8]
    if len(boxes) == 8:
        boxes = sorted(boxes, key=lambda b: (b[1] > h / 2, b[0]))
    else:
        print('WARN icons grid', cls, len(boxes)); boxes = [(int(c * w / 4), int(r * h / 2), w // 4, h // 2, 0) for r in range(2) for c in range(4)]
    for n, (x, y, bw, bh, _) in zip(ICONS[cls], boxes):
        cell = rgb[y:y + bh, x:x + bw]
        a = cv2.resize(np.dstack([cell, np.full(cell.shape[:2], 255, np.uint8)]), (72, 72), interpolation=cv2.INTER_AREA)
        emit(f'ico_{n}', a)


def to_data(arr, key=''):
    b = io.BytesIO()
    if key.startswith('bg_') or key.startswith('ico_'):
        Image.fromarray(arr[..., :3], 'RGB').save(b, 'WEBP', quality=84)
    else:
        Image.fromarray(arr, 'RGBA').save(b, 'WEBP', quality=88, method=4)
    return 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode()


def contact(path):
    cells = []
    for k, a in CONTACT:
        h, w = a.shape[:2]
        s = 120 / max(h, w)
        im = cv2.resize(a, (max(1, int(w * s)), max(1, int(h * s))))
        cell = np.full((150, 130, 3), 60, np.uint8)
        cb = ((np.indices((150, 130)).sum(0) // 10) % 2 * 30 + 50).astype(np.uint8)
        cell[:] = cb[..., None]
        y0, x0 = 4, (130 - im.shape[1]) // 2
        al = im[..., 3:4] / 255.0
        roi = cell[y0:y0 + im.shape[0], x0:x0 + im.shape[1]]
        roi[:] = (im[..., :3] * al + roi * (1 - al)).astype(np.uint8)
        cv2.putText(cell, k[:18], (2, 145), cv2.FONT_HERSHEY_SIMPLEX, 0.33, (255, 255, 255), 1)
        cells.append(cell)
    cols = 10
    rows = [np.hstack(cells[i:i + cols] + [np.zeros((150, 130, 3), np.uint8)] * (cols - len(cells[i:i + cols]))) for i in range(0, len(cells), cols)]
    cv2.imwrite(path, cv2.cvtColor(np.vstack(rows), cv2.COLOR_RGB2BGR))


if __name__ == '__main__':
    imgs = {}
    for src in sys.argv[1:]:
        imgs.update(load(src))
    for k, rgb in sorted(imgs.items()):
        if k.startswith('parts_'): do_parts(k[6:], rgb)
        elif k.startswith('gear_'): do_gear(int(k[5:]), rgb)
        elif k.startswith('weap_'): do_weap(int(k[5:]), rgb)
        elif k.startswith('mon_'): do_row(rgb, MONS[int(k[4:])], 'mon_')
        elif k == 'npcs': do_row(rgb, ['elder', 'merchant', 'smith', 'inn'], 'npc_')
        elif k == 'build': do_row(rgb, ['inn', 'shop', 'smith', 'elder', 'waypoint'], 'b_', 440)
        elif k == 'gate': do_row(rgb, ['gate'], 'b_', 600)
        elif k == 'heroes': do_row(rgb, ['barbarian', 'amazon', 'sorceress', 'paladin', 'necromancer'], 'hero_', 300)
        elif k.startswith('bg_'): do_bg(int(k[3:]) - 1, rgb)
        elif k.startswith('near_'): do_near(int(k[5:]) - 1, rgb)
        elif k.startswith('icons_'): do_icons(k[6:], rgb)
        elif k.startswith('village_'): v = int(k[8:]) - 1; do_row(rgb, [f'{n}_{v}' for n in ['inn', 'shop', 'smith', 'elder', 'waypoint']], 'b_', 440)
        elif k.startswith('npcs_'): v = int(k[5:]) - 1; do_row(rgb, [f'{n}_{v}' for n in ['elder', 'merchant', 'smith', 'inn']], 'npc_')
        elif k.startswith('npc_'): do_row(rgb, [k[4:]], 'npc_')
        elif k == 'b_gate': do_row(rgb, ['gate'], 'b_', 600)
        elif k.startswith('b_'): do_row(rgb, [k[2:]], 'b_', 440)
    contact('/home/claude/art/contact.png')
    js = 'window.ASH_ART = ' + json.dumps({k: to_data(v, k) for k, v in OUT.items()}) + ';\n'
    open('/home/claude/asheron/dist/art.js', 'w').write(js)
    print(len(OUT), 'textures,', len(js) // 1024, 'KB')
