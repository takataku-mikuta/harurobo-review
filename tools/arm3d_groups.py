# -*- coding: utf-8 -*-
"""アームの部品を「まとまり」に分ける（3Dビューアの色分け・部分表示に使う）。

使い方:
  python tools/arm3d_groups.py <bbox_assembly_start.json> [ほかの姿勢の bbox ...] arm/3d/groups.json

1. 部品名の言葉でまとまりを決める（下の RULES。上から順に最初に当たったもの）。
2. 名前で決まらない部品（ねじ・ナットなど）は、外形の中心がいちばん近い「決まった部品」と同じまとまりにする。
3. ハンドはさらに 爪／枠とサーボ／棒とホルダー の小分けを付ける。
版が変わって部品名が変わったら RULES を足す。どこにも入らなかった部品は「未分類」として表示に出る。
"""
import json
import re
import sys

GROUPS = [
    ("base", "台（固定）"),
    ("side", "前後に動く所"),
    ("updown", "上下に動く所"),
    ("tilt", "傾き"),
    ("roll", "ロール"),
    ("hand", "ハンド"),
    ("ref", "ボトル・サイコロ（参照）"),
]

RULES = [
    ("ref", r"bottle|dice|sponge|ref_"),
    ("hand", r"claw|rod_holder|frame_|servo_plate|servo_rod|collar_print_8|collar_[PN]$|setscrew_M2x4_collar|horn_claw|_srv|_Ba_|_Bb_|_Bc_|_blk_|_rk_|print_pinion|holder_[PN]\d|^rod_[PN]"),
    ("roll", r"roll(?!er)|hub|pin_dowel"),
    ("tilt", r"tilt|G4_42T|G1_14T|G1_pinion|^servo_STS3215$|688ZZ|ring_shaft|adapter_horn|horn_rear|P1AB"),
    ("updown", r"_v_|vrail|vblk|^plate_v|^tube_v"),
    ("side", r"_h_|hrail|hblk|hbrk|^plate_h|^tube_h"),
    ("base", r"mount|sway|riser|stack|rivnut"),
]

HAND_SUB = [
    ("claw", "爪", r"claw_(bar|plate|rack|slide)|_Ba_|_Bb_|_Bc_|_blk_|_rk_"),
    ("rod", "棒とホルダー", r"rod|collar|holder"),
    ("frame", "枠とサーボ", r".*"),
]


def center(b):
    return ((b[0] + b[1]) / 2, (b[2] + b[3]) / 2, (b[4] + b[5]) / 2)


def main(srcs, dst):
    parts, seen = [], set()
    for src in srcs:  # 姿勢ごとの外形。初めに出た姿勢の外形で近さを決める
        for name, bb in json.load(open(src, encoding="utf-8")):
            if name not in seen:
                seen.add(name)
                parts.append((name, bb))
    out, pending = {}, []
    for name, bb in parts:
        g = next((k for k, pat in RULES if re.search(pat, name)), None)
        if g:
            out[name] = g
        else:
            pending.append((name, bb))
    known = [(center(bb), out[n]) for n, bb in parts if n in out]
    for name, bb in pending:
        c = center(bb)
        best = min(known, key=lambda kc: sum((a - b) ** 2 for a, b in zip(kc[0], c)))
        out[name] = best[1]
    sub = {}
    for name, g in out.items():
        if g == "hand":
            sub[name] = next(k for k, _, pat in HAND_SUB if re.search(pat, name))
    res = {
        "groups": [{"key": k, "label": l} for k, l in GROUPS],
        "hand_sub": [{"key": k, "label": l} for k, l, _ in HAND_SUB],
        "part": out,
        "hand": sub,
        "guessed": [n for n, _ in pending],
    }
    json.dump(res, open(dst, "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    cnt = {}
    for g in out.values():
        cnt[g] = cnt.get(g, 0) + 1
    print("部品", len(out), "名前で決まらず近さで決めた", len(pending))
    print(cnt)


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main(sys.argv[1:-1], sys.argv[-1])
