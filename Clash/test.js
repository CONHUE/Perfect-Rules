// Clash_mi.js 回归测试：node test.js
// 断言关键不变量：无重名、无悬空引用、规则目标存在、组非空。
"use strict";
const fs = require("fs");
const path = require("path");
const assert = require("assert");

const code = fs.readFileSync(path.join(__dirname, "Clash_mi.js"), "utf8");
function loadMain(src) {
  return new Function(src + "\nreturn main;")();
}
const main = loadMain(code);
const mainMerge = loadMain(code.replace("var MERGE_AIRPORT_RULES = false", "var MERGE_AIRPORT_RULES = true"));
assert.notStrictEqual(mainMerge, main);

let logs = [];
const origLog = console.log;
console.log = (...a) => logs.push(a.join(" "));
function run(fn, config) {
  logs = [];
  const out = fn(JSON.parse(JSON.stringify(config)));
  return { out, logs: logs.slice() };
}
function node(name) { return { name, type: "ss", server: "example.com", port: 443, cipher: "aes-128-gcm", password: "x" }; }

const BUILTIN = new Set(["DIRECT", "REJECT", "REJECT-DROP", "PASS", "COMPATIBLE", "GLOBAL"]);
function checkInvariants(out, label, opts = {}) {
  const proxyNames = (out.proxies || []).map(p => p.name);
  assert.strictEqual(new Set(proxyNames).size, proxyNames.length, label + ": 重名 proxy");
  const groupNames = (out["proxy-groups"] || []).map(g => g.name);
  assert.strictEqual(new Set(groupNames).size, groupNames.length, label + ": 重名 group");
  for (const n of proxyNames) assert.ok(!groupNames.includes(n), label + ": proxy/group 同名 " + n);
  const valid = new Set([...proxyNames, ...groupNames, ...BUILTIN]);
  for (const g of out["proxy-groups"] || []) {
    const hasUse = Array.isArray(g.use) && g.use.length > 0;
    assert.ok((g.proxies && g.proxies.length > 0) || hasUse || g.filter || g["exclude-filter"],
      label + ": 空组 " + g.name);
    if (!opts.allowProviderRefs) {
      for (const ref of g.proxies || []) assert.ok(valid.has(ref), label + ": 组 " + g.name + " 悬空引用 " + ref);
    }
    for (const u of g.use || []) assert.ok(out["proxy-providers"] && out["proxy-providers"][u],
      label + ": use 指向不存在 provider " + u);
  }
  for (const rule of out.rules || []) {
    if (/^(AND|OR|NOT),/i.test(rule)) continue;
    const parts = rule.split(",");
    const target = parts[0] === "MATCH" ? parts[1] : parts[2];
    assert.ok(groupNames.includes(target) || BUILTIN.has(target), label + ": 规则目标不存在 " + rule);
  }
}

// 1. 纯 proxies（多地区）
{
  const cfg = { proxies: ["香港01", "日本01", "美国01", "电信-05"].map(node),
    "proxy-groups": [{ name: "自动选择", type: "url-test", proxies: ["香港01"] },
                     { name: "故障转移", type: "fallback", proxies: ["香港01"] }] };
  const { out, logs } = run(main, cfg);
  checkInvariants(out, "纯proxies");
  const auto = out["proxy-groups"].find(g => g.name === "自动选择");
  assert.strictEqual(auto.type, "smart");
  assert.strictEqual(auto.collectdata, true, "collectdata 试一周开启");
  assert.strictEqual(auto.uselightgbm, true);
  for (const g of out["proxy-groups"].filter(g => ["AI","YouTube","Google","GitHub","Netflix","Spotify","Telegram","TikTok","Muse","媒体","网络检测","一键代理"].includes(g.name)))
    assert.ok(g.icon && g.icon.includes("QX-icons"), "QX 图标 " + g.name + " " + g.icon);
  assert.deepStrictEqual(auto.proxies, ["香港01", "日本01", "美国01", "电信-05"],
    "自动选择为脚本自建组，含全部节点而非机场组对象");
  assert.ok(!out["proxy-groups"].some(g => g.name === "故障转移"), "完全覆盖：机场组不存在");
  assert.ok(logs.some(l => l.includes("[Clash_mi] v1.9.5")), "摘要日志");
  assert.deepStrictEqual(out["proxy-groups"].find(g => g.name === "一键代理").proxies.slice(0,6), ["近区自动","自动选择","其他地区","手动选择","日本","香港"], "选项频率排序");
  assert.deepStrictEqual(out["proxy-groups"].find(g => g.name === "Muse").proxies.slice(0,6), ["近区自动","自动选择","其他地区","手动选择","日本","香港"], "Muse 选项统一排序默认近区");
  for (const n of ["一键代理","Muse","AI"]) { const px=out["proxy-groups"].find(g=>g.name===n).proxies; assert.ok(px.indexOf("其他地区")<px.indexOf("手动选择") && px.indexOf("手动选择")<px.indexOf("日本") && px.indexOf("日本")<px.indexOf("国内直连"), n+" 只有其他地区在手动前"); }
  assert.ok(!JSON.stringify(out.dns).includes("doh.pub"), "个人版无腾讯 DoH");
  assert.ok(!JSON.stringify(out.dns).includes("119.29.29.29"), "个人版无腾讯默认 DNS");
  assert.deepStrictEqual(out.dns.nameserver, ["https://dns.alidns.com/dns-query"], "国内只留阿里");
  assert.deepStrictEqual(out.dns["nameserver-policy"]["geolocation-!cn"],
    ["https://cloudflare-dns.com/dns-query", "https://dns.google/dns-query"], "国外 DoH 不变");
}

// 2. provider 混用 + 完全覆盖：机场组（故障转移/测速组/全部节点/机场自动组）
//    全部删除；自建 auto/manual 带 use 引用 provider，带 use 回退 url-test
{
  const cfg = {
    proxies: ["香港01", "电信-01"].map(node),
    "proxy-providers": { sub1: { type: "http", url: "https://example.com/sub", interval: 3600 } },
    "proxy-groups": [
      { name: "故障转移", type: "fallback", proxies: ["provider-node-1", "provider-node-2"] },
      { name: "自动选择", type: "url-test", use: ["sub1"], proxies: [] },
      { name: "测速组", type: "url-test", proxies: ["香港01", "电信-01"] },
      { name: "全部节点", type: "select", proxies: [], filter: "香港" },
    ],
  };
  const { out } = run(main, cfg);
  checkInvariants(out, "provider", { allowProviderRefs: true });
  for (const gone of ["故障转移", "测速组", "全部节点"])
    assert.ok(!out["proxy-groups"].some(g => g.name === gone), "完全覆盖：机场组不存在 " + gone);
  const auto2 = out["proxy-groups"].find(g => g.name === "自动选择");
  assert.strictEqual(auto2.type, "url-test", "自建 auto 带 use 回退 url-test");
  assert.deepStrictEqual(auto2.use, ["sub1"], "自建 auto use 保留");
  assert.deepStrictEqual(auto2.proxies, ["香港01", "电信-01"], "自建 auto 含本地节点");
  assert.deepStrictEqual(out["proxy-groups"].find(g => g.name === "手动选择").use, ["sub1"],
    "自建 manual use 保留");
  // 自建组悬空清理仍生效：业务组选项都在有效集合内
  const valid = new Set([...out.proxies.map(p => p.name), ...out["proxy-groups"].map(g => g.name), ...BUILTIN]);
  for (const g of out["proxy-groups"].filter(g => ["AI", "Google", "一键代理"].includes(g.name)))
    for (const ref of g.proxies) assert.ok(valid.has(ref), "自建组悬空 " + ref);
}

// 3. 重名节点 + 信息节点
{
  const cfg = { proxies: ["香港01", "香港01", "剩余流量 100GB", "日本01"].map(node) };
  const { out } = run(main, cfg);
  checkInvariants(out, "重名");
  assert.deepStrictEqual(out.proxies.map(p => p.name).sort(), ["日本01", "香港01"].sort());
}

// 4. 节点撞组名（含已有「香港·节点」与两个同名「香港」，P0-1 首个记录）
{
  const cfg = {
    proxies: ["香港", "香港", "香港·节点", "AI", "电信-01"].map(node),
    "proxy-groups": [{ name: "故障转移", type: "fallback", proxies: ["香港", "AI"] }],
  };
  const { out } = run(main, cfg);
  checkInvariants(out, "撞组名");
  const names = out.proxies.map(p => p.name);
  assert.ok(names.includes("香港·节点"), "原有节点保留");
  assert.ok(names.some(n => /^香港·节点\d+$/.test(n)), "撞名节点改名避让");
  assert.ok(!out["proxy-groups"].some(g => g.name === "故障转移"), "完全覆盖：机场组不存在");
  assert.ok(names.includes("AI·节点"), "AI 撞组名节点改名保留");
}

// 5. 空订阅不崩
{
  const { out, logs } = run(main, {});
  assert.ok(Array.isArray(out["proxy-groups"]));
  assert.ok(logs.some(l => l.includes("空订阅")), "空订阅警告");
  assert.strictEqual(out["proxy-groups"][0].name, "⚠️订阅为空", "空订阅提示组置顶");
  checkInvariants(out, "空订阅");
}

// 6. MERGE_AIRPORT_RULES：false 不合并，true 合并（机场规则在 MATCH 前、
//    provider 同名脚本覆盖、逻辑规则保留 P0-3）
{
  const cfg = {
    proxies: ["香港01", "电信-01"].map(node),
    rules: ["DOMAIN-SUFFIX,airport.example,DIRECT",
            "AND,((DOMAIN-SUFFIX,a.example),(NETWORK,TCP)),DIRECT",
            "MATCH,DIRECT"],
    "rule-providers": { AirportOnly: { type: "http", url: "https://example.com/a.yaml" },
                        AI: { type: "http", url: "https://example.com/fake-ai.yaml" } },
  };
  const off = run(main, cfg).out;
  assert.ok(!off.rules.some(r => r.includes("airport.example")), "false 不合并规则");
  assert.ok(!off["rule-providers"].AirportOnly, "false 不合并 provider");
  const on = run(mainMerge, cfg).out;
  checkInvariants(on, "merge");
  const idxAirport = on.rules.findIndex(r => r.includes("airport.example"));
  const idxMatch = on.rules.findIndex(r => r.startsWith("MATCH,"));
  assert.ok(idxAirport >= 0 && idxAirport < idxMatch, "机场规则在 MATCH 前");
  assert.ok(on.rules.some(r => r.startsWith("AND,")), "逻辑规则保留");
  assert.deepStrictEqual(on.rules.filter(r => /^MATCH,/i.test(r)), ["MATCH,一键代理"],
    "机场 MATCH 被过滤，只剩脚本 MATCH");
  assert.ok(on["rule-providers"].AirportOnly, "机场 provider 合并");
  assert.ok(on["rule-providers"].AI.url.includes("ai.yaml"), "同名 provider 脚本覆盖");
}

// 7. fan 电信池：30 电信节点 + 机场组，默认近区、78 规则、机场组全删自建组齐全
{
  const nodes = Array.from({ length: 30 }, (_, i) => node("电信-" + String(i + 1).padStart(2, "0")));
  const cfg = { proxies: nodes, "proxy-groups": [
    { name: "故障转移", type: "fallback", proxies: ["电信-01"] },
    { name: "自动选择", type: "url-test", proxies: ["电信-01"] },
    { name: "全部节点", type: "select", proxies: ["电信-01", "电信-02"] },
  ] };
  const { out } = run(main, cfg);
  checkInvariants(out, "电信池");
  assert.strictEqual(out.rules.length, 78);
  assert.strictEqual(out["proxy-groups"].find(g => g.name === "一键代理").proxies[0], "近区自动");
  const groupNames = out["proxy-groups"].map(g => g.name);
  assert.ok(!groupNames.includes("故障转移") && !groupNames.includes("全部节点"), "机场组全删");
  assert.strictEqual(out["proxy-groups"].find(g => g.name === "自动选择").proxies.length, 30,
    "自建自动选择含全部 30 节点");
  // 自建组集合与无机场组时一致（除删机场组外不变）
  const bare = run(main, { proxies: nodes }).out;
  assert.deepStrictEqual(groupNames, bare["proxy-groups"].map(g => g.name), "组集合不变");
  assert.deepStrictEqual(out.rules, bare.rules, "规则不变");
}

// ================================================================
// 通用版 Clash_mi_generic.js 测试矩阵
// ================================================================
const genericCode = fs.readFileSync(path.join(__dirname, "Clash_mi_generic.js"), "utf8");
const gMain = loadMain(genericCode);
const gDesktop = loadMain(genericCode.replace('var PLATFORM = "mobile"', 'var PLATFORM = "desktop"'));
const gRouter = loadMain(genericCode.replace('var PLATFORM = "mobile"', 'var PLATFORM = "router"'));
const gProviderRegion = loadMain(genericCode.replace(
  "var ENABLE_PROVIDER_REGION_GROUPS = false", "var ENABLE_PROVIDER_REGION_GROUPS = true"));
const gNoIcons = loadMain(genericCode.replace("var ENABLE_ICONS = true", "var ENABLE_ICONS = false"));
const gStrict = loadMain(genericCode.replace(
  "var STRICT_RULE_TARGET_CHECK = false", "var STRICT_RULE_TARGET_CHECK = true")
  .replace("var MERGE_AIRPORT_RULES = false", "var MERGE_AIRPORT_RULES = true"));

// G1. 纯 proxies：安全默认 url-test / find-process off / 无个人域名 / 摘要字段
{
  const cfg = { proxies: ["香港01", "日本01", "美国01", "电信-05"].map(node) };
  const { out, logs } = run(gMain, cfg);
  checkInvariants(out, "通用纯proxies");
  assert.strictEqual(out["proxy-groups"].find(g => g.name === "自动选择").type, "url-test");
  assert.strictEqual(out["proxy-groups"].find(g => g.name === "香港").type, "url-test");
  assert.strictEqual(out["find-process-mode"], "off");
  assert.strictEqual(out.dns.listen, "0.0.0.0:53");
  assert.ok(!JSON.stringify(out.dns).includes("doh.pub"), "通用版无腾讯 DoH");
  assert.ok(!JSON.stringify(out.dns).includes("119.29.29.29"), "通用版无腾讯默认 DNS");
  assert.deepStrictEqual(out.dns.nameserver, ["https://dns.alidns.com/dns-query"], "通用版国内只留阿里");
  assert.strictEqual(out.tun.stack, "mixed");
  assert.strictEqual(out.ntp["write-to-system"], false);
  assert.ok(!out.rules.some(r => r.includes("conhue")), "通用版无个人域名");
  const summary = logs.find(l => l.includes("1.8.9-generic"));
  assert.ok(summary && summary.includes('"smart":false') && summary.includes('"mergeAirportRules":false')
    && summary.includes('"platform":"mobile"'), "摘要日志字段");
}

// G2. 平台分支 desktop / router
{
  const cfg = { proxies: ["香港01"].map(node) };
  const d = run(gDesktop, cfg).out;
  assert.strictEqual(d["find-process-mode"], "strict");
  assert.strictEqual(d.dns.listen, "127.0.0.1:53");
  const r = run(gRouter, cfg).out;
  assert.strictEqual(r["find-process-mode"], "off");
  assert.strictEqual(r.dns.listen, "127.0.0.1:53");
}

// G3. 纯 provider：默认无地区组但 auto/manual 带 use；开 provider 地区组后
//     地区组 use+filter、近区自动生成、filter 无 lookahead
{
  const cfg = { "proxy-providers": { sub1: { type: "http", url: "https://example.com/sub", interval: 3600 } } };
  const off = run(gMain, cfg).out;
  checkInvariants(off, "通用纯provider", { allowProviderRefs: true });
  assert.ok(!off["proxy-groups"].some(g => g.name === "香港"), "默认关无 provider 地区组");
  assert.deepStrictEqual(off["proxy-groups"].find(g => g.name === "自动选择").use, ["sub1"]);
  const on = run(gProviderRegion, cfg).out;
  checkInvariants(on, "provider地区组", { allowProviderRefs: true });
  const hk = on["proxy-groups"].find(g => g.name === "香港");
  assert.ok(hk && hk.type === "url-test" && hk.use.includes("sub1") && hk.filter.startsWith("(?i)("), "香港 use+filter");
  assert.ok(!hk.filter.includes("(?!)") && !hk.filter.includes("(?="), "filter 无 lookahead");
  const near = on["proxy-groups"].find(g => g.name === "近区自动");
  assert.ok(near && near.use.includes("sub1") && near.filter.includes("香港"), "近区 provider 组");
  assert.strictEqual(on["proxy-groups"].find(g => g.name === "一键代理").proxies[0], "近区自动");
  assert.ok(on["proxy-groups"].find(g => g.name === "AI").proxies.includes("日本"), "业务组含 provider 地区选项");
}

// G4. 混合：本地节点 + provider，provider 地区组开启时已有地区组加 use/filter
{
  const cfg = {
    proxies: ["香港01", "电信-01"].map(node),
    "proxy-providers": { sub1: { type: "http", url: "https://example.com/sub", interval: 3600 } },
    "proxy-groups": [{ name: "故障转移", type: "fallback", proxies: ["provider-node-1"] }],
  };
  const { out } = run(gProviderRegion, cfg);
  checkInvariants(out, "通用混合", { allowProviderRefs: true });
  const hk = out["proxy-groups"].find(g => g.name === "香港");
  assert.ok(hk.proxies.includes("香港01") && hk.use.includes("sub1") && hk.filter, "已有地区组并入 use/filter");
  assert.deepStrictEqual(out["proxy-groups"].find(g => g.name === "故障转移").proxies, ["provider-node-1"]);
}

// G5. 重名 + 撞组名 + 空订阅（通用版）
{
  const dup = run(gMain, { proxies: ["香港", "香港", "香港·节点", "AI", "剩余流量 1GB", "电信-01"].map(node) }).out;
  checkInvariants(dup, "通用撞组名");
  const empty = run(gMain, {});
  assert.ok(empty.logs.some(l => l.includes("空订阅")), "通用空订阅警告");
}

// G6. 逻辑规则：默认保留不删；严格模式警告目标不存在
{
  const cfg = {
    proxies: ["香港01"].map(node),
    rules: ["AND,((DOMAIN-SUFFIX,a.example),(NETWORK,TCP)),不存在的组"],
  };
  const on = run(gStrict, cfg);
  assert.ok(on.out.rules.some(r => r.startsWith("AND,")), "逻辑规则保留");
  assert.ok(on.logs.some(l => l.includes("逻辑规则目标不存在")), "严格模式警告");
}

// G7. ENABLE_ICONS=false 不写 icon
{
  const { out } = run(gNoIcons, { proxies: ["香港01", "日本01"].map(node) });
  checkInvariants(out, "无图标");
  for (const g of out["proxy-groups"]) assert.ok(!("icon" in g), "无 icon 字段 " + g.name);
}

// G8. provider filter 短缩写误匹配（1.8.1）：两字母缩写加边界后
//     Russia/Finland/China/United/Sweden/Seoul 不误判，US-01/HK 正确命中。
//     filter 为 Go regexp 语法，JS 侧去掉 (?i) 前缀用 i 标志等价验证。
{
  const cfg = { "proxy-providers": { sub1: { type: "http", url: "https://example.com/sub", interval: 3600 } } };
  const on = run(gProviderRegion, cfg).out;
  const filterOf = name => {
    const g = on["proxy-groups"].find(x => x.name === name);
    assert.ok(g && g.filter, "组有 filter: " + name);
    assert.ok(!g.filter.includes("(?!)") && !g.filter.includes("(?="), "filter 无 lookahead: " + name);
    return new RegExp(g.filter.replace(/^\(\?i\)/, ""), "i");
  };
  const noMatch = [
    ["Russia-01", "美国"], ["Russia-01", "澳大利亚"],
    ["Finland-01", "印度"], ["Finland-01", "荷兰"],
    ["China-01", "印度"], ["China-01", "瑞士"],
    ["United-01", "意大利"], ["Sweden-01", "德国"],
    ["Seoul-01", "瑞典"], ["Australia-01", "美国"],
    ["Australia-01", "土耳其"], ["Singapore-01", "印度"],
    ["Cyprus-01", "美国"], ["British-01", "意大利"],
    ["Denmark-01", "德国"], ["Czech-01", "瑞士"],
    ["Saudi-01", "澳大利亚"], ["Austria-01", "澳大利亚"],
  ];
  for (const [nodeName, region] of noMatch)
    assert.ok(!filterOf(region).test(nodeName), nodeName + " 不应误判 " + region);
  const yesMatch = [
    ["US-01", "美国"], ["US01", "美国"], ["HK-01", "香港"], ["HK01", "香港"],
    ["Russia-01", "俄罗斯"], ["Finland-01", "芬兰"], ["Sweden-01", "瑞典"],
    ["Seoul-01", "韩国"], ["Singapore-01", "新加坡"], ["Australia-01", "澳大利亚"],
    ["[DE] Frankfurt", "德国"], ["JP-Tokyo", "日本"],
  ];
  for (const [nodeName, region] of yesMatch)
    assert.ok(filterOf(region).test(nodeName), nodeName + " 应命中 " + region);
  // 近区 filter 与地区 filter 共用同一生成函数：同样防误判
  const near = filterOf("近区自动");
  assert.ok(near.test("HK-01") && near.test("Seoul-01"), "近区命中港/韩");
  assert.ok(!near.test("Russia-01") && !near.test("Finland-01"), "近区不误判");
}

// G9. 通用版合并机场规则同样过滤机场 MATCH；两版 Muse 图标为 QX-icons 现成链接
{
  const gMerge = loadMain(genericCode.replace(
    "var MERGE_AIRPORT_RULES = false", "var MERGE_AIRPORT_RULES = true"));
  const cfg = {
    proxies: ["香港01"].map(node),
    rules: ["DOMAIN-SUFFIX,airport.example,DIRECT", "MATCH,DIRECT"],
  };
  const on = run(gMerge, cfg).out;
  assert.deepStrictEqual(on.rules.filter(r => /^MATCH,/i.test(r)), ["MATCH,一键代理"],
    "通用版机场 MATCH 被过滤");
  const claudeIcon = "https://cdn.jsdelivr.net/gh/chenran71ran-oss/QX-icons@main/icons/clash/universal/Claude-uni-v2.png";
  assert.strictEqual(run(main, { proxies: ["香港01"].map(node) }).out["proxy-groups"]
    .find(g => g.name === "Muse").icon, claudeIcon, "个人版 Muse 图标为 QX-icons 链接");
  assert.strictEqual(run(gMain, { proxies: ["香港01"].map(node) }).out["proxy-groups"]
    .find(g => g.name === "Muse").icon, claudeIcon, "通用版 Muse 图标为 QX-icons 链接");
}

console.log = origLog;
console.log("全部回归测试通过（个人版 7 场景 + 通用版 9 场景）");
