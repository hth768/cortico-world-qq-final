"""Fetch one public, directly served MP4. No login, playlist, or external downloader."""
import ipaddress
import socket
import sys
import os
import shutil
import subprocess
from urllib.parse import urlsplit

LIMIT = 60 * 1024 * 1024


_SKIP = set()   # AVL_FALLBACK
_LAST = {}      # AVL_FALLBACK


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
        with ydl.urlopen(Request(url, headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36", "Referer": "https://www.bilibili.com/"})) as page:
            target = urlsplit(page.url)
            if (target.scheme != "https" or target.username is not None or
                    target.hostname not in (expected, "www." + expected, "m." + expected, "www.iesdouyin.com" if expected == "douyin.com" else expected)):
                raise ValueError
            url = page.url
    # AVL_URL: normalize bilibili links (locale prefix / tracking params break the extractor)
    if "bilibili.com" in (urlsplit(url).hostname or ""):
        _m = __import__("re").search(r"(BV[0-9A-Za-z]{10})", url)
        if _m:
            url = "https://www.bilibili.com/video/" + _m.group(1) + "/"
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

    def _hp(f):
        try:
            _h = urlsplit(f.get("url") or "").hostname or ""
        except Exception:
            _h = ""
        return 0 if any(b in _h for b in ("mountaintoys.cn", "mcdn.bilivideo")) else 1
    order = [f for f in sorted(usable, key=lambda f: (_hp(f), rank(f)), reverse=True) if f.get("format_id") not in _SKIP]  # AVL_FALLBACK
    if not order:
        raise SystemExit(12)
    fmt = order[0]
    _LAST["id"] = fmt.get("format_id")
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

    # AVL_MUX: bilibili DASH is video-only, mux in the best audio track
    if str(fmt.get("acodec")) == "none":
        cands = [f for f in (info.get("formats") or []) if str(f.get("vcodec")) == "none" and f.get("acodec") not in (None, "none") and str(f.get("ext")) in ("mp4", "m4a") and not f.get("has_drm")]
        if cands:
            cands.sort(key=lambda f: (f.get("filesize") or 0))
            a = cands[0]
            ah = {k: v for k, v in (a.get("http_headers") or {}).items() if k.lower() in ("user-agent", "referer", "origin", "accept")}
            apath = path + ".m4a"
            with ydl.urlopen(Request(a["url"], headers=ah)) as resp, open(apath, "wb") as dst:
                dst.write(resp.read())
            ff = shutil.which("ffmpeg") or os.environ.get("FFMPEG_BIN")
            if not ff:
                try:
                    import imageio_ffmpeg
                    ff = imageio_ffmpeg.get_ffmpeg_exe()
                except Exception:
                    ff = None
            if ff:
                out = path + ".mux.mp4"
                rc = subprocess.call([ff, "-y", "-loglevel", "error", "-i", path, "-i", apath, "-c", "copy", "-map", "0:v:0", "-map", "1:a:0", out])
                if rc == 0 and os.path.exists(out) and os.path.getsize(out) > 0:
                    os.replace(out, path)
                    print("muxed")
                else:
                    print("muxfail", rc)
            else:
                print("noffmpeg")
            try:
                os.remove(apath)
            except Exception:
                pass


if __name__ == "__main__":
    sys.addaudithook(public_only)
    try:
        from yt_dlp import YoutubeDL
    except ImportError:
        sys.exit(10)

    _ck = ""  # AVL_BUVID
    _ckf = ""

    try:
        from urllib.request import Request as _Rq, urlopen as _uo
        import json as _json
        _UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"
        _spi = _json.loads(_uo(_Rq("https://api.bilibili.com/x/frontend/finger/spi", headers={"User-Agent": _UA, "Referer": "https://www.bilibili.com/"}), timeout=10).read())["data"]
        _ck = "buvid3=%s; buvid4=%s" % (_spi["b_3"], _spi["b_4"])
        import tempfile, time as _tm
        _ckf = tempfile.mktemp(suffix=".txt")  # AVL_CKFILE
        _exp = int(_tm.time()) + 86400
        _lines = ["# Netscape HTTP Cookie File", ""]
        for _k in ("buvid3", "buvid4"):
            _v = _spi["b_3"] if _k == "buvid3" else _spi["b_4"]
            _lines.append("	".join([".bilibili.com", "TRUE", "/", "FALSE", str(_exp), _k, str(_v)]))
        open(_ckf, "w", encoding="utf-8", newline="\n").write("\n".join(_lines) + "\n")

    except Exception:
        _ck = ""
    try:
        with YoutubeDL({"quiet": True, "no_warnings": True, "noplaylist": True, "playlistend": 1, "http_headers": {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36", "Referer": "https://www.bilibili.com/", "Cookie": _ck}, "cookiefile": (_ckf or None),
                        "proxy": "", "cachedir": False, "socket_timeout": 10, "retries": 3,
                        "extractor_retries": 2, "js_runtimes": {}, "enable_file_urls": False,
                        "allowed_extractors": ["default", "-generic"]}) as client:
            # Native HTTP backends can bypass Python's socket audit hooks.
            handlers = client._request_director.handlers
            for key in list(handlers):
                if key != "Urllib":
                    handlers.pop(key)
            _errs = []
            for _attempt in range(8):
                try:
                    download(client, sys.argv[1], sys.argv[2])
                    break
                except SystemExit:
                    raise
                except Exception as _e:
                    _errs.append(type(_e).__name__ + ':' + str(_e)[:80])
                    print('[avl-fb] try', _attempt, _errs[-1], flush=True)
                    _SKIP.add(_LAST.get('id'))
                    for _p in (sys.argv[2], sys.argv[2] + '.m4a'):
                        try:
                            if os.path.exists(_p):
                                os.remove(_p)
                        except Exception:
                            pass
            else:
                raise RuntimeError('no format worked: ' + ' | '.join(_errs[-3:]))
    except Exception:
        sys.exit(12)
