#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Optional fallback downloader for the autoVideoLink path.

Command line contract is identical to ``auto_video.py``::

    python auto_video_fallback.py <url> <outfile>

* stdout: the format id that was used (``fallback`` when unknown)
* exit 0  ok, a playable mp4 sits at <outfile>
* exit 11 the file would exceed the 60 MiB limit
* exit 12 nothing usable was produced

It is deliberately a *different* code path from ``auto_video.py``: the short
link is resolved by following redirects, no buvid cookie is minted, no format
ranking is duplicated, and yt-dlp is left to pick the stream.  When the primary
path fails because of a CDN/PCDN quirk or a stale short link, this one often
still gets the file.
"""

import ipaddress
import shutil
import sys
import urllib.parse
import urllib.request
from pathlib import Path

LIMIT = 60 * 1024 * 1024
UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
)
SHORT_HOSTS = ("bili2233.cn", "bili2233.com", "bili2.com", "b23.tv")


def log(msg):
    print(msg, file=sys.stderr)
    sys.stderr.flush()


def public_only():
    """Same SSRF guard the primary script has: never talk to a LAN address."""

    def hook(event, args):
        if event != "socket.connect":
            return
        addr = args[1] if len(args) > 1 else None
        if not isinstance(addr, tuple) or not addr:
            return
        try:
            ip = ipaddress.ip_address(addr[0])
        except ValueError:
            return
        if (
            ip.is_private
            or ip.is_loopback
            or ip.is_link_local
            or ip.is_reserved
            or ip.is_multicast
        ):
            raise PermissionError("refusing to connect to %s" % addr[0])

    sys.addaudithook(hook)


def is_short(url):
    host = (urllib.parse.urlsplit(url).netloc or "").lower().split(":")[0]
    return any(host == h or host.endswith("." + h) for h in SHORT_HOSTS)


def resolve(url):
    if not is_short(url):
        return url
    req = urllib.request.Request(
        url, headers={"User-Agent": UA, "Referer": "https://www.bilibili.com/"}
    )
    with urllib.request.urlopen(req, timeout=20) as resp:
        return resp.geturl()


def ffmpeg_bin():
    exe = shutil.which("ffmpeg")
    if exe:
        return exe
    try:
        import imageio_ffmpeg

        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:
        return None


def produced(base, out_path):
    """Largest file yt-dlp left behind for this outtmpl base."""
    found = []
    if base.parent.is_dir():
        for p in base.parent.glob(base.name + ".*"):
            if p.is_file() and p.suffix not in (".part", ".ytdl"):
                found.append(p)
    if not found:
        return None
    found.sort(key=lambda p: p.stat().st_size, reverse=True)
    return found[0]


def run(url, out_path):
    from yt_dlp import YoutubeDL

    base = out_path.with_suffix("") if out_path.suffix else out_path
    base.parent.mkdir(parents=True, exist_ok=True)

    opts = {
        "outtmpl": str(base) + ".%(ext)s",
        "quiet": True,
        "no_warnings": True,
        "noprogress": True,
        "noplaylist": True,
        "cachedir": False,
        "retries": 3,
        "fragment_retries": 3,
        "extractor_retries": 2,
        "max_filesize": LIMIT,
        "merge_output_format": "mp4",
        "concurrent_fragment_downloads": 4,
        "http_headers": {"User-Agent": UA, "Referer": "https://www.bilibili.com/"},
    }
    exe = ffmpeg_bin()
    if exe:
        opts["ffmpeg_location"] = exe

    attempts = [
        "bv*[ext=mp4]+ba[ext=m4a]/bv*+ba/b[ext=mp4]/b",
        "b[ext=mp4]/b",
    ]
    used = None
    for fmt in attempts:
        try:
            with YoutubeDL(dict(opts, format=fmt)) as ydl:
                info = ydl.extract_info(url, download=True)
            if info:
                used = info.get("format_id") or "fallback"
        except Exception as exc:  # noqa: BLE001 - any failure means "try the next one"
            log("[fb] %s failed: %s" % (fmt, exc))
        got = produced(base, out_path)
        if got and got.stat().st_size > 0:
            if got.stat().st_size > LIMIT:
                got.unlink(missing_ok=True)
                return 11, None
            if got != out_path:
                if out_path.exists():
                    out_path.unlink()
                got.replace(out_path)
            return 0, used or "fallback"
    return 12, None


def main(argv):
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass
    if len(argv) < 3:
        log("usage: auto_video_fallback.py <url> <outfile>")
        return 2

    url, out = argv[1], argv[2]
    out_path = Path(out).resolve()
    public_only()
    try:
        url = resolve(url)
    except Exception as exc:  # noqa: BLE001
        log("[fb] short link resolve failed: %s" % exc)
        return 12

    code, fmt = run(url, out_path)
    if code == 0:
        print(fmt)
        return 0
    if code == 12:
        log("[fb] no usable download")
    return code


if __name__ == "__main__":
    sys.exit(main(sys.argv))
