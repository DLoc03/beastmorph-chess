"""Quy trình THỐNG NHẤT cho mọi linh thú hologram.
Mọi nguồn (PNG trong suốt của Muse, hoặc bảng xem thử 2x2 nền xám) đều được:
  1) rút về bản đồ cường độ nét I (0..1)  2) đặt vào khung vuông 512, chân sát đáy
  3) chuẩn hóa cường độ  4) làm dày nét cùng một kiểu  5) cân độ đặc về cùng một mức
  6) tô cùng thang màu; bản đỏ (o) dựng từ chính nét bản xanh (m) nên 2 phe giống hệt nhau.
Dùng:
  python3 unify_assets.py sheet <bang_xem_thu_nen_xam.png> <slug> <thu_muc_ra>
  python3 unify_assets.py dark  <bang_xem_thu_nen_den.png> <slug> <thu_muc_ra>
  python3 unify_assets.py terrain <dia_hinh_nen_den.png> <slug> <thu_muc_ra>
  python3 unify_assets.py rgba  <front_m.png> <back_m.png> <slug> <thu_muc_ra>
  python3 unify_assets.py dark-pair <front_nen_den> <back_nen_den> <slug> <thu_muc_ra>
"""
import sys
import numpy as np
from PIL import Image, ImageFilter

SIZE = 512
TARGET_DENSITY = 0.40        # độ đặc trung bình trong thân, chung cho mọi loài
BG = np.array([191, 197, 204], np.float32)
RAMP = {'m': [(0.0, (20, 110, 200)), (0.72, (55, 210, 255)), (1.0, (175, 242, 255))],
        'o': [(0.0, (140, 8, 18)), (0.8, (245, 28, 40)), (1.0, (255, 140, 140))],
        'n': [(0.0, (90, 105, 125)), (0.8, (196, 210, 228)), (1.0, (255, 255, 255))]}   # hàng giữa trung tính


def from_sheet_quadrant(path, quad):
    P = np.asarray(Image.open(path).convert('RGB')).astype(np.float32)
    h, w = P.shape[:2]
    r, c = quad
    q = P[r * h // 2:(r + 1) * h // 2, c * w // 2:(c + 1) * w // 2]
    return np.clip((np.abs(q - BG).max(-1) - 8) / 60.0, 0, 1)


def from_dark_sheet_quadrant(path, quad):
    P = np.asarray(Image.open(path).convert('RGB')).astype(np.float32)
    bg = np.median(np.concatenate([P[:8].reshape(-1, 3), P[-8:].reshape(-1, 3)]), 0)   # màu nền tối lấy ở mép ảnh
    h, w = P.shape[:2]
    r, c = quad
    q = P[r * h // 2:(r + 1) * h // 2, c * w // 2:(c + 1) * w // 2]
    return np.clip(((q - bg).max(-1) - 6) / 200.0, 0, 1)


def from_dark_single(path):
    """Ảnh đơn nền tối (v0.12.0: mặt trước/sau là 2 file riêng)."""
    P = np.asarray(Image.open(path).convert('RGB')).astype(np.float32)
    bg = np.median(np.concatenate([P[:8].reshape(-1, 3), P[-8:].reshape(-1, 3)]), 0)
    return np.clip(((P - bg).max(-1) - 6) / 200.0, 0, 1)


def from_rgba(path):
    a = np.asarray(Image.open(path).convert('RGBA')).astype(np.float32) / 255
    return a[..., 3] * a[..., :3].max(-1)


def fit(I):
    im = Image.fromarray((I * 255).astype(np.uint8))
    bb = im.point(lambda v: 255 if v > 30 else 0).getbbox()
    im = im.crop(bb)
    w, h = im.size
    S = int(max(w, h) / 0.95)
    cv = Image.new('L', (S, S), 0)
    cv.paste(im, ((S - w) // 2, S - h))
    return np.asarray(cv.resize((SIZE, SIZE), Image.LANCZOS)).astype(np.float32) / 255


def fit_breathing(I, margin=20):
    """Khung 512, trọn hình, khoảng thở ~margin px mọi phía (đáy đúng margin)."""
    im = Image.fromarray((I * 255).astype(np.uint8))
    bb = im.point(lambda v: 255 if v > 30 else 0).getbbox()
    im = im.crop(bb)
    w, h = im.size
    avail = SIZE - 2 * margin
    scale = min(avail / w, avail / h)
    nw, nh = max(1, round(w * scale)), max(1, round(h * scale))
    im = im.resize((nw, nh), Image.LANCZOS)
    cv = Image.new('L', (SIZE, SIZE), 0)
    cv.paste(im, ((SIZE - nw) // 2, SIZE - margin - nh))
    return np.asarray(cv).astype(np.float32) / 255


def silhouette(I):
    m = Image.fromarray(((I > 0.06) * 255).astype(np.uint8))
    return np.asarray(m.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.MinFilter(9))) > 0


def normalize(I):
    sil = silhouette(I)
    p = np.percentile(I[sil & (I > 0.05)], 92)
    I = np.clip(I / max(p, 1e-3), 0, 1)
    im = Image.fromarray((I * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(0.6))
    I = np.asarray(im).astype(np.float32) / 255
    lo, hi = 0.2, 5.0                               # dò gamma cho độ đặc đúng TARGET_DENSITY
    for _ in range(30):
        g = (lo * hi) ** 0.5
        d = (I[sil] ** g).mean()
        lo, hi = (g, hi) if d > TARGET_DENSITY else (lo, g)
    return I ** g


def colorize(I, side):
    stops = RAMP[side]
    out = np.zeros(I.shape + (3,), np.float32)
    for (t0, c0), (t1, c1) in zip(stops, stops[1:]):
        m = (I >= t0) & (I <= t1)
        k = ((I - t0) / (t1 - t0))[..., None]
        out[m] = (np.array(c0) + (np.array(c1) - np.array(c0)) * k)[m]
    A = np.clip(I * 1.15, 0, 1)
    A = np.where(I < 0.04, 0, A)
    return Image.fromarray(np.dstack([out, A * 255]).astype(np.uint8), 'RGBA')


def save_pair(I_front, I_back, slug, out):
    for view, I in (('front', I_front), ('back', I_back)):
        I = normalize(fit(I))
        for side in 'mo':
            colorize(I, side).save(f'{out}/{slug}_{view}_{side}.png', optimize=True)


def save_pair_breathing(I_front, I_back, slug, out):
    for view, I in (('front', I_front), ('back', I_back)):
        I = normalize(fit_breathing(I))
        for side in 'mo':
            colorize(I, side).save(f'{out}/{slug}_{view}_{side}.png', optimize=True)


def terrain(path, slug, out):
    """Địa hình: 1 ảnh đơn nền tối -> <slug>_m / _o / _n (xanh, đỏ, trung tính)"""
    P = np.asarray(Image.open(path).convert('RGB')).astype(np.float32)
    bg = np.median(np.concatenate([P[:8].reshape(-1, 3), P[-8:].reshape(-1, 3)]), 0)
    I = normalize(fit(np.clip(((P - bg).max(-1) - 6) / 200.0, 0, 1)))
    for side in 'mon':
        colorize(I, side).save(f'{out}/{slug}_{side}.png', optimize=True)


if __name__ == '__main__':
    mode = sys.argv[1]
    if mode == 'terrain':
        _, _, path, slug, out = sys.argv
        terrain(path, slug, out)
    elif mode in ('sheet', 'dark'):
        _, _, path, slug, out = sys.argv
        f = from_sheet_quadrant if mode == 'sheet' else from_dark_sheet_quadrant
        save_pair(f(path, (0, 0)), f(path, (0, 1)), slug, out)
    elif mode == 'dark-pair':
        _, _, fm, bm, slug, out = sys.argv
        save_pair_breathing(from_dark_single(fm), from_dark_single(bm), slug, out)
    else:
        _, _, fm, bm, slug, out = sys.argv
        save_pair(from_rgba(fm), from_rgba(bm), slug, out)
