function main(config) {

  // ================================================================
  // Clash Mi / Mihomo Perfect-Rules —— 通用版（generic，可分享）
  // 与个人版 Clash_mi.js 同源派生；差异只在安全默认值与可配置开关，
  // 个人版保持 fan 内核验证值（USE_SMART=true、find-process strict）。
  // FlClash.js 已停更，不再同步维护。
  // SCRIPT_VERSION 见下方变量；changelog：
  //   1.8.9-generic 只有其他地区组排手动选择前面，各命名地区排手动后：近区自动>自动选择>其他地区>手动选择>日本>香港>…>国内直连
  //   1.8.8-generic 地区选项排到手动选择前面：近区自动>自动选择>各地区>手动选择>国内直连
  //   1.8.7-generic Muse 组选项与其它组统一排序，默认近区自动
  //   1.8.6-generic 规则组选项按使用频率排序：近区自动>自动选择>手动选择>日本>香港>新加坡>台湾>韩国>美国>其余>国内直连
  //   1.8.5-generic 去掉腾讯 DoH（doh.pub），国内 DNS 只留阿里
  //   1.8.4-generic Muse 图标链接大小写修正（Claude-uni-v2）
  //   1.8.3-generic Muse 组图标换 QX-icons 现成链接（Claude-uni-v2）
//   1.8.2-generic Muse 组图标换 lili 头像（Clash/icons/lili.jpg）
  //   1.8.1-generic 评审收尾：provider filter 短缩写加边界防误匹配、
  //     合并机场规则过滤机场 MATCH、Muse 图标抽常量
  //   1.8.0-generic 通用版：安全默认（smart 关/find-process off）、
  //     PLATFORM 平台分支、保留组名动态生成、provider 地区组开关、
  //     图标/镜像可配置、严格规则目标校验开关
  //   1.8.0 完美化：P0 边界四项、摘要日志+校验、回归测试、机场规则合并开关
  //   1.7.x 通用化：用户自定义区、provider 兼容、地区正则防误判、组排序
  //
  // 「完美」边界（目标场景无已知缺陷 + 行为可验证 + 分享可维护）：
  //   1. 无法运行时探测内核是否支持 smart：只能开关 + 默认安全（false）。
  //   2. 无法枚举 proxy-provider 节点：地区分流只能靠 use+filter，
  //      且 Go regexp 与 JS 正则不等价（无 lookahead），filter 单独维护。
  //   3. 无法理解机场规则语义：合并只能机械拼接，冲突优先级需用户自选。
  //   4. 无法自动探测平台：平台差异用 PLATFORM 显式常量分支。
  //   5. Clash Mi 覆写环境不是完整 Node：不依赖 require/fs，测试外部跑。
  //
  // Architecture:
  //
  //   Airport Subscription
  //          ↓
  //   Preserve Airport Basic Groups
  //          ↓
  //   Dynamic Region Groups
  //          ↓
  //   Perfect-Rules Service Groups
  //          ↓
  //   Remote Rule Providers
  //
  // JS:
  //   Responsible for configuration architecture
  //
  // GitHub Rule Providers:
  //   Responsible for actual routing rules
  //
  // ================================================================
  // 用户自定义区（通用化 2026-12-29）：个性化域名集中在此，
  // 换人使用时改/删这几行即可，下方逻辑不用动。通用版默认不含个人域名。
  // ================================================================

  var USER_DIRECT_DOMAINS = [];                        // 直连域名后缀（通用版默认空，个人域名自行填）
  var USER_MEDIA_DOMAINS = ["twimg.com", "redgifs.com"]; // 走「媒体」组
  var USER_FIXED_EXIT_DOMAINS = ["accounts.google.com", "myaccount.google.com"]; // 走「手动选择」固定出口，防自动切 IP 触发风控
  var USER_ENABLE_ADS_REJECT = true;                   // 广告拦截开关
  var USER_ADS_SUFFIXES = ["doubleclick.net", "googlesyndication.com", "googleadservices.com"];
  var USER_ADS_DOMAINS = ["adservice.google.com"];
  // 机场规则合并开关：false=机场 rules/rule-providers 整体覆盖（默认）；
  // true=机场规则追加在脚本规则之后（MATCH 之前）、rule-providers 合并
  // 且同名 key 以脚本为准。机场规则质量不可控，默认不合并。
  var MERGE_AIRPORT_RULES = false;
  // 平台显式开关（覆写环境拿不到平台信息，不做运行时探测）：
  //   find-process-mode：mobile off / desktop strict / router off
  //   TUN stack：mobile/desktop/router 均 mixed（desktop 可按实测改 system）
  //   dns.listen：mobile 0.0.0.0:53 / desktop·router 127.0.0.1:53
  //     （改 listen 后 dns-hijack 配合需在目标平台实测）
  //   ntp.write-to-system：恒 false（通用安全）
  var PLATFORM = "mobile"; // "mobile" | "desktop" | "router"
  // provider 地区分流开关：默认关。true 且订阅有 proxy-providers 时，
  // 地区组加 use+filter（Go regexp 简单正则，关键词纯字符串生成，
  // 不用 JS 的 lookahead）；纯 provider 订阅靠它才有地区组。
  var ENABLE_PROVIDER_REGION_GROUPS = false;
  // 规则目标严格校验：默认关（只警告明显问题）。true 时校验额外报告
  // 组内悬空引用与逻辑规则目标不存在（逻辑规则仍不参与过滤删除）。
  var STRICT_RULE_TARGET_CHECK = false;
  // 图标开关：false 时所有组不写 icon 字段。
  var ENABLE_ICONS = true;
  // ================================================================

  var SCRIPT_VERSION = "1.8.9-generic";

  // 规则/geo/图标镜像基址：jsdelivr 不稳定地区换这一处即可。
  // rule-providers 不加 proxy 字段（循环依赖风险）。
  var RULE_MIRROR_BASE = "https://cdn.jsdelivr.net/gh/";
  var ICON_BASE_URL = RULE_MIRROR_BASE + "n0de-sudo/Perfect-Rules@main/Clash/icons/";
  // Muse 组图标：QX-icons 仓库现成 Clash 图标（Muse from Meta，
  // 512px），来源 chenran71ran-oss/QX-icons icons/clash/universal。
  var CLAUDE_ICON_URL =
    "https://cdn.jsdelivr.net/gh/chenran71ran-oss/QX-icons@main/icons/clash/universal/Claude-uni-v2.png";

  // 地区/业务组名单一来源：保留组名与 managedGroups 由此动态生成，
  // 扩展地区时在此加名 + 在 regionPatterns 加匹配、groupIcons 加图标。
  var REGION_ORDER = ["日本","香港","新加坡","台湾","韩国","美国","加拿大","英国",
    "德国","法国","荷兰","澳大利亚","印度","俄罗斯","巴西","土耳其","阿联酋",
    "南非","西班牙","意大利","波兰","瑞士","瑞典","芬兰","其他地区"];
  var BUSINESS_GROUP_NAMES = ["Muse","AI","YouTube","媒体","Google","GitHub",
    "Telegram","Netflix","Spotify","TikTok","Steam","Apple","Microsoft"];
  var ENTRY_GROUP_NAMES = ["一键代理","手动选择","近区自动","自动选择"];
  var TOOL_GROUP_NAMES = ["网络检测","国内直连"];

  // 合并开关用：先存机场原始规则，覆盖前捕获。
  var airportRules = Array.isArray(config["rules"]) ? config["rules"].slice() : [];
  var airportRuleProviders = (config["rule-providers"] && typeof config["rule-providers"] === "object")
    ? config["rule-providers"] : {};

  // Smart 内核开关：smart 组仅 vernesong 系内核支持（JS 覆写环境拿不到
  // 内核版本，无法运行时探测，开关即正解）。通用版安全默认 false，
  // 回退 url-test 兼容所有 mihomo；确认内核支持 smart 再改 true。

  var USE_SMART = false;

  // forceUrlTest：仅当组实际带 use（proxy-providers）时回退 url-test——
  // smart+use 的 provider 节点延迟探测未经实机验证；纯 proxies 的组
  // 即使订阅里有 provider 也保持 smart。
  function applyAutoSelection(group, forceUrlTest) {
    group.url = "https://www.gstatic.com/generate_204";
    group.timeout = 5000;
    group.tolerance = 120;
    group["max-failed-times"] = 3;
    group["expected-status"] = 204;
    if (USE_SMART && !forceUrlTest) {
      group.type = "smart";
      group["uselightgbm"] = true;
      // collectdata writes a training CSV (up to ~100MB upstream);
      // leave it off on a phone.
      group["collectdata"] = false;
      group.interval = 300;
      group.lazy = true;
    } else {
      group.type = "url-test";
      group.interval = 300;
      group.lazy = true;
      delete group["uselightgbm"];
      delete group["collectdata"];
    }
    return group;
  }

  // ================================================================
  // 1. Basic configuration
  // ================================================================

  config["mixed-port"] = 7890;

  config["mode"] = "rule";

  config["unified-delay"] = true;

  config["tcp-concurrent"] = true;

  config["log-level"] = "error";

  config["ipv6"] = false;

  config["allow-lan"] = false;

  // 通用默认：mobile/router off（省电/无进程权限），desktop strict。
  config["find-process-mode"] = PLATFORM === "desktop" ? "strict" : "off";

  config["keep-alive-interval"] = 60;

  config["keep-alive-idle"] = 120;

  config["disable-keep-alive"] = false;

  // 业务规则集是单行 GEOSITE，geosite.dat 没下到就静默落 MATCH，故指镜像每日更新。
  // jsdelivr 在 fan 场景已验可用保留；不稳定地区可换镜像（rule-providers 加 proxy
  // 字段有循环依赖风险，未采用）。
  config["geo-auto-update"] = true;

  config["geo-update-interval"] = 24;

  config["geox-url"] = {
    "geoip": RULE_MIRROR_BASE + "MetaCubeX/meta-rules-dat@release/geoip.dat",
    "geosite": RULE_MIRROR_BASE + "MetaCubeX/meta-rules-dat@release/geosite.dat",
    "mmdb": RULE_MIRROR_BASE + "MetaCubeX/meta-rules-dat@release/country.mmdb"
  };

  // ================================================================
  // 2. Profile
  // ================================================================

  config["profile"] = {

    "store-selected": true,

    "store-fake-ip": true

  };

  // ================================================================
  // 3. DNS
  // ================================================================

  config["dns"] = {

    "enable": true,

    // mobile：0.0.0.0:53 配合 allow-lan=false + TUN dns-hijack；
    // desktop/router：127.0.0.1:53 缩小暴露面，hijack 配合需实测。
    "listen": PLATFORM === "mobile" ? "0.0.0.0:53" : "127.0.0.1:53",

    "prefer-h3": false,

    "ipv6": false,

    "enhanced-mode": "fake-ip",

    "fake-ip-range": "172.19.0.1/16",

    "fake-ip-filter": [

      "+.lan",
      "+.local",
      "+.localhost",
      "+.home.arpa",

      "time.*.com",
      "time.*.gov",
      "pool.ntp.org",

      "+.push.apple.com",

      "mesu.apple.com",
      "swscan.apple.com",

      "captive.apple.com",

      "connectivitycheck.gstatic.com",

      "connectivitycheck.android.com",

      "www.msftconnecttest.com",

      "www.msftncsi.com"

    ],

    "default-nameserver": [

      "223.5.5.5"

    ],

    "nameserver": [

      "https://dns.alidns.com/dns-query"

    ],

    "nameserver-policy": {

      "geosite:cn": [

        "https://dns.alidns.com/dns-query"

      ],

      "geosite:private": [

        "https://dns.alidns.com/dns-query"

      ],

      "geolocation-!cn": [

        "https://cloudflare-dns.com/dns-query",
        "https://dns.google/dns-query"

      ]

    },

    "proxy-server-nameserver": [

      "https://dns.alidns.com/dns-query"

    ],

    "direct-nameserver": [

      "https://dns.alidns.com/dns-query"

    ],

    // 不加 fallback：与 nameserver-policy 同为国外 DoH 时只会重复并行查询。
    // 若删掉 policy 或换不可信 nameserver，再加与 policy 不同的 fallback 服务器作兜底。

  };

  // ================================================================
  // 4. TUN
  // ================================================================

  config["tun"] = {

    "enable": true,

    "device": "Clash Mi",

    // mobile/desktop/router 均 mixed；desktop 可按实测改 "system"。
    "stack": "mixed",

    "dns-hijack": [

      "0.0.0.0:53"

    ],

    "auto-route": true,

    "auto-detect-interface": true,

    "strict-route": true,

    "mtu": 1400,

    "inet4-address": [

      "172.19.0.1/30"

    ],

    "auto-redirect": false,

    "disable-icmp-forwarding": true

  };

  // ================================================================
  // 5. Sniffer
  // ================================================================

  config["sniffer"] = {

    "enable": true,

    "parse-pure-ip": true,

    "force-dns-mapping": true,

    "override-destination": true,

    "sniff": {

      "HTTP": {

        "ports": [

          80,
          "8080-8880"

        ]

      },

      "TLS": {

        "ports": [

          443,
          8443

        ]

      },

      "QUIC": {

        "ports": [

          443,
          8443

        ]

      }

    },

    "skip-domain": [

      "+.push.apple.com",
      "+.mijia.cloud"

    ]

  };

  // ================================================================
  // 6. NTP
  // ================================================================

  config["ntp"] = {

    "enable": true,

    "write-to-system": false,

    "server": "time.apple.com",

    "port": 123,

    "interval": 30

  };

  // ================================================================
  // 7. Original airport proxies
  // ================================================================

  var originalProxies = Array.isArray(config["proxies"])
    ? config["proxies"]
    : [];

  // 信息节点（流量/到期/官网）不是真节点，不进自动池与地区组。
  function isInfoNode(name) {
    return /剩余|到期|过期|已用|总流量|官网|订阅地址|更新订阅|公告|客服|加群|网址|expire|traffic|remaining|official\s*site/i.test(String(name));
  }

  // proxy-providers：节点由内核运行时载入，脚本枚举不到；有 provider 时
  // 保留机场 auto 组、自动/手动组用 use 引用 provider，不创建空组。
  // 已知架构限制：地区组/近区池只来自 proxies，纯 provider 订阅下
  // 地区分流缺失、业务组选项变少（auto/manual 靠 use 可选节点）。
  var proxyProviders = (config["proxy-providers"] && typeof config["proxy-providers"] === "object")
    ? Object.keys(config["proxy-providers"]) : [];
  var hasProviders = proxyProviders.length > 0;

  // 节点名与组名冲突（节点叫香港/AI/媒体等）：mihomo 不允许 proxy 与 group
  // 同名，节点加后缀重命名（组名是规则引用目标，改组影响更大）。
  var reservedGroupNames = {};
  ENTRY_GROUP_NAMES.concat(BUSINESS_GROUP_NAMES, REGION_ORDER, TOOL_GROUP_NAMES,
    ["DIRECT", "REJECT", "GLOBAL"]).forEach(function (n) { reservedGroupNames[n] = true; });
  var renamedNodes = {};
  // 已有节点名 + 已重命名新名都参与冲突检查：已有「香港·节点」时
  // 「香港」改名须避开它，否则会被去重丢弃、丢真实节点。
  var existingNames = {};
  originalProxies.forEach(function (proxy) {
    if (proxy && proxy.name) existingNames[proxy.name] = true;
  });
  originalProxies.forEach(function (proxy) {
    if (proxy && proxy.name && reservedGroupNames[proxy.name] && !isInfoNode(proxy.name)) {
      var renamed = proxy.name + "·节点";
      var suffix = 2;
      while (reservedGroupNames[renamed] || existingNames[renamed]) { renamed = proxy.name + "·节点" + suffix; suffix++; }
      // 只记录首个同名节点：去重保留第一个，组引用同步指向它才一致。
      if (!renamedNodes[proxy.name]) renamedNodes[proxy.name] = renamed;
      existingNames[renamed] = true;
      proxy.name = renamed;
    }
  });
  // 机场组里引用旧节点名的同步改名（组名本身不动）。
  if (Object.keys(renamedNodes).length > 0 && Array.isArray(config["proxy-groups"])) {
    config["proxy-groups"].forEach(function (gr) {
      if (gr && Array.isArray(gr.proxies)) {
        gr.proxies = gr.proxies.map(function (nm) { return renamedNodes[nm] || nm; });
      }
    });
  }

  var proxyNames = [];

  originalProxies.forEach(function(proxy) {

    if (proxy && proxy.name && !isInfoNode(proxy.name) && proxyNames.indexOf(proxy.name) < 0) {

      proxyNames.push(proxy.name);
    }

  });

  // 重名去重 + 信息节点剔除：信息节点不进 proxies（GLOBAL 也就不会含它），
  // 同名时真实节点优先、不被信息节点挤掉。mihomo 拒绝重名 proxy。
  var seenProxy = {};
  config["proxies"] = originalProxies.filter(function (proxy) {
    if (!proxy || !proxy.name || isInfoNode(proxy.name) || seenProxy[proxy.name]) return false;
    seenProxy[proxy.name] = true;
    return true;
  });

  if (proxyNames.length === 0 && !hasProviders && typeof console !== "undefined" && console.log) {
    console.log("[Clash_mi] 警告：订阅无可用节点（空订阅），流量将全部直连，请检查订阅。");
  }

  // ================================================================
  // 8. Original airport proxy groups
  // ================================================================

  var originalGroups = Array.isArray(config["proxy-groups"])
    ? config["proxy-groups"]
    : [];

  // ================================================================
  // 9. Perfect-Rules icon CDN
  // ================================================================

  var iconBaseURL = ICON_BASE_URL;

  var groupIcons = {

    "一键代理": "Proxy.png",

    "国内直连": "China.png",

    "AI": "AI.png",

    "YouTube": "YouTube.png",

    "Google": "Google.png",

    "手动选择": "Proxy.png",

    "GitHub": "GitHub.png",

    "网络检测": "Network-test.png",

    "Netflix": "Netflix.png",

    "Spotify": "Spotify.png",

    "Steam": "Steam.png",

    "Telegram": "Telegram.png",

    "TikTok": "TikTok.png",

    "Apple": "Apple.png",

    "Microsoft": "Microsoft.png",

    "香港": "Hong_Kong.png",

    "台湾": "Taiwan.png",

    "日本": "Japan.png",

    "新加坡": "Singapore.png",

    "韩国": "Korea.png",

    "美国": "United_States.png",

    "加拿大": "Other.png",

    "英国": "Other.png",

    "其他地区": "Other.png",

    "近区自动": "Proxy.png",

    "自动选择": "Proxy.png",

    "媒体": "Other.png",

    "Muse": CLAUDE_ICON_URL,

    "德国": "Other.png",

    "法国": "Other.png",

    "荷兰": "Other.png",

    "澳大利亚": "Other.png",

    "印度": "Other.png",

    "俄罗斯": "Other.png",

    "巴西": "Other.png",

    "土耳其": "Other.png",

    "阿联酋": "Other.png",

    "南非": "Other.png",

    "西班牙": "Other.png",

    "意大利": "Other.png",

    "波兰": "Other.png",

    "瑞士": "Other.png",

    "瑞典": "Other.png",

    "芬兰": "Other.png"

  };

  function getGroupIcon(name) {

    if (!ENABLE_ICONS || !groupIcons[name]) {

      return undefined;

    }

    return /^https?:\/\//.test(groupIcons[name])
      ? groupIcons[name]
      : iconBaseURL + groupIcons[name];

  }

  // ================================================================
  // 10. Managed groups
  // ================================================================

  var managedGroups = {};
  ENTRY_GROUP_NAMES.concat(BUSINESS_GROUP_NAMES, REGION_ORDER, TOOL_GROUP_NAMES)
    .forEach(function (n) { if (n !== "自动选择") managedGroups[n] = true; });
  // 注：「自动选择」不在 managedGroups：机场同名 auto 组要保留转换，
  // 自建自动组靠悬空清理处的 createdAuto 特判。

  // ================================================================
  // 11. Built-in targets
  // ================================================================

  var builtinTargets = {

    "DIRECT": true,

    "REJECT": true,

    "REJECT-DROP": true,

    "PASS": true,

    "COMPATIBLE": true,

    "GLOBAL": true

  };

  // ================================================================
  // 12. Business group detection
  // ================================================================

  function isBusinessGroupName(name) {

    if (!name) {

      return false;

    }

    var text = String(name);

    var patterns = [

      /(^|[^a-z])ai([^a-z]|$)/i,

      /openai/i,

      /chatgpt/i,

      /claude/i,

      /gemini/i,

      /netflix/i,

      /disney/i,

      /disney\+/i,

      /youtube/i,

      /google/i,

      /github/i,

      /spotify/i,

      /steam/i,

      /tiktok/i,

      /telegram/i,

      /twitter/i,

      /x\.com/i,

      /facebook/i,

      /instagram/i,

      /流媒体/i,

      /媒体/i,

      /影音/i,

      /视频/i,

      /游戏/i,

      /游戏专用/i,

      /机场专用/i,

      /节点分流/i

    ];

    for (var i = 0; i < patterns.length; i++) {

      if (patterns[i].test(text)) {

        return true;

      }

    }

    return false;

  }

  // ================================================================
  // 13. Auto-select detection
  // ================================================================

  function isAutoSelectGroup(name) {

    if (!name) {

      return false;

    }

    return (

      /自动选择/i.test(name) ||

      /auto[\s_-]*select/i.test(name) ||

      /auto[\s_-]*test/i.test(name) ||

      /测速/i.test(name)

    );

  }

  // ================================================================
  // 14. Failover detection
  // ================================================================

  function isFailoverGroup(name) {

    if (!name) {

      return false;

    }

    return (

      /故障转移/i.test(name) ||

      /failover/i.test(name) ||

      /fallback/i.test(name)

    );

  }

  // ================================================================
  // 15. All-node detection
  // ================================================================

  function isAllNodeName(name) {

    if (!name) {

      return false;

    }

    return (

      /全部节点/i.test(name) ||

      /所有节点/i.test(name) ||

      /全部/i.test(name) ||

      /all[\s_-]*nodes?/i.test(name) ||

      /all[\s_-]*proxies?/i.test(name)

    );

  }

  function getProxyComposition(group) {

    var result = {

      total: 0,

      actualNodes: 0,

      groups: 0,

      builtin: 0,

      unknown: 0

    };

    if (

      !group ||

      !Array.isArray(group.proxies)

    ) {

      return result;

    }

    result.total =
      group.proxies.length;

    group.proxies.forEach(function(item) {

      if (!item) {

        return;

      }

      if (proxyNames.indexOf(item) !== -1) {

        result.actualNodes++;

        return;

      }

      if (builtinTargets[item]) {

        result.builtin++;

        return;

      }

      var referencedGroup =
        originalGroups.some(function(g) {

          return (

            g &&

            g.name === item

          );

        });

      if (referencedGroup) {

        result.groups++;

        return;

      }

      result.unknown++;

    });

    return result;

  }

  function isAllNodesGroup(group) {

    if (!group || !group.name) {

      return false;

    }

    var name =
      String(group.name);

    if (isAllNodeName(name)) {

      return true;

    }

    if (isBusinessGroupName(name)) {

      return false;

    }

    var composition =
      getProxyComposition(group);

    if (composition.total === 0) {

      return false;

    }

    if (composition.actualNodes < 2) {

      return false;

    }

    var ratio =
      composition.actualNodes /
      composition.total;

    if (ratio < 0.3) {

      return false;

    }

    if (composition.groups > 0) {

      if (composition.actualNodes >= 2) {

        return true;

      }

      return false;

    }

    return true;

  }

  // ================================================================
  // 16. Preserve airport basic groups
  //
  // IMPORTANT:
  //
  // v1.5.1 fixed the problem where "九云" disappeared.
  //
  // Never force hidden=true.
  // ================================================================

  var preservedGroups = [];

  originalGroups.forEach(function(group) {

    if (!group || !group.name) {

      return;

    }

    if (managedGroups[group.name]) {

      return;

    }

    var isBasic =

      isAutoSelectGroup(group.name) ||

      isFailoverGroup(group.name) ||

      isAllNodesGroup(group);

    if (!isBasic) {

      return;

    }

    var copied =
      JSON.parse(JSON.stringify(group));

    // Keep airport group visible.

    delete copied["hidden"];

    preservedGroups.push(copied);

  });

  // ================================================================
  // 17. Convert airport Auto-Select groups (smart / URL-Test)
  // ================================================================

  preservedGroups.forEach(function(group) {

    if (!group || !group.name) {

      return;

    }

    if (!isAutoSelectGroup(group.name)) {

      return;

    }

    if (hasProviders) {
      // 有 proxy-providers 时保留机场 auto 组的 proxies/use/filter，
      // provider 节点脚本枚举不到，覆盖会丢节点。
    } else {
      group.proxies =
        proxyNames.slice();
      // 覆盖时清理 provider/过滤残留字段，防冲突。
      delete group["use"];
      delete group["filter"];
      delete group["exclude-filter"];
    }

    applyAutoSelection(group, Array.isArray(group["use"]) && group["use"].length > 0);

    if (!group["icon"]) {
      var autoIcon = getGroupIcon(group.name) || getGroupIcon("自动选择");
      if (autoIcon) group["icon"] = autoIcon;
    }

    delete group["disable-udp"];

    delete group["strategy"];

  });

  // ================================================================
  // 18. Remote Rule Provider base URL
  // ================================================================

  var ruleBaseURL =
    RULE_MIRROR_BASE + "n0de-sudo/Perfect-Rules@main/Clash/rules/";

  // ================================================================
  // 19. Rule Provider factory
  // ================================================================

  function createRuleProvider(filename) {

    return {

      "type": "http",

      "behavior": "classical",

      "format": "yaml",

      "url": ruleBaseURL + filename,

      "path": "./rules/" + filename,

      "interval": 86400

    };

  }

  // ================================================================
  // 20. Remote Rule Providers
  //
  // GitHub repository:
  //
  // n0de-sudo/Perfect-Rules
  //
  // ================================================================

  // 注意：机场自定义 rules / rule-providers 默认不保留，由脚本整体覆盖
  // （MERGE_AIRPORT_RULES=true 时合并，脚本同名 key 覆盖机场）。
  var scriptRuleProviders = {

    "AI":
      createRuleProvider("ai.yaml"),

    "YouTube":
      createRuleProvider("youtube.yaml"),

    "Google":
      createRuleProvider("google.yaml"),

    "GitHub":
      createRuleProvider("github.yaml"),

    "Netflix":
      createRuleProvider("netflix.yaml"),

    "Spotify":
      createRuleProvider("spotify.yaml"),

    "Steam":
      createRuleProvider("steam.yaml"),

    "Telegram":
      createRuleProvider("telegram.yaml"),

    "TikTok":
      createRuleProvider("tiktok.yaml"),

    "Apple":
      createRuleProvider("apple.yaml"),

    "Microsoft":
      createRuleProvider("microsoft.yaml"),

    "NetworkTest":
      createRuleProvider("network-test.yaml")

  };
  config["rule-providers"] = MERGE_AIRPORT_RULES
    ? Object.assign({}, airportRuleProviders, scriptRuleProviders)
    : scriptRuleProviders;

  // ================================================================
  // 21. Region detection
  // ================================================================

  var regionPatterns = {

    "香港": [

      /🇭🇰/,

      /香港/i,

      /(^|[^A-Za-z])HK([^A-Za-z]|$)/i,

      /(^|[^A-Za-z])HKG([^A-Za-z]|$)/i,

      /Hong\s*Kong/i,

      /HongKong/i

    ],

    "台湾": [

      /🇹🇼/,

      /台湾/i,

      /台灣/i,

      /(^|[^A-Za-z])TW([^A-Za-z]|$)/i,

      /(^|[^A-Za-z])TPE([^A-Za-z]|$)/i,

      /(^|[^A-Za-z])KHH([^A-Za-z]|$)/i,

      /(^|[^A-Za-z])TSA([^A-Za-z]|$)/i,

      /Taiwan/i,

      /Taipei/i

    ],

    "日本": [

      /🇯🇵/,

      /日本/i,

      /(^|[^A-Za-z])JP([^A-Za-z]|$)/i,

      /(^|[^A-Za-z])NRT([^A-Za-z]|$)/i,

      /(^|[^A-Za-z])HND([^A-Za-z]|$)/i,

      /(^|[^A-Za-z])KIX([^A-Za-z]|$)/i,

      /(^|[^A-Za-z])CTS([^A-Za-z]|$)/i,

      /(^|[^A-Za-z])FUK([^A-Za-z]|$)/i,

      /Japan/i,

      /Tokyo/i,

      /Osaka/i

    ],

    "新加坡": [

      /🇸🇬/,

      /新加坡/i,

      /(^|[^A-Za-z])SG([^A-Za-z]|$)/i,

      /(^|[^A-Za-z])SIN([^A-Za-z]|$)/i,

      /(^|[^A-Za-z])XSP([^A-Za-z]|$)/i,

      /Singapore/i

    ],

    "韩国": [

      /🇰🇷/,

      /韩国/i,

      /韓國/i,

      /(^|[^A-Za-z])KR([^A-Za-z]|$)/i,

      /(^|[^A-Za-z])ICN([^A-Za-z]|$)/i,

      /(^|[^A-Za-z])GMP([^A-Za-z]|$)/i,

      /(^|[^A-Za-z])PUS([^A-Za-z]|$)/i,

      /Korea/i,

      /Seoul/i

    ],

    "美国": [

      /🇺🇸/,

      /美国/i,

      /(^|[^A-Za-z])US([^A-Za-z]|$)/i,

      /\bUSA\b/i,

      /(^|[^A-Za-z])LAX([^A-Za-z]|$)/i,

      /(^|[^A-Za-z])SFO([^A-Za-z]|$)/i,

      /(^|[^A-Za-z])JFK([^A-Za-z]|$)/i,

      /(^|[^A-Za-z])SJC([^A-Za-z]|$)/i,

      /United\s*States/i,

      /^(?!.*\b(south|central)\b).*america/i,

      /Los\s*Angeles/i,

      /San\s*Jose/i,

      /New\s*York/i

    ],

    "加拿大": [

      /🇨🇦/,

      /加拿大/i,

      /Canada/i,

      /Toronto/i,

      /Vancouver/i,

      /Montreal/i

    ],

    "英国": [

      /🇬🇧/,

      /英国/i,

      /(^|[^A-Za-z])UK([^A-Za-z]|$)/i,

      /United\s*Kingdom/i,

      /England/i,

      /London/i,

      /Manchester/i

    ],

    "德国": [/🇩🇪/, /德国/i, /(^|[^A-Za-z])DE([^A-Za-z]|$)/i, /(^|[^A-Za-z])FRA([^A-Za-z]|$)/i, /Germany/i, /Frankfurt/i, /Berlin/i],

    "法国": [/🇫🇷/, /法国/i, /(^|[^A-Za-z])FR([^A-Za-z]|$)/i, /(^|[^A-Za-z])CDG([^A-Za-z]|$)/i, /France/i, /Paris/i],

    "荷兰": [/🇳🇱/, /荷兰/i, /(^|[^A-Za-z])NL([^A-Za-z]|$)/i, /(^|[^A-Za-z])AMS([^A-Za-z]|$)/i, /Netherlands/i, /Amsterdam/i],

    "澳大利亚": [/🇦🇺/, /澳大利亚/i, /澳洲/i, /(^|[^A-Za-z])AU([^A-Za-z]|$)/i, /(^|[^A-Za-z])SYD([^A-Za-z]|$)/i, /Australia/i, /Sydney/i],

    "印度": [/🇮🇳/, /印度/i, /(^|[^A-Za-z])IN([^A-Za-z]|$)/i, /India/i, /Mumbai/i],

    "俄罗斯": [/🇷🇺/, /俄罗斯/i, /(^|[^A-Za-z])RU([^A-Za-z]|$)/i, /Russia/i, /Moscow/i],

    "巴西": [/🇧🇷/, /巴西/i, /(^|[^A-Za-z])BR([^A-Za-z]|$)/i, /Brazil/i],

    "土耳其": [/🇹🇷/, /土耳其/i, /(^|[^A-Za-z])TR([^A-Za-z]|$)/i, /Turkey/i, /Istanbul/i],

    "阿联酋": [/🇦🇪/, /阿联酋/i, /迪拜/i, /(^|[^A-Za-z])AE([^A-Za-z]|$)/i, /Dubai/i],

    "南非": [/🇿🇦/, /南非/i, /(^|[^A-Za-z])ZA([^A-Za-z]|$)/i, /South\s*Africa/i],

    "西班牙": [/🇪🇸/, /西班牙/i, /(^|[^A-Za-z])ES([^A-Za-z]|$)/i, /Spain/i, /Madrid/i],

    "意大利": [/🇮🇹/, /意大利/i, /(^|[^A-Za-z])IT([^A-Za-z]|$)/i, /Italy/i, /Milan/i],

    "波兰": [/🇵🇱/, /波兰/i, /(^|[^A-Za-z])PL([^A-Za-z]|$)/i, /Poland/i, /Warsaw/i],

    // CH-01 仍命中瑞士：排除连字符会误伤 CH- 开头真实瑞士节点，权衡保留。
    "瑞士": [/🇨🇭/, /瑞士/i, /(^|[^A-Za-z])CH(?![0-9A-Za-z])/i, /Switzerland/i, /Zurich/i],

    "瑞典": [/🇸🇪/, /瑞典/i, /(^|[^A-Za-z])SE([^A-Za-z]|$)/i, /Sweden/i, /Stockholm/i],

    "芬兰": [/🇫🇮/, /芬兰/i, /(^|[^A-Za-z])FI([^A-Za-z]|$)/i, /Finland/i, /Helsinki/i]

  };

  function detectRegion(proxyName) {

    for (var region in regionPatterns) {

      if (!regionPatterns.hasOwnProperty(region)) {

        continue;

      }

      var patterns =
        regionPatterns[region];

      for (var i = 0; i < patterns.length; i++) {

        if (patterns[i].test(proxyName)) {

          return region;

        }

      }

    }

    return "其他地区";

  }

  // ================================================================
  // 22. Build region node lists
  // ================================================================

  var regionNodes = { "其他地区": [] };

  Object.keys(regionPatterns).forEach(function(region) {

    regionNodes[region] = [];

  });

  originalProxies.forEach(function(proxy) {

    if (!proxy || !proxy.name || isInfoNode(proxy.name)) {

      return;

    }

    var region =
      detectRegion(String(proxy.name));

    if (regionNodes[region].indexOf(proxy.name) < 0) {

      regionNodes[region].push(proxy.name);

    }

  });

  // ================================================================
  // 23. Region order
  // ================================================================

  var regionOrder = REGION_ORDER.slice();

  // ================================================================
  // 24. Create region auto groups (smart / URL-Test)
  // ================================================================

  var regionGroups = [];

  regionOrder.forEach(function(region) {

    var nodes =
      regionNodes[region];

    if (

      !nodes ||

      nodes.length === 0

    ) {

      return;

    }

    var group = applyAutoSelection({

      "name": region,

      "proxies": nodes

    });

    var icon =
      getGroupIcon(region);

    if (icon) {

      group["icon"] = icon;

    }

    regionGroups.push(group);

  });

  // provider 地区组（开关默认关）：关键词纯字符串，生成 Go regexp
  // 简单 filter（(?i) 前缀、| 连接），不用 JS lookahead，与
  // regionPatterns 分开维护、只求覆盖常见命名。
  var PROVIDER_REGION_KEYWORDS = {
    "香港": ["香港", "Hong Kong", "HongKong", "HKG", "HK"],
    "台湾": ["台湾", "台灣", "Taiwan", "Taipei", "TPE", "TW"],
    "日本": ["日本", "Japan", "Tokyo", "Osaka", "NRT", "HND", "JP"],
    "新加坡": ["新加坡", "Singapore", "SIN", "SG"],
    "韩国": ["韩国", "韓國", "Korea", "Seoul", "ICN", "KR"],
    "美国": ["美国", "United States", "USA", "LAX", "SFO", "JFK", "US"],
    "加拿大": ["加拿大", "Canada", "Toronto", "Vancouver"],
    "英国": ["英国", "United Kingdom", "England", "London", "UK"],
    "德国": ["德国", "Germany", "Frankfurt", "Berlin", "FRA", "DE"],
    "法国": ["法国", "France", "Paris", "CDG", "FR"],
    "荷兰": ["荷兰", "Netherlands", "Amsterdam", "AMS", "NL"],
    "澳大利亚": ["澳大利亚", "澳洲", "Australia", "Sydney", "SYD", "AU"],
    "印度": ["印度", "India", "Mumbai", "IN"],
    "俄罗斯": ["俄罗斯", "Russia", "Moscow", "RU"],
    "巴西": ["巴西", "Brazil", "BR"],
    "土耳其": ["土耳其", "Turkey", "Istanbul", "TR"],
    "阿联酋": ["阿联酋", "迪拜", "Dubai", "AE"],
    "南非": ["南非", "South Africa", "ZA"],
    "西班牙": ["西班牙", "Spain", "Madrid", "ES"],
    "意大利": ["意大利", "Italy", "Milan", "IT"],
    "波兰": ["波兰", "Poland", "Warsaw", "PL"],
    "瑞士": ["瑞士", "Switzerland", "Zurich", "CH"],
    "瑞典": ["瑞典", "Sweden", "Stockholm", "SE"],
    "芬兰": ["芬兰", "Finland", "Helsinki", "FI"]
  };
  // 纯 1~3 位英文缩写（US/IN/IT/DE/CH/TR/AU/ES/NL/SE/HK 等）加非字母
  // 边界，防 Russia 含 us、Finland 含 in/nl、China 含 in/ch、United 含
  // it、Sweden 含 de、Seoul 含 se 这类子串误匹配；US-01/HK01 仍命中。
  // 语法为 Go regexp 兼容（无 lookahead，边界字符会被消费，filter
  // 只做包含匹配无影响）。
  function providerKeywordPattern(k) {
    var esc = k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (/^[A-Za-z]{1,3}$/.test(k)) {
      return "(^|[^A-Za-z])" + esc + "([^A-Za-z]|$)";
    }
    return esc;
  }
  function providerFilterForRegions(regions) {
    var pats = [];
    regions.forEach(function (region) {
      (PROVIDER_REGION_KEYWORDS[region] || [region]).forEach(function (k) {
        pats.push(providerKeywordPattern(k));
      });
    });
    return "(?i)(" + pats.join("|") + ")";
  }
  function providerRegionFilter(region) {
    return providerFilterForRegions([region]);
  }
  if (ENABLE_PROVIDER_REGION_GROUPS && hasProviders) {
    regionOrder.forEach(function (region) {
      if (region === "其他地区") return;
      var existing = null;
      regionGroups.forEach(function (g) { if (g.name === region) existing = g; });
      if (existing) {
        // 本地节点 + provider 节点同组：use/filter 与 proxies 并存，
        // 是否合并取决于内核版本，开关开启即接受此行为。
        existing["use"] = proxyProviders.slice();
        existing["filter"] = providerRegionFilter(region);
        applyAutoSelection(existing, true); // 带 use 回退 url-test
      } else {
        var pg = applyAutoSelection({
          "name": region, "proxies": [],
          "use": proxyProviders.slice(),
          "filter": providerRegionFilter(region)
        }, true);
        var pIcon = getGroupIcon(region);
        if (pIcon) pg["icon"] = pIcon;
        regionGroups.push(pg);
      }
    });
    // 保持 REGION_ORDER 显示顺序
    regionGroups.sort(function (a, b) {
      return regionOrder.indexOf(a.name) - regionOrder.indexOf(b.name);
    });
  }

  var availableRegions =
    regionGroups.map(function(group) {

      return group.name;

    });

  // ================================================================
  // 25. Domestic Direct
  // ================================================================

  var domesticDirectGroup = {

    "name": "国内直连",

    "type": "select",

    "proxies": [

      "DIRECT"

    ]

  };

  var domesticIcon =
    getGroupIcon("国内直连");

  if (domesticIcon) {

    domesticDirectGroup["icon"] =
      domesticIcon;

  }

  // ================================================================
  // 26. One-click Proxy
  // ================================================================

  var mainSelector = {

    "name": "一键代理",

    "type": "select",

    "proxies": []

  };

  var mainIcon =
    getGroupIcon("一键代理");

  if (mainIcon) {

    mainSelector["icon"] =
      mainIcon;

  }

  // ================================================================
  // 27. Service groups
  // ================================================================

  var autoGroupName = null;
  preservedGroups.forEach(function(g) {
    if (!autoGroupName && isAutoSelectGroup(g.name)) autoGroupName = g.name;
  });
  if (!autoGroupName) {
    autoGroupName = "自动选择";
    var createdAuto = { "name": autoGroupName, "proxies": proxyNames.slice() };
    if (hasProviders) createdAuto["use"] = proxyProviders.slice();
    applyAutoSelection(createdAuto, Array.isArray(createdAuto["use"]) && createdAuto["use"].length > 0);
    var createdAutoIcon = getGroupIcon(autoGroupName);
    if (createdAutoIcon) createdAuto["icon"] = createdAutoIcon;
    preservedGroups.unshift(createdAuto);
  }

  // 近区池：港台日新韩节点 + 无地区名的优选/运营商命名节点（入口在近区）。
  // 地区明确时以地区为准：运营商名只在「其他地区」里判，故「联通-美国」
  // 不进近区、「电信-香港」按香港进近区，多地区订阅不误判。

  var nearNodes = [];

  ["香港", "台湾", "日本", "新加坡", "韩国"].forEach(function (region) {
    (regionNodes[region] || []).forEach(function (node) {
      if (nearNodes.indexOf(node) < 0) nearNodes.push(node);
    });
  });

  (regionNodes["其他地区"] || []).forEach(function (node) {
    if ((/优选\s*IP/i.test(node) || /(电信|移动|联通|广电)/.test(node)) && nearNodes.indexOf(node) < 0) nearNodes.push(node);
  });

  var nearGroupName = nearNodes.length > 0 ? "近区自动" : autoGroupName;

  var nearGroup = null;

  if (nearNodes.length > 0) {
    nearGroup = applyAutoSelection({ "name": "近区自动", "proxies": nearNodes });
    var nearIcon = getGroupIcon("近区自动");
    if (nearIcon) nearGroup["icon"] = nearIcon;
  } else if (ENABLE_PROVIDER_REGION_GROUPS && hasProviders) {
    // 纯 provider 订阅：近区池靠 use+filter 港台日新韩关键词。
    nearGroupName = "近区自动";
    nearGroup = applyAutoSelection({
      "name": "近区自动", "proxies": [],
      "use": proxyProviders.slice(),
      "filter": providerFilterForRegions(["香港","台湾","日本","新加坡","韩国"])
    }, true);
    var nearIcon2 = getGroupIcon("近区自动");
    if (nearIcon2) nearGroup["icon"] = nearIcon2;
  }

  // 所有业务组前三选项统一：近区自动、自动选择、手动选择（去重）。
  function selectorFrontOptions() {
    return [nearGroupName, autoGroupName].filter(
      function (name, idx, arr) { return arr.indexOf(name) === idx; }
    );
  }

  function selectorOptions() {
    var otherRegion = availableRegions.indexOf("其他地区") >= 0 ? ["其他地区"] : [];
    var namedRegions = availableRegions.filter(function (name) { return name !== "其他地区"; });
    return selectorFrontOptions()
      .concat(otherRegion)
      .concat(["手动选择"])
      .concat(namedRegions)
      .concat(["国内直连"])
      .filter(function (name, idx, arr) { return arr.indexOf(name) === idx; });
  }

  var mediaGroup = {

    "name": "媒体",

    "type": "select",

    "proxies":
      selectorOptions()

  };

  var mediaIcon = getGroupIcon("媒体");

  if (mediaIcon) mediaGroup["icon"] = mediaIcon;

  // 一键代理（MATCH 兜底）同样默认近区池。
  mainSelector.proxies =
    selectorOptions();

  function createBusinessGroup(name) {

    var group = {

      "name": name,

      "type": "select",

      "proxies":
        selectorOptions()

    };

    var icon =
      getGroupIcon(name);

    if (icon) {

      group["icon"] = icon;

    }

    return group;

  }

  // 共用手动组：单节点固定出口（防自动切 IP 触发风控），近区节点排前。

  var manualGroup = {

    "name": "手动选择",

    "type": "select",

    "proxies":
      nearNodes.slice()
        .concat(proxyNames)
        .filter(function (name, idx, arr) { return arr.indexOf(name) === idx; })

  };

  if (hasProviders) manualGroup["use"] = proxyProviders.slice();

  var manualIcon = getGroupIcon("手动选择");

  if (manualIcon) manualGroup["icon"] = manualIcon;

  // Muse：与其它业务组统一排序，默认近区自动。
  function claudeGroupProxies() {
    return selectorOptions()
      .filter(function (name, idx, arr) { return arr.indexOf(name) === idx; });
  }

  var businessGroups = [

    { "name": "Muse", "type": "select", "icon": getGroupIcon("Muse"), "proxies": claudeGroupProxies() },

    createBusinessGroup("AI"),

    createBusinessGroup("YouTube"),

    mediaGroup,

    createBusinessGroup("Google"),

    createBusinessGroup("GitHub"),

    createBusinessGroup("Telegram"),

    createBusinessGroup("Netflix"),

    createBusinessGroup("Spotify"),

    createBusinessGroup("TikTok"),

    createBusinessGroup("Steam"),

    createBusinessGroup("Apple"),

    createBusinessGroup("Microsoft")

  ];

  businessGroups.forEach(function (g) { if (!g["icon"]) delete g["icon"]; });

  // ================================================================
  // 28. Network Test
  //
  // 网络检测跟一键代理（MATCH 兜底组），测的才是实际出口。
  // ================================================================

  var networkTestGroup = {

    "name": "网络检测",

    "type": "select",

    "proxies": []

  };

  networkTestGroup["proxies"] = [

    "一键代理"

  ];

  var networkTestIcon =
    getGroupIcon("网络检测");

  if (networkTestIcon) {

    networkTestGroup["icon"] =
      networkTestIcon;

  }

  // ================================================================
  // 29. 组显示顺序（借鉴 AkiraNyx/clash-party-override 总入口置顶、
  // wchiway/mihomo-proxy 服务组与地区组分开）：入口>业务>地区>工具，
  // 机场保留组最后。只改顺序，不改默认/选项/规则。
  // ================================================================

  var autoGroup = null;

  var preservedRest = [];

  preservedGroups.forEach(function (group) {

    if (!autoGroup && group.name === autoGroupName) {

      autoGroup = group;

    } else {

      preservedRest.push(group);

    }

  });

  config["proxy-groups"] =

    [mainSelector, manualGroup]

      .concat(nearGroup ? [nearGroup] : [])

      .concat(autoGroup ? [autoGroup] : [])

      .concat(businessGroups)

      .concat(regionGroups)

      .concat([

        networkTestGroup,

        domesticDirectGroup

      ])

      .concat(preservedRest);

  // ================================================================
  // 30. Routing rules（YouTube 必须在 Google 前；显式域名打底防
  // GEOSITE 数据未下到时静默落 MATCH，规则集作长尾）
  // ================================================================

  config["rules"] = [

    // --------------------------------------------------------------
    // Private / LAN
    // --------------------------------------------------------------

    "DOMAIN-SUFFIX,lan,DIRECT",

    "DOMAIN-SUFFIX,local,DIRECT",

    "DOMAIN-SUFFIX,localhost,DIRECT",

    "IP-CIDR,127.0.0.0/8,DIRECT,no-resolve",

    "IP-CIDR,10.0.0.0/8,DIRECT,no-resolve",

    "IP-CIDR,172.16.0.0/12,DIRECT,no-resolve",

    "IP-CIDR,192.168.0.0/16,DIRECT,no-resolve",

    // 用户自定义（顶部配置区）：直连 / 媒体 / 广告拦截。
    // 广告 GEOSITE 拦不了 YouTube 贴片（与正片同 googlevideo 域名）。
    "__USER_RULES__",

    // --------------------------------------------------------------
    // Network Test
    // --------------------------------------------------------------

    "RULE-SET,NetworkTest,网络检测",

    // --------------------------------------------------------------
    // AI
    // --------------------------------------------------------------

    "DOMAIN-SUFFIX,muse.ai,Muse",

    "DOMAIN-SUFFIX,meta.ai,Muse",

    // Muse 后端域名，跟 Muse 组。
    "DOMAIN-SUFFIX,metaaivm.com,Muse",

    "DOMAIN,gemini.google.com,AI",

    "DOMAIN-SUFFIX,openai.com,AI",

    "DOMAIN-SUFFIX,chatgpt.com,AI",

    "DOMAIN-SUFFIX,anthropic.com,AI",

    "DOMAIN-SUFFIX,claude.ai,AI",

    "RULE-SET,AI,AI",

    // 固定出口域名（顶部配置区），精确 DOMAIN 须在 google.com 后缀前，
    // 放在 YouTube 段之前更保险（accounts/myaccount 不命中 AI/YouTube 规则）。
    "__USER_FIXED_EXIT__",

    // --------------------------------------------------------------
    // YouTube
    //
    // MUST be before Google.
    // --------------------------------------------------------------

    "DOMAIN-SUFFIX,youtube.com,YouTube",

    "DOMAIN-SUFFIX,googlevideo.com,YouTube",

    "DOMAIN-SUFFIX,ytimg.com,YouTube",

    "DOMAIN-SUFFIX,youtu.be,YouTube",

    "DOMAIN-SUFFIX,youtube-nocookie.com,YouTube",

    // ggpht 是 YouTube 头像/图片域名，走 YouTube 组保留（部分 Google 图片同域，可接受）。
    "DOMAIN-SUFFIX,ggpht.com,YouTube",

    "RULE-SET,YouTube,YouTube",

    // --------------------------------------------------------------
    // Google
    // --------------------------------------------------------------

    "DOMAIN-SUFFIX,google.com,Google",

    "DOMAIN-SUFFIX,googleapis.com,Google",

    "DOMAIN-SUFFIX,gstatic.com,Google",

    "DOMAIN-SUFFIX,googleusercontent.com,Google",

    "RULE-SET,Google,Google",

    // --------------------------------------------------------------
    // GitHub
    // --------------------------------------------------------------

    "DOMAIN-SUFFIX,github.com,GitHub",

    "DOMAIN-SUFFIX,githubusercontent.com,GitHub",

    "DOMAIN-SUFFIX,githubassets.com,GitHub",

    "RULE-SET,GitHub,GitHub",

    // --------------------------------------------------------------
    // Netflix
    // --------------------------------------------------------------

    "DOMAIN-SUFFIX,netflix.com,Netflix",

    "DOMAIN-SUFFIX,nflxvideo.net,Netflix",

    "DOMAIN-SUFFIX,nflximg.net,Netflix",

    "DOMAIN-SUFFIX,nflxext.com,Netflix",

    "RULE-SET,Netflix,Netflix",

    // --------------------------------------------------------------
    // Spotify
    // --------------------------------------------------------------

    "DOMAIN-SUFFIX,spotify.com,Spotify",

    "DOMAIN-SUFFIX,scdn.co,Spotify",

    "DOMAIN-SUFFIX,spotifycdn.com,Spotify",

    "RULE-SET,Spotify,Spotify",

    // --------------------------------------------------------------
    // Steam
    // --------------------------------------------------------------

    "DOMAIN-SUFFIX,steampowered.com,Steam",

    "DOMAIN-SUFFIX,steamcommunity.com,Steam",

    "DOMAIN-SUFFIX,steamstatic.com,Steam",

    "RULE-SET,Steam,Steam",

    // --------------------------------------------------------------
    // Telegram
    // --------------------------------------------------------------

    "DOMAIN-SUFFIX,telegram.org,Telegram",

    "DOMAIN-SUFFIX,t.me,Telegram",

    "DOMAIN-SUFFIX,telegram.me,Telegram",

    "RULE-SET,Telegram,Telegram",

    // --------------------------------------------------------------
    // TikTok
    // --------------------------------------------------------------

    "DOMAIN-SUFFIX,tiktok.com,TikTok",

    "DOMAIN-SUFFIX,tiktokcdn.com,TikTok",

    "DOMAIN-SUFFIX,tiktokv.com,TikTok",

    "RULE-SET,TikTok,TikTok",

    // --------------------------------------------------------------
    // Apple
    // --------------------------------------------------------------

    "DOMAIN-SUFFIX,apple.com,Apple",

    "DOMAIN-SUFFIX,icloud.com,Apple",

    "DOMAIN-SUFFIX,mzstatic.com,Apple",

    "RULE-SET,Apple,Apple",

    // --------------------------------------------------------------
    // Microsoft
    // --------------------------------------------------------------

    "DOMAIN-SUFFIX,microsoft.com,Microsoft",

    "DOMAIN-SUFFIX,microsoftonline.com,Microsoft",

    "DOMAIN-SUFFIX,office.com,Microsoft",

    "DOMAIN-SUFFIX,live.com,Microsoft",

    "RULE-SET,Microsoft,Microsoft",

    // --------------------------------------------------------------
    // Private
    // --------------------------------------------------------------

    "GEOSITE,private,国内直连",

    "GEOIP,private,国内直连,no-resolve",

    // --------------------------------------------------------------
    // China
    // --------------------------------------------------------------

    "GEOSITE,cn,国内直连",

    "GEOIP,cn,国内直连,no-resolve",

    // --------------------------------------------------------------
    // Final
    // --------------------------------------------------------------

    "MATCH,一键代理"

  ];

  // 展开用户自定义规则（保持原顺序位置）
  var userRules = USER_DIRECT_DOMAINS.map(function (d) { return "DOMAIN-SUFFIX," + d + ",DIRECT"; })
    .concat(USER_MEDIA_DOMAINS.map(function (d) { return "DOMAIN-SUFFIX," + d + ",媒体"; }))
    .concat(USER_ENABLE_ADS_REJECT
      ? USER_ADS_SUFFIXES.map(function (d) { return "DOMAIN-SUFFIX," + d + ",REJECT"; })
          .concat(USER_ADS_DOMAINS.map(function (d) { return "DOMAIN," + d + ",REJECT"; }))
          .concat(["GEOSITE,category-ads-all,REJECT"])
      : []);
  var userFixedExit = USER_FIXED_EXIT_DOMAINS.map(function (d) { return "DOMAIN," + d + ",手动选择"; });
  config["rules"] = config["rules"].reduce(function (acc, rule) {
    if (rule === "__USER_RULES__") return acc.concat(userRules);
    if (rule === "__USER_FIXED_EXIT__") return acc.concat(userFixedExit);
    acc.push(rule);
    return acc;
  }, []);

  // 机场规则合并（开关默认关）：追加在脚本规则之后、MATCH 之前
  // （MATCH 之后不可达），脚本规则优先命中。机场自带 MATCH 先过滤，
  // 防与脚本 MATCH,一键代理 重复、使其后规则不可达。
  if (MERGE_AIRPORT_RULES && airportRules.length > 0) {
    var airportRulesNoMatch = airportRules.filter(function (r) {
      return !(typeof r === "string" && /^MATCH,/i.test(r));
    });
    var matchIdx = config["rules"].lastIndexOf("MATCH,一键代理");
    if (matchIdx >= 0) {
      config["rules"] = config["rules"].slice(0, matchIdx)
        .concat(airportRulesNoMatch, config["rules"].slice(matchIdx));
    } else {
      config["rules"] = config["rules"].concat(airportRulesNoMatch);
    }
  }

  // ================================================================
  // 30.5 清悬空引用：组选项/规则指向已不存在的组时剔除，迭代至稳定，
  // 防 mihomo 整份配置加载失败（MATCH 除外由规则过滤逻辑保留目标校验）。
  // ================================================================

  var droppedGroupCount = 0;
  var droppedRuleCount = 0;
  var changed = true;
  while (changed) {
    changed = false;
    var validNames = {};
    config["proxies"].forEach(function (pr) {
      if (pr && pr.name) validNames[pr.name] = true;
    });
    config["proxy-groups"].forEach(function (gr) {
      if (gr && gr.name) validNames[gr.name] = true;
    });
    Object.keys(builtinTargets).forEach(function (k) { validNames[k] = true; });

    // 有 proxy-providers 时 provider 节点名不在 validNames（脚本枚举不到）：
    // 只清理脚本自建组（选项一定来自有效集合），机场保留组不动，
    // 防误删其 provider 节点引用；纯 proxies 场景全部照常清理。
    config["proxy-groups"].forEach(function (gr) {
      if (!gr || !Array.isArray(gr.proxies)) return;
      if (hasProviders && !managedGroups[gr.name] &&
          gr !== createdAuto) return;
      var before = gr.proxies.length;
      gr.proxies = gr.proxies.filter(function (nm) { return validNames[nm]; });
      if (gr.proxies.length !== before) changed = true;
    });

    var keptGroups = config["proxy-groups"].filter(function (gr) {
      // 有 use / filter / exclude-filter 的组即使 proxies 为空也保留，
      // 节点靠 provider 运行时载入与过滤。
      return gr && (!Array.isArray(gr.proxies) || gr.proxies.length > 0 ||
        (Array.isArray(gr["use"]) && gr["use"].length > 0) ||
        gr["filter"] || gr["exclude-filter"]);
    });
    if (keptGroups.length !== config["proxy-groups"].length) {
      droppedGroupCount += config["proxy-groups"].length - keptGroups.length;
      config["proxy-groups"] = keptGroups;
      changed = true;
    }
  }

  if (Array.isArray(config["rules"])) {
    var validGroupNames = {};
    config["proxy-groups"].forEach(function (gr) {
      if (gr && gr.name) validGroupNames[gr.name] = true;
    });
    Object.keys(builtinTargets).forEach(function (k) { validGroupNames[k] = true; });
    var rulesBefore = config["rules"].length;
    config["rules"] = config["rules"].filter(function (rule) {
      if (typeof rule !== "string") return true;
      // 逻辑规则目标不在 parts[2]，跳过过滤防误删（不解析完整语法）。
      if (/^(AND|OR|NOT),/i.test(rule)) return true;
      var parts = rule.split(",");
      // Target is parts[1] for MATCH, parts[2] for all other rule
      // types (IP-CIDR / GEOIP rules carry a trailing ",no-resolve",
      // so the last element is NOT the target).
      // 注意：AND/OR/NOT 逻辑规则目标不在 parts[2]，本脚本无此类规则；
      // 扩展逻辑规则时需在此单独解析。
      var target = parts[0] === "MATCH" ? parts[1] : parts[2];
      if (!target) return true;
      return !!validGroupNames[target];
    });
    droppedRuleCount = rulesBefore - config["rules"].length;
  }

  // ================================================================
  // 31. 校验 + 摘要日志（只警告不改配置，排障友好）
  // ================================================================

  (function validateConfig() {
    if (typeof console === "undefined" || !console.log) return;
    var warnings = [];
    var proxySeen = {}, groupSeen = {};
    (config["proxies"] || []).forEach(function (pr) {
      if (!pr || !pr.name) return;
      if (proxySeen[pr.name]) warnings.push("重名 proxy: " + pr.name);
      proxySeen[pr.name] = true;
    });
    (config["proxy-groups"] || []).forEach(function (gr) {
      if (!gr || !gr.name) return;
      if (groupSeen[gr.name]) warnings.push("重名 group: " + gr.name);
      if (proxySeen[gr.name]) warnings.push("proxy 与 group 同名: " + gr.name);
      groupSeen[gr.name] = true;
      var empty = (!Array.isArray(gr.proxies) || gr.proxies.length === 0) &&
        !(Array.isArray(gr["use"]) && gr["use"].length > 0) &&
        !gr["filter"] && !gr["exclude-filter"];
      if (empty) warnings.push("空组: " + gr.name);
      (Array.isArray(gr["use"]) ? gr["use"] : []).forEach(function (u) {
        if (!config["proxy-providers"] || !config["proxy-providers"][u]) {
          warnings.push("组 " + gr.name + " 的 use 指向不存在的 provider: " + u);
        }
      });
    });
    (config["rules"] || []).forEach(function (rule) {
      if (typeof rule !== "string") return;
      if (/^(AND|OR|NOT),/i.test(rule)) {
        // 逻辑规则不参与过滤删除；严格模式下按末段解析目标并警告。
        // 低风险已知限制：目标后带参数的逻辑规则（少见）末段非目标、
        // 可能误报警告，只警告不删规则，可接受。
        if (STRICT_RULE_TARGET_CHECK) {
          var lp = rule.split(",");
          var lt = lp[lp.length - 1];
          if (lt && !groupSeen[lt] && !builtinTargets[lt]) {
            warnings.push("逻辑规则目标不存在: " + rule);
          }
        }
        return;
      }
      var parts = rule.split(",");
      var target = parts[0] === "MATCH" ? parts[1] : parts[2];
      if (target && !groupSeen[target] && !builtinTargets[target]) {
        warnings.push("规则目标不存在: " + rule);
      }
    });
    if (STRICT_RULE_TARGET_CHECK && !hasProviders) {
      (config["proxy-groups"] || []).forEach(function (gr) {
        (Array.isArray(gr.proxies) ? gr.proxies : []).forEach(function (ref) {
          if (!proxySeen[ref] && !groupSeen[ref] && !builtinTargets[ref]) {
            warnings.push("组 " + gr.name + " 悬空引用: " + ref);
          }
        });
      });
    }
    warnings.forEach(function (w) { console.log("[Clash_mi] 校验警告: " + w); });
    console.log("[Clash_mi] v" + SCRIPT_VERSION + " " + JSON.stringify({
      version: SCRIPT_VERSION,
      platform: PLATFORM,
      smart: USE_SMART,
      mergeAirportRules: MERGE_AIRPORT_RULES,
      proxies: (config["proxies"] || []).length,
      groups: (config["proxy-groups"] || []).length,
      rules: (config["rules"] || []).length,
      providers: proxyProviders.length,
      droppedGroups: droppedGroupCount,
      droppedRules: droppedRuleCount,
      warnings: warnings.length
    }));
  })();

  return config;

}
