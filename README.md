# Perfect Rules

Clash / Mihomo 分流覆写配置，只维护两个文件，二选一使用：

| 文件 | 适用 | 说明 |
| --- | --- | --- |
| [`Clash/Clash_mi.js`](./Clash/Clash_mi.js) | ClashBox / Clash Mi，smart 内核 | 覆写脚本：动态地区组、近区自动、业务组统一排序，完全覆盖订阅自带组 |
| [`Clash/Clash_merge.yaml`](./Clash/Clash_merge.yaml) | Clash Verge 等，普通 mihomo 内核 | 静态覆写配置：地区组 + 业务组，完整粘贴到全局扩展覆写配置 |

规则全部内联（显式域名 + GEOSITE），不依赖外部规则仓库；geodata 由 MetaCubeX/meta-rules-dat 经 jsdelivr 镜像每日自动更新。

## 导入

JS 版 raw 直链，ClashBox 中添加为覆写脚本后更新订阅（链接不用换，更新订阅拿新版）：

```text
https://raw.githubusercontent.com/CONHUE/Perfect-Rules/main/Clash/Clash_mi.js
```

YAML 版 raw 直链，或直接复制文件内容粘贴：

```text
https://raw.githubusercontent.com/CONHUE/Perfect-Rules/main/Clash/Clash_merge.yaml
```

注意：应用层「覆写 DNS」会盖在脚本之后，如日志出现脚本外 DNS，请在更多 → 覆写 → DNS 中关闭覆写或删掉多余 nameserver。

## 配置说明

### 规则组（JS 版）

- 顺序：一键代理 > 手动选择 > 近区自动 > 自动选择 > Muse > AI > YouTube > 媒体 > Google > GitHub > Telegram > Netflix > Spotify > TikTok > Steam > Apple > Microsoft > 地区组 > 网络检测 > 国内直连。
- 每组选项顺序：近区自动 > 自动选择 > 其他地区 > 手动选择 > 日本 > 香港 > 新加坡 > 台湾 > 韩国 > 美国 > 其余命名地区 > 国内直连，默认近区自动。
- 近区自动：香港/台湾/日本/新加坡/韩国节点（及运营商命名节点）组成的 smart 池，tolerance 120 防频繁切换。
- 其他地区：认不出的地区节点兜底组。
- 手动选择：全组共用的单节点固定出口，账号登录类域名默认走这里防自动切 IP 触发风控，选稳一个节点后别再动。
- 更新订阅后核对各组选中项，客户端可能记住旧选择。

### DNS

- 国内域名走阿里 DoH，国外域名走 Cloudflare / Google DoH，无 fallback（避免重复并行查询）。
- fake-ip 模式；核心服务域名写显式 DOMAIN-SUFFIX，GEOSITE 只作长尾补充，避免 geodata 未下载时静默落兜底。

### 规则

- 广告域名 REJECT（显式域名 + GEOSITE category-ads-all）；与正片同域名的贴片广告域名层拦不了，误伤时按域名加直连白名单。
- 国内域名/IP 直连，其余走一键代理兜底。

### 自定义（JS 版文件顶部）

| 变量 | 作用 |
| --- | --- |
| `USER_DIRECT_DOMAINS` | 直连域名后缀，默认空，如 `["example.com"]` |
| `USER_MEDIA_DOMAINS` | 走「媒体」组的域名 |
| `USER_FIXED_EXIT_DOMAINS` | 走「手动选择」固定出口的域名 |
| `USER_ENABLE_ADS_REJECT` | 广告拦截开关 |
| `MERGE_AIRPORT_RULES` | 是否合并订阅自带规则，默认关（整体覆盖） |
| `USE_SMART` | smart 组开关，普通内核改 `false` 回退 url-test |

YAML 版自定义直连域名：在 `rules:` 顶部按注释示例加一行 `DOMAIN-SUFFIX` 规则。

## 说明

个人维护，不含推广。脚本小改攒批推送。
