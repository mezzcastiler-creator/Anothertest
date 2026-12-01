"""Copy the portfolio's own media into this project.

Reads a saved copy of the existing portfolio page (https://mezzaninportfolio.netlify.app/, whose images and tool
logos are embedded in the page itself) and writes:
  public/media/...        every work sample, photo, post, programme message and board (boards re-encoded as WebP)
  public/tools/*.webp     the raster tool logos
  src/content/tools.json  the 37 tools and platforms: name, group, colours, and a raster or vector logo
  src/content/media.json  each media file's pixel size
Run:  python3 tools/extract_portfolio.py path/to/saved-portfolio.html
"""
import base64
import io
import json
import pathlib
import re
import sys

from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
html = pathlib.Path(sys.argv[1]).read_text(encoding="utf-8")
logo = json.loads(re.search(r'<script type="application/json" id="logo-data">(.*?)</script>', html, re.S).group(1))
media = json.loads(re.search(r'<script type="application/json" id="media">(.*?)</script>', html, re.S).group(1))


def decode(uri):
    return base64.b64decode(uri.split(",", 1)[1])


sizes = {}


def save(rel, data, webp=False):
    out = ROOT / "public" / rel
    out.parent.mkdir(parents=True, exist_ok=True)
    im = Image.open(io.BytesIO(data))
    if webp and im.format != "WEBP":
        im.convert("RGB").save(out, "WEBP", quality=82, method=6)
    else:
        out.write_bytes(data)
    sizes[rel] = list(Image.open(out).size)


DESIGNS = ["dexifier-teaser", "lazai-decentralized-intelligence", "ocd-unlock-earning", "merch-launch", "challenge-rewards",
           "dexifier-made-with-love", "protocol-features", "memers-greeting", "dexifier-70-chains", "dexifier-support",
           "ocd-features", "dexifier-goodbye", "dexifier-top-five", "ocd-latest-updates"]
for name, uri in zip(DESIGNS, media["designs"]):
    save(f"media/designs/{name}.webp", decode(uri))
for name, uri in zip(["designs", "programs", "events"], media["boards"]):
    save(f"media/boards/{name}.webp", decode(uri), webp=True)
PROOF = {"photoTeach": "photos/community-session", "photoRoom": "photos/group", "photoHall": "photos/presentation",
         "post1": "posts/twitter-space", "post2": "posts/giveaway", "post3": "posts/airdrop",
         "prog1": "programs/ronin-content-creator", "prog2": "programs/evoq-ambassador", "prog3": "programs/lunacian-code",
         "prog4": "programs/ronin-creator-email", "prog5": "programs/wowearn-channel", "prog6": "programs/lazai-ambassador"}
for key, name in PROOF.items():
    save(f"media/{name}.webp", decode(media[key]))

tools = []
for it in logo["items"]:
    t = {"name": it["n"], "group": it["k"], "bg": it.get("bg"), "edge": it.get("edge"), "fg": it.get("fg")}
    if "img" in it:
        save(f"tools/{it['img']}.webp", decode(logo["r"][it["img"]]))
        t["img"] = f"tools/{it['img']}.webp"
    else:
        view, paths = logo["v"][it["v"]]
        t["svg"] = {"viewBox": view, "paths": paths}
    tools.append(t)
(ROOT / "src/content/tools.json").write_text(json.dumps(tools, indent=1))
(ROOT / "src/content/media.json").write_text(json.dumps(sizes, indent=1))
print(f"{len(sizes)} files, {len(tools)} tools")
