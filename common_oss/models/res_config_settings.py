import os

from odoo import _, api, fields, models
from odoo.exceptions import ValidationError

from odoo.addons.common_oss.storage import (
    SETTINGS,
    OssConfiguration,
    StorageUnavailable,
)


class ResConfigSettings(models.TransientModel):
    _inherit = "res.config.settings"

    common_oss_bucket = fields.Char("Bucket", config_parameter="common_oss.bucket", groups="base.group_system")
    common_oss_region = fields.Char("Region", config_parameter="common_oss.region", groups="base.group_system")
    common_oss_namespace = fields.Char(
        "Namespace", config_parameter="common_oss.namespace", groups="base.group_system",
    )
    common_oss_endpoint = fields.Char("Endpoint", config_parameter="common_oss.endpoint", groups="base.group_system")
    common_oss_credentials_available = fields.Boolean(
        "Deployment credentials configured", compute="_compute_common_oss_credentials_available",
        groups="base.group_system",
    )

    def _compute_common_oss_credentials_available(self):
        configured = bool(os.getenv("OSS_ACCESS_KEY_ID") and os.getenv("OSS_ACCESS_KEY_SECRET"))
        for settings in self:
            settings.common_oss_credentials_available = configured

    @api.constrains(*(f"common_oss_{field}" for field in SETTINGS))
    def _check_common_oss_configuration(self):
        for settings in self:
            values = [settings[f"common_oss_{field}"] or "" for field in SETTINGS]
            if any(values):
                try:
                    OssConfiguration(*values).validate()
                except StorageUnavailable as error:
                    raise ValidationError(_(
                        "Set a valid Alibaba Cloud OSS Bucket, Region and Namespace. "
                        "Use the region's HTTPS endpoint or an approved custom HTTPS endpoint.",
                    )) from error
