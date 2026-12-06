"""ページの中のリンク切れ・画像切れ・書いてはいけないものを探す。

使い方：このフォルダの一つ上（harurobo-review）で  python tools/check_links.py
見つかれば一覧を出して終了コード1、無ければ「問題なし」で0。
"""
import re
import sys
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")
ROOT = Path(__file__).resolve().parent.parent
BAD_WORDS = ["127.0.0.1:3245", "token=", "1TE26371M"]
REQUIRED = ['name="robots"', 'name="viewport"', 'charset="utf-8"']

problems = []
for page in sorted(ROOT.rglob("*.html")):
    if page.name.startswith("_"):
        continue
    rel = page.relative_to(ROOT)
    text = page.read_text(encoding="utf-8")
    for need in REQUIRED:
        if need not in text:
            problems.append(f"{rel}: head に {need} が無い")
    if "<style" in text:
        problems.append(f"{rel}: <style> がある（style.css にまとめる）")
    for word in BAD_WORDS:
        if word in text:
            problems.append(f"{rel}: 載せてはいけない文字列 {word}")
    for url in re.findall(r'(?:href|src)="([^"]+)"', text):
        if url.startswith(("http://", "https://", "mailto:", "#")):
            continue
        target = (page.parent / url.split("#")[0].split("?")[0]).resolve()
        if not target.exists():
            problems.append(f"{rel}: 切れている {url}")

if problems:
    print("\n".join(problems))
    sys.exit(1)
print("問題なし")
