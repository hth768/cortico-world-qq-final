"""Retry in a fresh session, matching Bilibili player mirrors to approved tracks."""
import json
from pathlib import Path
import re
import sys
from urllib.parse import urlsplit


def bili_mirrors(ydl, url, formats):
    from yt_dlp.networking import Request

    try:
        with ydl.urlopen(Request(url)) as page:
            html = page.read(4 * 1024 * 1024).decode("utf-8", "replace")
        marker = re.search(r"window\.__playinfo__\s*=\s*", html)
        if not marker:
            return formats
        play, _ = json.JSONDecoder().raw_decode(html, marker.end())
        dash = play["data"]["dash"]
    except Exception as exc:
        print("player mirrors:", type(exc).__name__, file=sys.stderr)
        return formats

    # File names contain both the part's content ID and the stream ID. Never
    # substitute another part or a track not listed by the original extractor.
    known = {urlsplit(f.get("url") or "").path.rsplit("/", 1)[-1]: f for f in formats}
    mirrors = []
    for track in (dash.get("video") or []) + (dash.get("audio") or []):
        for link in track.get("backupUrl") or track.get("backup_url") or []:
            parsed = urlsplit(link)
            name = parsed.path.rsplit("/", 1)[-1]
            if (name and name in known and parsed.scheme == "https" and
                    (parsed.hostname or "").endswith((".bilivideo.com", ".bilivideo.cn"))):
                mirrors.append({**known[name], "url": link})
    return mirrors + formats


if __name__ == "__main__":
    # The launcher uses -P. Import only from the packaged helper directory.
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from auto_video import main

    sys.exit(main(sys.argv[1:], fallback=bili_mirrors))
