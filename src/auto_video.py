"""Download one public MP4 using bounded HTTP requests, optionally muxing its audio."""
import ipaddress
import json
import os
from pathlib import Path
import re
import shutil
import socket
import subprocess
import sys
from tempfile import TemporaryDirectory
from urllib.parse import parse_qs, urlsplit

LIMIT = 60 * 1024 * 1024
SHORT_HOSTS = {
    "b23.tv": "bilibili.com", "bili2233.cn": "bilibili.com",
    "bili2233.com": "bilibili.com", "bili2.com": "bilibili.com",
    "v.douyin.com": "douyin.com", "xhslink.com": "xiaohongshu.com",
    "v.kuaishou.com": "kuaishou.com",
}
BILI_HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    "Referer": "https://www.bilibili.com/",
}


class RejectedVideo(ValueError):
    """A policy rejection must not be retried by the fallback downloader."""


class AudioError(Exception):
    pass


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


def resolve_url(ydl, url):
    from yt_dlp.networking import Request
    from yt_dlp.networking.exceptions import HTTPError

    expected = SHORT_HOSTS.get(urlsplit(url).hostname)
    if expected:
        headers = BILI_HEADERS if expected == "bilibili.com" else {}
        try:
            with ydl.urlopen(Request(url, headers=headers)) as page:
                target = urlsplit(page.url)
                if expected == "bilibili.com" and target.hostname not in ("www.bilibili.com", "m.bilibili.com", "bilibili.com"):
                    # Expired Bilibili short links can return a JSON error with HTTP 200.
                    try:
                        body = json.loads(page.read(4096))
                    except (ValueError, UnicodeError):
                        body = None
                    if isinstance(body, dict) and body.get("code") == -404:
                        raise SystemExit(13)
                allowed = {expected, "www." + expected, "m." + expected}
                if expected == "douyin.com":
                    allowed.add("www.iesdouyin.com")
                if (target.scheme != "https" or target.username is not None or
                        target.port not in (None, 443) or target.hostname not in allowed):
                    raise RejectedVideo
                url = page.url
        except HTTPError as exc:
            if exc.status in (404, 410):
                raise SystemExit(13) from exc
            raise

    parsed = urlsplit(url)
    if parsed.hostname in ("www.bilibili.com", "m.bilibili.com", "bilibili.com"):
        match = re.fullmatch(r"(?:/[\w-]+)?/video/(BV[0-9A-Za-z]+|av\d+)/?", parsed.path, re.I)
        if not match:
            raise RejectedVideo
        url = "https://www.bilibili.com/video/" + match[1]
        part = parse_qs(parsed.query).get("p", [""])[-1]
        if re.fullmatch(r"\d{1,4}", part):
            url += "?p=" + part
    return url


def direct_stream(fmt):
    link = urlsplit(fmt.get("url") or "")
    return (link.scheme in ("http", "https") and link.hostname and link.username is None
            and link.port in (None, 80, 443)
            and fmt.get("protocol") in ("http", "https") and not fmt.get("has_drm")
            and not fmt.get("fragments"))


def save_stream(ydl, fmt, path, budget):
    from yt_dlp.networking import Request

    headers = {k: v for k, v in (fmt.get("http_headers") or {}).items()
               if k.lower() in ("user-agent", "referer", "origin", "accept")}
    if (fmt.get("filesize") or 0) > budget:
        raise SystemExit(11)
    with ydl.urlopen(Request(fmt["url"], headers=headers)) as response:
        expected = int(response.headers.get("Content-Length") or 0)
        if expected > budget:
            raise SystemExit(11)
        size = 0
        with path.open("xb") as dest:
            while chunk := response.read(128 * 1024):
                if not size and chunk[4:8] != b"ftyp":
                    raise ValueError("expected MP4 stream")
                size += len(chunk)
                if size > budget:
                    raise SystemExit(11)
                dest.write(chunk)
        if not size or (expected and size != expected):
            raise ValueError("truncated stream")
    return size


def ffmpeg_bin(candidates):
    for exe in (*candidates, os.environ.get("FFMPEG_BIN"), "ffmpeg"):
        if exe and (resolved := shutil.which(exe)):
            return resolved
    try:
        import imageio_ffmpeg
        return imageio_ffmpeg.get_ffmpeg_exe()
    except (ImportError, OSError, RuntimeError):
        return None


def save_audio(ydl, audios, directory, budget):
    oversized = 0
    candidates = audios[:3]
    for index, fmt in enumerate(candidates):
        path = directory / f"audio-{index}.m4a"
        try:
            save_stream(ydl, fmt, path, budget)
            return path
        except SystemExit as exc:
            if exc.code != 11:
                raise
            oversized += 1
        except Exception as exc:
            print("audio:", type(exc).__name__, file=sys.stderr)
        path.unlink(missing_ok=True)
    if candidates and oversized == len(candidates):
        raise SystemExit(11)
    raise AudioError


def mux(ffmpeg, video, audio, output):
    args = [ffmpeg, "-nostdin", "-v", "error", "-xerror"]
    for track in (video, audio):
        args.extend(["-protocol_whitelist", "file", "-f", "mov", "-i", str(track)])
    args.extend(["-map", "0:v:0", "-map", "1:a:0", "-c", "copy", str(output)])
    try:
        subprocess.run(args, timeout=20, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    except (OSError, subprocess.SubprocessError) as exc:
        raise AudioError from exc
    if not output.is_file() or not output.stat().st_size:
        raise AudioError


def download(ydl, url, path, *, fallback=None, ffmpeg=()):
    url = resolve_url(ydl, url)
    info = ydl.extract_info(url, download=False)
    if not info or info.get("entries") is not None or info.get("is_live") or info.get("has_drm"):
        raise RejectedVideo
    if info.get("track") or info.get("album") or any(
        str(category).lower() in ("music", "音乐", "音乐区") for category in info.get("categories") or []
    ):
        raise RejectedVideo

    formats = info.get("formats") or [info]
    if fallback and urlsplit(url).hostname == "www.bilibili.com":
        formats = fallback(ydl, url, formats)
    streams = [f for f in formats if direct_stream(f)]
    videos = [f for f in streams if f.get("ext") == "mp4" and f.get("vcodec") != "none"]
    audios = [f for f in streams if f.get("vcodec") == "none" and f.get("acodec") not in (None, "none")
              and f.get("ext") in ("mp4", "m4a")]
    if not videos:
        raise ValueError("no direct video")
    videos = [fmt for fmt in videos if (fmt.get("filesize") or 0) <= LIMIT]
    if not videos:
        raise SystemExit(11)
    audios.sort(key=lambda f: f.get("filesize") or float("inf"))

    def rank(fmt):
        host = urlsplit(fmt["url"]).hostname
        reliable = not any(node in host for node in ("mountaintoys.cn", "mcdn.bilivideo"))
        height = fmt.get("height") or 0
        combined = fmt.get("acodec") != "none"
        if fallback:
            # A fresh anonymous session, favoring small, already muxed files.
            return combined, is_h264(fmt), -(fmt.get("filesize") or float("inf")), -height
        return reliable, combined, is_h264(fmt), height <= 1080, height

    path = Path(path)
    errors = set()
    for fmt in sorted(videos, key=rank, reverse=True)[:8]:
        try:
            separate = fmt.get("acodec") == "none"
            if separate:
                binary = ffmpeg_bin(ffmpeg)
                if not audios or not binary:
                    raise AudioError
            # Each attempt owns its files. Only publish a completed result.
            with TemporaryDirectory(dir=path.parent) as tmp:
                result = Path(tmp) / "video.mp4"
                size = save_stream(ydl, fmt, result, LIMIT)
                if separate:
                    audio = save_audio(ydl, audios, Path(tmp), LIMIT - size)
                    merged = Path(tmp) / "merged.mp4"
                    mux(binary, result, audio, merged)
                    result = merged
                if result.stat().st_size > LIMIT:
                    raise SystemExit(11)
                result.replace(path)
                return "h264" if is_h264(fmt) else "other"
        except SystemExit as exc:
            if exc.code != 11:
                raise
            errors.add(11)
        except AudioError:
            errors.add(14)
        except Exception as exc:
            print("stream:", type(exc).__name__, file=sys.stderr)
            errors.add(12)
    if errors == {11}:
        raise SystemExit(11)
    if 14 in errors:
        raise AudioError
    raise ValueError("no complete video")


def is_h264(fmt):
    return str(fmt.get("vcodec")).startswith(("avc", "h264"))


def bili_cookies(client):
    """Scope anonymous device cookies to Bilibili and keep them in memory."""
    from http.cookiejar import Cookie
    from yt_dlp.networking import Request

    try:
        with client.urlopen(Request("https://api.bilibili.com/x/frontend/finger/spi", headers=BILI_HEADERS)) as resp:
            data = json.loads(resp.read(16384))["data"]
        for name, key in (("buvid3", "b_3"), ("buvid4", "b_4")):
            client.cookiejar.set_cookie(Cookie(
                version=0, name=name, value=data[key], port=None, port_specified=False,
                domain=".bilibili.com", domain_specified=True, domain_initial_dot=True,
                path="/", path_specified=True, secure=True, expires=None, discard=True,
                comment=None, comment_url=None, rest={}))
    except Exception as exc:
        print("anonymous session:", type(exc).__name__, file=sys.stderr)


def main(argv, *, fallback=None):
    sys.addaudithook(public_only)
    try:
        from yt_dlp import YoutubeDL
    except ImportError:
        return 10
    url, path, *ffmpeg = argv
    host = urlsplit(url).hostname
    bili = SHORT_HOSTS.get(host) == "bilibili.com" or host == "www.bilibili.com"
    try:
        with YoutubeDL({"quiet": True, "no_warnings": True, "noplaylist": True, "playlistend": 1,
                        "proxy": "", "cachedir": False, "socket_timeout": 10, "retries": 3,
                        "extractor_retries": 2, "js_runtimes": {}, "enable_file_urls": False,
                        "http_headers": BILI_HEADERS if bili else {},
                        "allowed_extractors": ["default", "-generic"]}) as client:
            # Native HTTP backends can bypass Python's socket audit hooks.
            handlers = client._request_director.handlers
            for key in list(handlers):
                if key != "Urllib":
                    handlers.pop(key)
            if bili and not fallback:
                bili_cookies(client)
            codec = download(client, url, path, fallback=fallback, ffmpeg=ffmpeg)
        print(codec)
        return 0
    except RejectedVideo:
        return 15
    except AudioError:
        return 14
    except Exception as exc:
        print("download:", type(exc).__name__, file=sys.stderr)
        return 12


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
