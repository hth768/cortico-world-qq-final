"""Fetch one public, directly served MP4. No login, playlist, or external downloader."""
import ipaddress
import socket
import sys
from urllib.parse import urlsplit

LIMIT = 60 * 1024 * 1024


def public_only(event, args):
    # Check the actual destination of each connection, including redirects and DNS changes.
    if event != "socket.connect":
        return
    sock, addr = args
    if sock.family not in (socket.AF_INET, socket.AF_INET6):
        raise PermissionError
    ip = ipaddress.ip_address(addr[0])
    ip = getattr(ip, "ipv4_mapped", None) or ip
    if not ip.is_global or ip.is_multicast or addr[1] not in (80, 443):
        raise PermissionError


def download(ydl, url, path):
    from yt_dlp.networking import Request

    short_hosts = {
        "b23.tv": "bilibili.com", "bili2233.cn": "bilibili.com",
        "v.douyin.com": "douyin.com", "xhslink.com": "xiaohongshu.com",
        "v.kuaishou.com": "kuaishou.com",
    }
    expected = short_hosts.get(urlsplit(url).hostname)
    if expected:
        with ydl.urlopen(Request(url)) as page:
            target = urlsplit(page.url)
            if (target.scheme != "https" or target.username is not None or
                    target.hostname not in (expected, "www." + expected, "m." + expected, "www.iesdouyin.com" if expected == "douyin.com" else expected)):
                raise ValueError
            url = page.url
    info = ydl.extract_info(url, download=False)
    if not info or info.get("entries") is not None or info.get("is_live") or info.get("has_drm"):
        raise ValueError
    if info.get("track") or info.get("album") or any(
        str(category).lower() in ("music", "音乐", "音乐区") for category in info.get("categories") or []
    ):
        raise ValueError
    choices = []
    for fmt in info.get("formats") or [info]:
        link = urlsplit(fmt.get("url", ""))
        if (link.scheme not in ("http", "https") or link.username is not None or
                fmt.get("protocol") not in ("http", "https") or fmt.get("ext") != "mp4" or
                fmt.get("vcodec") == "none" or fmt.get("has_drm") or fmt.get("fragments")):
            continue
        choices.append(fmt)
    if not choices:
        raise ValueError
    usable = [f for f in choices if (f.get("filesize") or 0) <= LIMIT]
    if not usable:
        raise SystemExit(11)

    def rank(f):
        return (f.get("acodec") != "none", str(f.get("vcodec")).startswith(("avc", "h264")),
                (f.get("height") or 0) <= 1080, f.get("height") or 0)

    fmt = max(usable, key=rank)
    headers = {k: v for k, v in (fmt.get("http_headers") or {}).items()
               if k.lower() in ("user-agent", "referer", "origin", "accept")}
    with ydl.urlopen(Request(fmt["url"], headers=headers)) as response:
        if int(response.headers.get("Content-Length") or 0) > LIMIT:
            raise SystemExit(11)
        with open(path, "xb") as dest:
            size = 0
            while chunk := response.read(128 * 1024):
                if not size and chunk[4:8] != b"ftyp":
                    raise ValueError
                size += len(chunk)
                if size > LIMIT:
                    raise SystemExit(11)
                dest.write(chunk)
            if not size or size != int(response.headers.get("Content-Length") or size):
                raise ValueError
    print("h264" if rank(fmt)[1] else "other")


if __name__ == "__main__":
    sys.addaudithook(public_only)
    try:
        from yt_dlp import YoutubeDL
    except ImportError:
        sys.exit(10)
    try:
        with YoutubeDL({"quiet": True, "no_warnings": True, "noplaylist": True, "playlistend": 1,
                        "proxy": "", "cachedir": False, "socket_timeout": 10, "retries": 0,
                        "extractor_retries": 0, "js_runtimes": {}, "enable_file_urls": False,
                        "allowed_extractors": ["default", "-generic"]}) as client:
            # Native HTTP backends can bypass Python's socket audit hooks.
            handlers = client._request_director.handlers
            for key in list(handlers):
                if key != "Urllib":
                    handlers.pop(key)
            download(client, sys.argv[1], sys.argv[2])
    except Exception:
        sys.exit(12)
