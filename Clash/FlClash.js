function main(config) {

  // ================================================================
  // Clash Mi / Mihomo Perfect-Rules v1.7-patched-20261211 + smart-preview-20261215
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
  // Network Test:
  //   Follow airport's default manual selector
  //
  // ================================================================



  // ================================================================
  // Smart kernel toggle (preview, 2026-12-15)
  //
  // true  = auto groups become type: smart (vernesong mihomo only;
  //         normal kernels will refuse to start)
  // false = original url-test behaviour, safe on any kernel
  // Flip this one line to roll back; nothing else needs changing.
  // ================================================================

  var USE_SMART = true;

  function applyAutoSelection(group) {
    group.url = "https://www.gstatic.com/generate_204";
    group.timeout = 5000;
    group.tolerance = 120;
    group["max-failed-times"] = 3;
    group["expected-status"] = 204;
    if (USE_SMART) {
      group.type = "smart";
      group["uselightgbm"] = true;
      // collectdata writes a training CSV (up to ~100MB upstream);
      // leave it off on a phone.
      group["collectdata"] = false;
      delete group.interval;
      delete group.lazy;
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

  config["find-process-mode"] = "strict";

  config["keep-alive-interval"] = 60;

  config["keep-alive-idle"] = 120;

  config["disable-keep-alive"] = false;

  // GeoData: business RULE-SETs are single GEOSITE lines (youtube.yaml =
  // "GEOSITE,youtube" etc.), so without geosite.dat they silently never
  // match and everything falls through to MATCH. Point geox-url at the
  // jsdelivr mirror (same CDN as rule providers) and auto-update daily.
  // Added 2026-12-24 after YouTube traffic was seen on the MATCH group.
  config["geo-auto-update"] = true;

  config["geo-update-interval"] = 24;

  config["geox-url"] = {
    "geoip": "https://cdn.jsdelivr.net/gh/MetaCubeX/meta-rules-dat@release/geoip.dat",
    "geosite": "https://cdn.jsdelivr.net/gh/MetaCubeX/meta-rules-dat@release/geosite.dat",
    "mmdb": "https://cdn.jsdelivr.net/gh/MetaCubeX/meta-rules-dat@release/country.mmdb"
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

    "listen": "0.0.0.0:53",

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

      "223.5.5.5",
      "119.29.29.29"

    ],

    "nameserver": [

      "https://dns.alidns.com/dns-query",
      "https://doh.pub/dns-query"

    ],

    "nameserver-policy": {

      "geosite:cn": [

        "https://dns.alidns.com/dns-query",
        "https://doh.pub/dns-query"

      ],

      "geosite:private": [

        "https://dns.alidns.com/dns-query",
        "https://doh.pub/dns-query"

      ],

      "geolocation-!cn": [

        "https://dns.alidns.com/dns-query",
        "https://doh.pub/dns-query"

      ]

    },

    "proxy-server-nameserver": [

      "https://dns.alidns.com/dns-query",
      "https://doh.pub/dns-query"

    ],

    "direct-nameserver": [

      "https://dns.alidns.com/dns-query",
      "https://doh.pub/dns-query"

    ],

    // fallback also domestic DoH (2026-12-28): policy already moved
    // to Ali/Tencent, but fallback-filter domains (google/youtube/
    // github...) still triggered a second query to Cloudflare/Google
    // DoH over a direct domestic connection, which is slow/blocked.
    // fake-ip mode: answers only feed routing decisions, the real
    // connection resolves at the proxy node, so domestic DoH is safe.
    "fallback": [

      "https://dns.alidns.com/dns-query",
      "https://doh.pub/dns-query"

    ],

    "fallback-filter": {

      "geoip": true,

      "geoip-code": "CN",

      "geosite": [

        "gfw"

      ],

      "domain": [

        "+.google.com",
        "+.googleapis.com",
        "+.googlevideo.com",
        "+.youtube.com",
        "+.github.com",
        "+.openai.com",
        "+.chatgpt.com",
        "+.anthropic.com",
        "+.claude.ai"

      ]

    }

  };


  // ================================================================
  // 4. TUN
  // ================================================================

  config["tun"] = {

    "enable": true,

    "device": "Clash Mi",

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


  // 信息节点（剩余流量/到期/官网等）不是真节点：不进自动池与地区组，
  // 否则 smart/url-test 会去测一个连不上的假节点（通用订阅兼容，2026-12-26）
  function isInfoNode(name) {
    return /剩余|到期|过期|已用|总流量|官网|订阅地址|更新订阅|公告|客服|加群|网址|expire|traffic|remaining|official\s*site/i.test(String(name));
  }

  var proxyNames = [];

  originalProxies.forEach(function(proxy) {

    if (proxy && proxy.name && !isInfoNode(proxy.name) && proxyNames.indexOf(proxy.name) < 0) {

      proxyNames.push(proxy.name);
    }

  });


  // ================================================================
  // 8. Original airport proxy groups
  // ================================================================

  var originalGroups = Array.isArray(config["proxy-groups"])
    ? config["proxy-groups"]
    : [];


  // ================================================================
  // 9. Perfect-Rules icon CDN
  // ================================================================

  var iconBaseURL =
    "https://cdn.jsdelivr.net/gh/n0de-sudo/Perfect-Rules@main/Clash/icons/";


  var groupIcons = {

    "一键代理": "Proxy.png",

    "国内直连": "China.png",

    "AI": "AI.png",

    "YouTube": "YouTube.png",

    "Google": "Google.png",

    "Google账号": "Google.png",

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

    "媒体": "Other.png"

  };


  function getGroupIcon(name) {

    if (!groupIcons[name]) {

      return undefined;

    }

    return iconBaseURL + groupIcons[name];

  }


  // ================================================================
  // 10. Managed groups
  // ================================================================

  var managedGroups = {

    "一键代理": true,

    "国内直连": true,

    "AI": true,

    "YouTube": true,

    "Google": true,

    "Google账号": true,

    "GitHub": true,

    "网络检测": true,

    "Netflix": true,

    "Spotify": true,

    "Steam": true,

    "Telegram": true,

    "TikTok": true,

    "Apple": true,

    "Microsoft": true,

    "香港": true,

    "台湾": true,

    "日本": true,

    "新加坡": true,

    "韩国": true,

    "美国": true,

    "加拿大": true,

    "英国": true,

    "其他地区": true,

    "近区自动": true,

    "媒体": true

  };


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

      /ai/i,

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


    group.proxies =
      proxyNames.slice();


    applyAutoSelection(group);


    delete group["disable-udp"];

    delete group["strategy"];

  });


  // ================================================================
  // 18. Find airport default manual selector
  //
  // Purpose:
  //
  //   Network Test
  //       ↓
  //   Airport Default Selector
  //       ↓
  //   User-selected node
  //
  // Example:
  //
  //   网络检测
  //       ↓
  //      九云
  //       ↓
  //      台湾节点
  //
  // Do NOT hardcode "九云".
  // ================================================================

  function findDefaultAirportGroup() {

    var candidates = [];


    originalGroups.forEach(function(group) {

      if (!group || !group.name) {

        return;

      }


      var name =
        String(group.name);


      // Ignore groups managed by Perfect-Rules.

      if (managedGroups[name]) {

        return;

      }


      // Ignore automatic groups.

      if (isAutoSelectGroup(name)) {

        return;

      }


      // Ignore failover groups.

      if (isFailoverGroup(name)) {

        return;

      }


      // Ignore obvious business groups.

      if (isBusinessGroupName(name)) {

        return;

      }


      if (group.type !== "select") {

        return;

      }


      var composition =
        getProxyComposition(group);


      if (composition.actualNodes < 2) {

        return;

      }


      candidates.push({

        group: group,

        score: 0,

        index: candidates.length

      });

    });


    // --------------------------------------------------------------
    // Prefer an all-node manual selector.
    //
    // This matches common airport structures such as:
    //
    //   九云
    //   节点
    //   全部节点
    //
    // where the group directly contains many actual proxy nodes.
    // --------------------------------------------------------------

    for (var i = 0; i < candidates.length; i++) {

      if (isAllNodesGroup(candidates[i].group)) {

        return candidates[i].group.name;

      }

    }


    // --------------------------------------------------------------
    // Fallback:
    //
    // Use the first suitable manual select group.
    // --------------------------------------------------------------

    if (candidates.length > 0) {

      return candidates[0].group.name;

    }


    return null;

  }


  var defaultAirportGroup =
    findDefaultAirportGroup();


  // ================================================================
  // 19. Remote Rule Provider base URL
  // ================================================================

  var ruleBaseURL =
    "https://cdn.jsdelivr.net/gh/n0de-sudo/Perfect-Rules@main/Clash/rules/";


  // ================================================================
  // 20. Rule Provider factory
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
  // 21. Remote Rule Providers
  //
  // GitHub repository:
  //
  // n0de-sudo/Perfect-Rules
  //
  // ================================================================

  config["rule-providers"] = {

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


  // ================================================================
  // 22. Region detection
  // ================================================================

  var regionPatterns = {

    "香港": [

      /🇭🇰/,

      /香港/i,

      /\bHK\b/i,

      /HKG/i,

      /Hong\s*Kong/i,

      /HongKong/i

    ],


    "台湾": [

      /🇹🇼/,

      /台湾/i,

      /台灣/i,

      /\bTW\b/i,

      /TPE/i,

      /KHH/i,

      /TSA/i,

      /Taiwan/i,

      /Taipei/i

    ],


    "日本": [

      /🇯🇵/,

      /日本/i,

      /\bJP\b/i,

      /NRT/i,

      /HND/i,

      /KIX/i,

      /CTS/i,

      /FUK/i,

      /Japan/i,

      /Tokyo/i,

      /Osaka/i

    ],


    "新加坡": [

      /🇸🇬/,

      /新加坡/i,

      /\bSG\b/i,

      /SIN/i,

      /XSP/i,

      /Singapore/i

    ],


    "韩国": [

      /🇰🇷/,

      /韩国/i,

      /韓國/i,

      /\bKR\b/i,

      /ICN/i,

      /GMP/i,

      /PUS/i,

      /Korea/i,

      /Seoul/i

    ],


    "美国": [

      /🇺🇸/,

      /美国/i,

      /\bUS\b/i,

      /\bUSA\b/i,

      /LAX/i,

      /SFO/i,

      /JFK/i,

      /SJC/i,

      /United\s*States/i,

      /America/i,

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

      /UK/i,

      /United\s*Kingdom/i,

      /England/i,

      /London/i,

      /Manchester/i

    ],

    "德国": [/🇩🇪/, /德国/i, /\bDE\b/i, /FRA/i, /Germany/i, /Frankfurt/i, /Berlin/i],

    "法国": [/🇫🇷/, /法国/i, /\bFR\b/i, /CDG/i, /France/i, /Paris/i],

    "荷兰": [/🇳🇱/, /荷兰/i, /\bNL\b/i, /AMS/i, /Netherlands/i, /Amsterdam/i],

    "澳大利亚": [/🇦🇺/, /澳大利亚/i, /澳洲/i, /\bAU\b/i, /SYD/i, /Australia/i, /Sydney/i],

    "印度": [/🇮🇳/, /印度/i, /\bIN\b/i, /India/i, /Mumbai/i],

    "俄罗斯": [/🇷🇺/, /俄罗斯/i, /\bRU\b/i, /Russia/i, /Moscow/i],

    "巴西": [/🇧🇷/, /巴西/i, /\bBR\b/i, /Brazil/i],

    "土耳其": [/🇹🇷/, /土耳其/i, /\bTR\b/i, /Turkey/i, /Istanbul/i],

    "阿联酋": [/🇦🇪/, /阿联酋/i, /迪拜/i, /\bAE\b/i, /Dubai/i],

    "南非": [/🇿🇦/, /南非/i, /\bZA\b/i, /South\s*Africa/i],

    "西班牙": [/🇪🇸/, /西班牙/i, /\bES\b/i, /Spain/i, /Madrid/i],

    "意大利": [/🇮🇹/, /意大利/i, /\bIT\b/i, /Italy/i, /Milan/i],

    "波兰": [/🇵🇱/, /波兰/i, /\bPL\b/i, /Poland/i, /Warsaw/i],

    "瑞士": [/🇨🇭/, /瑞士/i, /\bCH\b/i, /Switzerland/i, /Zurich/i],

    "瑞典": [/🇸🇪/, /瑞典/i, /\bSE\b/i, /Sweden/i, /Stockholm/i],

    "芬兰": [/🇫🇮/, /芬兰/i, /\bFI\b/i, /Finland/i, /Helsinki/i]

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
  // 23. Build region node lists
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
  // 24. Region order
  // ================================================================

  var regionOrder = [

    "香港",

    "台湾",

    "日本",

    "新加坡",

    "韩国",

    "美国",

    "加拿大",

    "英国",

    "德国",

    "法国",

    "荷兰",

    "澳大利亚",

    "印度",

    "俄罗斯",

    "巴西",

    "土耳其",

    "阿联酋",

    "南非",

    "西班牙",

    "意大利",

    "波兰",

    "瑞士",

    "瑞典",

    "芬兰",

    "其他地区"

  ];


  // ================================================================
  // 25. Create region auto groups (smart / URL-Test)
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


  var availableRegions =
    regionGroups.map(function(group) {

      return group.name;

    });


  // ================================================================
  // 26. Domestic Direct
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
  // 27. One-click Proxy
  // ================================================================

  var mainSelector = {

    "name": "一键代理",

    "type": "select",

    "proxies":
      availableRegions.concat([

        "国内直连"

      ])

  };


  var mainIcon =
    getGroupIcon("一键代理");


  if (mainIcon) {

    mainSelector["icon"] =
      mainIcon;

  }


  // ================================================================
  // 28. Service groups
  // ================================================================

  var autoGroupName = null;
  preservedGroups.forEach(function(g) {
    if (!autoGroupName && isAutoSelectGroup(g.name)) autoGroupName = g.name;
  });
  if (!autoGroupName) {
    autoGroupName = "自动选择";
    preservedGroups.unshift(applyAutoSelection({ "name": autoGroupName, "proxies": proxyNames.slice() }));
  }

  mainSelector.proxies = [autoGroupName].concat(mainSelector.proxies);

  // --------------------------------------------------------------
  // Near-region pool (2026-12-25, from fan's connection logs):
  // dial timeouts clustered on the all-node auto pool picking far
  // or dead nodes; successful YouTube/media connections were SG /
  // JP / 优选IP nodes. 近区自动 = HK/TW/JP/SG/KR nodes plus 优选IP
  // entry nodes (exit region not in the name, but empirically the
  // node that carried twimg). YouTube and the media group default
  // to this smaller pool; the all-node auto group stays as the
  // second option for manual fallback.
  // --------------------------------------------------------------

  var nearNodes = [];

  ["香港", "台湾", "日本", "新加坡", "韩国"].forEach(function (region) {
    (regionNodes[region] || []).forEach(function (node) {
      if (nearNodes.indexOf(node) < 0) nearNodes.push(node);
    });
  });

  (regionNodes["其他地区"] || []).forEach(function (node) {
    // CFNext preferred-entry nodes are named by carrier (电信-05,
    // 移动-03, 联通-02) with no region in the name; they are the
    // same preferred-entry pool as 优选IP nodes, so they belong in
    // the near pool too (2026-12-26: subscription became all
    // 电信-xx after carrier filtering, near pool went empty).
    if ((/优选\s*IP/i.test(node) || /^(电信|移动|联通)[-\s·]/.test(node)) && nearNodes.indexOf(node) < 0) nearNodes.push(node);
  });

  var nearGroupName = nearNodes.length > 0 ? "近区自动" : autoGroupName;

  var nearGroup = null;

  if (nearNodes.length > 0) {
    nearGroup = applyAutoSelection({ "name": "近区自动", "proxies": nearNodes });
    var nearIcon = getGroupIcon("近区自动");
    if (nearIcon) nearGroup["icon"] = nearIcon;
  }

  var mediaGroup = {

    "name": "媒体",

    "type": "select",

    "proxies":
      [nearGroupName]
        .concat(nearGroupName !== autoGroupName ? [autoGroupName] : [])
        .concat(availableRegions)
        .concat(["国内直连"])

  };

  var mediaIcon = getGroupIcon("媒体");

  if (mediaIcon) mediaGroup["icon"] = mediaIcon;

  // 一键代理 (MATCH fallback) also defaults to the near pool:
  // 2026-12-25 log showed remaining dial timeouts all on the
  // all-node auto pool (carrier-named nodes), while YouTube on
  // the near pool (HK nodes) had none.
  mainSelector.proxies =
    [nearGroupName]
      .concat(nearGroupName !== autoGroupName ? [autoGroupName] : [])
      .concat(availableRegions)
      .concat(["国内直连"]);

  function createBusinessGroup(name, defaultFirst) {

    var first = defaultFirst || autoGroupName;

    var group = {

      "name": name,

      "type": "select",

      "proxies":
        (["AI", "Netflix", "TikTok"].indexOf(name) >= 0
          ? []
          : [first].concat(first !== autoGroupName ? [autoGroupName] : [])
        ).concat(availableRegions).concat([

          "国内直连"

        ])

    };


    var icon =
      getGroupIcon(name);


    if (icon) {

      group["icon"] = icon;

    }


    return group;

  }


  // --------------------------------------------------------------
  // Google account fixed exit (2026-12-28, fan confirmed):
  // smart auto-switching changes the exit IP mid-login, and Google
  // risk control answers with extra verification / captchas when
  // one account shows many IPs in a short window. Region groups
  // are smart groups too, so picking a region does NOT pin the IP.
  // This select group therefore lists individual near-pool nodes
  // first (default: first near node) so the exit stays put until
  // fan manually switches; region groups and 近区自动 stay at the
  // end as manual fallbacks. Login is low-frequency: stability
  // beats speed, and a dead node is one manual tap to replace.
  // --------------------------------------------------------------

  var googleAccountGroup = {

    "name": "Google账号",

    "type": "select",

    "proxies":
      (nearNodes.length > 0 ? nearNodes.slice() : [nearGroupName])
        .concat(availableRegions)
        .concat(nearNodes.length > 0 ? [nearGroupName] : [])
        .filter(function (name, idx, arr) { return arr.indexOf(name) === idx; })

  };

  var googleAccountIcon = getGroupIcon("Google账号");

  if (googleAccountIcon) googleAccountGroup["icon"] = googleAccountIcon;

  var businessGroups = [

    { "name": "Muse", "type": "select", "icon": "https://cdn.jsdelivr.net/npm/@lobehub/icons-static-png@latest/light/claude.png", "proxies": ["日本","香港","台湾","新加坡","韩国"].filter(function(r){return availableRegions.indexOf(r)>=0;}).concat(availableRegions.filter(function(r){return ["日本","香港","台湾","新加坡","韩国"].indexOf(r)<0;})) },

    createBusinessGroup("AI"),

    createBusinessGroup("YouTube", nearGroupName),

    mediaGroup,

    createBusinessGroup("Google", nearGroupName),

    googleAccountGroup,

    createBusinessGroup("GitHub", nearGroupName),

    createBusinessGroup("Netflix"),

    createBusinessGroup("Spotify", nearGroupName),

    createBusinessGroup("Steam", nearGroupName),

    createBusinessGroup("Telegram", nearGroupName),

    createBusinessGroup("TikTok"),

    createBusinessGroup("Apple", nearGroupName),

    createBusinessGroup("Microsoft", nearGroupName)

  ];


  // ================================================================
  // 29. Network Test
  //
  // IMPORTANT:
  //
  // Network Test follows the airport's default manual selector.
  //
  // Example:
  //
  //   九云
  //      ↓
  //   台湾节点
  //
  // Network Test:
  //
  //   网络检测
  //      ↓
  //     九云
  //      ↓
  //   台湾节点
  //
  // Therefore the network diagnostic websites will test the same
  // outbound proxy selected by the user in the airport's default
  // manual selector.
  //
  // ================================================================

  var networkTestGroup = {

    "name": "网络检测",

    "type": "select",

    "proxies": []

  };


  // 流量默认走自动后，网络检测跟一键代理，测的才是实际出口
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
  // 30. Final proxy-group list
  //
  // IMPORTANT:
  //
  // Airport groups are preserved.
  //
  // Example:
  //
  //   九云
  //
  // remains visible.
  //
  // Network Test follows the airport default selector.
  //
  // ================================================================

  config["proxy-groups"] =

    preservedGroups

      .concat(businessGroups)

      .concat(nearGroup ? [nearGroup] : [])

      .concat([

        networkTestGroup

      ])

      .concat(regionGroups)

      .concat([

        domesticDirectGroup,

        mainSelector

      ]);


  // ================================================================
  // 31. Routing rules
  //
  // IMPORTANT:
  //
  // Rule Providers are deliberately ordered:
  //
  // NetworkTest
  // AI
  // YouTube
  // Google
  // GitHub
  // Netflix
  // Spotify
  // Steam
  // Telegram
  // TikTok
  // Apple
  // Microsoft
  // CN / Private
  // MATCH
  //
  // YouTube MUST be before Google.
  //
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


    // --------------------------------------------------------------
    // Own domain (Cloudflare): site/API/tgproxy/WebDAV direct to CF edge;
    // media CDNs (twimg/redgifs) are not under this suffix and still
    // fall through to MATCH proxy. Added 2026-12-24.
    // --------------------------------------------------------------

    "DOMAIN-SUFFIX,conhue.ccwu.cc,DIRECT",

    // Site media CDN direct playback (2026-12-25): explicit proxy
    // rules instead of MATCH, so twimg/redgifs always take the
    // auto group and show up named in the connection log.
    "DOMAIN-SUFFIX,twimg.com,媒体",

    "DOMAIN-SUFFIX,redgifs.com,媒体",


    // --------------------------------------------------------------
    // Ads / tracking (added 2026-12-25 at fan's request)
    //
    // GEOSITE category-ads-all covers banner/tracker domains
    // (doubleclick, googlesyndication, ...). It cannot block
    // YouTube in-stream ads: those share googlevideo.com with the
    // content itself. Explicit suffixes below keep the worst
    // offenders blocked even if geosite data fails to load.
    // --------------------------------------------------------------

    "DOMAIN-SUFFIX,doubleclick.net,REJECT",

    "DOMAIN-SUFFIX,googlesyndication.com,REJECT",

    "DOMAIN-SUFFIX,googleadservices.com,REJECT",

    "DOMAIN,adservice.google.com,REJECT",

    "GEOSITE,category-ads-all,REJECT",


    // --------------------------------------------------------------
    // Network Test
    // --------------------------------------------------------------

    "RULE-SET,NetworkTest,网络检测",


    // --------------------------------------------------------------
    // AI
    // --------------------------------------------------------------

    "DOMAIN-SUFFIX,muse.ai,Muse",

    "DOMAIN-SUFFIX,meta.ai,Muse",

    // Muse backend VM domain: seen in log falling into RuleSet(AI)
    // with a dial timeout; keep it on the fixed near-region Muse group.
    "DOMAIN-SUFFIX,metaaivm.com,Muse",

    "DOMAIN,gemini.google.com,AI",

    "DOMAIN-SUFFIX,openai.com,AI",

    "DOMAIN-SUFFIX,chatgpt.com,AI",

    "DOMAIN-SUFFIX,anthropic.com,AI",

    "DOMAIN-SUFFIX,claude.ai,AI",

    "RULE-SET,AI,AI",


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

    "DOMAIN-SUFFIX,ggpht.com,YouTube",

    "RULE-SET,YouTube,YouTube",


    // --------------------------------------------------------------
    // Google account (fixed exit, see googleAccountGroup above).
    // Exact DOMAIN rules must precede DOMAIN-SUFFIX,google.com.
    // --------------------------------------------------------------

    "DOMAIN,accounts.google.com,Google账号",

    "DOMAIN,myaccount.google.com,Google账号",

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


  // ================================================================
  // 31.5 Prune dangling references (patched by lili, 2026-12-11)
  //
  // Fix: preserved groups (e.g. 故障转移) could reference region
  // groups that isAllNodesGroup() dropped when a region had few
  // nodes (e.g. 日本节点 / 荷兰节点 with only 2 nodes), which made
  // Mihomo reject the whole config on load. Filter every group's
  // proxies to names that still exist, drop groups that become
  // empty, and repeat until stable (dropping a group can orphan
  // another group that referenced it). Rules pointing at a dropped
  // group are dropped too, except the final MATCH.
  // ================================================================

  var builtinTargets2 = {
    "DIRECT": true,
    "REJECT": true,
    "REJECT-DROP": true,
    "PASS": true,
    "COMPATIBLE": true,
    "GLOBAL": true
  };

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
    Object.keys(builtinTargets2).forEach(function (k) { validNames[k] = true; });

    config["proxy-groups"].forEach(function (gr) {
      if (gr && Array.isArray(gr.proxies)) {
        var before = gr.proxies.length;
        gr.proxies = gr.proxies.filter(function (nm) { return validNames[nm]; });
        if (gr.proxies.length !== before) changed = true;
      }
    });

    var keptGroups = config["proxy-groups"].filter(function (gr) {
      return gr && (!Array.isArray(gr.proxies) || gr.proxies.length > 0);
    });
    if (keptGroups.length !== config["proxy-groups"].length) {
      config["proxy-groups"] = keptGroups;
      changed = true;
    }
  }

  if (Array.isArray(config["rules"])) {
    var validGroupNames = {};
    config["proxy-groups"].forEach(function (gr) {
      if (gr && gr.name) validGroupNames[gr.name] = true;
    });
    Object.keys(builtinTargets2).forEach(function (k) { validGroupNames[k] = true; });
    config["rules"] = config["rules"].filter(function (rule) {
      if (typeof rule !== "string") return true;
      var parts = rule.split(",");
      // Target is parts[1] for MATCH, parts[2] for all other rule
      // types (IP-CIDR / GEOIP rules carry a trailing ",no-resolve",
      // so the last element is NOT the target).
      var target = parts[0] === "MATCH" ? parts[1] : parts[2];
      if (!target) return true;
      return !!validGroupNames[target];
    });
  }

  // ================================================================
  // 32. Return generated config
  // ================================================================

  return config;

}
