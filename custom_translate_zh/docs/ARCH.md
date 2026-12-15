# 公共简体中文翻译

## Overview

`custom_translate_zh` 只依赖 `base`。制造和绩效考核各有一个词条文件，项目可独立安装所需业务模块。

## Model Extensions & Schema

`custom.translate.zh` 是用于同步的抽象模型。译文存入系统已有的翻译字段，不新增表或业务字段。

## Business Logic & Data Flow

安装或升级本模块时，只有在简体中文已启用的情况下才同步。同步按已安装的模块筛选词条，通过系统翻译导入器补齐菜单、视图、字段、选项和模板的译文。数据库里已有的译文继续保留。重复同步使用同一流程。

## Integration & External APIs

独立项目在补装业务模块或启用简体中文后，可重新升级 `custom_translate_zh`。项目自己的扩展模块也可在安装及升级数据里调用 `custom.translate.zh._sync_installed_modules()`，无需在公共模块加业务依赖。

## Gotchas & Constraints

这里集中维护由系统翻译导入器写入数据库的词条。运行时 Python 和前端代码词条由各自的代码翻译机制加载，暂不迁入此模块。
