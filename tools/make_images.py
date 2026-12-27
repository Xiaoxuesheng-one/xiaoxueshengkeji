# -*- coding: utf-8 -*-
"""图片资产生成（2026-12-18 轮）：
1. apple-touch-icon.png  180×180，按 assets/logo.svg 的设计重绘（渐变圆角底 + X + 青色核心）
2. product-*-480.webp    showcase 图 480w 小尺寸档，供 srcset 响应式加载
3. og-cover.jpg          统一裁到 1200×630 并压缩（社交卡片标准比例）
用法：python tools/make_images.py
"""
import os
import numpy as np
from PIL import Image, ImageDraw

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IMG = os.path.join(BASE, "assets", "img")


def diagonal_gradient(size, stops):
    """stops: [(pos, (r,g,b)), ...] 按对角线位置分段线性插值。"""
    w, h = size
    yy, xx = np.mgrid[0:h, 0:w]
    t = (xx + yy) / float(w + h - 2)
    out = np.zeros((h, w, 3), dtype=np.float64)
    for i in range(len(stops) - 1):
        p0, c0 = stops[i]
        p1, c1 = stops[i + 1]
        seg = (t >= p0) & (t <= p1)
        if i == len(stops) - 2:
            seg = t >= p0
        k = np.clip((t - p0) / max(p1 - p0, 1e-9), 0, 1)
        for ch in range(3):
            out[:, :, ch] = np.where(seg, c0[ch] + (c1[ch] - c0[ch]) * k, out[:, :, ch])
    return Image.fromarray(out.astype(np.uint8), "RGB")


def make_apple_touch_icon():
    S = 180
    scale = S / 128.0  # logo.svg viewBox 128 → 180

    # 渐变圆角底 #818cf8 → #6366f1(55%) → #4f46e5
    bg = diagonal_gradient((S, S), [
        (0.0, (0x81, 0x8c, 0xf8)),
        (0.55, (0x63, 0x66, 0xf1)),
        (1.0, (0x4f, 0x46, 0xe5)),
    ]).convert("RGBA")
    mask = Image.new("L", (S, S), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, S - 1, S - 1], radius=int(26 * scale), fill=255)
    icon = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    icon.paste(bg, (0, 0), mask)

    d = ImageDraw.Draw(icon)
    # 内描边 #a5b4fc 55% 不透明
    d.rounded_rectangle([1, 1, S - 2, S - 2], radius=int(25.5 * scale),
                        outline=(0xa5, 0xb4, 0xfc, 140), width=max(2, int(2 * scale)))

    # X 笔画（浅色系，圆头）：(40,40)-(88,88) 与 (88,40)-(40,88)，宽 13
    x0, y0 = int(40 * scale), int(40 * scale)
    x1, y1 = int(88 * scale), int(88 * scale)
    width = max(6, int(13 * scale))
    stroke = (0xe4, 0xe9, 0xfd, 255)  # X 笔画浅色：介于 #eef2ff 与 #c7d2fe 之间的偏亮色
    for (ax, ay, bx, by) in ((x0, y0, x1, y1), (x1, y0, x0, y1)):
        d.line([ax, ay, bx, by], fill=stroke, width=width)
        r = width / 2.0
        for (cx, cy) in ((ax, ay), (bx, by)):
            d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=stroke)

    # 中转核心：青色光晕 + 实心点
    cx = cy = S / 2.0
    r_halo = 14 * scale
    r_core = 8.5 * scale
    d.ellipse([cx - r_halo, cy - r_halo, cx + r_halo, cy + r_halo], fill=(0x22, 0xd3, 0xee, 46))
    d.ellipse([cx - r_core, cy - r_core, cx + r_core, cy + r_core], fill=(0x22, 0xd3, 0xee, 255))

    out = os.path.join(IMG, "apple-touch-icon.png")
    icon.save(out, "PNG")
    print("apple-touch-icon.png  %dx%d  %.1f KB" % (S, S, os.path.getsize(out) / 1024))


def make_srcset_variants():
    for name in ("product-api", "product-billing", "product-route"):
        src = os.path.join(IMG, name + ".webp")
        with Image.open(src) as im:
            w, h = im.size
            nw, nh = 480, int(round(h * 480.0 / w))
            small = im.resize((nw, nh), Image.LANCZOS)
            out = os.path.join(IMG, "%s-480.webp" % name)
            small.save(out, "WEBP", quality=80, method=6)
        print("%s-480.webp  %dx%d  %.1f KB" % (name, nw, nh, os.path.getsize(out) / 1024))


def make_og_cover():
    src = os.path.join(IMG, "og-cover.jpg")
    with Image.open(src) as im:
        w, h = im.size
        print("og-cover 原始尺寸 %dx%d" % (w, h))
        target_ratio = 1200.0 / 630.0
        ratio = w / float(h)
        if ratio > target_ratio:      # 太宽：裁两侧
            nw = int(round(h * target_ratio))
            left = (w - nw) // 2
            im = im.crop((left, 0, left + nw, h))
        elif ratio < target_ratio:    # 太高：裁上下
            nh = int(round(w / target_ratio))
            top = (h - nh) // 2
            im = im.crop((0, top, w, top + nh))
        im = im.resize((1200, 630), Image.LANCZOS)
        im.save(src, "JPEG", quality=82, optimize=True, progressive=True)
    print("og-cover.jpg  1200x630  %.1f KB" % (os.path.getsize(src) / 1024))


if __name__ == "__main__":
    make_apple_touch_icon()
    make_srcset_variants()
    make_og_cover()
    print("done")
