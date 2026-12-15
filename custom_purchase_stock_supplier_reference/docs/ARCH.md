# 采购收货供应商料号

## Overview

- 面向 OS 系统 19，依赖原生 `purchase_stock`；在采购行、收货行和详细操作中展示供应商产品料号，并为采购单统一搜索补充来源单号。
- 模块职责通用，不依赖金蝶、质量系统或雅博业务模块，无新增 Python/前端依赖。

## Model Extensions & Schema

- 扩展 `purchase.order.line.abt_supplier_product_code`，只读、非存储关联 `selected_seller_id.product_code`。复用 19 原生按供应商、产品/变体、数量、单位、日期及公司选出的供应资料；不自行按名称匹配或另选供应商。
- 扩展 `stock.move` 和 `stock.move.line` 同名只读非存储字段，经原生采购行和库存移动关联取值。产品与来源行不一致时显示空白，非采购移动不猜测料号。
- 沿用已有表、ACL 和公司规则；所有字段 compute_sudo=False，不提权读取采购或供应资料。

## Business Logic & Data Flow

- 供应商产品料号使用原生 `product.supplierinfo.product_code`，保留前导零和原文。未配置、未选中或不适用时显示空白。
- 料号不等于供应商档案编号、公司物料编码或客户产品编号。本模块不写入产品 `default_code` 或任何业务编码；价格、数量、税、供应商选择、库存和核算仍由原生机制处理。
- 这是当前供应资料的只读展示，非历史料号快照。资料及原生已选供应商发生变化时显示随之变化；不回填、改写或迁移历史单据编码。
- 采购明细和收货操作默认显示，库存详细操作可展示；普通库存移动列表默认隐藏该列。收货列仅在入库单显示，不扩展设备上的公司或供应商关系。
- 询价单、采购单主搜索保留原有单号、供应商参考和联系人条件，增加 `origin` 来源单号。19 已有的数量、已收货、账单、采购跳转入口保持原样。

## Integration & External APIs

- 使用 19 的 `selected_seller_id`、`product_uom_id` 和收货 `move_ids`，没有套用 18 的旧字段或重写原生 `_select_seller`。
- 只继承原生模型、列表/表单及搜索视图；无控制器、外部请求、定时任务或新业务表。

## Gotchas & Constraints

- 安装 `custom_purchase_stock_supplier_reference` 后生效，已有采购和收货只读展示，不生成采购订单、供应资料或库存记录。
- 卸载仅移除新增展示和搜索扩展，原生产品、供应商料号及单据继续保留。
- 代码独立实现，参考易用性增强的界面设计；没有整体安装第三方增强包或导入其价格/库存行为改动。

## Verification & Local Activation

- Ruff 及 7 项事务测试通过：原生供应商与数量档位选择、编码和价格不变、缺码不回退、实际采购确认生成收货、详细操作关联、产品不匹配保护、来源单搜索、过期及跨公司报价排除、仓库用户原有权限。
- Playwright 在独立验收库验证采购和收货桌面及 390px 页面，均展示 `000-SUP-UI`，前导零保留，价格 3、数量 5 保持，页面异常 0；测试完成后清理验收单据和产品。手机沿用 19 原生卡片，补充同一个只读字段。
- 本地新模块安装与 8071 服务重启已执行，桥接无需重启。已打开页面需刷新。只需安装本模块，BOM 留痕由已升级的 custom_mrp 提供，不使用全模块升级。后续安装命令如下；已安装后修改本模块时将 `-i` 改为 `-u`。

```sh
cd /Users/leehu/Code/yabo/yabo_platform
supplier_reference_service_pid=$(lsof -t -iTCP:8071 -sTCP:LISTEN)
if [ -n "$supplier_reference_service_pid" ]; then kill -TERM "$supplier_reference_service_pid"; fi
sh scripts/start-local.sh local --http-port=8071 -i custom_purchase_stock_supplier_reference
```

验收入口：采购 → 询价单/采购订单 → 明细“供应商料号”；库存 → 收货 → 作业/详细操作。收货仍使用原生采购来源入口；统一搜索可输入来源单号。仅本地库启用，未推送或部署到生产环境。回退卸载本模块不删除任何原生供应资料或单据。
