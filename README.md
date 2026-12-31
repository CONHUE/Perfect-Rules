# Perfect Rules（CONHUE 版）

ClashBox / Clash Mi 分流覆写脚本，smart 内核专用。由 CONHUE 维护，基于 Perfect-Rules 上游思路深度改造：近区自动选节点、业务组统一排序、DNS 防泄漏。

## 脚本

| 文件 | 说明 |
| --- | --- |
| [`Clash/Clash_mi.js`](./Clash/Clash_mi.js) | 个人版：完全覆盖订阅组，只保留脚本自建组 |
| [`Clash/Clash_mi_generic.js`](./Clash/Clash_mi_generic.js) | 通用版：保留订阅机场组，安全默认，适合分享 |
| [`Clash/test.js`](./Clash/test.js) | 回归测试 |

## 导入

个人版 raw 直链（更新订阅即可拿新版，链接不用换）：

```text
https://raw.githubusercontent.com/CONHUE/Perfect-Rules/main/Clash/Clash_mi.js
```

通用版：

```text
https://raw.githubusercontent.com/CONHUE/Perfect-Rules/main/Clash/Clash_mi_generic.js
```

ClashBox 中添加为覆写脚本后更新订阅。注意：应用层「覆写 DNS」会盖在脚本之后，如出现 doh.pub 等脚本外 DNS，请在更多 → 覆写 → DNS 中关闭覆写或删掉多余 nameserver。

## 口径

- 规则组选项顺序：近区自动 > 自动选择 > 其他地区 > 手动选择 > 日本 > 香港 > 新加坡 > 台湾 > 韩国 > 美国 > 其余命名地区 > 国内直连，默认近区自动。
- DNS：国内域名走阿里 DoH，国外域名走 Cloudflare / Google DoH，无 fallback。
- 核心域名写显式 DOMAIN-SUFFIX，GEOSITE 只作长尾补充，避免 geosite.dat 未下载时静默落兜底。
- 广告域名 REJECT；conhue.ccwu.cc 直连。
- smart 组需 smart 内核（vernesong），普通内核不要用。

## 说明

本仓库为个人维护版本，不含机场推荐与推广。脚本小改攒批推送，更新后在 ClashBox 更新订阅并核对各组选中项（旧选中可能被记住）。
