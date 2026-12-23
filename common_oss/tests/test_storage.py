from unittest.mock import Mock

import alibabacloud_oss_v2 as oss
from alibabacloud_oss_v2.io_utils import StreamBodyReader

from odoo.tests import TransactionCase, tagged

from odoo.addons.common_oss.storage import (
    OssConfiguration,
    OssStorage,
    StorageUnavailable,
)


@tagged("post_install", "-at_install")
class TestOssStorage(TransactionCase):
    def setUp(self):
        super().setUp()
        self.response = Mock(spec=oss.types.HttpResponse)
        self.storage = OssStorage.__new__(OssStorage)
        self.storage.settings = OssConfiguration("fixture-bucket", "cn-hangzhou", "fixture")
        self.storage.client = Mock(spec=oss.Client)
        self.storage.client.get_object.return_value = oss.GetObjectResult(
            content_type="image/png", body=StreamBodyReader(self.response),
        )

    def test_read_at_limit(self):
        self.response.iter_bytes.return_value = iter((b"ab", b"cd"))
        self.assertEqual(self.storage.read("fixture.png", limit=4), ("image/png", b"abcd"))
        self.response.close.assert_called_once_with()

    def test_read_stops_after_first_excess_byte(self):
        def chunks():
            yield b"abcd"
            yield b"efgh"
            self.fail("Continued reading after detecting an oversized object")

        self.response.iter_bytes.return_value = chunks()
        self.assertEqual(self.storage.read("fixture.png", limit=4), ("image/png", b"abcde"))
        self.response.close.assert_called_once_with()

    def test_read_closes_stream_on_failure(self):
        self.response.iter_bytes.side_effect = OSError("interrupted stream")
        with self.assertRaises(StorageUnavailable):
            self.storage.read("fixture.png", limit=4)
        self.response.close.assert_called_once_with()
