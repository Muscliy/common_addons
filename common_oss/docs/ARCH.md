# Common Alibaba Cloud OSS

## Overview

`common_oss` 是可独立安装的公共 Odoo addon，仅依赖 `base_setup` 和阿里云 Python OSS SDK V2。它位于 `common_addons/common_oss`，与雅博业务模块没有反向依赖。调用方将本仓库加入 `addons_path`；SDK 的版本要求在本模块的 `requirements.txt`。

## Model Extensions & Schema

继承 Odoo 原生 `res.config.settings`，管理员可在「设置 → 常规设置 → Alibaba Cloud OSS」配置 Bucket、Region、Namespace 和可选 Endpoint。保存到当前数据库的 `ir.config_parameter`。配置按数据库生效。配置项全部清空后，由各调用方的部署环境配置生效。设置只显示部署凭据是否已提供，Access Key 和 STS Token 始终由进程环境提供。

## Business Logic & Data Flow

调用方完成自身身份、公司、对象归属和附件规则校验，再调用 `OssStorage`。服务封装私有桶上传、对象元数据读取和限量读取，上传请求禁用覆盖。调用方负责选择对象键、限制内容和保存用于日后读取的 Bucket、Region、Endpoint 以及完整对象键。公共模块没有公开 HTTP 上传或下载路由。

## Integration & External APIs

独立调用方可用 `OssConfiguration.resolve(env, OssConfiguration.from_environment())`。Odoo 内一套完整配置优先，独立环境回退读取 `COMMON_OSS_BUCKET`、`COMMON_OSS_REGION`、`COMMON_OSS_NAMESPACE` 与可选 `COMMON_OSS_ENDPOINT`。Bugtags 回退使用原有 `BUGTAGS_OSS_*`。SDK 通过 `OSS_ACCESS_KEY_ID`、`OSS_ACCESS_KEY_SECRET` 和可选 `OSS_SESSION_TOKEN` 读取凭据。

Endpoint 留空时使用 Region 对应的 HTTPS 公网地址。杭州示例为 `https://oss-cn-hangzhou.aliyuncs.com`，地域是 `cn-hangzhou`。同地域官方 HTTPS 内网 Endpoint 可直接配置。自定义 HTTPS Bucket 域名需由部署方加入 `COMMON_OSS_ALLOWED_CUSTOM_ENDPOINTS`，以逗号分隔完整地址。仅允许精确匹配，禁止用户信息、端口、路径、查询串和 HTTP，并关闭 SDK 重定向。自定义域名采用 SDK 的 CNAME 模式。[阿里云地域和 Endpoint](https://www.alibabacloud.com/help/zh/oss/user-guide/regions-and-endpoints)

## Gotchas & Constraints

- 运维应控制白名单域名及其 DNS、HTTPS 证书和 Bucket 绑定。继续读取旧的自定义 Endpoint 时须保留其许可和相应的 RAM 访问权限。
- 国内公网 Endpoint 是否允许上传取决于阿里云开通规则和账户配置。杭州地域 Endpoint 仅作为示例，未对真实 Bucket 执行联调。
- 模块校验配置格式和允许的 Endpoint。设置保存不连接云服务。
