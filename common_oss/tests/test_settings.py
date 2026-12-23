import os
from unittest.mock import patch

from odoo.exceptions import AccessError, ValidationError
from odoo.tests import TransactionCase, tagged
from odoo.tests.common import new_test_user

from odoo.addons.common_oss.storage import OssConfiguration, StorageUnavailable


@tagged("post_install", "-at_install")
class TestOssSettings(TransactionCase):
    def test_system_admin_can_save_and_clear_settings(self):
        admin = self.env.ref("base.user_admin")
        model = self.env["res.config.settings"].with_user(admin)
        values = {
            "common_oss_bucket": "private-fixture",
            "common_oss_region": "cn-hangzhou",
            "common_oss_namespace": "fixture",
            "common_oss_endpoint": "https://oss-cn-hangzhou.aliyuncs.com",
        }
        model.create(values).execute()
        saved = model.default_get(list(values))
        self.assertEqual({field: saved[field] for field in values}, values)
        model.create(dict.fromkeys(values, False)).execute()
        self.assertFalse(OssConfiguration.from_database(self.env).bucket)

    def test_normal_user_has_no_access(self):
        user = new_test_user(self.env, login="oss_employee", groups="base.group_user")
        model = self.env["res.config.settings"].with_user(user)
        with self.assertRaises(AccessError):
            model.default_get(["common_oss_bucket"])
        with self.assertRaises(AccessError):
            model.create({"common_oss_bucket": "other-fixture"})

    def test_environment_and_endpoint_validation(self):
        with patch.dict(os.environ, {
            "COMMON_OSS_BUCKET": "fixture-bucket", "COMMON_OSS_REGION": "cn-hangzhou",
            "COMMON_OSS_NAMESPACE": "fixture", "COMMON_OSS_ENDPOINT": "https://oss-cn-hangzhou-internal.aliyuncs.com",
            "COMMON_OSS_ALLOWED_CUSTOM_ENDPOINTS": "https://approved.example",
        }):
            OssConfiguration.from_environment().validate()
            OssConfiguration("fixture-bucket", "cn-hangzhou", "fixture", "https://approved.example").validate()
            for endpoint in ("http://approved.example", "https://unknown.example", "https://approved.example/path"):
                with self.assertRaises(StorageUnavailable):
                    OssConfiguration("fixture-bucket", "cn-hangzhou", "fixture", endpoint).validate()
        with self.assertRaises(ValidationError), self.env.cr.savepoint():
            self.env["res.config.settings"].create({"common_oss_bucket": "partial-fixture"})
