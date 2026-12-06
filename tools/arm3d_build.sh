#!/usr/bin/env bash
# アームの3Dビューアの中身（GLB 4つと groups.json）を作り直す。
# 使い方：bash tools/arm3d_build.sh [out61k のような版のフォルダ]
# 版が変わったら、引数に新しい版のフォルダを渡す。1姿勢あたり変換に1〜3分、GLB は約9MB。
set -euo pipefail
cd "$(dirname "$0")/.."
SRC="${1:-$HOME/OneDrive - Kyushu University/04_開発_ものづくり/1ロボコン/春ロボ2027/61_アーム統合_修正版/out61k}"
OUT=arm/3d
cad server start >/dev/null 2>&1 || true
for p in start floor_1L tilt_m45 dice; do
  # --tolerance 0.6 / --angle 28 は見た目と軽さの釣り合い（0.3/20 だと 10.2MB、0.6/28 で 8.4MB）
  cad step export "$SRC/assembly_$p.step" "$OUT/arm_$p.glb" --tolerance 0.6 --angle 28
done
python tools/arm3d_groups.py "$SRC"/bbox_assembly_{start,floor_1L,tilt_m45,dice}.json "$OUT/groups.json"
ls -la "$OUT"/*.glb
echo "終わったら、ビューアで「全体」と各まとまりを押して、色の塗り分けがおかしくないか目で見る。"
