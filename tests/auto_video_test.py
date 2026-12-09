"""Run with Python 3.11+ and yt-dlp installed. No network calls."""
import io
import socket
import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock, patch
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))
import auto_video as video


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
        data = b"\0\0\0\x18ftypisom"
        def response(_):
            stream = io.BytesIO(data)
            stream.headers = {}
            return stream
        client.urlopen.side_effect = response
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "video.mp4"
            video.download(client, "https://example.org/video", path)
            self.assertEqual(path.read_bytes(), data)
            with patch.object(video, "LIMIT", len(data) - 1), self.assertRaises(SystemExit) as e:
                video.download(client, "https://example.org/video", Path(tmp) / "large.mp4")
            self.assertEqual(e.exception.code, 11)
            client.extract_info.return_value["categories"] = ["Music"]
            with self.assertRaises(ValueError):
                video.download(client, "https://example.org/video", path)


if __name__ == "__main__":
    unittest.main()
