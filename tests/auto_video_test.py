"""Run with Python 3.11+ and yt-dlp installed. No network calls."""
import io
import json
import socket
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock, patch
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))
import auto_video as video
from auto_video_fallback import bili_mirrors


MP4 = b"\0\0\0\x18ftypisom"
VIDEO = {"url": "https://example.org/video.mp4", "ext": "mp4", "protocol": "https",
         "vcodec": "avc1", "acodec": "none"}
AUDIO = {"url": "https://example.org/audio.m4a", "ext": "m4a", "protocol": "https",
         "vcodec": "none", "acodec": "aac"}


def response(data=MP4, url="https://example.org/video"):
    stream = io.BytesIO(data)
    stream.headers = {}
    stream.url = url
    return stream


class VideoTest(unittest.TestCase):
    def test_private_addresses(self):
        for addr in ("127.0.0.1", "169.254.169.254", "192.168.0.1", "::1", "::ffff:10.0.0.1", "224.0.0.1"):
            with self.assertRaises(PermissionError):
                video.public_only("socket.connect", (Mock(family=socket.AF_INET), (addr, 443)))

    def test_download(self):
        client = Mock()
        client.extract_info.return_value = {
            "url": "https://example.org/video.mp4", "protocol": "https", "vcodec": "avc1", "ext": "mp4",
        }
        client.urlopen.side_effect = lambda _: response()
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "video.mp4"
            self.assertEqual(video.download(client, "https://example.org/video", path), "h264")
            self.assertEqual(path.read_bytes(), MP4)
            with patch.object(video, "LIMIT", len(MP4) - 1), self.assertRaises(SystemExit) as e:
                video.download(client, "https://example.org/video", Path(tmp) / "large.mp4")
            self.assertEqual(e.exception.code, 11)
            client.extract_info.return_value["categories"] = ["Music"]
            with self.assertRaises(ValueError):
                video.download(client, "https://example.org/video", path)

    def test_part_and_expired_links(self):
        client = Mock()
        url = "https://www.bilibili.com/video/BV1xx411c7mD?p=2"
        self.assertEqual(video.resolve_url(client, url + "&share=abc"), url)
        for host in ("b23.tv", "bili2233.cn", "bili2233.com", "bili2.com"):
            short = "https://" + host + "/abc"
            client.urlopen.return_value = response(url=url + "&share=abc")
            self.assertEqual(video.resolve_url(client, short), url)
            self.assertIn("Mozilla", client.urlopen.call_args.args[0].headers["User-Agent"])
            client.urlopen.return_value = response(b'{"code":-404}', short)
            with self.assertRaises(SystemExit) as err:
                video.resolve_url(client, short)
            self.assertEqual(err.exception.code, 13)
            client.urlopen.return_value = response(url="https://example.org/video")
            with self.assertRaises(video.RejectedVideo):
                video.resolve_url(client, short)

    def test_mux_success_retry_audio_and_keep_stdout_clean(self):
        client = Mock()
        client.extract_info.return_value = {"formats": [VIDEO, AUDIO, AUDIO]}
        client.urlopen.side_effect = [response(), OSError(), response()]
        def combine(args, **kwargs):
            self.assertIn("1:a:0", args)
            Path(args[-1]).write_bytes(MP4 + b"muxed")
        with tempfile.TemporaryDirectory() as tmp, patch.object(video, "ffmpeg_bin", return_value="ffmpeg"), \
                patch.object(subprocess, "run", side_effect=combine), patch("sys.stdout", new_callable=io.StringIO) as out:
            path = Path(tmp) / "output.mp4"
            self.assertEqual(video.download(client, "https://example.org/video", path), "h264")
            self.assertEqual(path.read_bytes(), MP4 + b"muxed")
            self.assertEqual(out.getvalue(), "")

    def test_failed_mux_and_oversize_never_publish_an_intermediate_track(self):
        client = Mock()
        client.extract_info.return_value = {"formats": [VIDEO, AUDIO]}
        client.urlopen.side_effect = lambda _: response()
        with tempfile.TemporaryDirectory() as tmp, patch.object(video, "ffmpeg_bin", return_value="ffmpeg"):
            path = Path(tmp) / "out.mp4"
            with patch.object(subprocess, "run", side_effect=subprocess.CalledProcessError(1, "ffmpeg")):
                with self.assertRaises(video.AudioError):
                    video.download(client, "https://example.org/video", path, fallback=bili_mirrors)
            self.assertEqual(list(Path(tmp).iterdir()), [])
            with patch.object(video, "LIMIT", len(MP4) * 2 - 1), self.assertRaises(SystemExit) as err:
                video.download(client, "https://example.org/video", path)
            self.assertEqual(err.exception.code, 11)
            self.assertFalse(path.exists())
            with patch.object(video, "ffmpeg_bin", return_value=None), self.assertRaises(video.AudioError):
                video.download(client, "https://example.org/video", path)
            self.assertFalse(path.exists())

    def test_fallback_filters_content_and_matches_only_the_same_part(self):
        url = "https://www.bilibili.com/video/BV1xx411c7mD?p=2"
        client = Mock()
        stream = {**VIDEO, "url": "https://example.org:8082/part2.m4s", "acodec": "aac"}
        for flag in ({"is_live": True}, {"has_drm": True}, {"categories": ["音乐"]}, {"entries": []}):
            client.extract_info.return_value = {**flag, "formats": [stream]}
            with self.assertRaises(video.RejectedVideo):
                video.download(client, url, "unused.mp4", fallback=bili_mirrors)
        client.urlopen.assert_not_called()
        client.extract_info.return_value = {"formats": [stream]}
        valid = "https://cdn.bilivideo.com/part2.m4s"
        mirrors = ["https://cdn.bilivideo.com/part1.m4s", "https://example.org/part2.m4s", valid]
        play = {"data": {"dash": {"video": [{"backupUrl": mirrors}]}}}
        client.urlopen.side_effect = [response(b"window.__playinfo__=" + json.dumps(play).encode()), response()]
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "output.mp4"
            self.assertEqual(video.download(client, url, path, fallback=bili_mirrors), "h264")
            self.assertEqual(client.urlopen.call_args.args[0].url, valid)
            self.assertEqual(path.read_bytes(), MP4)

    def test_retry_after_truncation_uses_only_complete_file(self):
        client = Mock()
        combined = {**VIDEO, "acodec": "aac"}
        client.extract_info.return_value = {"formats": [combined, combined]}
        truncated = response()
        truncated.headers["Content-Length"] = str(len(MP4) + 1)
        client.urlopen.side_effect = [truncated, response(MP4 + b"complete")]
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "out.mp4"
            video.download(client, "https://example.org/video", path)
            self.assertEqual(path.read_bytes(), MP4 + b"complete")
            self.assertEqual(list(Path(tmp).iterdir()), [path])


if __name__ == "__main__":
    unittest.main()
