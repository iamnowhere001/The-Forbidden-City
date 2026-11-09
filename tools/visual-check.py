#!/usr/bin/env python3
"""v3.3 视觉验收的两个量化检查（依赖 pillow，用 DIFF_PY 指定解释器）。

  blend <mixed_dir> <hard_dir>   环境贴图跨档：比较两组定点序列的相邻帧差
  white <dir>                    低配十机位：排除白屏 / 黑屏 / 纯色画面

blend 的判据不是「差越小越好」——时间轴在动，天空与光照本来就在变。
判据是「混合序列不出现硬切序列那种单步阶跃」：硬切序列的最大相邻差
应显著高于其中位数，而混合序列的最大相邻差明显小于硬切序列。
"""
import os
import sys
from PIL import Image, ImageChops, ImageStat


def load(dirpath):
    names = sorted(n for n in os.listdir(dirpath) if n.lower().endswith('.png'))
    if len(names) < 2:
        raise SystemExit('[FAIL] %s 里不足两张 PNG' % dirpath)
    imgs = []
    for n in names:
        im = Image.open(os.path.join(dirpath, n)).convert('RGB')
        imgs.append((n, im))
    size = imgs[0][1].size
    for i, (n, im) in enumerate(imgs):
        if im.size != size:
            imgs[i] = (n, im.resize(size))
    return imgs


def rmse(a, b):
    st = ImageStat.Stat(ImageChops.difference(a, b))
    return (sum(v * v for v in st.mean) / 3.0) ** 0.5


def adjacent(imgs):
    return [(imgs[i - 1][0] + ' → ' + imgs[i][0], rmse(imgs[i - 1][1], imgs[i][1]))
            for i in range(1, len(imgs))]


def blend(mixed_dir, hard_dir):
    a = adjacent(load(mixed_dir))
    b = adjacent(load(hard_dir))
    print('混合序列相邻帧差：')
    for n, v in a:
        print('  %-34s %.3f' % (n, v))
    print('硬切对照相邻帧差：')
    for n, v in b:
        print('  %-34s %.3f' % (n, v))
    av = [v for _, v in a]
    bv = sorted(v for _, v in b)
    max_a, max_b = max(av), max(bv)
    med_b = bv[len(bv) // 2]
    print('max(mixed)=%.3f  max(hard)=%.3f  median(hard)=%.3f' % (max_a, max_b, med_b))
    ok = True
    if max_a <= 0.01:
        print('[FAIL] 混合序列画面完全没变，定点时间轴可能没生效')
        ok = False
    if med_b <= 0.01 or max_b < med_b * 1.8:
        print('[FAIL] 硬切对照没出现阶跃，对照组无效（无法证明混合有效）')
        ok = False
    if max_a >= max_b * 0.75:
        print('[FAIL] 混合序列的最大单步差不明显小于硬切序列')
        ok = False
    print('[PASS] 跨档混合消除了硬切阶跃' if ok else '[FAIL] 跨档混合验收未通过')
    return 0 if ok else 1


def white(dirpath):
    files = sorted(n for n in os.listdir(dirpath) if n.lower().endswith('.png'))
    if len(files) < 10:
        print('[FAIL] %s 只有 %d 张，低配十机位没出全' % (dirpath, len(files)))
        return 1
    ok = True
    for n in files:
        p = os.path.join(dirpath, n)
        im = Image.open(p).convert('RGB')
        st = ImageStat.Stat(im)
        mean = sum(st.mean) / 3.0
        std = sum(st.stddev) / 3.0
        size = os.path.getsize(p)
        good = std > 8 and 6 < mean < 245 and size > 100000
        print('  %-16s mean=%6.1f std=%6.1f %7d B  %s' %
              (n, mean, std, size, 'ok' if good else 'FAIL'))
        if not good:
            ok = False
    print('[PASS] 低配十机位无白屏 / 黑屏 / 纯色' if ok else '[FAIL] 低配十机位存在疑似空画面')
    return 0 if ok else 1


if __name__ == '__main__':
    if len(sys.argv) == 4 and sys.argv[1] == 'blend':
        sys.exit(blend(sys.argv[2], sys.argv[3]))
    if len(sys.argv) == 3 and sys.argv[1] == 'white':
        sys.exit(white(sys.argv[2]))
    print(__doc__)
    sys.exit(2)
