#!/usr/bin/env bash
# Build the itch.io HTML5 package: the full client, talking to this Bash space's server for multiplayer.
# Server origin comes from the sandbox's Bash config; the public page from the saved share-link record.
set -euo pipefail
cd "$(dirname "$0")/.."
PRIV="$HOME/.aero-engine-private"
SPACE=$(basename "$(ls "$PRIV"/share-links/*.json | head -1)" .json)
ORIGIN=$(grep -o 'BASHTV_PREVIEW_ORIGIN_TEMPLATE="[^"]*"' /etc/bashtv/agent.env | cut -d'"' -f2 | sed 's/{port}/3000/')
PUBLIC=$(python3 -c "import json,sys,urllib.parse as u;x=json.load(open(sys.argv[1]))['shareUrl'];p=u.urlsplit(x);print(u.urlunsplit((p.scheme,p.netloc,p.path,'','')))" "$PRIV/share-links/$SPACE.json")
OUT="$PRIV/itch/honor-among-thieves-itch_960x600.zip"
B=$(mktemp -d)
cp -r public/. "$B/"
rm -rf "$B"/dev.html "$B"/thumb.html "$B"/icon.html "$B"/cast.html "$B"/sheet.html "$B"/icon-alt*.png "$B"/thumbnail.png "$B"/emblem.webp "$B"/art/_p
mkdir -p "$B/shared" && cp shared/engine.js shared/story.js "$B/shared/"
python3 - "$B/index.html" "$ORIGIN" "$PUBLIC" <<'PY'
import sys,json
p,origin,public=sys.argv[1:]
s=open(p).read()
tag='<script src="shared/engine.js"></script>'
assert s.count(tag)==1
cfg='<script>window.HAT_API=%s;window.HAT_PUBLIC=%s;</script>\n'%(json.dumps(origin),json.dumps(public))
import re
s=re.sub(r'<!-- aero-delivery:start -->.*?<!-- aero-delivery:end -->\n?','',s,flags=re.S)
assert 'itch-delivery' not in s
open(p,'w').write(s.replace(tag,cfg+tag))
PY
rm -f "$OUT"; mkdir -p "$(dirname "$OUT")"
python3 -c "import shutil,sys;shutil.make_archive(sys.argv[1][:-4],'zip',sys.argv[2])" "$OUT" "$B"
rm -rf "$B"
cat > "${OUT%.zip}.itch-settings.txt" <<TXT
itch.io upload settings
Package: $(basename "$OUT") (full HTML5 game; multiplayer uses the Bash server at $ORIGIN)
Kind of project: HTML. Upload the ZIP and tick "This file will be played in the browser".
Embed options: Embed in page, viewport 960 x 600. Tick "Fullscreen button". Leave scrollbars off.
Mobile: tick "Mobile friendly" only after testing on a phone; orientation "Portrait" suits it best.
The game needs this Bash space's server to be reachable. Bash features (profile, emoji) are off on itch.io.
TXT
echo "$OUT"
