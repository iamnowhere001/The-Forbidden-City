#!/usr/bin/env bash
# ============================================================
# 一键验证 —— 把 ROADMAP 变更控制章节的发版检查变成一条命令
#
#   tools/verify.sh                # 静态档：语法 / 顺序 / 统计 / 断言 / 文档 / vendor
#   tools/verify.sh --browser      # 追加无头 Chrome 运行时探针
#   tools/verify.sh --visual       # 再追加十机位截图 + 结构 RMSE 回归
#   tools/verify.sh --verbose      # 打印每项完整输出（也可 VERBOSE=1）
#   DIFF_PY=/tmp/venv-pillow/bin/python tools/verify.sh --visual
#                                    # pillow 只在临时 venv 里，不进项目依赖
#
# 分层原因：静态档不需要浏览器与 GPU，任何环境都能秒级跑通；
# 探针依赖本机 Chrome，视觉档还依赖 ANGLE Metal 与 pillow。
# 失败以非零码退出；环境不具备的检查标 SKIP 并写明原因，不静默放过。
# 运行时零依赖：只调用 node / bash / python3 与仓库里已有的 tools/ 脚本。
# ============================================================
set -uo pipefail
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$ROOT" || exit 2

BROWSER=0
VISUAL=0
VERBOSE="${VERBOSE:-0}"
DIFF_PY="${DIFF_PY:-python3}"
for a in "$@"; do
  case "$a" in
    --browser) BROWSER=1 ;;
    --visual)  BROWSER=1; VISUAL=1 ;;
    --verbose) VERBOSE=1 ;;
    -h|--help) sed -n '2,16p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "未知参数：$a（用 --help 看用法）" >&2; exit 2 ;;
  esac
done

PASS=0; FAIL=0; SKIP=0
TMPWORK=""
cleanup() {
  case "$TMPWORK" in /tmp/palace-verify-*) [ -d "$TMPWORK" ] && rm -rf "$TMPWORK" ;; esac
}
trap cleanup EXIT

show_out() {
  if [ "$VERBOSE" = "1" ] && [ -n "$1" ]; then
    printf '%s\n' "$1" | tail -30 | sed 's/^/         /'
  fi
}
pass() { printf '  [PASS] %s\n' "$1"; PASS=$((PASS + 1)); }
skip() { printf '  [SKIP] %s (%s)\n' "$1" "$2"; SKIP=$((SKIP + 1)); }
run() {
  local label="$1"; shift
  local out rc=0
  out="$("$@" 2>&1)" || rc=$?
  if [ "$rc" -eq 0 ]; then
    pass "$label"; show_out "$out"
  else
    printf '  [FAIL] %s\n' "$label"; FAIL=$((FAIL + 1))
    printf '%s\n' "$out" | tail -25 | sed 's/^/         /'
  fi
}

syntax_all() {
  local bad=0 f
  while IFS= read -r f; do
    node --check "$f" >/dev/null 2>&1 || { echo "  语法错误: $f"; bad=1; }
  done < <(find js -type f -name '*.js' | sort)
  return "$bad"
}

chrome_available() {
  [ -x "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" ] ||
  [ -x "/Applications/Chrome.app/Contents/MacOS/Google Chrome" ] ||
  [ -x "/Applications/Chromium.app/Contents/MacOS/Chromium" ]
}

probe_ok() {
  python3 -c '
import sys, re
s = sys.stdin.read()
expect = sys.argv[1]
if "__PROBE_DONE__" not in s or "没抓到输出" in s: sys.exit(1)
if re.search(r"\bFAIL\b", s): sys.exit(1)
if any(int(x) > 0 for x in re.findall(r"(\d+)\s*失败", s)): sys.exit(1)
if any(int(x) > 0 for x in re.findall(r"(\d+)\s*未命中", s)): sys.exit(1)
if any(int(x) > 0 for x in re.findall(r"miss=(\d+)", s)): sys.exit(1)
if re.search(r"无脚本异常=false|enabled=false|在场景中=false|仍含太和殿=false", s): sys.exit(1)
if expect and expect not in s: sys.exit(1)
sys.exit(0)
' "$1"
}

run_probe() {
  local label="$1" case="$2" extra="${3:-}" expect="${4:-}"
  local out rc=0 bad=0
  if [ -n "$extra" ]; then
    out="$(WATCHDOG="${PROBE_WATCHDOG:-150}" perl -e 'alarm shift; exec @ARGV' 200 \
      tools/probe.sh "$case" "$extra" 2>&1)" || rc=1
  else
    out="$(WATCHDOG="${PROBE_WATCHDOG:-150}" perl -e 'alarm shift; exec @ARGV' 200 \
      tools/probe.sh "$case" 2>&1)" || rc=1
  fi
  [ "$rc" -ne 0 ] && bad=1
  printf '%s' "$out" | probe_ok "$expect" >/dev/null 2>&1 || bad=1
  if [ "$bad" -eq 0 ]; then
    pass "$label"; show_out "$out"
  else
    printf '  [FAIL] %s\n' "$label"; FAIL=$((FAIL + 1))
    printf '%s\n' "$out" | tail -25 | sed 's/^/         /'
  fi
}

printf '验证（ROOT=%s）\n\n' "$ROOT"
printf '静态档\n'
run "JS 语法：node --check 全量"           syntax_all
run "加载顺序契约：36 个 script + 依赖规则" node tools/check-load-order.js
run "事实统计：stats.js"                  node tools/stats.js
run "纯函数断言：search-check.js"          node tools/search-check.js
run "文档数字一致性：check-docs.js"        node tools/check-docs.js
run "vendor 完整性（离线）"                tools/vendor-build.sh --check

if [ "$BROWSER" = "1" ]; then
  printf '\n浏览器档\n'
  if chrome_available; then
    run_probe "拾取：pick"        pick      '' 'miss=0'
    run_probe "玩法端到端：v24"    v24       '' 'V24 结果：'
    run_probe "搜索 / 深链：v25"   v25       '' 'V25 结果：'
    run_probe "入门路径（E1/E2/E3 模拟）" entry 'q=start=1' 'ENTRY 结果：'
    run_probe "信息卡结构化（E7）"  cards    '' 'CARDS 结果：'
    run_probe "导览转场与续播（E8）" tour     '' 'TOUR 结果：'
    run_probe "深链参数回读"       deepLink  'q=start%3D1%26weather%3Dsnow%26era%3Dming%26quest%3D1%26labelgroup%3D%E4%B8%9C%E8%B7%AF' 'DEEPLINK 结果：'
    run_probe "远景 LOD 与等级代理（E11）" lod '' 'LOD 结果：'
    run_probe "细节分档与近景保留（v4.1）" detail '' 'DETAIL 结果：'
    run_probe "环境贴图跨档混合（E12）" env  '' 'ENV 结果：'
    run_probe "分档预设 · 高档（E14）" quality '' 'QUALITY 结果：'
    run_probe "分档预设 · 低配（E14）" quality 'q=quality=low%26weather=snow' 'QUALITY 结果：'
    run_probe "电影画境与积雪着色" cinema 'q=cinema=0' 'CINEMA 结果：'
    run_probe "画境回退（浮点 RT 不可用）" cinemaFallback 'q=cinema=0' 'CINEMAFALLBACK 结果：'
    run "file:// 直开模拟（E6）"   node tools/file-check.js
    # v3.5 C8：布局期几何创建顺序一变，?seed=1 的随机流就整体错位，
    # 十机位只会告诉你「RMSE 超阈值」。这一步把 14 个 __mark 检查点的
    # __rng 计数逐位比对，能直接定位到是哪一段开始漂。
    run "布局随机流对账（seed=1 的 14 个检查点）" node tools/rng-check.js
  else
    skip "全部运行时探针" "找不到本机 Chrome"
  fi
fi

if [ "$VISUAL" = "1" ]; then
  printf '\n视觉档\n'
  if ! "$DIFF_PY" -c 'import PIL' >/dev/null 2>&1; then
    skip "十机位截图 + 结构 RMSE 回归" "缺 pillow；见 docs/dev-tooling.md 第三节的临时 venv，用 DIFF_PY= 指定"
  elif ! chrome_available; then
    skip "十机位截图 + 结构 RMSE 回归" "找不到本机 Chrome"
  else
    TMPWORK="$(mktemp -d /tmp/palace-verify-XXXXXX)"
    run "十机位出图（Metal / seed=1 / still=1）" \
      env ANGLE=metal STILL=1 BUDGET=4000 NOSANDBOX=1 WATCHDOG=120 \
      tools/shot.sh "$TMPWORK/visual"
    run "结构 RMSE ≤ 2.0%（对 v4.2 基线）" \
      "$DIFF_PY" tools/diff.py tools/baseline/v4.2 "$TMPWORK/visual" --map "$TMPWORK/diffmap"
    printf '         差异图：%s（如已清理，重跑时加 --verbose 保留路径）\n' "$TMPWORK/diffmap"

    # v3.3 E12：0.18 档边界（t=0.34）左右各取五个定点，
    # 混合档与 ?noblend=1 硬切档同一渲染配置，只比相邻帧差的阶跃。
    SWEEP=('e1:view=close&time=0.3332' 'e2:view=close&time=0.3358' \
           'e3:view=close&time=0.3400' 'e4:view=close&time=0.3442' \
           'e5:view=close&time=0.3468')
    run "E12 定点序列：混合档 5 张" \
      env ANGLE=metal STILL=1 BUDGET=3000 NOSANDBOX=1 WATCHDOG=120 \
      tools/shot.sh "$TMPWORK/env-mixed" "${SWEEP[@]}"
    run "E12 定点序列：硬切对照 5 张" \
      env ANGLE=metal STILL=1 BUDGET=3000 NOSANDBOX=1 WATCHDOG=120 EXTRA_Q=noblend=1 \
      tools/shot.sh "$TMPWORK/env-hard" "${SWEEP[@]}"
    run "E12 跨档无阶跃" \
      "$DIFF_PY" tools/visual-check.py blend "$TMPWORK/env-mixed" "$TMPWORK/env-hard"

    run "E14 低配十机位出图" \
      env ANGLE=metal STILL=1 BUDGET=3000 NOSANDBOX=1 WATCHDOG=120 EXTRA_Q=quality=low \
      tools/shot.sh "$TMPWORK/low"
    run "E14 低配无白屏" \
      "$DIFF_PY" tools/visual-check.py white "$TMPWORK/low"
  fi
fi

printf '\n汇总：%d 通过 / %d 失败 / %d 跳过\n' "$PASS" "$FAIL" "$SKIP"
if [ "$FAIL" -ne 0 ]; then
  echo "验证未通过。"
  exit 1
fi
if [ "$SKIP" -ne 0 ]; then
  echo "验证通过（有跳过的可选项，不能替代完整发版验收）。"
  exit 0
fi
echo "验证通过。"
exit 0
