import os
import re
from contextlib import closing
from dataclasses import dataclass

import alibabacloud_oss_v2 as oss

SETTINGS = ("bucket", "region", "namespace", "endpoint")


class StorageUnavailable(Exception):
    pass


class ObjectMissing(Exception):
    pass


@dataclass(frozen=True)
class OssConfiguration:
    bucket: str
    region: str
    namespace: str
    endpoint: str = ""

    @classmethod
    def from_environment(cls, prefix="COMMON_OSS"):
        return cls(*(os.getenv(f"{prefix}_{field.upper()}", "") for field in SETTINGS))

    @classmethod
    def from_database(cls, env):
        parameters = env["ir.config_parameter"].sudo()
        return cls(*(parameters.get_param(f"common_oss.{field}", "") for field in SETTINGS))

    @classmethod
    def resolve(cls, env, fallback):
        configured = cls.from_database(env)
        return configured if any(getattr(configured, field) for field in SETTINGS) else fallback

    def validate(self) -> None:
        if (
            not re.fullmatch(r"[a-z0-9][a-z0-9-]{1,61}[a-z0-9]", self.bucket)
            or not re.fullmatch(r"[a-z0-9-]{2,40}", self.region)
            or not re.fullmatch(r"[a-z0-9-]{3,63}", self.namespace)
        ):
            raise StorageUnavailable
        if self.endpoint and self.endpoint not in self.regional_endpoints:
            approved = {url.strip() for url in os.getenv("COMMON_OSS_ALLOWED_CUSTOM_ENDPOINTS", "").split(",")}
            if not re.fullmatch(r"https://(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{1,62}", self.endpoint):
                raise StorageUnavailable
            if self.endpoint not in approved:
                raise StorageUnavailable

    @property
    def regional_endpoints(self) -> tuple[str, str]:
        return (
            f"https://oss-{self.region}.aliyuncs.com",
            f"https://oss-{self.region}-internal.aliyuncs.com",
        )


class OssStorage:
    def __init__(self, settings: OssConfiguration):
        settings.validate()
        self.settings = settings
        config = oss.config.load_default()
        config.region = settings.region
        config.endpoint = settings.endpoint or settings.regional_endpoints[0]
        config.use_cname = config.endpoint not in settings.regional_endpoints
        config.enabled_redirect = False
        try:
            config.credentials_provider = oss.credentials.EnvironmentVariableCredentialsProvider()
        except oss.exceptions.CredentialsEmptyError as error:
            raise StorageUnavailable from error
        config.connect_timeout = 3
        config.readwrite_timeout = 8
        config.retry_max_attempts = 1
        self.client = oss.Client(config)

    def upload(self, key: str, content: bytes, content_type: str) -> None:
        self._call(self.client.put_object, oss.PutObjectRequest(
            bucket=self.settings.bucket, key=key, body=content, content_type=content_type, forbid_overwrite=True,
        ))

    def head(self, key: str) -> tuple[str | None, int | None]:
        result = self._call(self.client.head_object, oss.HeadObjectRequest(bucket=self.settings.bucket, key=key))
        return result.content_type, result.content_length

    def read(self, key: str, *, limit: int) -> tuple[str | None, bytes]:
        result = self._call(self.client.get_object, oss.GetObjectRequest(bucket=self.settings.bucket, key=key))
        # Keep one extra byte so callers can detect oversized objects.
        remaining = limit + 1
        content = bytearray()
        try:
            with closing(result.body):
                for chunk in result.body.iter_bytes(block_size=min(64 * 1024, remaining)):
                    content.extend(chunk[:remaining])
                    remaining -= len(chunk)
                    if remaining <= 0:
                        break
        except (OSError, oss.exceptions.BaseError) as error:
            raise StorageUnavailable from error
        return result.content_type, bytes(content)

    def _call(self, method, request):
        try:
            return method(request)
        except oss.exceptions.OperationError as error:
            service_error = error.unwrap()
            if (
                not isinstance(request, oss.PutObjectRequest)
                and isinstance(service_error, oss.exceptions.ServiceError)
                and (
                    service_error.code == "NoSuchKey"
                    or (service_error.status_code == 404 and service_error.code != "NoSuchBucket")
                )
            ):
                raise ObjectMissing from error
            raise StorageUnavailable from error
