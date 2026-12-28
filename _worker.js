/* ROUTE_OPT_START banner */
// iam5 v4.1.0
// 线路优化与安全控制
/* ROUTE_OPT_END banner */import { connect as 连接 } from 'cloudflare:sockets';
const 基础64文本解码器 = new TextDecoder();
function 解码64(文本) {
  const 二进制 = atob(文本);
  const 字节 = new Uint8Array(二进制.length);
  for (let 索引 = 0; 索引 < 二进制.length; 索引++) 字节[索引] = 二进制.charCodeAt(索引);
  return 基础64文本解码器.decode(字节);
}
/* ROUTE_OPT_START credential */
let 认证令牌 = '';
/* ROUTE_OPT_END credential */
let 回退地址 = '';
let 代理5配置 = '';
let 自定义优选地址列表 = [];
let 自定义优选域名列表 = [];
let 启用代理降级 = false;
let 仅走代理 = false;
let 禁用非传输层安全 = false;
let 禁用优选 = false;
let 启用地区匹配 = true;
let 当前工作器地区 = '';
let 手动工作器地区 = '';
let 优选地址源 = '';
let 自定义路径 = '';
let 启用明文 = true;
let 启用木马 = false;
let 启用扩展传输 = false;
let 传输路径 = '';
// 启用ECH功能（true启用，false禁用）
/* ROUTE_OPT_START ech-runtime-default */
let 启用加密客户端问候 = true;
/* ROUTE_OPT_END ech-runtime-default */
// 自定义DNS服务器（默认：https://223.5.5.5/dns-query）
let 自定义域名系统 = 'https://223.5.5.5/dns-query';
// 自定义ECH域名（默认：cloudflare-ech.com）
let 自定义加密客户端问候域名 = 'cloudflare-ech.com';
let 自定义应用层协议协商 = '';
let 订阅转换接口 = 解码64('aHR0cHM6Ly91cmwudjEubWsvc3Vi');
// 远程配置URL（硬编码）
const 远程配置网址 = 'https://raw.githubusercontent.com/byJoey/test/refs/heads/main/tist.ini';
let 启用优选域名 = true; // 优选域名默认关闭
let 启用优选地址 = true;
let 启用仓库优选 = true;
let 启用原生地址 = false; // 原生地址默认关闭          
// 家宽链式：cfnew 自己的节点当前置，落地换成住宅宽带
let 启用家宽链式 = false;

let 键值存储 = null;
let 键值配置 = {};
let 键值配置上次加载 = 0;
const 键值缓存期限 = 30 * 1000; // 30秒缓存（短窗口内跳过版本检查）
let 键值配置版本 = '';
const 配置默认值 = {
  wk: '',
  ev: 'yes',
  et: 'no',
  ex: 'no',
/* ROUTE_OPT_START ech-config-default */
  ech: 'yes',
/* ROUTE_OPT_END ech-config-default */
  tp: '',
  customDNS: 'https://223.5.5.5/dns-query',
  customECHDomain: 'cloudflare-ech.com',
  alpn: '',
  d: '',
  p: '',
  yx: '',
  yxURL: '',
  s: '',
  homepage: '',
  scu: 解码64('aHR0cHM6Ly91cmwudjEubWsvc3Vi'),
  ena: 'no',
  epd: 'yes',
  epi: 'yes',
  egi: 'yes',
  ae: '',
  rm: '',
  qj: '',
  dkby: 'no',
  yxby: '',
  ipv4: 'yes',
/* ROUTE_OPT_START defaults */
  ipv6: 'no',
  ispMobile: 'yes',
  ispUnicom: 'yes',
  ispTelecom: 'yes',
  jk: 'no',
  opt: 'yes',
  optLimit: '36',
  optProbe: 'no',
  optBalance: 'no',
  optAnchor: 'yes',
  optMerge: 'no',
  v6policy: 'off',
  optRegion: 'all',
  optPool: ''
};
/* ROUTE_OPT_END defaults */

function 是否开启值(值, 默认启用 = false) {
  if (值 === undefined || 值 === null || 值 === '') return 默认启用;
  if (值 === true || 值 === false) return 值;
  const 文本 = String(值).trim().toLowerCase();
  if (文本 === 'yes' || 文本 === 'true' || 文本 === '1' || 文本 === 'on') return true;
  if (文本 === 'no' || 文本 === 'false' || 文本 === '0' || 文本 === 'off') return false;
  return 默认启用;
}

function 归一配置开关(值, 默认启用 = false) {
  return 是否开启值(值, 默认启用) ? 'yes' : 'no';
}

function 获取配置开关值(键, 默认启用 = false, 备用值 = undefined) {
  const 默认值 = 备用值 !== undefined ? 备用值 : (默认启用 ? 'yes' : 'no');
  return 是否开启值(获取配置值(键, 默认值), 默认启用);
}

function 获取配置文本值(键, 默认值 = '', 备用值 = undefined) {
  const 值 = 获取配置值(键, 备用值 !== undefined ? 备用值 : 默认值);
  return 值 === undefined || 值 === null ? 默认值 : String(值);
}

function 整理有效配置(配置) {
  const 快照 = {
    ...配置默认值,
    ...配置
  };
  /* ROUTE_OPT_START switches */
['ev', 'et', 'ex', 'ech', 'ena', 'epd', 'epi', 'egi', 'ipv4', 'ipv6', 'ispMobile', 'ispUnicom', 'ispTelecom', 'jk', 'opt', 'optProbe', 'optBalance', 'optAnchor', 'optMerge']
/* ROUTE_OPT_END switches */.forEach(键 => {
    快照[键] = 归一配置开关(快照[键], 是否开启值(配置默认值[键]));
  });
/* ROUTE_OPT_START normalize */
  快照.dkby = 'yes';
  const 线路选项 = 整理线路选项(快照);
  快照.opt = 线路选项.enabled ? 'yes' : 'no';
  快照.optProbe = 线路选项.probe ? 'yes' : 'no';
  快照.optBalance = 线路选项.balance ? 'yes' : 'no';
  快照.optAnchor = 线路选项.anchor ? 'yes' : 'no';
  快照.optMerge = 线路选项.merge ? 'yes' : 'no';
  快照.optLimit = String(线路选项.limit);
  快照.v6policy = 线路选项.v6policy;
  快照.optRegion = 线路选项.region;
  快照.optPool = 线路选项.pool.join('\n');
  return 快照;
}
/* ROUTE_OPT_END normalize */

function 读取环境配置值(环境值, ...名称列表) {
  if (!环境值) return undefined;
  for (const 名称 of 名称列表) {
    if (环境值[名称] !== undefined && 环境值[名称] !== null && 环境值[名称] !== '') {
      return 环境值[名称];
    }
  }
  return undefined;
}

function 获取环境配置快照(环境值 = {}) {
  const 映射 = {
    wk: ['wk', 'WK'],
    ev: ['ev', 'EV'],
    et: ['et', 'ET'],
    ex: ['ex', 'EX'],
    ech: ['ech', 'ECH'],
    tp: ['tp', 'TP'],
    customDNS: ['customDNS', 'CUSTOMDNS', 'CUSTOM_DNS'],
    customECHDomain: ['customECHDomain', 'CUSTOMECHDOMAIN', 'CUSTOM_ECH_DOMAIN'],
    alpn: ['alpn', 'ALPN'],
    d: ['d', 'D'],
    p: ['p', 'P'],
    yx: ['yx', 'YX'],
    yxURL: ['yxURL', 'YXURL', 'YX_URL'],
    s: ['s', 'S'],
    homepage: ['homepage', 'HOMEPAGE'],
    scu: ['scu', 'SCU'],
    ena: ['ena', 'ENA'],
    epd: ['epd', 'EPD'],
    epi: ['epi', 'EPI'],
    egi: ['egi', 'EGI'],
    ae: ['ae', 'AE'],
    rm: ['rm', 'RM'],
    qj: ['qj', 'QJ'],
    dkby: ['dkby', 'DKBY'],
    yxby: ['yxby', 'YXBY'],
    ipv4: ['ipv4', 'IPV4'],
    ipv6: ['ipv6', 'IPV6'],
    ispMobile: ['ispMobile', 'ISPMOBILE', 'ISP_MOBILE'],
    ispUnicom: ['ispUnicom', 'ISPUNICOM', 'ISP_UNICOM'],
    ispTelecom: ['ispTelecom', 'ISPTELECOM', 'ISP_TELECOM'],
/* ROUTE_OPT_START env */
    jk: ['jk', 'JK'],
    opt: ['opt', 'OPT'],
    optLimit: ['optLimit', 'OPTLIMIT', 'OPT_LIMIT'],
    optProbe: ['optProbe', 'OPTPROBE', 'OPT_PROBE'],
    optBalance: ['optBalance', 'OPTBALANCE', 'OPT_BALANCE'],
    optAnchor: ['optAnchor', 'OPTANCHOR', 'OPT_ANCHOR'],
    optMerge: ['optMerge', 'OPTMERGE', 'OPT_MERGE'],
    v6policy: ['v6policy', 'V6POLICY', 'V6_POLICY'],
    optRegion: ['optRegion', 'OPTREGION', 'OPT_REGION'],
    optPool: ['optPool', 'OPTPOOL', 'OPT_POOL']
  };
/* ROUTE_OPT_END env */
  const 快照 = {};
  for (const [键, 名称列表] of Object.entries(映射)) {
    const 值 = 读取环境配置值(环境值, ...名称列表);
    if (值 !== undefined) 快照[键] = 值;
  }
  return 快照;
}

function 获取有效配置快照(环境值 = {}) {
  return 整理有效配置({
    ...获取环境配置快照(环境值),
    ...键值配置
  });
}
const 地区映射 = {
  'HK': ['🇭🇰 香港', 'HK', 'Hong Kong'],
  'US': ['🇺🇸 美国', 'US', 'United States'],
  'SG': ['🇸🇬 新加坡', 'SG', 'Singapore'],
  'JP': ['🇯🇵 日本', 'JP', 'Japan'],
  'KR': ['🇰🇷 韩国', 'KR', 'South Korea'],
  'DE': ['🇩🇪 德国', 'DE', 'Germany'],
  'SE': ['🇸🇪 瑞典', 'SE', 'Sweden'],
  'NL': ['🇳🇱 荷兰', 'NL', 'Netherlands'],
  'FI': ['🇫🇮 芬兰', 'FI', 'Finland'],
  'GB': ['🇬🇧 英国', 'GB', 'United Kingdom'],
  'Oracle': ['甲骨文', 'Oracle'],
  'DigitalOcean': ['数码海', 'DigitalOcean'],
  'Vultr': ['Vultr', 'Vultr'],
  'Multacom': ['Multacom', 'Multacom']
};
const 直连域名列表 = [{
  name: "cloudflare.182682.xyz",
  domain: "cloudflare.182682.xyz"
}, {
  name: "speed.marisalnc.com",
  domain: "speed.marisalnc.com"
}, {
  domain: "freeyx.cloudflare88.eu.org"
}, {
  domain: "bestcf.top"
}, {
  domain: "cdn.2020111.xyz"
}, {
  domain: "cfip.cfcdn.vip"
}, {
  domain: "cf.0sm.com"
}, {
  domain: "cf.090227.xyz"
}, {
  domain: "cf.zhetengsha.eu.org"
}, {
  domain: "cloudflare.9jy.cc"
}, {
  domain: "cf.zerone-cdn.pp.ua"
}, {
  domain: "cfip.1323123.xyz"
}, {
  domain: "cnamefuckxxs.yuchen.icu"
}, {
  domain: "cloudflare-ip.mofashi.ltd"
}, {
  domain: "115155.xyz"
}, {
  domain: "cname.xirancdn.us"
}, {
  domain: "f3058171cad.002404.xyz"
}, {
  domain: "8.889288.xyz"
}, {
  domain: "cdn.tzpro.xyz"
}, {
  domain: "cf.877771.xyz"
}, {
  domain: "xn--b6gac.eu.org"
}];
const 错误_无效数据 = atob('aW52YWxpZCBkYXRh');
const 错误_无效用户 = atob('aW52YWxpZCB1c2Vy');
const 错误_不支持命令 = atob('Y29tbWFuZCBpcyBub3Qgc3VwcG9ydGVk');
const 错误_仅支持域名系统用户数据报 = atob('VURQIHByb3h5IG9ubHkgZW5hYmxlIGZvciBETlMgd2hpY2ggaXMgcG9ydCA1Mw==');
const 错误_无效地址类型 = atob('aW52YWxpZCBhZGRyZXNzVHlwZQ==');
const 错误_空地址 = atob('YWRkcmVzc1ZhbHVlIGlzIGVtcHR5');
const 错误_网页套接字未打开 = atob('d2ViU29ja2V0LmVhZHlTdGF0ZSBpcyBub3Qgb3Blbg==');
const 错误_无效标识字符串 = atob('U3RyaW5naWZpZWQgaWRlbnRpZmllciBpcyBpbnZhbGlk');
const 错误_无效代理地址 = atob('SW52YWxpZCBTT0NLUyBhZGRyZXNzIGZvcm1hdA==');
const 错误_代理无可用方法 = atob('bm8gYWNjZXB0YWJsZSBtZXRob2Rz');
const 错误_代理需要认证 = atob('c29ja3Mgc2VydmVyIG5lZWRzIGF1dGg=');
const 错误_代理认证失败 = atob('ZmFpbCB0byBhdXRoIHNvY2tzIHNlcnZlcg==');
const 错误_代理连接失败 = atob('ZmFpbCB0byBvcGVuIHNvY2tzIGNvbm5lY3Rpb24=');
const 错误_代理隧道失败 = atob('ZmFpbCB0byBvcGVuIHByb3h5IHR1bm5lbA==');
const 错误_代理响应异常 = atob('aW52YWxpZCBwcm94eSByZXNwb25zZQ==');
const 前缀_套接字5 = atob('c29ja3M1Oi8v');
const 前缀_套接字 = atob('c29ja3M6Ly8=');
const 前缀_超文本 = atob('aHR0cDovLw==');
const 前缀_安全超文本 = atob('aHR0cHM6Ly8=');
const 文本_连接方法 = atob('Q09OTkVDVA==');
const 文本_协议版本 = atob('IEhUVFAvMS4x');
const 文本_主机头 = atob('SG9zdDog');
const 文本_代理认证头 = atob('UHJveHktQXV0aG9yaXphdGlvbjogQmFzaWMg');
const 文本_代理保持 = atob('UHJveHktQ29ubmVjdGlvbjogS2VlcC1BbGl2ZQ==');
const 文本_用户代理头 = atob('VXNlci1BZ2VudDogTW96aWxsYS81LjA=');
const 文本_换行 = atob('DQo=');
const 文本_响应前缀 = atob('SFRUUC8=');
const 代理种类_套接字5 = 'p5';
const 代理种类_隧道 = 'pt';
const 代理种类_安全隧道 = 'pts';
let 已解析代理5配置 = {};
let 是否代理已启用 = false;
const 地址类型_四版 = 1;
const 地址类型_网址 = 2;
const 地址类型_六版 = 3;
const 传输块大小 = 64 * 1024;
const 传输下载包大小 = 32 * 1024;
const 传输下载尾部 = 512;
const 传输下载延迟 = 0;
const 传输上传包大小 = 16 * 1024;
const 传输上传队列上限 = 256 * 1024;
const 首字节超时 = 3500;
const 共享解码器 = new TextDecoder();
const 唯一标识字节缓存 = new Map();
function 是否有效格式(字符串) {
  const 用户正则 = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return 用户正则.test(字符串);
}
function 是否有效地址(地址792) {
  const 值4正则 = /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
  if (值4正则.test(地址792)) return true;
  const 值6正则 = /^(?:[0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}$/;
  if (值6正则.test(地址792)) return true;
  const 值6值正则 = /^::1$|^::$|^(?:[0-9a-fA-F]{1,4}:)*::(?:[0-9a-fA-F]{1,4}:)*[0-9a-fA-F]{1,4}$/;
  if (值6值正则.test(地址792)) return true;
  return false;
}
function 创建节点命名器(跳过 = false) {
  // 如果配置了 yxURL，则跳过编号
  const 值跳过 = typeof 优选地址源 !== 'undefined' && 优选地址源 && 优选地址源.trim();
  let 跳过编号791 = 值跳过 || 跳过;
  const 计数器组790 = {};
  function 设置跳过编号(本地值789) {
    if (!值跳过) {
      跳过编号791 = 本地值789;
    }
  }
  function 处理命名器(基础名称, 节点名称788 = null) {
    if (跳过编号791 || 基础名称 && 基础名称.includes('.')) {
      return 节点名称788 || 基础名称;
    }
    if (!计数器组790[基础名称]) 计数器组790[基础名称] = 0;
    计数器组790[基础名称]++;
    const 索引787 = String(计数器组790[基础名称]).padStart(2, '0');
    return `${节点名称788 || 基础名称}-${索引787}`;
  }
  return {
    namer: 处理命名器,
    setSkipNumbering: 设置跳过编号
  };
}
function 规范化节点主机(主机786) {
  return String(主机786 || '').trim().replace(/^\[([^\]]+)\]$/, '$1');
}
function 处理值节点别名部分(值785, 回退 = 'Node') {
  let 文本784 = String(值785 || '').trim();
  if (!文本784 || /^自定义优选-/i.test(文本784)) 文本784 = 回退;
  文本784 = 文本784.replace(/^\[([^\]]+)\]$/, '$1').replace(/^https?:\/\//i, '').replace(/[/?#].*$/, '').replace(/\s+/g, '_');
  return 文本784 || 回退;
}
function 获取值节点别名基础(项目783) {
  const 主机782 = 规范化节点主机(项目783?.ip || 项目783?.domain || '');
  if (主机782 && 主机782.includes(':') && /^[0-9a-fA-F:.]+$/.test(主机782)) return 'IPv6优选';
  if (主机782 && !是否有效地址(主机782)) return '优选域名';
  const 本地值781 = 处理值节点别名部分(项目783?.isp || 项目783?.name || '', 'IPv4优选');
  const 机房780 = 处理值节点别名部分(项目783?.colo || '', '');
  return 机房780 ? `${本地值781}-${机房780}` : 本地值781;
}
function 创建值节点命名器(跳过编号779 = false) {
  const 计数器组 = {};
  return 项目778 => {
    const 基础 = 获取值节点别名基础(项目778);
    if (跳过编号779) return 基础;
    计数器组[基础] = (计数器组[基础] || 0) + 1;
    return `${基础}-${String(计数器组[基础]).padStart(2, '0')}`;
  };
}
function 规范化应用层协议协商(值777) {
  const 本地值776 = ['', 'h3', 'h2', 'http/1.1', 'h3,h2', 'h2,http/1.1', 'h3,h2,http/1.1'];
  const 应用层协议协商775 = String(值777 || '').trim();
  return 本地值776.includes(应用层协议协商775) ? 应用层协议协商775 : '';
}
function 处理值应用层协议协商值(参数774) {
  const 应用层协议协商 = 规范化应用层协议协商(自定义应用层协议协商);
  if (应用层协议协商) 参数774.set('alpn', 应用层协议协商);
}
function 获取配置值(键765, 默认值 = '') {
  if (键值配置[键765] !== undefined) {
    return 键值配置[键765];
  }
  return 默认值;
}
function 解析地址值端口(输入) {
  if (输入.includes('[') && 输入.includes(']')) {
    const 本地值739 = 输入.match(/^\[([^\]]+)\](?::(\d+))?$/);
    if (本地值739) {
      return {
        address: 本地值739[1],
        port: 本地值739[2] ? parseInt(本地值739[2], 10) : null
      };
    }
  }
  const 值值索引738 = 输入.lastIndexOf(':');
  if (值值索引738 > 0) {
    const 地址737 = 输入.substring(0, 值值索引738);
    const 端口字符串 = 输入.substring(值值索引738 + 1);
    const 端口736 = parseInt(端口字符串, 10);

    // address 含 ':' 说明是裸 IPv6（如 2001:db8::1），整体当地址，无端口
    if (!地址737.includes(':') && !isNaN(端口736) && 端口736 > 0 && 端口736 <= 65535) {
      return {
        address: 地址737,
        port: 端口736
      };
    }
  }
  return {
    address: 输入,
    port: null
  };
}
/* ROUTE_OPT_START v4-entry */
// Only these routes can enter the v3 subscription serializer or a transport.
const v4Traffic = createTrafficGuard();
let v4Serializing = false;
const v4NoStore = { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' };

function v4Credential(value) {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{32,128}$/.test(value);
}
function v4Match(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
function v4Status(env, colo, details = false) {
  const pool = 取反代池(env, colo);
  const feed = 反代清单缓存.inspect(pool.清单);
  const peers = pool.仅走代理 ? [] : 合并授权反代(pool.列表,feed.entries);
  const count = peers.length;
  const mode = pool.自动 ? 'auto' : 'fallback';
  const summary = {
    region: count ? 'POOL' : 'DIRECT', upstreamCount: count,
    preference: pool.地区, mode: count ? mode : 'off'
  };
  if (details) {
    summary.enabled = pool.启用;
    summary.configuredMode = pool.启用 ? mode : 'off';
    summary.feed = !pool.启用 ? 'disabled' : pool.仅走代理 || pool.列表.length === 12 ? 'unused'
      : env.PROXYIP_FEED_URL && !pool.清单 ? 'invalid' : feed.state;
    summary.nextCheckSeconds = feed.nextCheck ?? null;
    // Do not expose hosts, feed paths, ETags or request destinations.
    summary.quality = peers.map((peer, index) => ({
      index:index+1, region:peer.region, ...反代质量(peer)
    }));
  }
  return summary;
}
const v4Allowed = {
  optRegion: /^(all|AS|EU|NA)$/, optLimit: /^(?:[89]|[1-9]\d|1[01]\d|120)$/,
  optAnchor: /^(yes|no)$/, optBalance: /^(yes|no)$/
};
async function v4Admin(req, env, path) {
  const json = (body, status = 200) => Response.json(body, { status, headers: v4NoStore });
  if (req.method === 'GET' && path === '/admin/region') return json(v4Status(env, req.cf?.colo));
  if (req.method === 'GET' && path === '/admin/status') return json({
    version: '4.1.0', build: 入口版本, proxyEnabled: v4Yes(env.PROXY_ENABLED),
    reverse: v4Status(env, req.cf?.colo, true), traffic: v4Traffic.status(), limits: guardLimits(env)
  });
  if (path !== '/admin/config') return 安静页面();
  // Never expose or allow editing credentials, outbound destinations, switches or quotas.
  const store = env.C || env.c;
  if (!store) return json({error:'KV unavailable'}, 503);
  if (req.method === 'GET') return json(await v4Preferences(store));
  if (req.method !== 'PUT' || !/^application\/json(?:;|$)/i.test(req.headers.get('Content-Type') || '')) return 安静页面();
  if (!req.body || Number(req.headers.get('content-length')) > 2048) return json({error:'Invalid settings'},400);
  let body;
  try {
    const reader = req.body.getReader();
    const data = new Uint8Array(2048);
    let offset = 0;
    for (;;) {
      const {done,value} = await reader.read();
      if (done) break;
      if (offset + value.byteLength > data.length) { await reader.cancel(); throw Error(); }
      data.set(value, offset);
      offset += value.byteLength;
    }
    body = JSON.parse(new TextDecoder().decode(data.subarray(0,offset)));
    if (!body || typeof body !== 'object' || Array.isArray(body) ||
        !Object.entries(body).every(([k,v]) => Object.hasOwn(v4Allowed,k) && typeof v==='string' && v4Allowed[k].test(v))) throw Error();
  } catch { return json({error:'Invalid settings'},400); }
  await store.put('v4:preferences',JSON.stringify(body));
  return json({saved:true});
}

async function v4Preferences(store) {
  const value = JSON.parse(await store.get('v4:preferences') || '{}');
  return Object.fromEntries(Object.keys(v4Allowed)
    .filter(k => typeof value?.[k] === 'string' && v4Allowed[k].test(value[k])).map(k=>[k,value[k]]));
}

async function v4Route(req, env, ctx) {
  const unavailable = () => new Response(null, {status:503, headers:v4NoStore});
  if (emergencyEnabled(env.EMERGENCY_STOP)) { v4Traffic.stop(); return unavailable(); }
  const url = new URL(req.url);
  const ws = (req.headers.get('Upgrade') || '').toLowerCase() === 'websocket';
  if (url.pathname === '/robots.txt' && req.method === 'GET' && !ws)
    return new Response('User-agent: *\nDisallow: /\n', {headers:{ ...v4NoStore, 'X-Iam5-Build':入口版本 }});
  const peer = req.headers.get('CF-Connecting-IP') || 'local';
  const deny = () => { v4Traffic.rejectAuth(peer); return 安静页面(); };
  if (env.u && env.U && env.u !== env.U) return unavailable();
  const u = env.u || env.U;
  const admin = env.ADMIN_TOKEN, sub = env.SUB_TOKEN;
  const tokens = [admin, sub, u].filter(Boolean).map(v => String(v).toLowerCase());
  const backups = 解析独立入口配置(env.INDEPENDENT_ENDPOINTS || env.BACKUP_ENDPOINTS || env.independentEndpoints, url.hostname);
  if (backups.some(row => tokens.includes(row.uuid.toLowerCase()))) return unavailable();
  if (new Set(tokens).size !== tokens.length) return unavailable();
  if (v4Traffic.blocked(peer)) return 安静页面(429);
  const checkStop = env.SAFETY ? async () => {
    try { return (await env.SAFETY.get('iam5:stop')) !== 'no'; }
    catch { return true; }
  } : null;
  const path = url.pathname;
  if (path.startsWith('/admin/')) {
    if (ws || !v4Yes(env.ADMIN_ENABLED ?? 'yes') || !v4Credential(admin) ||
        !v4Match(req.headers.get('Authorization'), 'Bearer ' + admin)) return deny();
    if (!允许访问('admin', Date.now(), 30)) return 安静页面(429);
    if (checkStop && await checkStop()) { v4Traffic.stop(); return unavailable(); }
    return v4Admin(req, env, path);
  }
  if (typeof u !== 'string' || !是否有效格式(u) || /^0{8}-(0{4}-){3}0{12}$/.test(u)) return 安静页面();
  if (req.method === 'GET' && !ws) {
    if (!v4Yes(env.SUBSCRIPTION_ENABLED ?? 'yes') || !v4Credential(sub) ||
        !v4Match(path, '/' + sub + '/sub')) return deny();
    if (!允许访问('sub', Date.now(), 10)) return 安静页面(429);
    if (checkStop && await checkStop()) { v4Traffic.stop(); return unavailable(); }
    // Fresh internal URL contains no download credential. Keep old KV routing overrides out.
    const internal = new URL('/sub',url.origin);
    internal.searchParams.set('target', url.searchParams.get('target') || 'base64');
    const store = env.C || env.c;
    const prefs = store ? await v4Preferences(store) : {};
    const config = {...env, ...prefs, d:'', D:'', s:'', S:'', p:'', P:'', tp:'', TP:'',
      ev:v4Yes(env.ev ?? env.EV ?? 'yes') ? 'yes':'no', et:v4Yes(env.et ?? env.ET) ? 'yes':'no', ex: v4Yes(env.ex ?? env.EX) ? 'yes' : 'no'};
    delete config.ADMIN_TOKEN;
    delete config.SUB_TOKEN;
    delete config.PROXYIP_POOL;
    delete config.PROXYIP_FEED_URL;
    // The legacy serializers share protocol and hostname state. Concurrent
    // downloads must not mix settings from different origins or deployments.
    if (v4Serializing) return new Response(null,{status:503,headers:{...v4NoStore,'Retry-After':'3'}});
    v4Serializing = true;
    try { return await v4Subscription.fetch(new Request(internal.href), config, ctx); }
    finally { v4Serializing = false; }
  }
  if (path.endsWith('/sub') || !v4Yes(env.PROXY_ENABLED) || (ws ? req.method !== 'GET' : req.method !== 'POST' || !v4Yes(env.ex ?? env.EX))) return 安静页面();
  if (['p','s','wk','rm','qj'].some(k => url.searchParams.has(k))) return 安静页面();
  if (checkStop && await checkStop()) { v4Traffic.stop(); return unavailable(); }
  const lease = v4Traffic.acquire(guardLimits(env),peer,checkStop);
  if (!lease) return new Response(null,{status:429,headers:{...v4NoStore,'Retry-After':String(v4Traffic.status().retryAfter || 60)}});
  try {
    const policy = 取反代池(env,req.cf?.colo);
    policy.lease = lease;
    if (ws) return await 处理网页套接字请求(req, lease, policy, u.toLowerCase(), env);
    const stream = await 处理扩展超文本客户端(req.body, u.toLowerCase(), req.fetcher, req.cf?.colo, policy);
    if (!stream?.readable) { lease.invalid(); return 安静页面(); }
    ctx?.waitUntil?.(stream.closed);
    return new Response(stream.readable,{headers:{...v4NoStore,'Content-Type':'application/grpc','X-Accel-Buffering':'no'}});
  } catch { lease.close(); return unavailable(); }
}

function v4Socket(socket, lease) {
  socket.addEventListener('close', () => lease.close());
  socket.addEventListener('error', () => lease.close());
  lease.onClose(() => socket.close());
  return {
    get readyState() { return lease.closed ? 3 : socket.readyState; },
    addEventListener: socket.addEventListener.bind(socket),
    close: () => lease.close(),
    send(data) {
      // Batched WS flushes can run in a timer outside the stream's try/catch.
      try { lease.count('down',data.byteLength); socket.send(data); }
      catch { lease.close(); }
    }
  };
}

export default {
  async fetch(req, env = {}, ctx) {
    try { return await v4Route(req, env, ctx); }
    catch { return new Response(null, {status:503, headers:v4NoStore}); }
  }
};
const v4Subscription = {
/* ROUTE_OPT_END v4-entry */
  /* ROUTE_OPT_START fetch-context */
async fetch(请求735, 本地值734, 本地值733) {
    try {
      当前环境 = 本地值734;
      执行上下文 = 本地值733 || null;
      自定义优选地址列表 = [];
      自定义优选域名列表 = [];
/* ROUTE_OPT_END fetch-context */
/* ROUTE_OPT_START v4-store */
      键值存储 = 本地值734.C || 本地值734.c || null;
      键值配置 = {dkby:'yes'};
/* ROUTE_OPT_END v4-store */
/* ROUTE_OPT_START credential-binding */
      认证令牌 = (本地值734.u || 本地值734.U).toLowerCase();
/* ROUTE_OPT_END credential-binding */
      const 自定义优选 = 获取配置值('yx', 本地值734.yx || 本地值734.YX);
      if (自定义优选) {
        try {
          const 优选列表721 = 自定义优选.split(',').map(项目720 => 项目720.trim()).filter(项目719 => 项目719);
          自定义优选地址列表 = [];
          自定义优选域名列表 = [];
          优选列表721.forEach(项目718 => {
            let 节点名称717 = '';
            let 地址部分716 = 项目718;
            if (项目718.includes('#')) {
              const 部分列表715 = 项目718.split('#');
              地址部分716 = 部分列表715[0].trim();
              节点名称717 = 部分列表715[1].trim();
            }
            const {
              address: 地址714,
              port: 端口713
            } = 解析地址值端口(地址部分716);
            if (!节点名称717) {
              节点名称717 = '自定义优选-' + 地址714 + (端口713 ? ':' + 端口713 : '');
            }
            if (是否有效地址(地址714)) {
              自定义优选地址列表.push({
                ip: 地址714,
                port: 端口713,
                isp: 节点名称717
              });
            } else {
              自定义优选域名列表.push({
                domain: 地址714,
                port: 端口713,
                name: 节点名称717
              });
            }
          });
        } catch (错误712) {
          自定义优选地址列表 = [];
          自定义优选域名列表 = [];
        }
      }
      禁用非传输层安全 = true;
      const 值控制709 = 获取配置文本值('yxby', 配置默认值.yxby, 本地值734.yxby || 本地值734.YXBY);
      禁用优选 = !!(值控制709 && 值控制709.toLowerCase() === 'yes');
      启用明文 = 获取配置开关值('ev', true, 本地值734.ev);
      启用木马 = 获取配置开关值('et', false, 本地值734.et);
      传输路径 = 获取配置文本值('tp', 配置默认值.tp, 本地值734.tp);
      启用扩展传输 = 获取配置开关值('ex', false, 本地值734.ex);
      订阅转换接口 = 获取配置文本值('scu', 配置默认值.scu, 本地值734.scu);
      启用优选域名 = 获取配置开关值('epd', true, 本地值734.epd || 本地值734.EPD);
      启用优选地址 = 获取配置开关值('epi', true, 本地值734.epi || 本地值734.EPI);
      启用仓库优选 = 获取配置开关值('egi', true, 本地值734.egi || 本地值734.EGI);
      启用原生地址 = 获取配置开关值('ena', false, 本地值734.ena || 本地值734.ENA);
/* ROUTE_OPT_START fetch-apply */
      应用线路优化开关();
/* ROUTE_OPT_END fetch-apply *//* ROUTE_OPT_START ech-fetch-default */
      const 强制ECH = !/^(no|false|0|off)$/i.test(String(本地值734.ECH_REQUIRED ?? 本地值734.echRequired ?? 'yes'));
      启用加密客户端问候 = 强制ECH || 获取配置开关值('ech', true, 本地值734.ech || 本地值734.ECH);
/* ROUTE_OPT_END ech-fetch-default */

      // 加载自定义DNS和ECH域名配置
      自定义域名系统 = 获取配置文本值('customDNS', 配置默认值.customDNS).trim() || 配置默认值.customDNS;
      自定义加密客户端问候域名 = 获取配置文本值('customECHDomain', 配置默认值.customECHDomain).trim() || 配置默认值.customECHDomain;
      自定义应用层协议协商 = 规范化应用层协议协商(获取配置文本值('alpn', 配置默认值.alpn, 本地值734.alpn || 本地值734.ALPN));

      /* ROUTE_OPT_START v4-disable */
if (!启用明文 && !启用木马 && !启用扩展传输) return 安静页面();
/* ROUTE_OPT_END v4-disable */
      优选地址源 = 获取配置文本值('yxURL', 配置默认值.yxURL, 本地值734.yxURL || 本地值734.YXURL);
      自定义路径 = 获取配置文本值('d', 配置默认值.d, 本地值734.d || 本地值734.D);
/* ROUTE_OPT_START v4-serializer */
      const 网址698 = new URL(请求735.url);
      return await 处理订阅请求(请求735, 认证令牌, 网址698);
/* ROUTE_OPT_END v4-serializer */
    } catch (错误655) {
/* ROUTE_OPT_START quiet-500 */
      return 安静页面(500);
/* ROUTE_OPT_END quiet-500 */
    }
  }
};
function 生成值配置654(链接列表653) {
  return btoa(链接列表653.join('\n'));
}

// 解析分享链接并生成客户端节点配置
function 解析链接值值节点(链接652) {
  try {
    // 解析第一类链接
    if (链接652.startsWith(解码64('dmxlc3M6Ly8='))) {
      const 网址651 = new URL(链接652);
      const 名称650 = decodeURIComponent(网址651.hash.substring(1));
      const 唯一标识649 = 网址651.username;
      const 本地值648 = 网址651.hostname;
      const 端口647 = parseInt(网址651.port) || 443;
      const 参数646 = new URLSearchParams(网址651.search);
      const 传输层安全645 = 参数646.get('security') === 'tls' || 参数646.get('tls') === 'true';
      const 本地值644 = 参数646.get('type') || 'ws';
      const 路径643 = 参数646.get('path') || '/?ed=2048';
      const 主机642 = 参数646.get('host') || 本地值648;
      const 本地值641 = 参数646.get('sni') || 主机642;
      const 应用层协议协商原始640 = 参数646.get('alpn') || '';
      const 本地值639 = 参数646.get('fp') || 参数646.get('client-fingerprint') || 'chrome';
      const 加密客户端问候638 = 参数646.get('ech');
      const 节点637 = {
        name: 名称650,
        type: 解码64('dmxlc3M='),
        server: 本地值648,
        port: 端口647,
        uuid: 唯一标识649,
        tls: 传输层安全645,
        network: 本地值644,
        'client-fingerprint': 本地值639
      };
      if (传输层安全645) {
        节点637.servername = 本地值641;
        if (应用层协议协商原始640) 节点637.alpn = 应用层协议协商原始640.split(',').map(甲值636 => 甲值636.trim()).filter(Boolean);
        节点637['skip-cert-verify'] = false;
      }
      if (本地值644 === 'ws') {
        节点637['ws-opts'] = {
          path: 路径643,
          headers: {
            Host: 主机642
          }
        };
      }
      if (加密客户端问候638) {
        const 加密客户端问候域名635 = 自定义加密客户端问候域名 || 'cloudflare-ech.com';
        节点637['ech-opts'] = {
          enable: true,
          'query-server-name': 加密客户端问候域名635
        };
      }
      return 节点637;
    }

    // 解析第二类链接
    if (链接652.startsWith(解码64('dHJvamFuOi8v'))) {
      const 网址634 = new URL(链接652);
      const 名称633 = decodeURIComponent(网址634.hash.substring(1));
      const 密码632 = 网址634.username;
      const 本地值631 = 网址634.hostname;
      const 端口630 = parseInt(网址634.port) || 443;
      const 参数629 = new URLSearchParams(网址634.search);
      const 本地值628 = 参数629.get('type') || 'ws';
      const 路径 = 参数629.get('path') || '/?ed=2048';
      const 主机627 = 参数629.get('host') || 本地值631;
      const 服务名称指示626 = 参数629.get('sni') || 主机627;
      const 应用层协议协商原始 = 参数629.get('alpn') || '';
      const 加密客户端问候 = 参数629.get('ech');
      const 节点 = {
        name: 名称633,
        type: 解码64('dHJvamFu'),
        server: 本地值631,
        port: 端口630,
        password: 密码632,
        network: 本地值628,
        sni: 服务名称指示626,
        'skip-cert-verify': false
      };
      if (应用层协议协商原始) 节点.alpn = 应用层协议协商原始.split(',').map(甲值625 => 甲值625.trim()).filter(Boolean);
      if (本地值628 === 'ws') {
        节点['ws-opts'] = {
          path: 路径,
          headers: {
            Host: 主机627
          }
        };
      }
      if (加密客户端问候) {
        const 加密客户端问候域名624 = 自定义加密客户端问候域名 || 'cloudflare-ech.com';
        节点['ech-opts'] = {
          enable: true,
          'query-server-name': 加密客户端问候域名624
        };
      }
      return 节点;
    }
  } catch (事件值623) {
    return null;
  }
  return null;
}

// ============================================================
// 内部格式转换器 - 不依赖外部服务
// ============================================================

// 用于 YAML 引号包裹（避免 IPv6 方括号、逗号等被解析为数组）
function 处理本地值622(取值621) {
  if (取值621 == null) return '""';
  const 字符串值620 = String(取值621);
  return '"' + 字符串值620.replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';
}

// URL.hostname 对 IPv6 会带方括号，直接写入 YAML 会被当成数组
function 规范化值主机(主机名619) {
  if (!主机名619) return 主机名619;
  const 头值618 = String(主机名619);
  if (头值618.startsWith('[') && 头值618.endsWith(']')) return 头值618.slice(1, -1);
  return 头值618;
}

// 策略组列表：策略组 + 全部节点（避免分组里只有「节点选择」没有具体节点）
function 处理值选择值(名称列表617, 本地值616 = {}) {
  const {
    directFirst: 直连首次615 = false,
    extraGroups: 值值614 = []
  } = 本地值616;
  const 节点行列表 = 名称列表617.length ? 名称列表617.map(数量值613 => `      - ${处理本地值622(数量值613)}`).join('\n') : '      - DIRECT';
  const 行列表612 = [];
  if (直连首次615) {
    行列表612.push('      - "🎯 全球直连"', '      - "🚀 节点选择"');
  } else {
    行列表612.push('      - "🚀 节点选择"', '      - "🎯 全球直连"');
  }
  for (const 本地值611 of 值值614) 行列表612.push(`      - ${处理本地值622(本地值611)}`);
  行列表612.push(节点行列表);
  return 行列表612.join('\n');
}

// 圈类客户端策略组列表：策略组 + 全部节点
function 处理值值列表(名称列表610, 本地值609 = {}) {
  const {
    directFirst: 直连首次 = false,
    extraGroups: 值值608 = [],
    compact: 本地值607 = false
  } = 本地值609;
  const 本地值606 = 本地值607 ? ',' : ', ';
  const 列表605 = 名称列表610.length ? 名称列表610.join(本地值606) : 'DIRECT';
  const 部分列表604 = [];
  if (直连首次) 部分列表604.push('🎯 全球直连', '🚀 节点选择');else 部分列表604.push('🚀 节点选择', '🎯 全球直连');
  部分列表604.push(...值值608);
  if (名称列表610.length) 部分列表604.push(列表605);
  return 部分列表604.join(本地值606);
}

// 解析任意分享链接为通用节点对象
function 解析值链接(链接603) {
  try {
    if (链接603.startsWith(解码64('dmxlc3M6Ly8='))) {
      const 网址602 = new URL(链接603);
      const 参数值601 = new URLSearchParams(网址602.search);
      return {
        proto: 解码64('dmxlc3M='),
        name: decodeURIComponent(网址602.hash.substring(1)) || 网址602.hostname + ':' + 网址602.port,
        uuid: 网址602.username,
        server: 规范化值主机(网址602.hostname),
        port: parseInt(网址602.port) || 443,
        tls: 参数值601.get('security') === 'tls' || 参数值601.get('security') === 解码64('cmVhbGl0eQ=='),
        network: 参数值601.get('type') || 'ws',
        path: 参数值601.get('path') || '/?ed=2048',
        host: 规范化值主机(参数值601.get('host') || 网址602.hostname),
        sni: 规范化值主机(参数值601.get('sni') || 参数值601.get('host') || 网址602.hostname),
        alpn: (参数值601.get('alpn') || '').split(',').map(字符串值600 => 字符串值600.trim()).filter(Boolean),
        fp: 参数值601.get('fp') || 'chrome',
        flow: 参数值601.get('flow') || '',
        encryption: 参数值601.get('encryption') || 'none',
        mode: 参数值601.get('mode') || '',
        ech: 参数值601.get('ech') || ''
      };
    }
    if (链接603.startsWith(解码64('dHJvamFuOi8v'))) {
      const 网址599 = new URL(链接603);
      const 参数值 = new URLSearchParams(网址599.search);
      return {
        proto: 解码64('dHJvamFu'),
        name: decodeURIComponent(网址599.hash.substring(1)) || 网址599.hostname + ':' + 网址599.port,
        password: decodeURIComponent(网址599.username),
        server: 规范化值主机(网址599.hostname),
        port: parseInt(网址599.port) || 443,
        tls: true,
        network: 参数值.get('type') || 'ws',
        path: 参数值.get('path') || '/?ed=2048',
        host: 规范化值主机(参数值.get('host') || 网址599.hostname),
        sni: 规范化值主机(参数值.get('sni') || 参数值.get('host') || 网址599.hostname),
        alpn: (参数值.get('alpn') || '').split(',').map(字符串值598 => 字符串值598.trim()).filter(Boolean),
        fp: 参数值.get('fp') || 'chrome',
        ech: 参数值.get('ech') || ''
      };
    }
  } catch (事件值597) {}
  return null;
}

// 单个节点 → 块级 YAML（避免 flow style 解析错误）
function 构建值节点行(数量值596) {
  const 行列表595 = [];
  const 本地值594 = 规范化值主机(数量值596.server);
  const 主机593 = 规范化值主机(数量值596.host) || 本地值594;
  const 服务名称指示592 = 规范化值主机(数量值596.sni) || 主机593;
  行列表595.push(`  - name: ${处理本地值622(数量值596.name)}`);
  行列表595.push(`    type: ${数量值596.proto}`);
  行列表595.push(`    server: ${处理本地值622(本地值594)}`);
  行列表595.push(`    port: ${数量值596.port}`);
  if (数量值596.proto === 解码64('dmxlc3M=')) {
    行列表595.push(`    uuid: ${数量值596.uuid}`);
    行列表595.push(`    udp: true`);
    行列表595.push(`    tls: ${数量值596.tls ? 'true' : 'false'}`);
    if (数量值596.flow) 行列表595.push(`    flow: ${处理本地值622(数量值596.flow)}`);
    行列表595.push(`    client-fingerprint: ${处理本地值622(数量值596.fp || 'chrome')}`);
  } else if (数量值596.proto === 解码64('dHJvamFu')) {
    行列表595.push(`    password: ${处理本地值622(数量值596.password)}`);
    行列表595.push(`    udp: true`);
    行列表595.push(`    client-fingerprint: ${处理本地值622(数量值596.fp || 'chrome')}`);
  }
  if (数量值596.tls) {
    行列表595.push(`    servername: ${处理本地值622(服务名称指示592)}`);
    if (数量值596.alpn && 数量值596.alpn.length) {
      行列表595.push(`    alpn: [${数量值596.alpn.map(甲值591 => 处理本地值622(甲值591)).join(', ')}]`);
    }
    行列表595.push(`    skip-cert-verify: false`);
  }
  if (数量值596.network === 'ws' || 数量值596.network === 'xhttp') {
    行列表595.push(`    network: ws`);
    行列表595.push(`    ws-opts:`);
    行列表595.push(`      path: ${处理本地值622(数量值596.path)}`);
    行列表595.push(`      headers:`);
    行列表595.push(`        Host: ${处理本地值622(主机593)}`);
  } else if (数量值596.network === 'grpc') {
    行列表595.push(`    network: grpc`);
    行列表595.push(`    grpc-opts:`);
    行列表595.push(`      grpc-service-name: ${处理本地值622(数量值596.path)}`);
  }
  if (数量值596.ech) {
    const 加密客户端问候域名590 = 自定义加密客户端问候域名 || 'cloudflare-ech.com';
/* ROUTE_OPT_START ech-yaml-static */
    const 下发ECH配置590 = 是ECH配置(线路ECH配置) ? 线路ECH配置 : (是ECH配置(数量值596.ech) ? 数量值596.ech : '');
    if (下发ECH配置590) {
      行列表595.push(`    ech-opts:`);
      行列表595.push(`      enable: true`);
      行列表595.push(`      config: ${处理本地值622(下发ECH配置590)}`);
    }
/* ROUTE_OPT_END ech-yaml-static */
  }
  return 行列表595.join('\n');
}

// 内部生成 YAML（完整规则集，远端 rule-providers）
function 生成值值589(链接列表588, 本地值587 = {}) {
  const 节点列表586 = 链接列表588.map(解析值链接).filter(数量值585 => 数量值585 && (数量值585.proto === 解码64('dmxlc3M=') || 数量值585.proto === 解码64('dHJvamFu')));
  const 名称列表584 = 节点列表586.map(数量值583 => 数量值583.name);
  const 域名系统值582 = 自定义域名系统 || 'https://223.5.5.5/dns-query';
  const 头部581 = ['mixed-port: 7890', 'allow-lan: false', 'bind-address: 127.0.0.1', 'mode: rule', 'log-level: info', 'ipv6: true', 'external-controller: 127.0.0.1:9090', 'unified-delay: true', 'tcp-concurrent: true', 'geodata-mode: true', 'geo-auto-update: true', 'geo-update-interval: 24', 'geox-url:', '  geoip: "https://fastly.jsdelivr.net/gh/MetaCubeX/meta-rules-dat@release/geoip.dat"', '  geosite: "https://fastly.jsdelivr.net/gh/MetaCubeX/meta-rules-dat@release/geosite.dat"', '  mmdb: "https://fastly.jsdelivr.net/gh/MetaCubeX/meta-rules-dat@release/country.mmdb"', '  asn: "https://fastly.jsdelivr.net/gh/MetaCubeX/meta-rules-dat@release/GeoLite2-ASN.mmdb"', 'sniffer:', '  enable: true', '  force-dns-mapping: true', '  parse-pure-ip: true', '  sniff:', '    HTTP:', '      ports: [80, 8080-8880]', '      override-destination: true', '    TLS:', '      ports: [443, 8443]', '    QUIC:', '      ports: [443, 8443]', 'dns:', '  enable: true', '  listen: 127.0.0.1:1053', '  ipv6: true', '  enhanced-mode: fake-ip', '  fake-ip-range: 198.18.0.1/16', '  fake-ip-filter:', '    - "*.lan"', '    - "+.local"', '    - "+.market.xiaomi.com"', '    - "+.msftconnecttest.com"', '    - "+.msftncsi.com"', '    - "localhost.ptlogin2.qq.com"', '    - "+.srv.nintendo.net"', '    - "+.stun.playstation.net"', '    - "+.xboxlive.com"', '  default-nameserver:', '    - 223.5.5.5', '    - 119.29.29.29', '  nameserver:', `    - ${域名系统值582}`, '    - https://119.29.29.29/dns-query', '  fallback:', '    - https://1.1.1.1/dns-query', '    - https://8.8.8.8/dns-query', '  fallback-filter:', '    geoip: true', '    geoip-code: CN', '    ipcidr:', '      - 240.0.0.0/4', ''];
  const 值值580 = ['proxies:'];
  for (const 数量值579 of 节点列表586) 值值580.push(构建值节点行(数量值579));
  const 节点仅 = 名称列表584.length ? 名称列表584.map(数量值578 => `      - ${处理本地值622(数量值578)}`).join('\n') : '      - DIRECT';
/* ROUTE_OPT_START clash-auto-fastest */
  const 自动选择组名 = '⚡ 自动选择';
  const 自动测速网址 = 'https://www.gstatic.com/generate_204';
  const 自动选择节点 = 挑选自动最快节点(节点列表586, 16);
  const 列出测速节点 = 列表 => 列表.length ? 列表.map(节点 => `      - ${处理本地值622(节点.name)}`).join('\n') : '      - DIRECT';
  // File stays on the router. No secondary credentials pass through the Worker.
  const 本机备用 = v4Yes(当前环境.LOCAL_BACKUP_PROVIDER);
  const 导入备用 = 本机备用 ? ['    use: [iam5-authorized]'] : [];
  const 备用配置 = 本机备用 ? [
    'proxy-providers:',
    '  iam5-authorized:',
    '    type: file',
    '    path: ./proxy_provider/iam5-authorized.yaml'
  ] : [];
  // A local provider is a second failure domain. Keep it out of the
  // primary URL test even if one of its nodes happens to be faster.
  const 备用组 = 本机备用 ? [
    '  - name: "iam5-机场备用"',
    '    type: select',
    ...导入备用,
    '  - name: "iam5-主备"',
    '    type: fallback',
    '    url: ' + 自动测速网址,
    '    expected-status: 204',
    '    interval: 3600',
    '    timeout: 6000',
    '    lazy: true',
    '    proxies:',
    '      - "' + 自动选择组名 + '"',
    ...导入备用
  ] : [];
  const 主备选项 = 本机备用 ? ['      - "iam5-主备"', '      - "iam5-机场备用"'] : [];
  const 自动选择组 = [
    '  - name: "' + 自动选择组名 + '"',
    '    type: url-test',
    '    url: ' + 自动测速网址,
    '    expected-status: 204',
    '    interval: 3600',
    '    tolerance: 50',
    '    lazy: true',
    '    proxies:',
    列出测速节点(自动选择节点)
  ].join('\n');
  // HEAD 只确认 API 传输层。凭据、配额和策略错误不得触发换出口。
  const 应用回退组 = 应用探测.map(项 => [
    '  - name: "' + 项.name + '"',
    '    type: fallback',
    '    url: ' + 项.url,
    '    expected-status: "200-299/400-499"',
    '    interval: 1800',
    '    timeout: 6000',
    '    lazy: true',
    ...导入备用,
    '    proxies:',
    列出测速节点(自动选择节点.slice(0, 8))
  ].join('\n'));
  const 自动优先仅 = [
    ...主备选项,
    '      - "' + 自动选择组名 + '"',
    '      - "🚀 节点选择"',
    '      - "🎯 全球直连"',
    节点仅
  ].join('\n');
  const 值值577 = [...备用配置, 解码64('cHJveHktZ3JvdXBzOg=='), 自动选择组, ...备用组, ...应用回退组, '  - name: "🚀 节点选择"', '    type: select', '    proxies:', ...主备选项, '      - "' + 自动选择组名 + '"', '      - "🎯 全球直连"', 节点仅,
/* ROUTE_OPT_END clash-auto-fastest */ '  - name: "🌍 国外媒体"', '    type: select', '    proxies:', 处理值选择值(名称列表584), '  - name: "📺 哔哩哔哩"', '    type: select', '    proxies:', 处理值选择值(名称列表584, {
    directFirst: true
  }), '  - name: "📹 油管视频"', '    type: select', '    proxies:', 处理值选择值(名称列表584, {
    extraGroups: ['🌍 国外媒体']
  }), '  - name: "🎬 奈飞视频"', '    type: select', '    proxies:', 处理值选择值(名称列表584, {
    extraGroups: ['🌍 国外媒体']
  }), '  - name: "📲 电报信息"', '    type: select', '    proxies:', 处理值选择值(名称列表584), '  - name: "🌐 谷歌服务"', '    type: select', '    proxies:', 处理值选择值(名称列表584), /* ROUTE_OPT_START codex-openai-priority */
'  - name: "🤖 OpenAI"', '    type: select', ...导入备用, '    proxies:', '      - "Codex API"', 自动优先仅,
  '  - name: "🪐 Antigravity"', '    type: select', ...导入备用, '    proxies:', '      - "Antigravity API"', 自动优先仅,
  '  - name: "iam5-Markets"', '    type: select', ...导入备用, '    proxies:', 自动优先仅,
/* ROUTE_OPT_END codex-openai-priority */ '  - name: "Ⓜ️ 微软服务"', '    type: select', '    proxies:', 处理值选择值(名称列表584, {
    directFirst: true
  }), '  - name: "🍎 苹果服务"', '    type: select', '    proxies:', 处理值选择值(名称列表584, {
    directFirst: true
  }), '  - name: "🎯 全球直连"', '    type: select', '    proxies:', '      - DIRECT', '  - name: "🛑 全球拦截"', '    type: select', '    proxies:', '      - REJECT', '      - DIRECT', '  - name: "🍃 应用净化"', '    type: select', '    proxies:', '      - REJECT', '      - DIRECT', '  - name: "🐟 漏网之鱼"', '    type: select', '    proxies:', 处理值选择值(名称列表584), ''];

  // 规则源 - CDN: jsDelivr
  const 值基础576 = 解码64('aHR0cHM6Ly9mYXN0bHkuanNkZWxpdnIubmV0L2doL0xveWFsc29sZGllci9jbGFzaC1ydWxlc0ByZWxlYXNl');
  const 提供器 = (名称575, 本地值574) => [`  ${名称575}:`, `    type: http`, `    behavior: ${本地值574}`, `    url: "${值基础576}/${名称575}.txt"`, `    path: ./rulesets/loyalsoldier/${名称575}.txt`, `    interval: 86400`].join('\n');
  const 规则值 = ['rule-providers:', 提供器('reject', 'domain'), 提供器('icloud', 'domain'), 提供器('apple', 'domain'), 提供器('google', 'domain'), 提供器(解码64('cHJveHk='), 'domain'), 提供器('direct', 'domain'), 提供器('private', 'domain'), 提供器('gfw', 'domain'), 提供器('greatfire', 'domain'), 提供器('tld-not-cn', 'domain'), 提供器('telegramcidr', 'ipcidr'), 提供器('cncidr', 'ipcidr'), 提供器('lancidr', 'ipcidr'), 提供器('applications', 'classical'), ''];
  const 规则列表 = ['rules:', '  - DOMAIN-SUFFIX,acl4.ssr,🎯 全球直连', '  - DOMAIN-SUFFIX,local,🎯 全球直连', 解码64('ICAtIERPTUFJTixjbGFzaC5yYXpvcmQudG9wLPCfjq8g5YWo55CD55u06L+e'), '  - DOMAIN,yacd.haishan.me,🎯 全球直连', '  - DOMAIN,yacd.metacubex.one,🎯 全球直连', '  - DOMAIN,d.metacubex.one,🎯 全球直连', '  - DOMAIN-SUFFIX,googleapis.cn,🌐 谷歌服务', '  - DOMAIN-SUFFIX,gstatic.com,🌐 谷歌服务', '  - DOMAIN-SUFFIX,xn--ngstr-lra8j.com,🌐 谷歌服务', '  - DOMAIN-SUFFIX,googlevideo.com,📹 油管视频', '  - DOMAIN-SUFFIX,googleusercontent.com,🌐 谷歌服务', '  - DOMAIN-KEYWORD,youtube,📹 油管视频', '  - DOMAIN-SUFFIX,youtube.com,📹 油管视频', '  - DOMAIN-SUFFIX,youtu.be,📹 油管视频', '  - DOMAIN-KEYWORD,netflix,🎬 奈飞视频', '  - DOMAIN-SUFFIX,nflxext.com,🎬 奈飞视频', '  - DOMAIN-SUFFIX,nflxso.net,🎬 奈飞视频', '  - DOMAIN-SUFFIX,nflxvideo.net,🎬 奈飞视频', '  - DOMAIN-SUFFIX,nflximg.com,🎬 奈飞视频', '  - DOMAIN-SUFFIX,nflximg.net,🎬 奈飞视频', '  - DOMAIN-SUFFIX,netflix.com,🎬 奈飞视频', '  - DOMAIN-SUFFIX,netflix.net,🎬 奈飞视频', '  - DOMAIN-SUFFIX,bilibili.com,📺 哔哩哔哩', '  - DOMAIN-SUFFIX,bilivideo.com,📺 哔哩哔哩', '  - DOMAIN-SUFFIX,hdslb.com,📺 哔哩哔哩', /* ROUTE_OPT_START codex-development-rules */
'  - DOMAIN,api.exchange.coinbase.com,iam5-Markets',
  '  - DOMAIN,api.kraken.com,iam5-Markets',
  ...开发工具规则().map(规则 => '  - ' + 规则),
  '  - DOMAIN-KEYWORD,openai,🤖 OpenAI', '  - DOMAIN-KEYWORD,chatgpt,🤖 OpenAI',
  '  - DOMAIN-SUFFIX,github.com,🤖 OpenAI', '  - DOMAIN-SUFFIX,githubusercontent.com,🤖 OpenAI', '  - DOMAIN-SUFFIX,github-cloud.githubusercontent.com,🤖 OpenAI', '  - DOMAIN-SUFFIX,codeload.github.com,🤖 OpenAI', '  - DOMAIN-SUFFIX,github-cloud.s3.amazonaws.com,🤖 OpenAI', '  - DOMAIN-SUFFIX,release-assets.githubusercontent.com,🤖 OpenAI', '  - DOMAIN-SUFFIX,npmjs.org,🤖 OpenAI', '  - DOMAIN-SUFFIX,yarnpkg.com,🤖 OpenAI', '  - DOMAIN-SUFFIX,pypi.org,🤖 OpenAI', '  - DOMAIN-SUFFIX,pythonhosted.org,🤖 OpenAI', '  - DOMAIN-SUFFIX,crates.io,🤖 OpenAI', '  - DOMAIN-SUFFIX,golang.org,🤖 OpenAI', '  - DOMAIN-SUFFIX,maven.apache.org,🤖 OpenAI', '  - DOMAIN-SUFFIX,gradle.org,🤖 OpenAI', '  - DOMAIN-SUFFIX,nuget.org,🤖 OpenAI', '  - DOMAIN-SUFFIX,anthropic.com,🤖 OpenAI',
/* ROUTE_OPT_END codex-development-rules */ '  - DOMAIN-SUFFIX,claude.ai,🤖 OpenAI', '  - DOMAIN-SUFFIX,perplexity.ai,🤖 OpenAI', '  - DOMAIN-SUFFIX,gemini.google.com,🤖 OpenAI', '  - RULE-SET,applications,🎯 全球直连', '  - RULE-SET,private,🎯 全球直连', '  - RULE-SET,reject,🛑 全球拦截', '  - RULE-SET,icloud,🍎 苹果服务', '  - RULE-SET,apple,🍎 苹果服务', '  - RULE-SET,google,🌐 谷歌服务', 解码64('ICAtIFJVTEUtU0VULHByb3h5LPCfmoAg6IqC54K56YCJ5oup'), '  - RULE-SET,gfw,🚀 节点选择', '  - RULE-SET,greatfire,🚀 节点选择', '  - RULE-SET,tld-not-cn,🚀 节点选择', '  - RULE-SET,direct,🎯 全球直连', '  - RULE-SET,lancidr,🎯 全球直连,no-resolve', '  - RULE-SET,cncidr,🎯 全球直连,no-resolve', '  - RULE-SET,telegramcidr,📲 电报信息,no-resolve', '  - GEOIP,LAN,🎯 全球直连,no-resolve', '  - GEOIP,CN,🎯 全球直连,no-resolve', '  - MATCH,🐟 漏网之鱼'];
  return [头部581.join('\n'), 值值580.join('\n'), '', 值值577.join('\n'), 规则值.join('\n'), 规则列表.join('\n'), ''].join('\n');
}

// 内部生成 JSON 客户端配置（完整规则集：远端镜像）
// 新版内核要把 DNS 地址拆成 type + server + path，这里按 URL 协议归一
function 拆域名系统地址(地址) {
  const 文本 = String(地址 || '').trim();
  try {
    const 网址 = new URL(文本);
    const 协议 = 网址.protocol.replace(':', '').toLowerCase();
    if (协议 === 'https' || 协议 === 'http3' || 协议 === 'h3') {
      const 输出 = { type: 'https', server: 网址.hostname };
      if (网址.port) 输出.server_port = Number(网址.port);
      if (网址.pathname && 网址.pathname !== '/' && 网址.pathname !== '/dns-query') 输出.path = 网址.pathname;
      return 输出;
    }
    if (协议 === 'tls') return { type: 'tls', server: 网址.hostname };
    if (协议 === 'quic') return { type: 'quic', server: 网址.hostname };
    if (协议 === 'udp' || 协议 === 'dns') return { type: 'udp', server: 网址.hostname };
  } catch (错误) {}
  return { type: 'udp', server: 文本.replace(/^[a-z0-9]+:\/\//i, '').split('/')[0] || '223.5.5.5' };
}

function 生成值值数据对象(链接列表573) {
  const 节点列表572 = 链接列表573.map(解析值链接).filter(数量值571 => 数量值571 && (数量值571.proto === 解码64('dmxlc3M=') || 数量值571.proto === 解码64('dHJvamFu')));
  const 域名系统值570 = 自定义域名系统 || 'https://223.5.5.5/dns-query';
/* ROUTE_OPT_START singbox-auto-candidates */
  const 出站值 = 节点列表572.map(数量值569 => 数量值569.name);
  const 自动选择候选 = 挑选自动最快节点(节点列表572.map(项 => ({ name: 项.name, server: 项.server, port: 项.port, sni: 项.sni })), 16).map(项 => 项.name);
  const 自动选择出站 = 自动选择候选.length ? 自动选择候选 : 出站值.slice(0, 8);
/* ROUTE_OPT_END singbox-auto-candidates */
  function 处理节点值出站(数量值568) {
    const 输出567 = {
      type: 数量值568.proto,
      tag: 数量值568.name,
      server: 规范化值主机(数量值568.server),
      server_port: 数量值568.port
    };
    if (数量值568.proto === 解码64('dmxlc3M=')) {
      输出567.uuid = 数量值568.uuid;
      if (数量值568.flow) 输出567.flow = 数量值568.flow;
    } else {
      输出567.password = 数量值568.password;
    }
    if (数量值568.tls) {
      输出567.tls = {
        enabled: true,
        server_name: 数量值568.sni,
        insecure: false,
        utls: {
          enabled: true,
          fingerprint: 数量值568.fp || 'chrome'
        }
      };
      if (数量值568.alpn && 数量值568.alpn.length) 输出567.tls.alpn = 数量值568.alpn;
/* ROUTE_OPT_START singbox-ech-config */
      const 单盒ECH配置568 = 是ECH配置(线路ECH配置) ? 线路ECH配置 : (是ECH配置(数量值568.ech) ? 数量值568.ech : '');
      if (单盒ECH配置568) {
        输出567.tls.ech = {
          enabled: true,
          config: [单盒ECH配置568],
          pq_signature_schemes_enabled: false,
          dynamic_record_sizing_disabled: false
        };
      }
/* ROUTE_OPT_END singbox-ech-config */
    }
    if (数量值568.network === 'ws' || 数量值568.network === 'xhttp') {
      输出567.transport = {
        type: 'ws',
        path: 数量值568.path,
        headers: {
          Host: 数量值568.host
        },
        max_early_data: 2048,
        early_data_header_name: 'Sec-WebSocket-Protocol'
      };
    } else if (数量值568.network === 'grpc') {
      输出567.transport = {
        type: 'grpc',
        service_name: 数量值568.path
      };
    }
    return 输出567;
  }

  // 远端 SRS 文件（CDN：jsDelivr 镜像）
  const 值基础值 = 'https://fastly.jsdelivr.net/gh/MetaCubeX/meta-rules-dat@sing/geo/geosite';
  const 值基础地址 = 'https://fastly.jsdelivr.net/gh/MetaCubeX/meta-rules-dat@sing/geo/geoip';
  const 值规则566 = 本地值565 => ({
    tag: `geosite-${本地值565}`,
    type: 'remote',
    format: 'binary',
    url: `${值基础值}/${本地值565}.srs`,
    download_detour: 'direct'
  });
  const 地址规则 = 本地值564 => ({
    tag: `geoip-${本地值564}`,
    type: 'remote',
    format: 'binary',
    url: `${值基础地址}/${本地值564}.srs`,
    download_detour: 'direct'
  });
  const 配置 = {
    log: {
      level: 'info',
      timestamp: true
    },
    dns: {
      // 新版内核 1.12 起 DNS 服务器改成按 type 写，旧的 address 字符串写法 1.14 已经删掉了
      servers: [{
        ...拆域名系统地址(域名系统值570),
        tag: 'remote',
        detour: 'select'
      }, {
        type: 'udp',
        tag: 'local',
        server: '223.5.5.5',
        detour: 'direct'
      }, {
        type: 'fakeip',
        tag: 'fakeip',
        inet4_range: '198.18.0.0/15',
        inet6_range: 'fc00::/18'
      }],
      // 拦广告不再靠 rcode://success 的假服务器，直接用 action: reject
      rules: [{
        rule_set: 'geosite-category-ads-all',
        action: 'reject'
      }, {
        rule_set: 'geosite-cn',
        server: 'local'
      }, {
        query_type: ['A', 'AAAA'],
        server: 'fakeip'
      }],
      strategy: 'ipv4_only'
    },
    inbounds: [{
      type: 'mixed',
      tag: 'mixed-in',
      listen: '127.0.0.1',
      listen_port: 2080
    }, {
      type: 'tun',
      tag: 'tun-in',
      interface_name: 解码64('c2luZy1ib3g='),
      address: ['172.19.0.1/30', 'fdfe:dcba:9876::1/126'],
      mtu: 9000,
      auto_route: true,
      strict_route: true,
      stack: 'mixed'
    }],
/* ROUTE_OPT_START singbox-auto-fastest */
    outbounds: [{
      type: 'urltest',
      tag: '⚡ 自动选择',
      outbounds: 自动选择出站.length ? 自动选择出站 : ['direct'],
      url: 'https://www.gstatic.com/generate_204',
      interval: '1h',
      tolerance: 50,
      idle_timeout: '30m'
    }, {
      type: 'selector',
      tag: 'select',
      outbounds: ['⚡ 自动选择', 'direct', ...出站值],
      default: '⚡ 自动选择'
    }, {
      type: 'selector',
      tag: '🪐 Antigravity',
      outbounds: ['Antigravity API', '⚡ 自动选择', 'select', 'direct', ...出站值],
      default: 'Antigravity API'
    }, ...应用探测.map(项 => ({
      type: 'urltest', tag: 项.name, url: 项.url, interval: '30m',
      tolerance: 100, idle_timeout: '30m',
      outbounds: 自动选择出站.length ? 自动选择出站.slice(0, 8) : ['direct']
    })), {
/* ROUTE_OPT_END singbox-auto-fastest */
      type: 'selector',
      tag: '🌍 国外媒体',
      outbounds: ['select', 'direct', ...出站值]
    }, {
      type: 'selector',
      tag: '📲 电报信息',
      outbounds: ['select', 'direct', ...出站值]
    }, {
      type: 'selector',
      tag: '🌐 谷歌服务',
      outbounds: ['select', 'direct', ...出站值]
    }, {
      type: 'selector',
/* ROUTE_OPT_START singbox-codex-route */
      tag: '🤖 OpenAI',
      outbounds: ['Codex API', 'select', 'direct', ...出站值],
      default: 'Codex API'
/* ROUTE_OPT_END singbox-codex-route */
    }, {
      type: 'selector',
      tag: 'Ⓜ️ 微软服务',
      outbounds: ['direct', 'select', ...出站值]
    }, {
      type: 'selector',
      tag: '🍎 苹果服务',
      outbounds: ['direct', 'select', ...出站值]
    }, {
      type: 'selector',
      tag: '📺 哔哩哔哩',
      outbounds: ['direct', 'select', ...出站值]
    }, {
      type: 'selector',
      tag: '📹 油管视频',
      outbounds: ['select', '🌍 国外媒体', 'direct', ...出站值]
    }, {
      type: 'selector',
      tag: '🎬 奈飞视频',
      outbounds: ['select', '🌍 国外媒体', 'direct', ...出站值]
    }, {
      type: 'selector',
      tag: '🎯 全球直连',
      outbounds: ['direct']
    }, {
      type: 'selector',
      tag: '🐟 漏网之鱼',
      outbounds: ['select', 'direct', ...出站值]
    }, ...节点列表572.map(处理节点值出站), {
      type: 'direct',
      tag: 'direct'
    }],
    route: {
      rule_set: [值规则566('cn'), 值规则566('private'), 值规则566('apple'), 值规则566('apple-cn'), 值规则566('microsoft'), 值规则566('microsoft@cn'), 值规则566('google'), 值规则566('telegram'), 值规则566('openai'), 值规则566('anthropic'), 值规则566('youtube'), 值规则566('netflix'), 值规则566('disney'), 值规则566('spotify'), 值规则566('tiktok'), 值规则566('twitter'), 值规则566('facebook'), 值规则566('github'), 值规则566('geolocation-!cn'), 值规则566('category-ads-all'), 地址规则('cn'), 地址规则('private'), 地址规则('telegram')],
      rules: [{
        action: 'sniff'
      }, {
        protocol: 'dns',
        action: 'hijack-dns'
      }, {
        ip_is_private: true,
        outbound: 'direct'
      }, {
        rule_set: 'geosite-category-ads-all',
        action: 'reject'
      }, {
        rule_set: 'geosite-private',
        outbound: 'direct'
      }, {
        rule_set: 'geosite-apple-cn',
        outbound: 'direct'
      }, {
        rule_set: 'geosite-microsoft@cn',
        outbound: 'direct'
      }, {
        rule_set: 'geosite-apple',
        outbound: '🍎 苹果服务'
      }, {
        rule_set: 'geosite-microsoft',
        outbound: 'Ⓜ️ 微软服务'
/* ROUTE_OPT_START singbox-development-rules */
      }, ...开发工具分流, {
        rule_set: 'geosite-openai',
/* ROUTE_OPT_END singbox-development-rules */
        outbound: '🤖 OpenAI'
      }, {
        rule_set: 'geosite-anthropic',
        outbound: '🤖 OpenAI'
      }, {
        rule_set: 'geosite-telegram',
        outbound: '📲 电报信息'
      }, {
        rule_set: 'geoip-telegram',
        outbound: '📲 电报信息'
      }, {
        rule_set: 'geosite-google',
        outbound: '🌐 谷歌服务'
      }, {
        rule_set: 'geosite-youtube',
        outbound: '🌍 国外媒体'
      }, {
        rule_set: 'geosite-netflix',
        outbound: '🌍 国外媒体'
      }, {
        rule_set: 'geosite-disney',
        outbound: '🌍 国外媒体'
      }, {
        rule_set: 'geosite-spotify',
        outbound: '🌍 国外媒体'
      }, {
        rule_set: 'geosite-tiktok',
        outbound: '🌍 国外媒体'
      }, {
        rule_set: 'geosite-twitter',
        outbound: '🌍 国外媒体'
      }, {
        rule_set: 'geosite-facebook',
        outbound: '🌍 国外媒体'
      }, {
        rule_set: 'geosite-github',
        outbound: 'select'
      }, {
        rule_set: 'geosite-geolocation-!cn',
        outbound: 'select'
      }, {
        rule_set: 'geosite-cn',
        outbound: 'direct'
      }, {
        rule_set: 'geoip-cn',
        outbound: 'direct'
      }, {
        ip_is_private: true,
        outbound: 'direct'
      }],
      final: '🐟 漏网之鱼',
      // 1.12 起出站解析域名必须显式指定用哪个 DNS，不写 1.14 会直接拒绝启动
      default_domain_resolver: {
        server: 'local'
      },
      auto_detect_interface: true
    },
    experimental: {
      cache_file: {
        enabled: true,
        store_fakeip: true
      },
      clash_api: {
        external_controller: '127.0.0.1:9090'
      }
    }
  };
  return JSON.stringify(配置, null, 2);
}

// 规则源（CDN：jsDelivr 镜像 GitHub）
const 值基础 = 解码64('aHR0cHM6Ly9mYXN0bHkuanNkZWxpdnIubmV0L2doL0FDTDRTU1IvQUNMNFNTUkBtYXN0ZXIvQ2xhc2g=');
const 值规则 = 名称563 => `${值基础}/${名称563}.list`;

// 内部生成 ini 客户端配置（完整规则集）
function 生成值值562(链接列表561) {
  const 节点列表560 = 链接列表561.map(解析值链接).filter(数量值559 => 数量值559 && 数量值559.proto === 解码64('dHJvamFu'));
  const 域名系统值558 = 自定义域名系统 || '223.5.5.5';
  const 名称列表557 = 节点列表560.map(数量值556 => 数量值556.name);
  const 行列表555 = ['[General]', 'loglevel = notify', 'internet-test-url = http://www.apple.com/library/test/success.html', 解码64('cHJveHktdGVzdC11cmwgPSBodHRwOi8vd3d3LmdzdGF0aWMuY29tL2dlbmVyYXRlXzIwNA=='), 'test-timeout = 3', `dns-server = ${域名系统值558.replace(/^https?:\/\//, '').replace(/\/.*$/, '')}, 119.29.29.29, system`, 'encrypted-dns-server = https://223.5.5.5/dns-query, https://1.12.12.12/dns-query', 'ipv6 = true', 'allow-wifi-access = false', 'wifi-access-http-port = 6152', 解码64('d2lmaS1hY2Nlc3Mtc29ja3M1LXBvcnQgPSA2MTUz'), 解码64('c2tpcC1wcm94eSA9IDEyNy4wLjAuMSwgMTkyLjE2OC4wLjAvMTYsIDEwLjAuMC4wLzgsIDE3Mi4xNi4wLjAvMTIsIGxvY2FsaG9zdCwgKi5sb2NhbCwgY2FwdGl2ZS5hcHBsZS5jb20='), 'exclude-simple-hostnames = true', 'show-error-page-for-reject = true', '', 解码64('W1Byb3h5XQ==')];
  for (const 数量值554 of 节点列表560) {
    const 服务名称指示 = 数量值554.sni;
    行列表555.push(`${数量值554.name} = ${解码64('dHJvamFu')}, ${数量值554.server}, ${数量值554.port}, password=${数量值554.password}, sni=${服务名称指示}, ws=true, ws-path=${数量值554.path}, ws-headers=Host:${数量值554.host}, skip-cert-verify=false, tfo=true`);
  }
  if (!节点列表560.length) {
    行列表555.push('Direct = direct');
  }
  行列表555.push('');
  行列表555.push(解码64('W1Byb3h5IEdyb3VwXQ=='));
  const 列表553 = 名称列表557.length ? 名称列表557.join(', ') : 'DIRECT';
/* ROUTE_OPT_START surge-auto-fastest */
  const 自动选择名 = '⚡ 自动选择';
  const 自动候选 = 挑选自动最快节点(节点列表560.map(项 => ({ name: 项.name, server: 项.server, port: 项.port, sni: 项.sni })), 16);
  const 自动名单 = 自动候选.length ? 自动候选.map(项 => 项.name).join(', ') : (名称列表557[0] || 'DIRECT');
  行列表555.push(`${自动选择名} = url-test, ${自动名单}, url=http://www.gstatic.com/generate_204, interval=3600, tolerance=50, timeout=5`);
  行列表555.push(`🚀 节点选择 = select, ${自动选择名}, 🎯 全球直连, ${列表553}`);
  行列表555.push(`🪐 Antigravity = select, ${自动选择名}, ${处理值值列表(名称列表557)}`);
/* ROUTE_OPT_END surge-auto-fastest */
  行列表555.push(`🌍 国外媒体 = select, ${处理值值列表(名称列表557)}`);
  行列表555.push(`📺 哔哩哔哩 = select, ${处理值值列表(名称列表557, {
    directFirst: true
  })}`);
  行列表555.push(`📹 油管视频 = select, ${处理值值列表(名称列表557, {
    extraGroups: ['🌍 国外媒体']
  })}`);
  行列表555.push(`🎬 奈飞视频 = select, ${处理值值列表(名称列表557, {
    extraGroups: ['🌍 国外媒体']
  })}`);
  行列表555.push(`📲 电报信息 = select, ${处理值值列表(名称列表557)}`);
  行列表555.push(`🌐 谷歌服务 = select, ${处理值值列表(名称列表557)}`);
  行列表555.push(`🤖 OpenAI = select, ${处理值值列表(名称列表557)}`);
  行列表555.push(`Ⓜ️ 微软服务 = select, ${处理值值列表(名称列表557, {
    directFirst: true
  })}`);
  行列表555.push(`🍎 苹果服务 = select, ${处理值值列表(名称列表557, {
    directFirst: true
  })}`);
  行列表555.push(`🎯 全球直连 = select, DIRECT`);
  行列表555.push(`🛑 全球拦截 = select, REJECT, DIRECT`);
  行列表555.push(`🐟 漏网之鱼 = select, ${处理值值列表(名称列表557)}`);
  行列表555.push('');
/* ROUTE_OPT_START surge-development-rules */
  行列表555.push('[Rule]');
  行列表555.push(...开发工具规则(false));
/* ROUTE_OPT_END surge-development-rules */
  行列表555.push(`RULE-SET,${值规则('LocalAreaNetwork')},🎯 全球直连`);
  行列表555.push(`RULE-SET,${值规则('UnBan')},🎯 全球直连`);
  行列表555.push(`RULE-SET,${值规则('BanAD')},🛑 全球拦截`);
  行列表555.push(`RULE-SET,${值规则('BanProgramAD')},🛑 全球拦截`);
  行列表555.push(`RULE-SET,${值规则('GoogleFCM')},🌐 谷歌服务`);
  行列表555.push(`RULE-SET,${值规则('GoogleCN')},🎯 全球直连`);
  行列表555.push(`RULE-SET,${值规则('SteamCN')},🎯 全球直连`);
  行列表555.push(`RULE-SET,${值规则('Microsoft')},Ⓜ️ 微软服务`);
  行列表555.push(`RULE-SET,${值规则('Apple')},🍎 苹果服务`);
  行列表555.push(`RULE-SET,${值规则('Telegram')},📲 电报信息`);
  行列表555.push(`RULE-SET,${值规则('OpenAi')},🤖 OpenAI`);
  行列表555.push(`RULE-SET,${值规则('Claude')},🤖 OpenAI`);
  行列表555.push(`RULE-SET,${值规则('Copilot')},🤖 OpenAI`);
  行列表555.push(`RULE-SET,${值规则('Netflix')},🌍 国外媒体`);
  行列表555.push(`RULE-SET,${值规则('YouTube')},🌍 国外媒体`);
  行列表555.push(`RULE-SET,${值规则('Disney')},🌍 国外媒体`);
  行列表555.push(`RULE-SET,${值规则('Spotify')},🌍 国外媒体`);
  行列表555.push(`RULE-SET,${值规则('TikTok')},🌍 国外媒体`);
  行列表555.push(`RULE-SET,${值规则('BiliBili')},📺 哔哩哔哩`);
  行列表555.push(`RULE-SET,${值规则(解码64('UHJveHlNZWRpYQ=='))},🌍 国外媒体`);
  行列表555.push(`RULE-SET,${值规则(解码64('UHJveHlHRldsaXN0'))},🚀 节点选择`);
  行列表555.push(`RULE-SET,${值规则('ChinaDomain')},🎯 全球直连`);
  行列表555.push(`RULE-SET,${值规则('ChinaCompanyIp')},🎯 全球直连`);
  行列表555.push(`RULE-SET,${值规则('ChinaIp')},🎯 全球直连`);
  行列表555.push('GEOIP,CN,🎯 全球直连');
  行列表555.push('FINAL,🐟 漏网之鱼,dns-failed');
  return 行列表555.join('\n');
}

// 内部生成另一类 ini 客户端配置
function 生成值值552(链接列表551) {
  const 节点列表550 = 链接列表551.map(解析值链接).filter(数量值549 => 数量值549 && (数量值549.proto === 解码64('dmxlc3M=') || 数量值549.proto === 解码64('dHJvamFu')));
  const 名称列表548 = 节点列表550.map(数量值547 => 数量值547.name);
  const 行列表546 = ['[General]', 'ip-mode = dual', `dns-server = ${(自定义域名系统 || '223.5.5.5').replace(/^https?:\/\//, '').replace(/\/.*$/, '')},119.29.29.29,system`, 'doh-server = https://223.5.5.5/dns-query, https://1.12.12.12/dns-query', 解码64('YWxsb3ctdWRwLXByb3h5ID0gdHJ1ZQ=='), 'allow-wifi-access = false', 'sni-sniffing = true', 解码64('c2tpcC1wcm94eSA9IDEyNy4wLjAuMSwxOTIuMTY4LjAuMC8xNiwxMC4wLjAuMC84LDE3Mi4xNi4wLjAvMTIsbG9jYWxob3N0LCoubG9jYWwsY2FwdGl2ZS5hcHBsZS5jb20='), 'bypass-tun = 10.0.0.0/8,100.64.0.0/10,127.0.0.0/8,169.254.0.0/16,172.16.0.0/12,192.0.0.0/24,192.0.2.0/24,192.88.99.0/24,192.168.0.0/16,198.51.100.0/24,203.0.113.0/24,224.0.0.0/4,255.255.255.255/32', '', 解码64('W1Byb3h5XQ==')];
  for (const 数量值545 of 节点列表550) {
    if (数量值545.proto === 解码64('dmxlc3M=')) {
      const 部分列表544 = [`${数量值545.server}`, `${数量值545.port}`, `udp=true`, `username=${数量值545.uuid}`, `transport=ws`, `path=${数量值545.path}`, `host=${数量值545.host}`, `over-tls=${数量值545.tls ? 'true' : 'false'}`];
      if (数量值545.tls) {
        部分列表544.push(`tls-name=${数量值545.sni}`);
        if (数量值545.alpn && 数量值545.alpn.length) 部分列表544.push(`alpn=${数量值545.alpn.join(':')}`);
        部分列表544.push(`skip-cert-verify=false`);
      }
      行列表546.push(`${数量值545.name} = ${解码64('dmxlc3M=')},${部分列表544.join(',')}`);
    } else {
      const 部分列表543 = [`${数量值545.server}`, `${数量值545.port}`, `password=${数量值545.password}`, `transport=ws`, `path=${数量值545.path}`, `host=${数量值545.host}`, `over-tls=true`, `tls-name=${数量值545.sni}`];
      if (数量值545.alpn && 数量值545.alpn.length) 部分列表543.push(`alpn=${数量值545.alpn.join(':')}`);
      部分列表543.push(`skip-cert-verify=false`);
      行列表546.push(`${数量值545.name} = ${解码64('dHJvamFu')},${部分列表543.join(',')}`);
    }
  }
  行列表546.push('');
  行列表546.push(解码64('W1Byb3h5IEdyb3VwXQ=='));
  const 列表542 = 名称列表548.length ? 名称列表548.join(',') : 'DIRECT';
/* ROUTE_OPT_START loon-auto-fastest */
  const 自动选择名 = '⚡ 自动选择';
  const 自动候选 = 挑选自动最快节点(节点列表550.map(项 => ({ name: 项.name, server: 项.server, port: 项.port, sni: 项.sni })), 16);
  const 自动名单 = 自动候选.length ? 自动候选.map(项 => 项.name).join(',') : (名称列表548[0] || 'DIRECT');
  行列表546.push(`${自动选择名} = url-test,${自动名单},url=http://www.gstatic.com/generate_204,interval=3600,tolerance=50`);
  行列表546.push(`🚀 节点选择 = select,${自动选择名},🎯 全球直连,${列表542}`);
  行列表546.push(`🪐 Antigravity = select,${自动选择名},${处理值值列表(名称列表548, { compact: true })}`);
/* ROUTE_OPT_END loon-auto-fastest */
  行列表546.push(`🌍 国外媒体 = select,${处理值值列表(名称列表548, {
    compact: true
  })}`);
  行列表546.push(`📺 哔哩哔哩 = select,${处理值值列表(名称列表548, {
    directFirst: true,
    compact: true
  })}`);
  行列表546.push(`📹 油管视频 = select,${处理值值列表(名称列表548, {
    extraGroups: ['🌍 国外媒体'],
    compact: true
  })}`);
  行列表546.push(`🎬 奈飞视频 = select,${处理值值列表(名称列表548, {
    extraGroups: ['🌍 国外媒体'],
    compact: true
  })}`);
  行列表546.push(`📲 电报信息 = select,${处理值值列表(名称列表548, {
    compact: true
  })}`);
  行列表546.push(`🌐 谷歌服务 = select,${处理值值列表(名称列表548, {
    compact: true
  })}`);
  行列表546.push(`🤖 OpenAI = select,${处理值值列表(名称列表548, {
    compact: true
  })}`);
  行列表546.push(`Ⓜ️ 微软服务 = select,${处理值值列表(名称列表548, {
    directFirst: true,
    compact: true
  })}`);
  行列表546.push(`🍎 苹果服务 = select,${处理值值列表(名称列表548, {
    directFirst: true,
    compact: true
  })}`);
  行列表546.push(`🎯 全球直连 = select,DIRECT`);
  行列表546.push(`🛑 全球拦截 = select,REJECT,DIRECT`);
  行列表546.push(`🐟 漏网之鱼 = select,${处理值值列表(名称列表548, {
    compact: true
  })}`);
  行列表546.push('');
  行列表546.push('[Remote Rule]');
  行列表546.push(`${值规则('LocalAreaNetwork')}, policy=🎯 全球直连, tag=局域网, enabled=true`);
  行列表546.push(`${值规则('BanAD')}, policy=🛑 全球拦截, tag=广告拦截, enabled=true`);
  行列表546.push(`${值规则('BanProgramAD')}, policy=🛑 全球拦截, tag=应用广告, enabled=true`);
  行列表546.push(`${值规则('GoogleCN')}, policy=🎯 全球直连, tag=GoogleCN, enabled=true`);
  行列表546.push(`${值规则('SteamCN')}, policy=🎯 全球直连, tag=SteamCN, enabled=true`);
  行列表546.push(`${值规则('Microsoft')}, policy=Ⓜ️ 微软服务, tag=微软, enabled=true`);
  行列表546.push(`${值规则('Apple')}, policy=🍎 苹果服务, tag=苹果, enabled=true`);
  行列表546.push(`${值规则('Telegram')}, policy=📲 电报信息, tag=电报, enabled=true`);
  行列表546.push(`${值规则('OpenAi')}, policy=🤖 OpenAI, tag=OpenAI, enabled=true`);
  行列表546.push(`${值规则('Netflix')}, policy=🌍 国外媒体, tag=Netflix, enabled=true`);
  行列表546.push(`${值规则('YouTube')}, policy=🌍 国外媒体, tag=YouTube, enabled=true`);
  行列表546.push(`${值规则('Disney')}, policy=🌍 国外媒体, tag=Disney, enabled=true`);
  行列表546.push(`${值规则('Spotify')}, policy=🌍 国外媒体, tag=Spotify, enabled=true`);
  行列表546.push(`${值规则('TikTok')}, policy=🌍 国外媒体, tag=TikTok, enabled=true`);
  行列表546.push(`${值规则('BiliBili')}, policy=📺 哔哩哔哩, tag=哔哩哔哩, enabled=true`);
  行列表546.push(`${值规则(解码64('UHJveHlNZWRpYQ=='))}, policy=🌍 国外媒体, tag=${解码64('5Luj55CG5aqS5L2T')}, enabled=true`);
  行列表546.push(`${值规则(解码64('UHJveHlHRldsaXN0'))}, policy=🚀 节点选择, tag=${解码64('5Luj55CG5YiX6KGo')}, enabled=true`);
  行列表546.push(`${值规则('ChinaDomain')}, policy=🎯 全球直连, tag=中国域名, enabled=true`);
  行列表546.push(`${值规则('ChinaIp')}, policy=🎯 全球直连, tag=中国IP, enabled=true`);
  行列表546.push('');
/* ROUTE_OPT_START loon-development-rules */
  行列表546.push('[Rule]');
  行列表546.push(...开发工具规则(false));
/* ROUTE_OPT_END loon-development-rules */
  行列表546.push('GEOIP,CN,🎯 全球直连');
  行列表546.push('FINAL,🐟 漏网之鱼');
  return 行列表546.join('\n');
}

// 内部生成圈叉配置（完整远端 filter 资源）
function 生成值值(链接列表541) {
  const 节点列表 = 链接列表541.map(解析值链接).filter(数量值540 => 数量值540 && (数量值540.proto === 解码64('dmxlc3M=') || 数量值540.proto === 解码64('dHJvamFu')));
  const 名称列表 = 节点列表.map(数量值539 => 数量值539.name);
  const 圈叉基础配置 = 解码64('aHR0cHM6Ly9mYXN0bHkuanNkZWxpdnIubmV0L2doL2JsYWNrbWF0cml4Ny9pb3NfcnVsZV9zY3JpcHRAbWFzdGVyL3J1bGUvUXVhbnR1bXVsdFg=');
  const 行列表538 = ['[general]', 'network_check_url=http://www.gstatic.com/generate_204', 'server_check_url=http://www.gstatic.com/generate_204', 'profile_img_url=https://fastly.jsdelivr.net/gh/byJoey/cfnew@main/snippets/logo.png', 'dns_exclusion_list=*.cmpassport.com, *.jegotrip.com.cn, *.icloud.com, *.icloud.com.cn, *.apple.com, *.weibo.com, *.qq.com', 'running_mode_trigger=filter', '', '[dns]', `server=${(自定义域名系统 || '223.5.5.5').replace(/^https?:\/\//, '').replace(/\/.*$/, '')}`, 'server=119.29.29.29', 'server=https://223.5.5.5/dns-query', 'server=https://1.12.12.12/dns-query', '', '[server_local]'];
  for (const 数量值537 of 节点列表) {
    if (数量值537.proto === 解码64('dmxlc3M=')) {
      const 部分列表536 = [`${数量值537.server}:${数量值537.port}`, `method=none`, `password=${数量值537.uuid}`, `obfs=${数量值537.tls ? 'wss' : 'ws'}`, `obfs-host=${数量值537.host}`, `obfs-uri=${数量值537.path}`];
      if (数量值537.tls) 部分列表536.push(`tls-verification=true`, `tls13=true`);
      部分列表536.push(`tag=${数量值537.name}`);
      行列表538.push(`${解码64('dmxlc3M=')}=${部分列表536.join(', ')}`);
    } else {
      const 部分列表535 = [`${数量值537.server}:${数量值537.port}`, `password=${数量值537.password}`, `over-tls=true`, `tls-host=${数量值537.sni}`, `obfs=wss`, `obfs-host=${数量值537.host}`, `obfs-uri=${数量值537.path}`, `tls-verification=true`, `tag=${数量值537.name}`];
      行列表538.push(`${解码64('dHJvamFu')}=${部分列表535.join(', ')}`);
    }
  }
  行列表538.push('');
  行列表538.push('[policy]');
  const 列表534 = 名称列表.length ? 名称列表.join(', ') : 'direct';
/* ROUTE_OPT_START qx-auto-fastest */
  const 自动选择名 = '⚡ 自动选择';
  const 自动候选 = 挑选自动最快节点(节点列表.map(项 => ({ name: 项.name, server: 项.server, port: 项.port, sni: 项.sni })), 16);
  const 自动名单 = 自动候选.length ? 自动候选.map(项 => 项.name).join(', ') : 'direct';
  行列表538.push(`url-latency-benchmark=${自动选择名}, ${自动名单}, check-interval=3600, tolerance=50, img-url=https://fastly.jsdelivr.net/gh/Koolson/Qure@master/IconSet/Color/Auto.png`);
  行列表538.push(`static=🚀 节点选择, ${自动选择名}, ${列表534}, direct, img-url=${解码64('aHR0cHM6Ly9mYXN0bHkuanNkZWxpdnIubmV0L2doL0tvb2xzb24vUXVyZUBtYXN0ZXIvSWNvblNldC9Db2xvci9Qcm94eS5wbmc=')}`);
  行列表538.push(`static=🪐 Antigravity, ${自动选择名}, ${处理值值列表(名称列表)}`);
/* ROUTE_OPT_END qx-auto-fastest */
  行列表538.push(`static=🌍 国外媒体, ${处理值值列表(名称列表)}, img-url=https://fastly.jsdelivr.net/gh/Koolson/Qure@master/IconSet/Color/ForeignMedia.png`);
  行列表538.push(`static=📺 哔哩哔哩, ${处理值值列表(名称列表, {
    directFirst: true
  })}, img-url=https://fastly.jsdelivr.net/gh/Koolson/Qure@master/IconSet/Color/bilibili.png`);
  行列表538.push(`static=📹 油管视频, ${处理值值列表(名称列表, {
    extraGroups: ['🌍 国外媒体']
  })}, img-url=https://fastly.jsdelivr.net/gh/Koolson/Qure@master/IconSet/Color/YouTube.png`);
  行列表538.push(`static=🎬 奈飞视频, ${处理值值列表(名称列表, {
    extraGroups: ['🌍 国外媒体']
  })}, img-url=https://fastly.jsdelivr.net/gh/Koolson/Qure@master/IconSet/Color/Netflix.png`);
  行列表538.push(`static=📲 电报信息, ${处理值值列表(名称列表)}, img-url=https://fastly.jsdelivr.net/gh/Koolson/Qure@master/IconSet/Color/Telegram.png`);
  行列表538.push(`static=🌐 谷歌服务, ${处理值值列表(名称列表)}, img-url=https://fastly.jsdelivr.net/gh/Koolson/Qure@master/IconSet/Color/Google.png`);
  行列表538.push(`static=🤖 OpenAI, ${处理值值列表(名称列表)}, img-url=https://fastly.jsdelivr.net/gh/Koolson/Qure@master/IconSet/Color/ChatGPT.png`);
  行列表538.push(`static=Ⓜ️ 微软服务, ${处理值值列表(名称列表, {
    directFirst: true
  })}, img-url=https://fastly.jsdelivr.net/gh/Koolson/Qure@master/IconSet/Color/Microsoft.png`);
  行列表538.push(`static=🍎 苹果服务, ${处理值值列表(名称列表, {
    directFirst: true
  })}, img-url=https://fastly.jsdelivr.net/gh/Koolson/Qure@master/IconSet/Color/Apple.png`);
  行列表538.push(`static=🎯 全球直连, direct, img-url=https://fastly.jsdelivr.net/gh/Koolson/Qure@master/IconSet/Color/Direct.png`);
  行列表538.push(`static=🛑 全球拦截, reject, direct, img-url=https://fastly.jsdelivr.net/gh/Koolson/Qure@master/IconSet/Color/Advertising.png`);
  行列表538.push(`static=🐟 漏网之鱼, ${处理值值列表(名称列表)}, img-url=https://fastly.jsdelivr.net/gh/Koolson/Qure@master/IconSet/Color/Final.png`);
  行列表538.push('');
  行列表538.push('[filter_remote]');
  行列表538.push(`${圈叉基础配置}/Lan/Lan.list, tag=局域网, force-policy=🎯 全球直连, update-interval=86400, opt-parser=false, enabled=true`);
  行列表538.push(`${圈叉基础配置}/Advertising/Advertising.list, tag=广告拦截, force-policy=🛑 全球拦截, update-interval=86400, opt-parser=false, enabled=true`);
  行列表538.push(`${圈叉基础配置}/Microsoft/Microsoft.list, tag=微软, force-policy=Ⓜ️ 微软服务, update-interval=86400, opt-parser=false, enabled=true`);
  行列表538.push(`${圈叉基础配置}/Apple/Apple.list, tag=苹果, force-policy=🍎 苹果服务, update-interval=86400, opt-parser=false, enabled=true`);
  行列表538.push(`${圈叉基础配置}/Telegram/Telegram.list, tag=电报, force-policy=📲 电报信息, update-interval=86400, opt-parser=false, enabled=true`);
  行列表538.push(`${圈叉基础配置}/Google/Google.list, tag=谷歌, force-policy=🌐 谷歌服务, update-interval=86400, opt-parser=false, enabled=true`);
  行列表538.push(`${圈叉基础配置}/OpenAI/OpenAI.list, tag=OpenAI, force-policy=🤖 OpenAI, update-interval=86400, opt-parser=false, enabled=true`);
  行列表538.push(`${圈叉基础配置}/Claude/Claude.list, tag=Claude, force-policy=🤖 OpenAI, update-interval=86400, opt-parser=false, enabled=true`);
  行列表538.push(`${圈叉基础配置}/YouTube/YouTube.list, tag=YouTube, force-policy=🌍 国外媒体, update-interval=86400, opt-parser=false, enabled=true`);
  行列表538.push(`${圈叉基础配置}/Netflix/Netflix.list, tag=Netflix, force-policy=🌍 国外媒体, update-interval=86400, opt-parser=false, enabled=true`);
  行列表538.push(`${圈叉基础配置}/Disney/Disney.list, tag=Disney, force-policy=🌍 国外媒体, update-interval=86400, opt-parser=false, enabled=true`);
  行列表538.push(`${圈叉基础配置}/Spotify/Spotify.list, tag=Spotify, force-policy=🌍 国外媒体, update-interval=86400, opt-parser=false, enabled=true`);
  行列表538.push(`${圈叉基础配置}/TikTok/TikTok.list, tag=TikTok, force-policy=🌍 国外媒体, update-interval=86400, opt-parser=false, enabled=true`);
  行列表538.push(`${圈叉基础配置}/BiliBili/BiliBili.list, tag=哔哩哔哩, force-policy=📺 哔哩哔哩, update-interval=86400, opt-parser=false, enabled=true`);
  行列表538.push(`${圈叉基础配置}/Global/Global.list, tag=全球加速, force-policy=🚀 节点选择, update-interval=86400, opt-parser=false, enabled=true`);
  行列表538.push(`${圈叉基础配置}/ChinaMax/ChinaMax.list, tag=中国直连, force-policy=🎯 全球直连, update-interval=86400, opt-parser=false, enabled=true`);
  行列表538.push('');
/* ROUTE_OPT_START qx-development-rules */
  行列表538.push('[filter_local]');
  行列表538.push(...开发工具规则(true));
/* ROUTE_OPT_END qx-development-rules */
  行列表538.push('geoip, cn, 🎯 全球直连');
  行列表538.push('final, 🐟 漏网之鱼');
  return 行列表538.join('\n');
}

// 兼容旧调用名
async function 生成值配置533(链接列表532) {
  return 生成值值589(链接列表532);
}
function 生成值配置531(链接列表530) {
  return 生成值值562(链接列表530);
}
function 生成值配置529(链接列表528) {
  return 生成值值552(链接列表528);
}
function 生成值值配置527(链接列表526) {
  return 生成值值(链接列表526);
}
function 生成值值配置(链接列表525) {
  return 生成值值数据对象(链接列表525);
}
function 生成值配置(链接列表524) {
  return btoa(链接列表524.join('\n'));
}
function 生成值2值配置(链接列表523) {
  return btoa(链接列表523.join('\n'));
}

// 全局变量存储ECH调试信息
let 加密客户端问候调试值 = '';
async function 获取加密客户端问候配置(域名522) {
  if (!启用加密客户端问候) {
    加密客户端问候调试值 = 'ECH功能已禁用';
    return null;
  }
  加密客户端问候调试值 = '';
  const 调试步骤 = [];
  try {
    // 优先使用 Google DNS 查询 cloudflare-ech.com 的 ECH 配置
    调试步骤.push('尝试使用 Google DNS 查询 cloudflare-ech.com...');
    const 加密客户端问候域名网址 = `https://v.recipes/dns/dns.google/dns-query?name=cloudflare-ech.com&type=65`;
    const 加密客户端问候响应 = await fetch(加密客户端问候域名网址, {
      headers: {
        'Accept': 'application/json'
      }
    });
    调试步骤.push(`Google DNS 响应状态: ${加密客户端问候响应.status}`);
    if (加密客户端问候响应.ok) {
      const 加密客户端问候数据 = await 加密客户端问候响应.json();
      调试步骤.push(`Google DNS 返回数据: ${JSON.stringify(加密客户端问候数据).substring(0, 200)}...`);
      if (加密客户端问候数据.Answer && 加密客户端问候数据.Answer.length > 0) {
        调试步骤.push(`找到 ${加密客户端问候数据.Answer.length} 条答案记录`);
        for (const 本地值521 of 加密客户端问候数据.Answer) {
          if (本地值521.data) {
            调试步骤.push(`解析答案数据: ${typeof 本地值521.data}, 长度: ${String(本地值521.data).length}`);
            // Google DNS 返回的数据格式可能不同，需要解析
            const 数据字符串520 = typeof 本地值521.data === 'string' ? 本地值521.data : JSON.stringify(本地值521.data);
            const 加密客户端问候值519 = 数据字符串520.match(/ech=([^\s"']+)/);
            if (加密客户端问候值519 && 加密客户端问候值519[1]) {
              加密客户端问候调试值 = 调试步骤.join('\\n') + '\\n✅ 成功从 Google DNS 获取 ECH 配置';
              return 加密客户端问候值519[1];
            }
            // 如果没有找到，尝试直接使用 data（可能是 base64 编码的）
            if (本地值521.data && !数据字符串520.includes('ech=')) {
              try {
                const 已解码518 = atob(本地值521.data);
                调试步骤.push(`尝试 base64 解码，解码后长度: ${已解码518.length}`);
                const 已解码值517 = 已解码518.match(/ech=([^\s"']+)/);
                if (已解码值517 && 已解码值517[1]) {
                  加密客户端问候调试值 = 调试步骤.join('\\n') + '\\n✅ 成功从 Google DNS (base64解码) 获取 ECH 配置';
                  return 已解码值517[1];
                }
              } catch (事件值516) {
                调试步骤.push(`base64 解码失败: ${事件值516.message}`);
              }
            }
          }
        }
      } else {
        调试步骤.push('Google DNS 未返回答案记录');
      }
    } else {
      调试步骤.push(`Google DNS 请求失败: ${加密客户端问候响应.status}`);
    }

    // 如果 cloudflare-ech.com 查询失败，尝试使用 Google DNS 查询目标域名的 HTTPS 记录
    调试步骤.push(`尝试使用 Google DNS 查询目标域名 ${域名522}...`);
    const 加密域名查询网址 = `https://v.recipes/dns/dns.google/dns-query?name=${encodeURIComponent(域名522)}&type=65`;
    const 响应515 = await fetch(加密域名查询网址, {
      headers: {
        'Accept': 'application/json'
      }
    });
    调试步骤.push(`Google DNS (目标域名) 响应状态: ${响应515.status}`);
    if (响应515.ok) {
      const 数据514 = await 响应515.json();
      调试步骤.push(`Google DNS (目标域名) 返回数据: ${JSON.stringify(数据514).substring(0, 200)}...`);
      if (数据514.Answer && 数据514.Answer.length > 0) {
        调试步骤.push(`找到 ${数据514.Answer.length} 条答案记录`);
        for (const 本地值513 of 数据514.Answer) {
          if (本地值513.data) {
            const 数据字符串 = typeof 本地值513.data === 'string' ? 本地值513.data : JSON.stringify(本地值513.data);
            const 加密客户端问候值512 = 数据字符串.match(/ech=([^\s"']+)/);
            if (加密客户端问候值512 && 加密客户端问候值512[1]) {
              加密客户端问候调试值 = 调试步骤.join('\\n') + '\\n✅ 成功从 Google DNS (目标域名) 获取 ECH 配置';
              return 加密客户端问候值512[1];
            }
            // 尝试 base64 解码
            try {
              const 已解码511 = atob(本地值513.data);
              const 已解码值 = 已解码511.match(/ech=([^\s"']+)/);
              if (已解码值 && 已解码值[1]) {
                加密客户端问候调试值 = 调试步骤.join('\\n') + '\\n✅ 成功从 Google DNS (目标域名, base64解码) 获取 ECH 配置';
                return 已解码值[1];
              }
            } catch (事件值510) {
              调试步骤.push(`base64 解码失败: ${事件值510.message}`);
            }
          }
        }
      } else {
        调试步骤.push('Google DNS (目标域名) 未返回答案记录');
      }
    } else {
      调试步骤.push(`Google DNS (目标域名) 请求失败: ${响应515.status}`);
    }

    // 如果 Google DNS 失败，尝试使用 Cloudflare DNS 作为备选
    调试步骤.push('尝试使用 Cloudflare DNS 作为备选...');
    const 云墙加密客户端问候网址 = `https://cloudflare-dns.com/dns-query?name=cloudflare-ech.com&type=65`;
    const 云墙响应 = await fetch(云墙加密客户端问候网址, {
      headers: {
        'Accept': 'application/dns-json'
      }
    });
    调试步骤.push(`Cloudflare DNS 响应状态: ${云墙响应.status}`);
    if (云墙响应.ok) {
      const 云墙数据 = await 云墙响应.json();
      调试步骤.push(`Cloudflare DNS 返回数据: ${JSON.stringify(云墙数据).substring(0, 200)}...`);
      if (云墙数据.Answer && 云墙数据.Answer.length > 0) {
        调试步骤.push(`找到 ${云墙数据.Answer.length} 条答案记录`);
        for (const 本地值509 of 云墙数据.Answer) {
          if (本地值509.data) {
            const 加密客户端问候值 = 本地值509.data.match(/ech=([^\s"']+)/);
            if (加密客户端问候值 && 加密客户端问候值[1]) {
              加密客户端问候调试值 = 调试步骤.join('\\n') + '\\n✅ 成功从 Cloudflare DNS 获取 ECH 配置';
              return 加密客户端问候值[1];
            }
          }
        }
      } else {
        调试步骤.push('Cloudflare DNS 未返回答案记录');
      }
    } else {
      调试步骤.push(`Cloudflare DNS 请求失败: ${云墙响应.status}`);
    }
    加密客户端问候调试值 = 调试步骤.join('\\n') + '\\n❌ 所有DNS查询均失败，未获取到ECH配置';
    return null;
  } catch (错误508) {
    加密客户端问候调试值 = 调试步骤.join('\\n') + '\\n❌ 获取ECH配置时发生错误: ' + 错误508.message;
    return null;
  }
}
/* ROUTE_OPT_START module */
// 线路优化的纯逻辑。订阅生成时由 _worker.js 调用，单测直接引用本文件。
// 思路借鉴 CFNext：按测速和延迟挑高质量地址、443 优先、分运营商留名额、订阅里提供自动选择最快节点。
// 主力只取 BestCF 上带运营商标签、且地址落在 Cloudflare 网段的电信、移动实测结果。
// 客户端用本 Worker 的域名做 SNI，地址不在 Cloudflare 网段时订阅里看得到也拨不通。
// 实现独立，不复制其源码。

const 内置地区代码 = ['HK', 'TW', 'JP', 'SG', 'US', 'KR'];
const 地区云墙源 = {
  HK: 'https://bestcf.pages.dev/random-region/HK/20.txt',
  TW: 'https://bestcf.pages.dev/random-region/TW/20.txt',
  JP: 'https://bestcf.pages.dev/random-region/JP/20.txt',
  SG: 'https://bestcf.pages.dev/random-region/SG/20.txt',
  US: 'https://bestcf.pages.dev/random-region/US/20.txt',
  KR: 'https://bestcf.pages.dev/random-region/KR/20.txt',
  DE: 'https://bestcf.pages.dev/random-region/DE/20.txt'
};
// BestCF 首页上带运营商标签的 Cloudflare 实测源。电信、移动是主力；联通只留少量。
// 微测、麒麟、CFYes、vvHan 都在 bestcf.pages.dev，必须按标签拆开。
// 首页上的专线和地区随机列表大多不在 Cloudflare 网段，默认不拉取。
const 主力优选源 = [
  { url: 'https://bestcf.pages.dev/uouin/all.txt', isps: ['电信', '移动', '联通'], taggedOnly: true, relay: false, maxLines: 80, limits: { 电信: 12, 移动: 12, 联通: 2 } },
  { url: 'https://bestcf.pages.dev/wetest/ipv4.txt', isps: ['电信', '移动', '联通'], taggedOnly: true, relay: false, maxLines: 40, limits: { 电信: 6, 移动: 6, 联通: 2 } },
  { url: 'https://bestcf.pages.dev/cfyes/ipv4.txt', isps: ['电信', '移动', '联通'], taggedOnly: true, relay: false, maxLines: 40, limits: { 电信: 6, 移动: 6, 联通: 2 } },
  { url: 'https://bestcf.pages.dev/vvhan/ipv4.txt', isps: ['电信', '移动'], taggedOnly: true, relay: false, maxLines: 80, limits: { 电信: 12, 移动: 12 } }
];
// 只有固定的公开名单可作为本机导出源。按地区发布的 IP 没有测速依据。
function 公开入口源(地区 = 'all', 多线 = true, 区域 = true) {
  const 列表 = [];
  if (多线) 列表.push({
    url: 'https://raw.githubusercontent.com/200111226011qw-debug/cf-ip-screener/main/result/clean-ips.txt',
    parse: 解析多线测速文本
  });
  if (区域) {
    列表.push({
      url: 'https://raw.githubusercontent.com/GuardSkill/CFOpt/main/CMCC_BJ.csv',
      parse: 解析区域测速表
    });
    for (const 代码 of ['JP', 'DE', 'US', 'SG', 'NL']) {
      if (!['all', 代码, 地区大洲(代码)].includes(地区)) continue;
      列表.push({
        url: 'https://raw.githubusercontent.com/gslege/CloudflareIP/main/' + 代码 + '.txt',
        parse: 文本 => 解析地区候选(文本, 代码, 4)
      });
    }
  }
  return 列表;
}

const 优选域名源 = 'https://bestcf.pages.dev/domain/all.txt';
const 六版优选源 = 'https://bestcf.pages.dev/cfyes/ipv6.txt';
const 运营商顺序 = ['电信', '移动', '联通', '多线', '中转', '其他'];
const 主力节拍 = ['电信', '移动', '电信', '移动', '联通', '多线', '中转', '其他'];
const 自动测速网址 = 'https://www.gstatic.com/generate_204';
const 云墙安全端口 = [443, 2053, 2083, 2087, 2096, 8443];
const 云墙明文端口 = [80, 8080, 8880, 2052, 2082, 2086, 2095];
const 云墙四版网段 = [
  '173.245.48.0/20',
  '103.21.244.0/22',
  '103.22.200.0/22',
  '103.31.4.0/22',
  '141.101.64.0/18',
  '108.162.192.0/18',
  '190.93.240.0/20',
  '188.114.96.0/20',
  '197.234.240.0/22',
  '198.41.128.0/17',
  '162.158.0.0/15',
  '104.16.0.0/13',
  '104.24.0.0/14',
  '172.64.0.0/13',
  '131.0.72.0/22'
];
const 云墙六版网段 = [
  '2400:cb00::/32',
  '2606:4700::/32',
  '2803:f800::/32',
  '2405:b500::/32',
  '2405:8100::/32',
  '2a06:98c0::/29',
  '2c0f:f248::/32'
];
// 2026-10-09 对 entryip 列表做过 TLS 握手，只留下能完成握手的地址。旧的内置直连地址握手超时，不能再当保底。
const 实测入口地址 = [
  '104.16.0.1',
  '104.17.0.1',
  '104.18.0.1',
  '104.19.0.1',
  '104.20.0.1',
  '104.21.0.1',
  '104.24.0.1',
  '104.25.0.1',
  '104.26.0.1',
  '104.27.0.1',
  '103.31.4.1',
  '108.162.192.1',
  '108.162.193.1',
  '108.162.194.1',
  '141.101.115.1',
  '141.101.120.1',
  '162.159.192.1',
  '162.159.193.1',
  '162.159.195.1',
  '172.65.0.1',
  '172.66.0.1',
  '188.114.96.1',
  '188.114.97.1',
  '188.114.98.1',
  '188.114.99.1',
  '190.93.244.1'
];
const 低延迟网段 = [
  '104.16.0.0/16',
  '104.17.0.0/16',
  '104.18.0.0/16',
  '104.19.0.0/16',
  '104.24.0.0/16',
  '104.25.0.0/16',
  '104.26.0.0/16'
];

// 只使用来源提供的机房码或地区标签。Anycast IP 段不能说明客户端会落在哪个机房。
const 优选地区表 = {
  AS: ['亚洲', 'AS'], EU: ['欧洲', 'EU'], NA: ['北美', 'NA'],
  HK: ['香港', 'AS', 'HKG'], TW: ['台湾', 'AS', 'TPE KHH'],
  JP: ['日本', 'AS', 'NRT HND KIX FUK'], SG: ['新加坡', 'AS', 'SIN'],
  KR: ['韩国', 'AS', 'ICN'], IN: ['印度', 'AS', 'BOM DEL BLR MAA HYD'],
  MY: ['马来西亚', 'AS', 'KUL'], TH: ['泰国', 'AS', 'BKK'],
  VN: ['越南', 'AS', 'HAN SGN'], PH: ['菲律宾', 'AS', 'MNL CEB'],
  ID: ['印度尼西亚', 'AS', 'CGK DPS'], AE: ['阿联酋', 'AS', 'DXB'],
  DE: ['德国', 'EU', 'FRA MUC BER HAM DUS'], GB: ['英国', 'EU', 'LHR MAN EDI'],
  NL: ['荷兰', 'EU', 'AMS'], FR: ['法国', 'EU', 'CDG MRS LYS'],
  IT: ['意大利', 'EU', 'MXP FCO'], ES: ['西班牙', 'EU', 'MAD BCN'],
  PL: ['波兰', 'EU', 'WAW'], CH: ['瑞士', 'EU', 'ZRH GVA'],
  SE: ['瑞典', 'EU', 'ARN'], FI: ['芬兰', 'EU', 'HEL'], NO: ['挪威', 'EU', 'OSL'],
  DK: ['丹麦', 'EU', 'CPH'], IE: ['爱尔兰', 'EU', 'DUB'], AT: ['奥地利', 'EU', 'VIE'],
  BE: ['比利时', 'EU', 'BRU'], CZ: ['捷克', 'EU', 'PRG'], PT: ['葡萄牙', 'EU', 'LIS'],
  US: ['美国', 'NA', 'LAX SJC SEA ORD IAD DFW ATL MIA EWR DEN BOS PDX PHX SFO LAS MSP HNL IAH'],
  CA: ['加拿大', 'NA', 'YVR YYZ YUL YYC'], MX: ['墨西哥', 'NA', 'MEX QRO']
};
const 地区中文 = {};
const 地区索引 = new Map();
for (const [码, [名称, , 机房 = '']] of Object.entries(优选地区表)) {
  地区中文[码] = 名称;
  for (const 项 of [码, 名称, ...机房.split(' ')]) if (项) 地区索引.set(项, 码);
}

function 地区大洲(值) {
  const 码 = 地区索引.get(String(值 || '').trim().toUpperCase());
  return 优选地区表[码]?.[1] || '';
}

function 开关值(值, 默认启用 = false) {
  if (值 === undefined || 值 === null || 值 === '') return 默认启用;
  if (值 === true || 值 === false) return 值;
  const 文本 = String(值).trim().toLowerCase();
  if (文本 === 'yes' || 文本 === 'true' || 文本 === '1' || 文本 === 'on') return true;
  if (文本 === 'no' || 文本 === 'false' || 文本 === '0' || 文本 === 'off') return false;
  return 默认启用;
}

function 整理数量(值, 默认值 = 36) {
  const 数字 = parseInt(值, 10);
  if (!Number.isFinite(数字)) return 默认值;
  return Math.min(120, Math.max(8, 数字));
}

function 整理六版策略(值) {
  const 文本 = String(值 || 'off').trim().toLowerCase();
  return ['off', 'backup', 'mix'].includes(文本) ? 文本 : 'off';
}

function 整理地区(值) {
  const 文本 = String(值 || 'all').trim().toUpperCase();
  return 地区索引.get(文本) || 'all';
}

// OPT_POOL 的片段只在本地标记测速运营商和地区，不转发给远端。
function 解析优选源(值) {
  try {
    const 网址 = new URL(String(值).trim());
    if (网址.protocol !== 'https:' || 网址.username || 网址.password) return null;
    const 主机 = 网址.hostname.toLowerCase().replace(/^\[|\]$|\.$/g, '');
    const 种类 = 地址种类(主机);
    if (种类 === 'domain') {
      if (/\.(localhost|local|internal)$/.test(主机)) return null;
    } else {
      if (!是公网地址(主机)) return null;
      if (种类 === 'v6' && !位于六版网段(主机, '2000::/3')) return null;
    }
    const [标签, 区域] = decodeURIComponent(网址.hash.slice(1)).split('@');
    const isp = ['电信', '移动', '联通', '多线'].includes(标签) ? 标签 : '';
    const region = 整理地区(isp ? 区域 : 标签);
    网址.hash = '';
    return region === 'all' ? { url: 网址.href, isp } : { url: 网址.href, isp, region };
  } catch (错误) {
    return null;
  }
}

function 是安全优选网址(值) {
  return !!解析优选源(值);
}

function 解析独立入口配置(值, 当前域名 = '') {
  const 当前 = String(当前域名 || '').trim().toLowerCase();
  const 唯一标识 = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  const 结果 = [];
  const 已见 = new Set();
  for (const 原项 of String(值 || '').split(/[\n,;]+/)) {
    const 文本 = 原项.trim();
    if (!文本) continue;
    try {
      const 网址 = new URL(文本);
      const 域名 = 网址.hostname.toLowerCase().replace(/^\[|\]$/g, '');
      const 用户 = decodeURIComponent(网址.pathname.split('/').filter(Boolean)[0] || '').toLowerCase();
      if (网址.protocol !== 'https:' || 地址种类(域名) !== 'domain' || 域名 === 当前 || !唯一标识.test(用户)) continue;
      const 键 = `${域名}|${用户}`;
      if (已见.has(键)) continue;
      已见.add(键);
      const 标签 = decodeURIComponent(网址.hash.slice(1)).replace(/[\r\n|]/g, '').trim().slice(0, 24);
      结果.push({ domain: 域名, uuid: 用户, name: 标签 || `独立入口${结果.length + 1}` });
      if (结果.length >= 2) break;
    } catch (错误) {}
  }
  return 结果;
}

function 整理兜底池(值) {
  const 来源 = new Map();
  for (const 行 of String(值 || '').split(/[\n,;]+/)) {
    const 项 = 解析优选源(行);
    if (!项 || 来源.has(项.url)) continue;
    来源.set(项.url, 行.trim());
    if (来源.size >= 6) break;
  }
  return [...来源.values()];
}

function 整理线路选项(输入 = {}) {
  const ipv4 = 开关值(输入.ipv4, true);
  const ipv6 = 开关值(输入.ipv6, false);
  return {
    enabled: 开关值(输入.opt, true),
    limit: 整理数量(输入.optLimit, 36),
    probe: 开关值(输入.optProbe, false),
    balance: 开关值(输入.optBalance, false),
    anchor: 开关值(输入.optAnchor, true),
    merge: 开关值(输入.optMerge, false),
    v6policy: 整理六版策略(输入.v6policy),
    region: 整理地区(输入.optRegion),
    ipv4: ipv4 || !ipv6,
    ipv6,
    mobile: 开关值(输入.ispMobile, true),
    unicom: 开关值(输入.ispUnicom, true),
    telecom: 开关值(输入.ispTelecom, true),
    pool: 整理兜底池(输入.optPool)
  };
}

function 内置地区源(地区) {
  return 地区云墙源[地区] || '';
}

function 规范云墙端口(端口, 保留原样 = false) {
  const 值 = Number(端口) || 443;
  if (保留原样) return 值 > 0 && 值 <= 65535 ? 值 : 443;
  if (云墙安全端口.includes(值) || 云墙明文端口.includes(值)) return 值;
  return 443;
}

function 展开六版(地址) {
  const 文本 = String(地址 || '').trim().toLowerCase();
  if (!文本 || 文本.includes('.')) return null;
  const 左右 = 文本.split('::');
  if (左右.length > 2) return null;
  const 解析 = 段 => 段 ? 段.split(':').filter(Boolean) : [];
  const 左 = 解析(左右[0]);
  const 右 = 左右.length === 2 ? 解析(左右[1]) : [];
  if (左右.length === 1 && 左.length !== 8) return null;
  const 缺 = 8 - 左.length - 右.length;
  if (缺 < 0) return null;
  const 段 = 左.concat(Array(缺).fill('0'), 右);
  const 数 = 段.map(项 => (/^[0-9a-f]{1,4}$/.test(项) ? parseInt(项, 16) : NaN));
  if (数.length !== 8 || 数.some(项 => Number.isNaN(项))) return null;
  return 数;
}

function 位于六版网段(地址, 网段) {
  const [基址, 掩码文本] = String(网段 || '').split('/');
  const 掩码 = Number(掩码文本);
  const 甲 = 展开六版(地址);
  const 乙 = 展开六版(基址);
  if (!甲 || !乙 || !Number.isFinite(掩码)) return false;
  let 剩余 = 掩码;
  for (let 索引 = 0; 索引 < 8 && 剩余 > 0; 索引++) {
    const 位 = Math.min(16, 剩余);
    const 遮 = 位 === 16 ? 0xffff : ((0xffff << (16 - 位)) & 0xffff);
    if ((甲[索引] & 遮) !== (乙[索引] & 遮)) return false;
    剩余 -= 位;
  }
  return true;
}

function 位于云墙网段(地址) {
  const 种类 = 地址种类(地址);
  if (种类 === 'v4') return 云墙四版网段.some(网段 => 地址位于网段(地址, 网段));
  if (种类 === 'v6') return 云墙六版网段.some(网段 => 位于六版网段(地址, 网段));
  return false;
}

function 是公网地址(地址) {
  const 种类 = 地址种类(地址);
  if (种类 === 'v6') {
    const 段 = 展开六版(地址);
    if (!段) return false;
    if (段.every(节 => 节 === 0)) return false;
    if (段[0] === 0 && 段.slice(1, 7).every(节 => 节 === 0) && 段[7] === 1) return false;
    if (段[0] >= 0xfe80 && 段[0] <= 0xfebf) return false;
    if ((段[0] & 0xfe00) === 0xfc00) return false;
    if ((段[0] & 0xff00) === 0xff00) return false;
    return true;
  }
  if (种类 !== 'v4') return false;
  const 段 = 地址.split('.').map(Number);
  const [甲, 乙] = 段;
  if (段.some(节 => 节 > 255) || 甲 === 0 || 甲 === 10 || 甲 === 127 || 甲 >= 224) return false;
  if (甲 === 100 && 乙 >= 64 && 乙 <= 127) return false;
  if (甲 === 169 && 乙 === 254) return false;
  if (甲 === 172 && 乙 >= 16 && 乙 <= 31) return false;
  if (甲 === 192 && (乙 === 168 || 乙 === 0)) return false;
  if (甲 === 198 && (乙 === 18 || 乙 === 19 || 乙 === 51)) return false;
  if (甲 === 203 && 乙 === 0) return false;
  return true;
}

function 可拨号节点(节点) {
  if (!节点 || !节点.ip || !节点.kind) return false;
  if (节点.kind === 'domain') return true;
  if (!是公网地址(节点.ip)) return false;
  if (节点.pinned) return true;
  return 位于云墙网段(节点.ip);
}

function 稳定可下发(节点) {
  if (!节点 || !节点.ip) return false;
  if (节点.kind === 'domain') return true;
  if (节点.tier === 5) return false;
  if (!可拨号节点(节点)) return false;
  if ((Number(节点.failureStreak) || 0) >= 2) return false;
  if (节点.edgeStatus && 节点.edgeStatus !== 'ok') return false;
  return true;
}

function 运营商名(节点) {
  const 名 = String((节点 && 节点.isp) || '');
  if (名.includes('移动')) return '移动';
  if (名.includes('联通')) return '联通';
  if (名.includes('电信')) return '电信';
  if (名.includes('多线')) return '多线';
  if (节点 && (节点.relay || 节点.region)) return '中转';
  return '其他';
}

function 分组键(节点) {
  if (!节点 || 节点.kind === 'domain') return '域名';
  if (节点.pinned) return '自定义';
  if (节点.relay) return `中转:${节点.region || 节点.isp || 'XX'}`;
  return 运营商名(节点);
}

function 社区节点(节点) {
  return !!(节点 && 节点.tier !== 5 && (节点.sourced || 节点.relay || 节点.pinned || 节点.latency != null || 节点.speed > 0));
}

function 地址种类(地址) {
  const 文本 = String(地址 || '').trim();
  if (!文本 || 文本.includes('/') || /\s/.test(文本)) return '';
  if (文本.includes(':')) {
    if (!/^[0-9a-fA-F:]+$/.test(文本) || !文本.includes(':')) return '';
    return 'v6';
  }
  if (/^(?:\d{1,3}\.){3}\d{1,3}$/.test(文本) && 文本.split('.').every(节 => Number(节) <= 255)) return 'v4';
  if (/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/i.test(文本)) return 'domain';
  return '';
}

function 节点键(节点) {
  return `${节点.ip}|${节点.port || 443}`;
}

function 识别地区(文本) {
  const 原文 = String(文本 || '').trim();
  if (!原文) return null;
  let 码 = 地区索引.get(原文.toUpperCase());
  if (!码) {
    for (const 项 of 原文.match(/\b[A-Z]{2,3}\b/g) || []) {
      码 = 地区索引.get(项);
      if (码) break;
    }
  }
  if (!码) 码 = Object.keys(地区中文).find(项 => 原文.includes(地区中文[项]));
  return 码 ? { 名: 地区中文[码], 码 } : null;
}

function 识别线路(文本) {
  const 原文 = String(文本 || '');
  if (原文.includes('移动')) return '移动';
  if (原文.includes('联通')) return '联通';
  if (原文.includes('电信')) return '电信';
  if (原文.includes('多线') || /\bBGP\b/i.test(原文)) return '多线';
  return '';
}

function 切出地址(文本) {
  let 剩余 = String(文本 || '').trim();
  if (!剩余) return null;
  if (剩余.startsWith('[')) {
    const 右 = 剩余.indexOf(']');
    if (右 < 0) return null;
    const 地址 = 剩余.slice(1, 右);
    const 尾部 = 剩余.slice(右 + 1);
    if (尾部 && !/^:\d+$/.test(尾部)) return null;
    return { address: 地址, port: 尾部 ? parseInt(尾部.slice(1), 10) : null };
  }
  const 冒号 = 剩余.lastIndexOf(':');
  if (冒号 > 0 && /^\d+$/.test(剩余.slice(冒号 + 1)) && !剩余.slice(0, 冒号).includes(':')) {
    return { address: 剩余.slice(0, 冒号), port: parseInt(剩余.slice(冒号 + 1), 10) };
  }
  return { address: 剩余, port: null };
}

function 解析优选行(行, 配置 = {}) {
  let 文本 = String(行 || '').replace(/^\uFEFF/, '').trim();
  if (!文本 || 文本.startsWith('#') || 文本.startsWith('<') || /^https?:\/\//i.test(文本)) return null;
  let 备注 = '';
  const 井号 = 文本.indexOf('#');
  if (井号 >= 0) {
    备注 = 文本.slice(井号 + 1).trim();
    文本 = 文本.slice(0, 井号).trim();
  }
  const 地址段 = 切出地址(文本);
  if (!地址段) return null;
  const 种类 = 地址种类(地址段.address);
  if (!种类) return null;
  const 端口 = 地址段.port && 地址段.port > 0 && 地址段.port <= 65535 ? 地址段.port : 443;
  const 地区 = 识别地区(备注) || 识别地区(配置.fallbackRegion);
  const 来源线路 = 配置.fallbackRegion && (识别线路(配置.fallbackName) || '多线');
  const 线路 = 识别线路(备注) || 来源线路;
  const 延迟匹配 = 备注.match(/(\d+(?:\.\d+)?)\s*ms/i);
  const 速度值 = 解析速度(备注);
  const 偏向地区 = 配置.prefer === 'region';
  const 名称 = (偏向地区 ? (地区 && 地区.名) || 线路 : 线路 || (地区 && 地区.名)) || 配置.fallbackName || '优选IP';
  return {
    ip: 地址段.address,
    port: 端口,
    isp: 名称,
    tier: 配置.tier == null ? 1 : 配置.tier,
    kind: 种类,
    latency: 延迟匹配 ? Number(延迟匹配[1]) : null,
    speed: 速度值,
    region: 地区 ? 地区.码 : ''
  };
}

function 解析速度(备注) {
  const 文本 = String(备注 || '');
  const 比特 = 文本.match(/(\d+(?:\.\d+)?)\s*mbps\b/i);
  if (比特) return Math.round((Number(比特[1]) / 8) * 100) / 100;
  const 字节 = 文本.match(/(\d+(?:\.\d+)?)\s*mb\/s\b/i);
  if (字节) return Number(字节[1]);
  const 简写 = 文本.match(/(\d+(?:\.\d+)?)\s*m(?=\s|\]|\)|$)/i);
  return 简写 ? Number(简写[1]) : 0;
}

function 实测高速节点(ip, latency, speed, isp, 机房, tier = 1) {
  if (!Number.isFinite(speed) || speed < 1 || !Number.isFinite(latency) || latency <= 0) return null;
  if (!位于云墙网段(ip)) return null;
  const kind = 地址种类(ip);
  if (kind === 'v4' && ip.split('.').some(段 => String(Number(段)) !== 段)) return null;
  return { ip, port: 443, isp, kind, tier, speed, latency, sourced: true, region: 识别地区(机房)?.码 || '' };
}

// 仅解析指定的测速格式，不传递外部名称、域名或其他配置。每个 /24 只取最快的一个。
function 解析多线测速文本(文本) {
  const 最快 = new Map();
  const 格式 = /^((?:\d{1,3}\.){3}\d{1,3}):443#CF筛选\s*\|\s*(\d+(?:\.\d+)?)ms\s*\|\s*丢包0(?:\.0+)?%\s*\|\s*速度(\d+(?:\.\d+)?)MB\/s\s*(?:\||$)/;
  for (const 行 of String(文本 || '').split(/\r?\n/, 200)) {
    const 项 = 行.trim().match(格式);
    if (!项) continue;
    const 机房 = 行.match(/\|\s*机房([A-Z]{3})\s*(?:\||$)/)?.[1];
    const 节点 = 实测高速节点(项[1], Number(项[2]), Number(项[3]), '多线', 机房);
    if (!节点) continue;
    const 键 = 四版前缀(节点.ip);
    if (!最快.has(键) || 比较优选(节点, 最快.get(键)) < 0) 最快.set(键, 节点);
  }
  return 按洲交错([...最快.values()].sort(比较优选)).slice(0, 12);
}

// 按地区发布的纯 IP 名单没有下载测速，独立作为候选，绝不采纳外部名称、速度或自定义端口。
function 解析地区候选(文本, 地区, 数量 = 4) {
  const region = 整理地区(地区);
  if (region === 'all') return [];
  const 上限 = Math.min(12, Math.max(0, Math.floor(Number(数量) || 0)));
  const 结果 = new Map();
  for (const 行 of String(文本 || '').split(/\r?\n/, 500)) {
    if (结果.size >= 上限) break;
    const 项 = 行.trim().match(/^((?:\d{1,3}\.){3}\d{1,3})(?::443)?(?:#(.*))?$/);
    if (!项) continue;
    const ip = 项[1];
    if (!位于云墙网段(ip) || ip.split('.').some(段 => String(Number(段)) !== 段)) continue;
    const 标记 = 识别地区(项[2])?.码;
    if (标记 && 标记 !== region && 地区大洲(标记) !== region) continue;
    const 前缀 = 四版前缀(ip);
    if (!结果.has(前缀)) 结果.set(前缀, {
      ip, kind: 'v4', port: 443, isp: '多线', tier: 3, region: 标记 || region,
      speed: 0, latency: null, sourced: true
    });
  }
  return [...结果.values()];
}

// CloudflareSpeedTest result.csv 的列均为简单标量。按表头认列，避免把 Mbps 当作 MB/s。
function 测速字段(行) {
  return 行.split(',').map(值 => 值.trim().replace(/^"([^"]*)"$/, '$1'));
}

function 测速表头(行) {
  if (!行.includes(',')) return null;
  const 列 = 测速字段(行).map(值 => 值.replace(/\s+/g, '').toLowerCase());
  const 寻列 = (...名称) => 列.findIndex(值 => 名称.includes(值));
  const ip = 寻列('ip地址', 'ipaddress', 'ip');
  const loss = 寻列('丢包率', 'lossrate', 'packetloss');
  const latency = 寻列('平均延迟', '平均延迟(ms)', 'avglatency', 'avglatency(ms)', 'averagelatency');
  const speed = 寻列('下载速度(mb/s)', 'downloadspeed(mb/s)');
  const colo = 寻列('地区码', '数据中心', 'datacenter', 'colo');
  const port = 寻列('端口', 'port');
  const tls = 寻列('tls');
  if ([ip, loss, latency, speed].some(索引 => 索引 < 0)) return null;
  return { ip, loss, latency, speed, colo, port, tls, width: 列.length };
}

function 解析测速行(行, 表头, 配置) {
  const 列 = 测速字段(行);
  if (列.length !== 表头.width) return null;
  if (表头.tls >= 0 && 列[表头.tls].toLowerCase() !== 'true') return null;
  const port = 表头.port < 0 ? 443 : Number(列[表头.port]);
  if (!云墙安全端口.includes(port) || (表头.port >= 0 && String(port) !== 列[表头.port])) return null;
  if (port !== 443 && 表头.tls < 0) return null;
  const ip = 列[表头.ip];
  if (!/^0(?:\.0+)?%?$/.test(列[表头.loss])) return null;
  const 读取数值 = 值 => /^\d+(?:\.\d+)?$/.test(值) ? Number(值) : NaN;
  const speed = 读取数值(列[表头.speed]);
  const latency = 读取数值(列[表头.latency]);
  const isp = ['电信', '移动', '联通', '多线'].includes(配置.fallbackName) ? 配置.fallbackName : '多线';
  const 机房 = 列[表头.colo] || 配置.fallbackRegion;
  const 节点 = 实测高速节点(ip, latency, speed, isp, 机房, 配置.tier);
  return 节点 && { ...节点, port };
}

// 公开测速列表必须包含可核对的端口、TLS 和机房。每个 /24 仅留一个有效的 IP + 实测端口组合。
function 解析区域测速表(文本) {
  const 行 = String(文本 || '').trim().split(/\r?\n/, 500);
  const 表头 = 测速表头(行[0]);
  if (!表头 || [表头.colo, 表头.port, 表头.tls].some(位置 => 位置 < 0)) return [];
  const 最快 = new Map();
  for (const 记录 of 行.slice(1)) {
    const 节点 = 解析测速行(记录, 表头, {});
    if (!节点 || 节点.kind !== 'v4' || !地区大洲(节点.region)) continue;
    const 键 = 四版前缀(节点.ip);
    if (!最快.has(键) || 比较优选(节点, 最快.get(键)) < 0) 最快.set(键, 节点);
  }
  return 按洲交错([...最快.values()].sort(比较优选)).slice(0, 12);
}

function 解析优选文本(文本, 配置 = {}) {
  const 上限 = 配置.maxLines || 80;
  const 结果 = [];
  const 行列表 = String(文本 || '').trim().split(/\r?\n/);
  const 表头 = 测速表头(行列表[0]);
  for (let 索引 = 表头 ? 1 : 0; 索引 < 行列表.length; 索引++) {
    if (结果.length >= 上限) break;
    const 行 = 行列表[索引];
    const 节点 = 表头 ? 解析测速行(行, 表头, 配置) : 解析优选行(行, 配置);
    if (节点) 结果.push(节点);
  }
  return 结果;
}

function 比较优选(甲, 乙) {
  const 甲失败串 = Math.max(0, Number(甲.failureStreak) || 0);
  const 乙失败串 = Math.max(0, Number(乙.failureStreak) || 0);
  const 甲等级 = (甲.tier || 0) + (甲失败串 >= 3 ? 2 : 甲失败串 ? 1 : 0);
  const 乙等级 = (乙.tier || 0) + (乙失败串 >= 3 ? 2 : 乙失败串 ? 1 : 0);
  if (甲等级 !== 乙等级) return 甲等级 - 乙等级;
  const 甲样本 = (Number(甲.successes) || 0) + (Number(甲.failures) || 0);
  const 乙样本 = (Number(乙.successes) || 0) + (Number(乙.failures) || 0);
  if (甲样本 >= 2 || 乙样本 >= 2) {
    const 甲率 = 历史成功率(甲);
    const 乙率 = 历史成功率(乙);
    if (甲率 !== 乙率) return 乙率 - 甲率;
  }
  const 甲速 = Number(甲.speed) || 0;
  const 乙速 = Number(乙.speed) || 0;
  if ((甲速 >= 1) !== (乙速 >= 1)) return 甲速 >= 1 ? -1 : 1;
  if (甲速 > 0 && 乙速 > 0 && 甲速 !== 乙速) return 乙速 - 甲速;
  const 甲延迟 = 甲.latency == null ? 1e9 : 甲.latency;
  const 乙延迟 = 乙.latency == null ? 1e9 : 乙.latency;
  if (甲延迟 !== 乙延迟) return 甲延迟 - 乙延迟;
  if (甲速 !== 乙速) return 乙速 - 甲速;
  const 甲口 = Number(甲.port) === 443 ? 0 : 1;
  const 乙口 = Number(乙.port) === 443 ? 0 : 1;
  return 甲口 - 乙口;
}

function 历史成功率(节点) {
  const 成功 = Math.max(0, Number(节点 && 节点.successes) || 0);
  const 失败 = Math.max(0, Number(节点 && 节点.failures) || 0);
  // Beta(1,1) 平滑，避免只有一次成功的新节点立刻压过长期稳定节点。
  return (成功 + 1) / (成功 + 失败 + 2);
}

function 更新测活历史(列表, 旧列表 = [], 现在 = Date.now()) {
  const 历史 = new Map((旧列表 || []).filter(Boolean).map(节点 => [节点键(节点), 节点]));
  return (列表 || []).map(节点 => {
    if (!节点) return 节点;
    const 旧 = 历史.get(节点键(节点)) || {};
    let successes = Math.max(0, Number(旧.successes) || 0);
    let failures = Math.max(0, Number(旧.failures) || 0);
    let failureStreak = Math.max(0, Number(旧.failureStreak) || 0);
    let lastSuccessAt = Math.max(0, Number(旧.lastSuccessAt) || 0);
    let lastFailureAt = Math.max(0, Number(旧.lastFailureAt) || 0);
    if (节点.edgeStatus === 'ok') {
      successes = Math.min(255, successes + 1);
      failureStreak = 0;
      lastSuccessAt = 现在;
    } else if (节点.edgeStatus === 'dead' || 节点.edgeStatus === 'timeout') {
      failures = Math.min(255, failures + 1);
      failureStreak = Math.min(15, failureStreak + 1);
      lastFailureAt = 现在;
    }
    return { ...节点, successes, failures, failureStreak, lastSuccessAt, lastFailureAt };
  });
}

function 挑选电信大带宽节点(列表, 数量 = 6) {
  const 上限 = Math.max(1, Math.min(12, Number(数量) || 6));
  const 电信 = (列表 || []).filter(节点 => 节点 && 运营商名(节点) === '电信' && 节点.kind !== 'domain');
  const 可用 = 电信.filter(节点 => (Number(节点.failureStreak) || 0) < 3);
  const 有速度 = 可用.filter(节点 => Number(节点.speed) > 0);
  const 候选 = (有速度.length ? 有速度 : 可用.length ? 可用 : 电信).slice();
  候选.sort((甲, 乙) => {
    const 率差 = 历史成功率(乙) - 历史成功率(甲);
    const 甲样本 = (Number(甲.successes) || 0) + (Number(甲.failures) || 0);
    const 乙样本 = (Number(乙.successes) || 0) + (Number(乙.failures) || 0);
    if ((甲样本 >= 2 || 乙样本 >= 2) && 率差) return 率差;
    if ((乙.speed || 0) !== (甲.speed || 0)) return (乙.speed || 0) - (甲.speed || 0);
    return 比较优选(甲, 乙);
  });
  return 候选.slice(0, 上限);
}

function 四版前缀(地址) {
  const 段 = String(地址 || '').split('.');
  if (段.length !== 4 || 段.some(节 => !/^\d{1,3}$/.test(节))) return String(地址 || '');
  return 段.slice(0, 3).join('.');
}

// 保留每个大洲原有的速度与可靠性排序，地区未知的地址自成一组。
function 按洲交错(列表) {
  const 分组 = new Map();
  for (const 节点 of 列表) {
    const 洲 = 地区大洲(节点.region);
    if (!分组.has(洲)) 分组.set(洲, []);
    分组.get(洲).push(节点);
  }
  if (分组.size < 2) return 列表;
  const 结果 = [];
  for (let 轮 = 0; 结果.length < 列表.length; 轮++) {
    for (const 组 of 分组.values()) if (组[轮]) 结果.push(组[轮]);
  }
  return 结果;
}

// 先给尚未覆盖的大洲各留一个席位，其余位置仍按运营商节拍填充。
// 订阅转成客户端配置后只剩下名称，读取本地生成的地区后缀。
function 大洲留位(列表, 已选 = []) {
  const 已覆盖 = new Set(已选.map(节点 => 地区大洲(节点.region)).filter(Boolean));
  const 代表 = new Map();
  for (const 节点 of 列表) {
    const 地区 = 节点.region || String(节点.name || '').match(/(?:^|-)(亚洲|欧洲|北美)(?:·|-|$)/)?.[1];
    const 洲 = 地区大洲(地区);
    if (!洲 || 已覆盖.has(洲)) continue;
    const 原有 = 代表.get(洲);
    if (!原有 || 比较优选(节点, 原有) < 0) 代表.set(洲, 节点);
  }
  if (!代表.size || 代表.size + 已覆盖.size < 2) return 列表;
  const 优先 = new Set([...代表.values()].sort(比较优选));
  return [...优先, ...列表.filter(节点 => !优先.has(节点))];
}

function 分散优选(列表, 数量 = 8) {
  const 上限 = Math.max(1, Math.min(40, Number(数量) || 8));
  const 排序 = (列表 || []).filter(Boolean).slice().sort(比较优选);
  const 已见 = new Set();
  const 先 = [];
  const 后 = [];
  for (const 节点 of 排序) {
    const 前缀 = 四版前缀(节点.ip);
    if (!已见.has(前缀)) {
      已见.add(前缀);
      先.push(节点);
    } else {
      后.push(节点);
    }
  }
  return 按洲交错(先.concat(后)).slice(0, 上限);
}

function 整理运营商优选节点(列表, 配置 = {}) {
  const 目标 = 配置.isp || '电信';
  const 只收标签 = !!配置.taggedOnly;
  const 是中转源 = !!配置.relay;
  const 上限 = Math.max(1, Math.min(40, Number(配置.limit) || 12));
  const 过滤 = (列表 || [])
    .filter(节点 => 节点 && 节点.kind === 'v4' && (!只收标签 || 运营商名(节点) === 目标))
    .map(节点 => {
      const 外部中转 = 是中转源 && !位于云墙网段(节点.ip);
      const 地区名 = 节点.region ? 地区中文[节点.region] || 节点.region : '';
      return {
        ...节点,
        isp: 是中转源 ? `${目标}中转${地区名 ? `·${地区名}` : ''}` : 目标,
        sourced: true,
        relay: 外部中转 || !!节点.relay
      };
    })
    .sort(比较优选);
  return 分散优选(过滤, 上限);
}

function 整理电信优选节点(列表, 配置 = {}) {
  return 整理运营商优选节点(列表, { ...配置, isp: '电信' });
}

function 挑选自动测速节点(列表, 数量 = 12) {
  const 上限 = Math.max(1, Math.min(24, Number(数量) || 12));
  const 分组 = new Map();
  for (const 节点 of 列表 || []) {
    if (!节点 || !节点.name) continue;
    const 键 = String(节点.sni || 节点.host || 节点.server || 'default').toLowerCase();
    if (!分组.has(键)) 分组.set(键, []);
    分组.get(键).push(节点);
  }
  const 组 = [...分组.values()];
  const 结果 = [];
  const 已见 = new Set();
  const 已见线路 = new Set();
  let 轮次 = 0;
  while (结果.length < 上限 && 组.some(节点列 => 节点列.length > 轮次)) {
    for (const 节点列 of 组) {
      const 节点 = 节点列[轮次];
      if (!节点 || 已见.has(节点.name)) continue;
      const 线路键 = 节点.server
        ? `${String(节点.server).toLowerCase()}|${节点.port || 443}|${String(节点.sni || 节点.host || '').toLowerCase()}`
        : `name|${节点.name}`;
      if (已见线路.has(线路键)) continue;
      已见.add(节点.name);
      已见线路.add(线路键);
      结果.push(节点);
      if (结果.length >= 上限) break;
    }
    轮次++;
  }
  return 结果;
}

function 挑选自动最快节点(列表, 数量 = 8) {
  const 上限 = Math.max(1, Math.min(16, Number(数量) || 8));
  const 分组 = new Map([['电信', []], ['移动', []], ['联通', []], ['其他', []]]);
  const 已见线路 = new Set();
  for (const 节点 of 列表 || []) {
    if (!节点 || !节点.name) continue;
    const 线路键 = 节点.server
      ? `${String(节点.server).toLowerCase()}|${节点.port || 443}|${String(节点.sni || 节点.host || '').toLowerCase()}`
      : `name|${节点.name}`;
    if (已见线路.has(线路键)) continue;
    已见线路.add(线路键);
    const 名 = String(节点.name);
    const 类别 = 名.includes('电信') ? '电信' : 名.includes('移动') ? '移动' : 名.includes('联通') ? '联通' : '其他';
    分组.get(类别).push(节点);
  }
  const 节拍 = ['电信', '移动', '电信', '移动', '联通', '其他'];
  const 结果 = [];
  const 已见名 = new Set();
  for (;;) {
    let 有 = false;
    for (const 类别 of 节拍) {
      const 列 = 分组.get(类别);
      while (列.length && 已见名.has(列[0].name)) 列.shift();
      if (!列.length) continue;
      const 节点 = 列.shift();
      已见名.add(节点.name);
      结果.push(节点);
      有 = true;
    }
    if (!有) break;
  }
  return 大洲留位(结果).slice(0, 上限);
}

function 合并去重(列表) {
  const 表 = new Map();
  for (const 节点 of 列表 || []) {
    if (!节点 || !节点.ip) continue;
    const 键 = 节点键(节点);
    const 已有 = 表.get(键);
    if (!已有 || 比较优选(节点, 已有) < 0) 表.set(键, 节点);
  }
  return [...表.values()];
}

function 允许运营商(节点, 选项) {
  const 名称 = `${节点.isp || ''} ${节点.region || ''}`;
  if (名称.includes('移动') && !选项.mobile) return false;
  if (名称.includes('联通') && !选项.unicom) return false;
  if (名称.includes('电信') && !选项.telecom) return false;
  return true;
}

function 命中地区(节点, 地区) {
  if (!地区 || 地区 === 'all') return true;
  if (['AS', 'EU', 'NA'].includes(地区)) {
    return 节点.pinned || 节点.kind === 'domain' || 地区大洲(节点.region) === 地区;
  }
  if (节点.tier === 0 || 节点.kind === 'domain') return true;
  if (节点.tier === 1 && !节点.region) return true;
  return 节点.region === 地区 || (节点.isp || '').includes(地区中文[地区] || 地区);
}

function 筛选优选(列表, 选项) {
  const 四版开启 = 选项.ipv4 || !选项.ipv6;
  return (列表 || []).filter(节点 => {
    if (!节点 || !节点.kind) return false;
    if (节点.kind === 'v6' && (!选项.ipv6 || 选项.v6policy === 'off') && 四版开启) return false;
    if (节点.kind === 'v4' && !四版开启 && 选项.ipv6) return false;
    if (!允许运营商(节点, 选项)) return false;
    if (!命中地区(节点, 选项.region)) return false;
    return true;
  });
}

function 挑选测活样本(列表, 上限 = 16) {
  const 地址 = (列表 || []).filter(节点 => 节点 && 节点.kind !== 'domain' && 节点.tier !== 5);
  const 随机 = (列表 || []).filter(节点 => 节点 && 节点.tier === 5);
  const 组 = new Map();
  for (const 节点 of 地址) {
    const 键 = 分组键(节点);
    if (!组.has(键)) 组.set(键, []);
    组.get(键).push(节点);
  }
  for (const [键, 节点列] of 组) 组.set(键, 按洲交错(节点列.sort(比较优选)));
  const 选出 = [];
  const 已见 = new Set();
  const 放入 = 节点 => {
    if (!节点 || 选出.length >= 上限) return;
    const 键 = 节点键(节点);
    if (已见.has(键)) return;
    已见.add(键);
    选出.push(节点);
  };
  const 列 = [...组.values()];
  let 轮 = 0;
  while (选出.length < 上限 && 列.some(项 => 项.length > 轮)) {
    for (const 项 of 列) 放入(项[轮]);
    轮++;
  }
  随机.forEach(放入);
  return 选出;
}

function 保留可用速度(列表, 每家 = 4) {
  const 组 = new Map();
  for (const 节点 of 列表 || []) {
    if (!节点) continue;
    const 键 = 分组键(节点);
    if (!组.has(键)) 组.set(键, []);
    组.get(键).push(节点);
  }
  const 结果 = [];
  const 上限 = Math.max(每家, 6);
  for (const [键, 节点列] of 组) {
    if (键 === '域名' || 键 === '自定义') {
      结果.push(...节点列);
      continue;
    }
    const 稳定 = 合并去重(节点列.filter(节点 => !节点.relay && 稳定可下发(节点)));
    const 主力 = 键 === '电信' || 键 === '移动';
    if (主力 || 键 === '联通' || 键 === '多线') {
      const 高速上限 = 主力 || 键 === '多线' ? 24 : 6;
      const 高速 = 分散优选(稳定.filter(节点 => 节点.speed >= 1), 高速上限);
      const 备用 = 分散优选(稳定.filter(节点 => !(节点.speed >= 1)), 主力 ? 6 : 键 === '多线' ? 12 : 2);
      结果.push(...高速, ...备用);
    } else {
      结果.push(...分散优选(稳定, Math.min(上限, 2)));
    }
  }
  return 结果;
}

function 有实测依据(节点) {
  return !!(节点 && (节点.pinned || 节点.sourced || 节点.speed > 0 || 节点.latency != null));
}

function 应用握手结果(列表, 探测, 选项, 严格 = false) {
  const 原文 = 列表 || [];
  if (!选项 || !选项.probe) return { nodes: 原文.filter(稳定可下发), effective: true };
  const 表 = new Map((探测 || []).filter(项 => 项 && 项.key).map(项 => [项.key, 项]));
  const 留下 = [];
  for (const 节点 of 原文) {
    if (!节点) continue;
    if (节点.kind === 'domain') {
      留下.push(节点);
      continue;
    }
    const 结果 = 表.get(节点键(节点));
    // 抽查覆盖不到的实测地址仍要下发，不能因为没轮到探测就把整池删空。
    if (!结果) {
      if (有实测依据(节点)) 留下.push(节点);
      continue;
    }
    // 明确不是 TLS 才删除。Worker 内部超时不代表用户侧不通，也不改端口。
    if (结果.status === 'dead') continue;
    if (结果.status === 'ok') {
      留下.push({ ...节点, port: 节点.port || 443, alive: true, edgeStatus: 'ok' });
      continue;
    }
    if (有实测依据(节点) || !严格) 留下.push(节点);
  }
  const 节点 = 合并去重(留下).filter(稳定可下发);
  return { nodes: 节点, effective: 节点.some(项 => 项.kind !== 'domain' && 项.alive) };
}

function 拼接字节(...块) {
  const 列表 = 块.map(项 => (项 instanceof Uint8Array ? 项 : Uint8Array.from(项)));
  const 总长 = 列表.reduce((和, 项) => 和 + 项.length, 0);
  const 结果 = new Uint8Array(总长);
  let 偏移 = 0;
  for (const 项 of 列表) {
    结果.set(项, 偏移);
    偏移 += 项.length;
  }
  return 结果;
}

function 双字节(值) {
  return Uint8Array.of((值 >> 8) & 255, 值 & 255);
}

function 三字节(值) {
  return Uint8Array.of((值 >> 16) & 255, (值 >> 8) & 255, 值 & 255);
}

const 默认共享公钥 = Uint8Array.from([
  0x42, 0x79, 0x18, 0x01, 0x82, 0x6d, 0x55, 0x4e, 0x96, 0x94, 0xe1, 0x9a, 0x52, 0x05, 0xef, 0xf3,
  0xd7, 0x06, 0x8b, 0x75, 0x7e, 0xca, 0xd0, 0x58, 0x16, 0x04, 0x22, 0x63, 0x43, 0x65, 0x89, 0x0f
]);

function 构造握手请求(主机名 = 'www.cloudflare.com', 公钥 = null) {
  const 主机 = new TextEncoder().encode(String(主机名 || 'www.cloudflare.com'));
  const 名称扩展 = 拼接字节(双字节(0), 双字节(主机.length + 5), 双字节(主机.length + 3), Uint8Array.of(0), 双字节(主机.length), 主机);
  const 共享公钥 = 公钥 instanceof Uint8Array && 公钥.length === 32 ? 公钥 : 默认共享公钥;
  const 组体 = 拼接字节(双字节(4), 双字节(0x001d), 双字节(0x0017));
  const 组 = 拼接字节(双字节(10), 双字节(组体.length), 组体);
  const 点 = 拼接字节(双字节(11), 双字节(4), Uint8Array.of(3, 0, 1, 2));
  const 签名列表 = [0x0403, 0x0503, 0x0603, 0x0807, 0x0808, 0x0804, 0x0805, 0x0401, 0x0501, 0x0601];
  const 签名体 = 拼接字节(双字节(签名列表.length * 2), ...签名列表.map(双字节));
  const 签名 = 拼接字节(双字节(13), 双字节(签名体.length), 签名体);
  const 版本 = 拼接字节(双字节(43), 双字节(5), Uint8Array.of(4, 0x03, 0x04, 0x03, 0x03));
  const 预共享 = 拼接字节(双字节(45), 双字节(2), Uint8Array.of(1, 1));
  const 扩展主密钥 = 拼接字节(双字节(23), 双字节(0));
  const 共享项 = 拼接字节(双字节(0x001d), 双字节(32), 共享公钥);
  const 共享体 = 拼接字节(双字节(共享项.length), 共享项);
  const 共享 = 拼接字节(双字节(51), 双字节(共享体.length), 共享体);
  const 扩展 = 拼接字节(名称扩展, 组, 点, 签名, 版本, 预共享, 扩展主密钥, 共享);
  const 套件 = [0x1301, 0x1302, 0x1303, 0xc02f, 0xc02b, 0xc030, 0xcca9, 0xcca8];
  const 套件体 = 拼接字节(双字节(套件.length * 2), ...套件.map(双字节));
  const 随机 = Uint8Array.from({ length: 32 }, (_, 索引) => (索引 * 17 + 9) & 255);
  const 会话 = Uint8Array.from({ length: 32 }, (_, 索引) => (索引 * 13 + 3) & 255);
  const 主体 = 拼接字节(Uint8Array.of(0x03, 0x03), 随机, Uint8Array.of(32), 会话, 套件体, Uint8Array.of(1, 0), 双字节(扩展.length), 扩展);
  const 握手 = 拼接字节(Uint8Array.of(1), 三字节(主体.length), 主体);
  return 拼接字节(Uint8Array.of(0x16, 0x03, 0x01), 双字节(握手.length), 握手);
}

function 判断握手应答(数据) {
  const 字节 = 数据 instanceof Uint8Array ? 数据 : new Uint8Array(数据 || []);
  if (字节.length < 3) return 'wait';
  if (字节[0] === 0x16 && 字节[1] === 0x03) return 'ok';
  return 'dead';
}

function 标注保底(列表) {
  const 四版 = (列表 || []).filter(节点 => 节点 && 节点.kind === 'v4' && 节点.tier !== 5 && !节点.relay && (节点.pinned || 位于云墙网段(节点.ip)));
  const 保底键 = new Set();
  for (const 运营商 of ['电信', '移动', '联通']) {
    const 候选 = 四版.filter(节点 => !节点.pinned && 运营商名(节点) === 运营商 && (Number(节点.failureStreak) || 0) < 2).sort(比较优选);
    if (候选[0]) 保底键.add(节点键(候选[0]));
  }
  return (列表 || []).map(节点 => {
    if (!节点) return 节点;
    if (节点.isp === '入口') return { ...节点, tier: 0 };
    if (节点.pinned) return { ...节点, tier: 0 };
    if (保底键.has(节点键(节点))) return { ...节点, tier: 0 };
    if (节点.tier === 0 && 节点.kind !== 'domain') {
      return { ...节点, tier: 2, isp: 节点.isp === '保底' ? '入口IP' : 节点.isp };
    }
    return 节点;
  });
}

function 扩展备用端口(列表) {
  const 额外 = [];
  const 已见 = new Set((列表 || []).map(节点键));
  const 按家 = new Map();
  for (const 节点 of 列表 || []) {
    if (!节点 || 节点.kind !== 'v4' || 节点.tier === 5 || 节点.relay || 节点.pinned) continue;
    if (节点.port !== 443 || !位于云墙网段(节点.ip)) continue;
    const 家 = 运营商名(节点);
    if (!按家.has(家)) 按家.set(家, []);
    按家.get(家).push(节点);
  }
  for (const 节点列 of 按家.values()) {
    const 头 = 节点列.slice().sort(比较优选)[0];
    if (!头) continue;
    const 副本 = {
      ...头,
      port: 8443,
      isp: `${头.isp || '优选'}·8443`,
      tier: Math.min(4, (头.tier || 1) + 1)
    };
    const 键 = 节点键(副本);
    if (已见.has(键)) continue;
    已见.add(键);
    额外.push(副本);
  }
  return (列表 || []).concat(额外);
}

function 入口补位(列表, 至少 = 8) {
  const 现有 = 列表 || [];
  const 已有 = new Set(现有.filter(节点 => 节点 && 节点.kind === 'v4').map(节点 => 节点.ip));
  if (已有.size >= 至少) return 现有;
  const 补 = [];
  for (const 地址 of 实测入口地址) {
    if (已有.has(地址)) continue;
    补.push(...生成保底节点([地址]));
    if (已有.size + 补.length >= 至少) break;
  }
  return 现有.concat(补);
}

function 生成入口节点(域名) {
  const 文本 = String(域名 || '').trim().replace(/\.$/, '');
  if (!文本 || 地址种类(文本) !== 'domain') return null;
  return { ip: 文本, port: 443, isp: '入口', tier: 0, kind: 'domain', latency: null, speed: 0, region: '' };
}

function 轮换序列(列表, 现在 = Date.now(), 窗口 = 8, 间隔毫秒 = 300000) {
  if (!列表 || 列表.length <= 1) return (列表 || []).slice();
  const 跨度 = Math.min(窗口, 列表.length);
  const 偏移 = Math.floor(现在 / 间隔毫秒) % 跨度;
  if (!偏移) return 列表.slice();
  return 列表.slice(偏移).concat(列表.slice(0, 偏移));
}

function 按地区交错(列表) {
  const 组 = new Map();
  for (const 节点 of 列表 || []) {
    const 键 = 节点.region || 节点.isp || 'XX';
    if (!组.has(键)) 组.set(键, []);
    组.get(键).push(节点);
  }
  for (const 节点列 of 组.values()) 节点列.sort(比较优选);
  const 列 = [...组.values()];
  const 结果 = [];
  const 最大 = Math.max(0, ...列.map(项 => 项.length));
  for (let 索引 = 0; 索引 < 最大; 索引++) {
    for (const 节点列 of 列) if (节点列[索引]) 结果.push(节点列[索引]);
  }
  return 结果;
}

function 按运营商分组(列表) {
  const 分组 = new Map(运营商顺序.map(名 => [名, []]));
  for (const 节点 of 列表 || []) {
    const 名 = 运营商名(节点);
    if (!分组.has(名)) 分组.set(名, []);
    分组.get(名).push(节点);
  }
  for (const [名, 节点列] of 分组) {
    if (名 === '中转') 分组.set(名, 按地区交错(节点列));
    else {
      节点列.sort(比较优选);
      const 实测 = 按洲交错(节点列.filter(节点 => 节点.speed >= 1));
      const 备用 = 按洲交错(节点列.filter(节点 => !(节点.speed >= 1)));
      分组.set(名, 实测.concat(备用));
    }
  }
  return 分组;
}

function 按运营商交错(列表) {
  const 列 = [...按运营商分组(列表).values()];
  const 结果 = [];
  const 最大 = Math.max(0, ...列.map(项 => 项.length));
  for (let 索引 = 0; 索引 < 最大; 索引++) {
    for (const 节点列 of 列) if (节点列[索引]) 结果.push(节点列[索引]);
  }
  return 结果;
}

function 按主力填充(列表) {
  const 队列 = new Map([...按运营商分组(列表)].map(([名, 节点列]) => [名, 节点列.slice()]));
  const 结果 = [];
  for (;;) {
    let 有 = false;
    for (const 名 of 主力节拍) {
      const 列 = 队列.get(名);
      if (!列 || !列.length) continue;
      结果.push(列.shift());
      有 = true;
    }
    if (!有) break;
  }
  return 结果;
}

function 编排优选节点(列表, 选项, 现在 = Date.now()) {
  const 四版开启 = 选项.ipv4 || !选项.ipv6;
  const 筛选 = 筛选优选(合并去重(列表), 选项);
  const 保底 = 按运营商交错(筛选.filter(节点 => 节点.tier === 0 && 节点.kind !== 'domain'));
  const 入口 = 筛选.filter(节点 => 节点.isp === '入口');
  const 域名 = 筛选.filter(节点 => 节点.kind === 'domain' && 节点.isp !== '入口');
  const 四版 = 按主力填充(筛选.filter(节点 => 节点.kind === 'v4' && 节点.tier !== 0));
  const 六版 = 筛选.filter(节点 => 节点.kind === 'v6').sort(比较优选);
  const 保底序 = 选项.balance ? 轮换序列(保底, 现在, Math.min(8, 保底.length), 300000) : 保底;
  const 四版序 = 大洲留位(选项.balance ? 轮换序列(四版, 现在, Math.min(8, 四版.length), 300000) : 四版, 保底序);
  let 主体;
  if (!四版开启 && 选项.ipv6) {
    主体 = 入口.concat(六版, 域名);
  } else if (!选项.ipv6 || 选项.v6policy === 'off') {
    主体 = 保底序.concat(入口, 四版序, 域名);
  } else if (选项.v6policy === 'mix') {
    const 混合 = [];
    const 次数 = Math.max(四版序.length, 六版.length);
    for (let 索引 = 0; 索引 < 次数; 索引++) {
      if (四版序[索引]) 混合.push(四版序[索引]);
      if (六版[索引]) 混合.push(六版[索引]);
    }
    主体 = 保底序.concat(入口, 混合, 域名);
  } else {
    const 限额 = Math.max(1, Math.floor((选项.limit || 36) * 0.15));
    主体 = 保底序.concat(入口, 四版序, 域名, 六版.slice(0, 限额));
  }
  return 主体.slice(0, 选项.limit || 36).map(节点 => {
    const 洲 = 地区大洲(节点.region);
    if (!洲 || 节点.pinned || 节点.isp !== '多线') return 节点;
    const 地区 = 节点.region === 洲 ? '' : '·' + 节点.region;
    return { ...节点, colo: 地区中文[洲] + 地区 + (节点.speed >= 1 ? '' : '·候选') };
  });
}

function 生成保底节点(地址列表) {
  return (地址列表 || []).filter(Boolean).map(地址 => ({
    ip: String(地址).trim(),
    port: 443,
    isp: '保底',
    tier: 0,
    kind: 'v4',
    latency: null,
    speed: 0,
    region: ''
  }));
}

function 网段数值(地址) {
  return String(地址).split('.').reduce((值, 节) => ((值 << 8) + Number(节)) >>> 0, 0);
}

function 地址位于网段(地址, 网段) {
  const [基址, 掩码文本] = 网段.split('/');
  const 掩码 = Number(掩码文本);
  const 位 = 掩码 === 0 ? 0 : (0xffffffff << (32 - 掩码)) >>> 0;
  return (网段数值(地址) & 位) === (网段数值(基址) & 位);
}

function 随机地址来自网段(网段, 随机 = Math.random) {
  const [基址, 掩码文本] = 网段.split('/');
  const 掩码 = Number(掩码文本);
  const 容量 = 2 ** (32 - 掩码);
  const 偏移 = Math.floor(随机() * Math.max(1, 容量 - 2)) + 1;
  const 地址值 = (网段数值(基址) + 偏移) >>> 0;
  return [24, 16, 8, 0].map(位移 => (地址值 >>> 位移) & 255).join('.');
}

function 随机补足节点(数量, 随机 = Math.random) {
  const 结果 = [];
  const 已见 = new Set();
  let 保护 = 0;
  while (结果.length < 数量 && 保护 < 数量 * 8) {
    保护++;
    const 网段 = 低延迟网段[Math.floor(随机() * 低延迟网段.length)];
    const ip = 随机地址来自网段(网段, 随机);
    if (已见.has(ip) || !地址位于网段(ip, 网段)) continue;
    已见.add(ip);
    结果.push({ ip, port: 443, isp: '随机补足', tier: 5, kind: 'v4', latency: null, speed: 0, region: '' });
  }
  return 结果;
}

function 短哈希(文本) {
  let 值 = 2166136261;
  const 串 = String(文本 || '');
  for (let 索引 = 0; 索引 < 串.length; 索引++) {
    值 ^= 串.charCodeAt(索引);
    值 = Math.imul(值, 16777619);
  }
  return (值 >>> 0).toString(16);
}

function 选择ECH查询域名(入口域名, 指定域名 = '') {
  const 清理 = 文本 => String(文本 || '').trim().toLowerCase().replace(/\.$/, '');
  const 入口 = 清理(入口域名);
  const 指定 = 清理(指定域名);
  // cloudflare-ech.com 只是 ECH 的对外伪装名。用它自己的配置去连别的域名，客户端会在每个节点上握手失败。
  if (指定 && 指定 !== 'cloudflare-ech.com') return 指定;
  return 入口;
}

function 订阅用ECH值(启用, 配置) {
  if (!启用 || !是ECH配置(配置)) return '';
  return String(配置).trim();
}

function 是ECH配置(值) {
  const 文本 = String(值 || '').trim();
  if (文本.length < 32 || 文本.length > 4096 || !/^[A-Za-z0-9+/_=-]+$/.test(文本)) return false;
  try {
    const 标准 = 文本.replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '');
    const 补齐 = 标准 + '='.repeat((4 - 标准.length % 4) % 4);
    return atob(补齐).length >= 8;
  } catch (错误) {
    return false;
  }
}

function 提取ECH配置(数据) {
  const 答案 = 数据 && Array.isArray(数据.Answer) ? 数据.Answer : [];
  for (const 项 of 答案) {
    const 文本 = typeof 项?.data === 'string' ? 项.data : '';
    const 匹配 = 文本.match(/(?:^|\s)ech=(?:"([A-Za-z0-9+/_=-]+)"|([A-Za-z0-9+/_=-]+))/i);
    const 配置 = 匹配 && (匹配[1] || 匹配[2]);
    if (是ECH配置(配置)) return 配置;
  }
  return '';
}

function 生成抗阻断路径(节点, 用户 = '') {
  const 标识 = 节点 && (节点.ip || 节点.domain || 节点.server) || '';
  const 端口 = 节点 && 节点.port || 443;
  const 前置域名 = 节点 && 节点.frontDomain || '';
  return `/assets/${短哈希(`${用户}|${标识}|${端口}|${前置域名}`)}?ed=2048`;
}

function 分配前置域名(列表, 入口域名, 备用域名 = []) {
  const 域名 = [入口域名, ...(备用域名 || [])]
    .map(项 => String(项 || '').trim().toLowerCase())
    .filter((项, 索引, 全部) => 项 && 全部.indexOf(项) === 索引);
  if (域名.length <= 1) return (列表 || []).map(节点 => ({ ...节点, frontDomain: 域名[0] || '' }));
  return (列表 || []).map((节点, 索引) => ({
    ...节点,
    frontDomain: 域名[索引 % 域名.length]
  }));
}

function 压缩节点(节点) {
  return [
    节点.ip, 节点.port || 443, 节点.isp || '', 节点.tier || 0, 节点.kind || 'v4',
    节点.latency == null ? null : 节点.latency, 节点.speed || 0, 节点.region || '',
    节点.relay ? 1 : 0, 节点.sourced ? 1 : 0, 节点.edgeStatus || (节点.alive ? 'ok' : ''),
    Number(节点.successes) || 0, Number(节点.failures) || 0, Number(节点.failureStreak) || 0,
    Number(节点.lastSuccessAt) || 0, Number(节点.lastFailureAt) || 0
  ];
}

function 展开节点(项) {
  if (!项) return null;
  if (!Array.isArray(项)) {
    if (!项.ip) return null;
    return {
      ip: 项.ip,
      port: 项.port || 443,
      isp: 项.isp || '',
      tier: 项.tier || 0,
      kind: 项.kind || 地址种类(项.ip),
      latency: 项.latency == null ? null : 项.latency,
      speed: 项.speed || 0,
      region: 项.region || '',
      relay: !!项.relay,
      sourced: !!项.sourced,
      alive: 项.edgeStatus === 'ok' || !!项.alive,
      edgeStatus: 项.edgeStatus || (项.alive ? 'ok' : ''),
      successes: Number(项.successes) || 0,
      failures: Number(项.failures) || 0,
      failureStreak: Number(项.failureStreak) || 0,
      lastSuccessAt: Number(项.lastSuccessAt) || 0,
      lastFailureAt: Number(项.lastFailureAt) || 0
    };
  }
  if (!项[0]) return null;
  return {
    ip: 项[0],
    port: 项[1] || 443,
    isp: 项[2] || '',
    tier: 项[3] || 0,
    kind: 项[4] || 'v4',
    latency: 项[5] == null ? null : 项[5],
    speed: 项[6] || 0,
    region: 项[7] || '',
    relay: !!项[8],
    sourced: !!项[9],
    alive: 项[10] === 'ok',
    edgeStatus: 项[10] || '',
    successes: Number(项[11]) || 0,
    failures: Number(项[12]) || 0,
    failureStreak: Number(项[13]) || 0,
    lastSuccessAt: Number(项[14]) || 0,
    lastFailureAt: Number(项[15]) || 0
  };
}

function 可持久化节点(列表) {
  const 候选 = (列表 || []).filter(节点 => 节点 && 节点.ip && 节点.tier !== 5 && 节点.kind !== 'domain');
  return 候选.length > 80 ? 大洲留位(候选).slice(0, 80) : 候选;
}

function 持久化摘要(列表) {
  return 短哈希(可持久化节点(列表).map(节点 => [
    节点.tier,
    节点键(节点),
    Number(节点.successes) || 0,
    Number(节点.failures) || 0,
    Number(节点.failureStreak) || 0
  ].join('|')).join(','));
}

function 缓存时间戳(现在, 探测有效, 新鲜毫秒) {
  if (探测有效) return 现在;
  return 现在 - 新鲜毫秒 + 2 * 60 * 1000;
}

function 判断缓存写入(账本, 现在, 哈希) {
  const 日 = new Date(现在).toISOString().slice(0, 10);
  const 当前 = 账本 && 账本.day === 日 ? { ...账本 } : { day: 日, writes: 0, lastAt: 0, hash: '' };
  if (!哈希 || 当前.hash === 哈希) return { ok: false, reason: 'same', 账本: 当前 };
  if (当前.lastAt && 现在 - 当前.lastAt < 10 * 60 * 1000) return { ok: false, reason: 'gate', 账本: 当前 };
  if (当前.writes >= 24) return { ok: false, reason: 'budget', 账本: 当前 };
  return {
    ok: true,
    reason: 'write',
    账本: { day: 日, writes: 当前.writes + 1, lastAt: 现在, hash: 哈希 }
  };
}

function 并发映射(列表, 并发, 任务) {
  const 结果 = new Array(列表.length);
  let 游标 = 0;
  const 工人 = async () => {
    for (;;) {
      const 索引 = 游标++;
      if (索引 >= 列表.length) return;
      结果[索引] = await 任务(列表[索引], 索引);
    }
  };
  const 人数 = Math.max(1, Math.min(并发 || 1, 列表.length || 1));
  return Promise.all(Array.from({ length: 列表.length ? 人数 : 0 }, () => 工人())).then(() => 结果);
}

const 访问账本 = new Map();

function 重置访问账本() {
  访问账本.clear();
}

function 允许访问(种类, 现在, 上限 = 10, 窗口毫秒 = 60000) {
  const 窗口 = Math.floor(现在 / 窗口毫秒);
  const 键 = `${种类}|${窗口}`;
  const 次数 = (访问账本.get(键) || 0) + 1;
  访问账本.set(键, 次数);
  if (访问账本.size > 6) {
    for (const 旧键 of 访问账本.keys()) {
      if (!String(旧键).endsWith('|' + 窗口)) 访问账本.delete(旧键);
    }
  }
  return 次数 <= 上限;
}

// Worker 和本机导出使用相同的超时、重定向与大小限制。
async function 拉取优选文本(网址) {
  const 控制器 = new AbortController();
  const 定时器 = setTimeout(() => 控制器.abort(), 4000);
  try {
    const 响应 = await fetch(网址, {
      signal: 控制器.signal,
      // 2026-01-20 的 workerd 仅接受 manual 或 follow。下方丢弃所有非 2xx 响应。
      redirect: 'manual',
      headers: { 'User-Agent': 'Mozilla/5.0' }
    });
    const 上限 = 256 * 1024;
    if (!响应.ok || !响应.body || Number(响应.headers.get('content-length')) > 上限) {
      await 响应.body?.cancel();
      return '';
    }
    const 读 = 响应.body.getReader();
    const 解码 = new TextDecoder();
    let 文本 = '', 字节数 = 0;
    for (;;) {
      const { done, value } = await 读.read();
      if (done) break;
      字节数 += value.byteLength;
      if (字节数 > 上限) {
        await 读.cancel();
        return '';
      }
      文本 += 解码.decode(value, { stream: true });
    }
    文本 += 解码.decode();
    if (!文本 || /<!doctype html|<html/i.test(文本)) return '';
    return 文本;
  } catch (错误) {
    return '';
  } finally {
    clearTimeout(定时器);
  }
}

// Only a deployment administrator can authorize a dedicated provider domain.
// The same strict parser handles each static or remotely published record.
function 解析反代地址(line) {
  const match = /^([a-z0-9.-]+)(?::([1-9]\d{0,4}))?(?:#([a-z]{2}))?$/i.exec(line);
  if (!match) return null;
  const host = match[1].toLowerCase();
  const port = Number(match[2] || 443);
  if (host.length > 253 || port > 65535 || port === 25) return null;
  if (!/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(host)) return null;
  if (/\.(?:local|internal|localhost|lan|home|arpa|onion)$/.test(host)) return null;
  return {host, port, region:(match[3] || '').toUpperCase()};
}

function 合并授权反代(手动, 远程) {
  const byKey = new Map();
  for (const peer of [...手动, ...远程]) {
    if (!peer) continue;
    const key = peer.host + ':' + peer.port;
    if (!byKey.has(key)) byKey.set(key,peer);
    if (byKey.size === 12) break;
  }
  return [...byKey.values()];
}

function 解析反代池(配置) {
  const entries = String(配置 || '').split(/[\s,;]+/).map(解析反代地址);
  return 合并授权反代(entries, []);
}

function 授权清单地址(raw) {
  if (typeof raw !== 'string' || raw.length > 1024 ||
      !/^https:\/\/[a-z0-9.-]+(?::443)?\/[^\x00-\x20?#\\]*$/i.test(raw)) return '';
  try {
    const url = new URL(raw);
    const host = url.hostname;
    if (url.port || host.split('.').length < 3 || !解析反代地址(host)) return '';
    return url.href;
  } catch { return ''; }
}

function 解析授权清单(text, source) {
  const url = 授权清单地址(source);
  if (!url) return [];
  const publisher = new URL(url).hostname;
  const peers = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const entry = 解析反代地址(line);
    if (!entry || ![443,8443].includes(entry.port)) continue;
    const parent = entry.host.slice(entry.host.indexOf('.') + 1);
    if (parent === publisher) peers.push(entry);
  }
  return 合并授权反代([], peers);
}

async function 下载授权清单(url, request, previous, clock) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2000);
  try {
    const headers = {Accept:'text/plain', 'Cache-Control':'no-cache'};
    if (previous?.etag) headers['If-None-Match'] = previous.etag;
    const response = await request(url, {method:'GET', redirect:'manual', signal:controller.signal, headers});
    if (response.status === 304 && previous?.etag) {
      return {entries:previous.entries, etag:previous.etag};
    }
    const max = 16384;
    if (response.status !== 200 || !response.body ||
        !/^text\/plain(?:;|$)/i.test(response.headers.get('content-type') || '') ||
        Number(response.headers.get('content-length')) > max) {
      await response.body?.cancel();
      const error = Error('Invalid provider response');
      if (response.status === 429 || response.status === 503) {
        const value = response.headers.get('retry-after') || '';
        const ms = /^\d+$/.test(value) ? Number(value) * 1000 : Date.parse(value) - clock();
        error.pause = Math.min(86400000, Math.max(60000, ms || 60000));
      }
      if ([401,403,451].includes(response.status)) error.pause = 3600000;
      throw error;
    }
    const reader = response.body.getReader();
    const bytes = new Uint8Array(max);
    let count = 0;
    for (;;) {
      const {done, value} = await reader.read();
      if (done) break;
      if (count + value.byteLength > max) {
        await reader.cancel();
        throw Error('Provider list too large');
      }
      bytes.set(value, count);
      count += value.byteLength;
    }
    const text = new TextDecoder('utf-8', {fatal:true}).decode(bytes.subarray(0,count));
    const etag = response.headers.get('etag') || '';
    return {
      entries:解析授权清单(text, url),
      etag:/^(?:W\/)?"[!#-~]{1,128}"$/.test(etag) ? etag : ''
    };
  } finally { clearTimeout(timer); }
}

// Refresh on the first authorized dial after expiry. An explicit 304 renews
// authorization. Failures, revocations and source changes never reuse stale peers.
function 创建清单缓存(request = (url, init) => fetch(url, init), clock = Date.now) {
  let cached;
  function inspect(url) {
    if (!url) return {state:'none', entries:[]};
    const now = clock();
    if (cached?.url !== url || now >= cached.until) return {state:'pending', entries:[]};
    return {state:cached.state, entries:cached.entries, nextCheck:Math.ceil((cached.until - now) / 1000)};
  }
  async function load(source) {
    const url = 授权清单地址(source);
    if (!url) return [];
    const prior = cached?.url === url ? cached : null;
    if (prior && clock() < prior.until) return prior.task || prior.entries;
    // A short deadline prevents a cancelled request leaving a perpetual lock.
    const row = {url, state:'loading', until:clock()+5000, entries:[]};
    cached = row;
    row.task = 下载授权清单(url, request, prior, clock).then(({entries, etag}) => {
      row.state = entries.length ? 'ready' : 'empty';
      row.entries = entries;
      row.etag = etag;
      row.until = clock() + 600000;
      return entries;
    }, error => {
      row.state = 'error';
      row.until = clock() + (error?.pause || 60000);
      return [];
    }).finally(() => { row.task = null; });
    return row.task;
  }
  return {load, inspect};
}

const 反代清单缓存 = 创建清单缓存();

// Per-isolate TCP observations. Retain up to 20 outcomes per peer for
// 30 minutes. Failures count against reliability, not as fake latency values.
const 反代记录 = new Map();
const 反代历史期限 = 30 * 60 * 1000;
function 反代样本(peer, now) {
  const rows = 反代记录.get(peer.host + ':' + peer.port) || [];
  return rows.filter(row => row.at <= now && now - row.at < 反代历史期限);
}

function 记录反代结果(peer, start, success) {
  const now = Date.now();
  const key = peer.host + ':' + peer.port;
  const rows = 反代样本(peer, now).slice(-19);
  rows.push({at:now, ms:success ? Math.max(1, now - start) : null});
  反代记录.delete(key);
  if (反代记录.size >= 64) 反代记录.delete(反代记录.keys().next().value);
  反代记录.set(key, rows);
}

function 反代质量(peer, now = Date.now()) {
  const rows = 反代样本(peer, now);
  let successes = 0, streak = 0, latency = null;
  for (const row of rows) {
    if (row.ms === null) { streak++; continue; }
    successes++;
    streak = 0;
    latency = latency === null ? row.ms : 0.7 * latency + 0.3 * row.ms;
  }
  const cooldown = streak ? Math.min(600000, 60000 * 2 ** (streak - 1)) : 0;
  const remaining = cooldown ? Math.max(0, rows.at(-1).at + cooldown - now) : 0;
  return {
    attempts:rows.length, successes,
    successRate:rows.length ? successes / rows.length : null,
    dialMs:latency === null ? null : Math.round(latency),
    failureStreak:streak, retryAfter:Math.ceil(remaining / 1000)
  };
}

function 选择反代(列表, 地区, 现在 = Date.now()) {
  const 已选地区 = new Set();
  const 候选 = 列表.map((peer, index) => {
    const q = 反代质量(peer, 现在);
    // An unmeasured connection has no zero-ms advantage. A known slow or
    // unreliable route can still lose to a new peer without synthetic probes.
    const cost = (q.dialMs ?? 350) + 1800 * (1 - (q.successRate ?? 1)) + 300 * q.failureStreak;
    const impaired = q.failureStreak >= 2 || (q.attempts >= 4 && q.successRate < 0.5);
    return {peer, index, cost, impaired, cooling:q.retryAfter > 0};
  });
  const 结果 = [];
  while (候选.length && 结果.length < 3) {
    const tier = row => (row.cooling ? 8 : 0) + (row.impaired ? 4 : 0)
      + (已选地区.has(row.peer.region) ? 2 : 0) + (地区 && row.peer.region !== 地区 ? 1 : 0);
    候选.sort((a,b) => tier(a) - tier(b) || a.cost - b.cost || a.index - b.index);
    const {peer} = 候选.shift();
    结果.push(peer);
    已选地区.add(peer.region);
  }
  return 结果;
}

async function 限时建连(host, port, 建连, 超时) {
  let 定时器;
  const 控制器 = new AbortController();
  try {
    const 连接任务 = Promise.resolve().then(() => 建连(host, port, 控制器.signal));
    连接任务.then(async 套接字 => {
      if (控制器.signal.aborted) await 套接字.close();
    }).catch(() => {});
    const 套接字 = await Promise.race([
      连接任务,
      new Promise((_, 拒绝) => {
        定时器 = setTimeout(() => {
          控制器.abort();
          拒绝(new Error('反代建连超时'));
        }, 超时);
      })
    ]);
    return 套接字;
  } finally {
    clearTimeout(定时器);
  }
}

async function 尝试反代(列表, 地区, 建连, 超时 = 1800, lease) {
  for (const 项 of 选择反代(列表, 地区)) {
    if (lease?.closed) throw Error("Session closed");
    const start = Date.now();
    try {
      const 套接字 = await 限时建连(项.host, 项.port, 建连, 超时);
      记录反代结果(项, start, true);
      return 套接字;
    } catch {
      if (lease?.closed) throw Error("Session closed");
      记录反代结果(项, start, false);
    }
  }
  throw new Error('无可连接的反代上游');
}

// 与订阅共用开发工具的域名表。共享的 Google 登录、授权端点不自动优先。
function 是开发工具目标(主机, 端口, 分流) {
  if (端口 !== 443) return false;
  const 域名 = String(主机).toLowerCase().replace(/\.$/, '');
  if (域名 === 'accounts.google.com' || 域名 === 'oauth2.googleapis.com') return false;
  if (域名.length > 253 || !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(域名)) return false;
  return 分流.some(({ domain_suffix, domain = [] }) =>
    domain.includes(域名) || domain_suffix.some(后缀 => 域名 === 后缀 || 域名.endsWith('.' + 后缀)));
}

// 此函数只负责建连。上层拿到唯一胜出的套接字后才写业务数据，避免重放请求。
async function 选择可信出站(策略, 主机, 端口, 分流, 直连, 走代理, 连上游) {
  const { 列表, 清单, 地区, 自动, 代理, 仅走代理, 启用代理降级 } = 策略;
  // Defer HTTPS discovery until protocol authentication and until the route
  // actually needs it. A remote feed never handles non-443 destinations.
  const 可更新 = 清单 && 端口 === 443 && 列表.length < 12;
  const 用反代 = async dial => {
    if (策略.lease?.closed) throw Error('Session closed');
    const peers = 可更新 ? 合并授权反代(列表, await 反代清单缓存.load(清单)) : 列表;
    if (策略.lease?.closed) throw Error('Session closed');
    return 尝试反代(peers, 地区, dial, 1800, 策略.lease);
  };
  if (仅走代理) {
    if (!代理) throw new Error('缺少出站代理');
    return 走代理(主机, 端口);
  }
  if (代理 && !启用代理降级) {
    // 出站代理优先时，即使原目标失败，回退上游也只能通过该代理连接。
    try { return await 走代理(主机, 端口); } catch {
      return 用反代(走代理);
    }
  }
  const 优先 = 自动 && (列表.length > 0 || 可更新) && 是开发工具目标(主机, 端口, 分流);
  if (优先) {
    try { return await 用反代(连上游); } catch {}
  }
  try { return await 直连(主机, 端口); } catch (错误) {
    if (代理) {
      try { return await 走代理(主机, 端口); } catch {}
    }
    if (优先) throw 错误;
    return 用反代(连上游);
  }
}

// One ledger per Worker isolate. No bearer values, destinations or request bodies in stats.
function v4Yes(value) {
  return /^(yes|1|true|on)$/i.test(String(value ?? '').trim());
}

function emergencyEnabled(value) {
  // Fail closed on misspelled stop settings.
  return value !== undefined && !/^(no|0|false|off)$/i.test(String(value).trim());
}

function guardLimits(env) {
  function integer(name, fallback, max) {
    const raw = String(env[name] ?? fallback);
    if (!/^[1-9]\d*$/.test(raw) || Number(raw) > max) throw Error('Invalid limit');
    return Number(raw);
  }
  return {
    concurrent: integer('MAX_CONNECTIONS', 64, 512),
    idle: integer('IDLE_SECONDS', 300, 3600) * 1000,
    bytes: integer('MAX_BYTES_PER_MINUTE', 268435456, 2 ** 40),
    failures: integer('FAILURE_THRESHOLD', 5, 100),
    cooldown: integer('CIRCUIT_SECONDS', 60, 3600) * 1000
  };
}

function createTrafficGuard(clock = Date.now) {
  const active = new Set();
  const badAuth = new Map();
  const stats = { accepted: 0, rejected: 0, authFailures: 0, dialFailures: 0,
    trips: 0, uploadBytes: 0, downloadBytes: 0, expired: 0 };
  let minute, used = 0, failures = 0, lastFailure = 0, until = 0, cause = '';
  function refresh() {
    const now = clock();
    if (minute !== Math.floor(now / 60000)) {
      minute = Math.floor(now / 60000);
      used = 0;
    }
    if (now >= until) { cause = ''; until = 0; }
    if (now - lastFailure >= 60000) failures = 0;
  }
  function stop() {
    // workerd forbids closing another request's sockets or timers. Revoke
    // access now and leave resource cleanup to each owning request's tick.
    for (const lease of active) lease.revoke();
  }
  function trip(reason, deadline) {
    stats.trips++;
    until = Math.max(deadline, until);
    cause = reason;
    failures = 0;
    if (reason === 'bytes') stop();
  }
  function blocked(client) {
    const row = badAuth.get(client);
    if (row && row.end <= clock()) badAuth.delete(client);
    return (badAuth.get(client)?.count || 0) >= 10;
  }
  function rejectAuth(client) {
    stats.authFailures++;
    blocked(client);
    if (!badAuth.has(client)) {
      if (badAuth.size >= 512) badAuth.delete(badAuth.keys().next().value);
      badAuth.set(client, { count: 0, end: clock() + 60000 });
    }
    badAuth.get(client).count++;
  }
  function acquire(limits, client, checkStop) {
    refresh();
    if (blocked(client) || until || active.size >= limits.concurrent) {
      stats.rejected++;
      return null;
    }
    let touched = clock(), checked = touched, verified = false, timer, closed = false, revoked = false;
    const cleanup = [];
    const lease = {
      get closed() { return closed || revoked; },
      revoke() { revoked = true; },
      onClose(fn) {
        if (!closed) cleanup.push(fn);
        else { try { fn(); } catch {} }
      },
      close() {
        if (closed) return;
        closed = true;
        clearTimeout(timer);
        active.delete(lease);
        for (const fn of cleanup) { try { fn(); } catch {} }
        cleanup.length = 0;
      },
      verified() { verified = true; touched = clock(); },
      invalid() { if (!closed && !verified) rejectAuth(client); lease.close(); },
      connected() { if (!lease.closed) failures = 0; },
      failed() {
        if (lease.closed || !verified) return;
        refresh();
        stats.dialFailures++;
        lastFailure = clock();
        if (++failures >= limits.failures) trip('connect', clock() + limits.cooldown);
        lease.close();
      },
      count(direction, size) {
        refresh();
        if (lease.closed) throw Error('Session closed');
        if (used + size > limits.bytes) {
          trip('bytes', Math.max((minute + 1) * 60000, clock() + limits.cooldown));
          throw Error('Traffic cap');
        }
        touched = clock();
        used += size;
        stats[direction === 'up' ? 'uploadBytes' : 'downloadBytes'] += size;
      }
    };
    async function tick() {
      if (closed) return;
      if (revoked) { lease.close(); return; }
      const remaining = touched + (verified ? limits.idle : Math.min(10000, limits.idle)) - clock();
      if (remaining <= 0) {
        stats.expired++;
        lease.close();
        return;
      }
      if (checkStop && clock() - checked >= 60000) {
        checked = clock();
        try { if (await checkStop()) stop(); }
        catch { stop(); }
        if (revoked) { lease.close(); return; }
      }
      if (!closed) {
        // This local check does not read KV. Bound the delay after a peer
        // observes an emergency flag or a traffic trip.
        timer = setTimeout(tick, Math.min(remaining, checkStop ? 1000 : 5000));
        timer.unref?.();
      }
    }
    stats.accepted++;
    active.add(lease);
    tick();
    return lease;
  }
  function status() {
    refresh();
    return { scope: 'isolate', ...stats, active: active.size, minuteBytes: used,
      consecutiveFailures: failures, circuit: cause || 'closed', retryAfter: Math.max(0, Math.ceil((until - clock()) / 1000)) };
  }
  return { acquire, status, stop, blocked, rejectAuth };
}

let 当前环境 = {};
let 执行上下文 = null;
let 线路优化摘要 = 'off';
let 启用线路优化 = true;
let 线路优化数量 = 36;
let 启用线路测活 = false;
let 启用线路均衡 = true;
let 启用保底前置 = true;
let 启用优选合并 = false;
let 六版下发策略 = 'off';
let 线路优选地区 = 'all';
let 线路兜底池 = '';
const 线路优化新鲜毫秒 = 10 * 60 * 1000;
const 线路优化保留毫秒 = 6 * 60 * 60 * 1000;
let 线路优化内存 = null;
let 线路优化刷新任务 = null;
let 线路优化刷新键 = '';
let 线路写入账本 = { day: '', writes: 0, lastAt: 0, hash: '' };
let 线路入口域名 = '';
let 线路ECH配置 = '';
let 线路ECH状态 = 'dns';
let 线路ECH缓存 = { domain: '', value: '', at: 0 };
const 入口版本 = 'deaebd0840eb6c6e';
const 应用探测 = [
  { name: 'Codex API', url: 'https://api.openai.com/v1/models' },
  { name: 'Antigravity API', url: 'https://cloudcode-pa.googleapis.com/v1internal:loadCodeAssist' }
];

// 只列出相关服务和登录端点，避免把全部 Google API 都转交给 Antigravity。
const 开发工具分流 = [
  {
    outbound: '🤖 OpenAI',
    domain_suffix: ['openai.com', 'chatgpt.com', 'oaistatic.com', 'oaiusercontent.com', 'chatgptusercontent.com']
  },
  {
    outbound: '🪐 Antigravity',
    domain_suffix: ['antigravity.google', 'antigravity.google.com'],
    domain: [
      'antigravity.googleapis.com', 'cloudcode-pa.googleapis.com',
      'daily-cloudcode-pa.googleapis.com', 'daily-cloudcode-pa.sandbox.googleapis.com',
      'generativelanguage.googleapis.com', 'accounts.google.com', 'oauth2.googleapis.com'
    ]
  }
];

function 开发工具规则(圈叉 = false) {
  return 开发工具分流.flatMap(({ outbound, domain_suffix, domain = [] }) => [
    ...domain_suffix.map(域名 => [圈叉 ? 'host-suffix' : 'DOMAIN-SUFFIX', 域名, outbound].join(',')),
    ...domain.map(域名 => [圈叉 ? 'host' : 'DOMAIN', 域名, outbound].join(','))
  ]);
}

async function 查询ECH配置(域名) {
  const 控制器 = new AbortController();
  const 定时器 = setTimeout(() => 控制器.abort(), 3500);
  try {
    const 地址 = `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(域名)}&type=65`;
    const 响应 = await fetch(地址, {
      headers: { Accept: 'application/dns-json' },
      signal: 控制器.signal
    });
    if (!响应.ok) return '';
    return 提取ECH配置(await 响应.json());
  } catch (错误) {
    return '';
  } finally {
    clearTimeout(定时器);
  }
}

async function 获取线路ECH配置(入口域名) {
  const 环境配置 = String(当前环境.ECH_CONFIG || 当前环境.echConfig || '').trim();
  if (是ECH配置(环境配置)) {
    线路ECH状态 = 'env';
    return 环境配置;
  }
  const 域名 = 选择ECH查询域名(入口域名, 自定义加密客户端问候域名);
  if (!域名) {
    线路ECH状态 = 'off';
    return '';
  }
  const 现在 = Date.now();
  if (线路ECH缓存.domain === 域名 && 线路ECH缓存.value && 现在 - 线路ECH缓存.at < 60 * 1000) {
    线路ECH状态 = 'cache';
    return 线路ECH缓存.value;
  }
  const 最新 = await 查询ECH配置(域名);
  if (最新) {
    线路ECH缓存 = { domain: 域名, value: 最新, at: 现在 };
    线路ECH状态 = 'static';
    return 最新;
  }
  if (线路ECH缓存.domain === 域名 && 线路ECH缓存.value && 现在 - 线路ECH缓存.at < 6 * 60 * 60 * 1000) {
    线路ECH状态 = 'stale';
    return 线路ECH缓存.value;
  }
  线路ECH状态 = 'off';
  return '';
}

function 当前订阅ECH值() {
  return 订阅用ECH值(启用加密客户端问候, 线路ECH配置);
}

function 读取备用前置域名() {
  const 原文 = 当前环境.FRONT_DOMAINS || 当前环境.frontDomains || 当前环境.OPT_FRONT_DOMAINS || '';
  return String(原文).split(/[\s,;]+/).map(项 => 项.trim().toLowerCase()).filter(项 => {
    if (!项 || 项 === 线路入口域名) return false;
    return /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(项);
  }).filter((项, 索引, 全部) => 全部.indexOf(项) === 索引).slice(0, 8);
}

function 读取独立入口(当前域名) {
  const 原文 = 当前环境.INDEPENDENT_ENDPOINTS || 当前环境.BACKUP_ENDPOINTS || 当前环境.independentEndpoints || '';
  return 解析独立入口配置(原文, 当前域名);
}

function 应用线路优化开关() {
  const 线路 = 整理线路选项(获取有效配置快照(当前环境));
  启用线路优化 = 线路.enabled;
  线路优化数量 = 线路.limit;
  启用线路测活 = 线路.probe;
  启用线路均衡 = 线路.balance;
  启用保底前置 = 线路.anchor;
  启用优选合并 = 线路.merge;
  六版下发策略 = 线路.v6policy;
  线路优选地区 = 线路.region;
  线路兜底池 = 线路.pool.join('\n');
}

function 读取当前线路选项() {
  return 整理线路选项({
    opt: 启用线路优化 ? 'yes' : 'no',
    optLimit: 线路优化数量,
    optProbe: 启用线路测活 ? 'yes' : 'no',
    optBalance: 启用线路均衡 ? 'yes' : 'no',
    optAnchor: 启用保底前置 ? 'yes' : 'no',
    optMerge: 启用优选合并 ? 'yes' : 'no',
    v6policy: 六版下发策略,
    optRegion: 线路优选地区,
    optPool: 线路兜底池,
    ipv4: 获取配置值('ipv4', 'yes'),
    ipv6: 获取配置值('ipv6', 'no'),
    ispMobile: 获取配置值('ispMobile', 'yes'),
    ispUnicom: 获取配置值('ispUnicom', 'yes'),
    ispTelecom: 获取配置值('ispTelecom', 'yes')
  });
}

function 线路缓存键(选项, 自定义摘要) {
  return [
    'stable7-regions-v2',
    允许公共多线源() ? 1 : 0,
    开关值(当前环境.OPT_REGIONAL, true) ? 1 : 0,
    选项.region,
    选项.mobile ? 1 : 0,
    选项.unicom ? 1 : 0,
    选项.telecom ? 1 : 0,
    选项.v6policy,
    选项.ipv6 ? 1 : 0,
    选项.anchor ? 1 : 0,
    选项.probe ? 1 : 0,
    短哈希(选项.pool.join(',')),
    自定义摘要
  ].join('|');
}

function 记住写入账本(数据, 沿用摘要) {
  if (!数据) return;
  const 现在 = Date.now();
  const 日 = new Date(现在).toISOString().slice(0, 10);
  if (线路写入账本.day !== 日) 线路写入账本 = { day: 日, writes: 0, lastAt: 0, hash: '' };
  if (数据.ledger && 数据.ledger.day === 日) {
    线路写入账本.writes = Math.max(线路写入账本.writes || 0, Number(数据.ledger.writes) || 0);
    线路写入账本.lastAt = Math.max(线路写入账本.lastAt || 0, Number(数据.ledger.lastAt) || 0);
  }
  if (沿用摘要 && 数据.hash) 线路写入账本.hash = 数据.hash;
  if (数据.at) 线路写入账本.lastAt = Math.max(线路写入账本.lastAt || 0, 数据.at || 0);
}

async function 读取线路缓存(键) {
  const 现在 = Date.now();
  if (线路优化内存 && 线路优化内存.key === 键) {
    const 年龄 = 现在 - 线路优化内存.at;
    if (年龄 < 线路优化保留毫秒) return { nodes: 线路优化内存.nodes, fresh: 年龄 < 线路优化新鲜毫秒 };
  }
  if (!键值存储) return null;
  try {
    const 原文 = await 键值存储.get('opt_pool');
    if (!原文) return null;
    const 数据 = JSON.parse(原文);
    const 节点 = (数据 && Array.isArray(数据.nodes) ? 数据.nodes : []).map(展开节点).filter(Boolean);
    const 键匹配 = !!(数据 && 数据.key === 键 && 节点.length);
    记住写入账本(数据, 键匹配);
    if (!键匹配) return null;
    线路优化内存 = { key: 键, at: 数据.at || 0, nodes: 节点, hash: 数据.hash || 持久化摘要(节点) };
    const 年龄 = 现在 - 线路优化内存.at;
    if (年龄 >= 线路优化保留毫秒) return null;
    return { nodes: 节点, fresh: 年龄 < 线路优化新鲜毫秒 };
  } catch (错误) {
    return null;
  }
}

async function 写入线路缓存(键, 节点, 探测有效, 独占) {
  const 现在 = Date.now();
  const 可存 = 可持久化节点(节点);
  const 哈希 = 持久化摘要(节点);
  线路优化内存 = {
    key: 键,
    at: 缓存时间戳(现在, 探测有效, 线路优化新鲜毫秒),
    nodes: 节点,
    hash: 哈希
  };
  if (!探测有效 || 独占 || !键值存储 || !可存.length) return 'skip';
  const 决定 = 判断缓存写入(线路写入账本, 现在, 哈希);
  线路写入账本 = 决定.账本;
  if (!决定.ok) return 决定.reason;
  try {
    await 键值存储.put('opt_pool', JSON.stringify({
      v: 2,
      key: 键,
      at: 现在,
      hash: 哈希,
      ledger: 线路写入账本,
      nodes: 可存.map(压缩节点)
    }), { expirationTtl: 21600 });
    return 'write';
  } catch (错误) {
    return 'skip';
  }
}

async function 拉取并解析(网址, 配置) {
  const 文本 = await 拉取优选文本(网址);
  if (!文本) return [];
  return 解析优选文本(文本, 配置);
}

async function 有限并发结算(任务, 并发数 = 5) {
  const 结果 = Array(任务.length);
  let 游标 = 0;
  async function 执行() {
    while (游标 < 任务.length) {
      const 索引 = 游标++;
      try {
        结果[索引] = { status: 'fulfilled', value: await 任务[索引]() };
      } catch (reason) {
        结果[索引] = { status: 'rejected', reason };
      }
    }
  }
  const 数量 = Math.min(Math.max(1, 并发数), 任务.length);
  await Promise.all(Array.from({ length: 数量 }, 执行));
  return 结果;
}

async function 读到判定(读取器, 超时毫秒) {
  const 块 = [];
  let 长度 = 0;
  const 截止 = Date.now() + 超时毫秒;
  while (Date.now() < 截止) {
    const 剩余 = Math.max(1, 截止 - Date.now());
    let 定时器 = null;
    const 片段 = await Promise.race([
      读取器.read().then(结果 => 结果).catch(() => null),
      new Promise(完成 => {
        定时器 = setTimeout(() => 完成(null), 剩余);
      })
    ]);
    if (定时器) clearTimeout(定时器);
    if (!片段 || 片段.done || !片段.value) return 长度 ? 'dead' : 'timeout';
    const 值 = 片段.value instanceof Uint8Array ? 片段.value : new Uint8Array(片段.value);
    块.push(值);
    长度 += 值.length;
    const 合并 = new Uint8Array(长度);
    let 偏移 = 0;
    for (const 段 of 块) {
      合并.set(段, 偏移);
      偏移 += 段.length;
    }
    const 判定 = 判断握手应答(合并);
    if (判定 !== 'wait') return 判定;
    if (长度 > 80) return 'dead';
  }
  return 'timeout';
}

async function 探测握手(主机, 端口, 超时毫秒) {
  let 套接字 = null;
  let 定时器 = null;
  try {
    套接字 = 连接({ hostname: 主机, port: Number(端口) || 443 });
    const 打开 = await Promise.race([
      套接字.opened.then(() => true).catch(() => false),
      new Promise(完成 => {
        定时器 = setTimeout(() => 完成(false), 超时毫秒);
      })
    ]);
    if (!打开 || !套接字.writable || !套接字.readable) return 'timeout';
    const 写入器 = 套接字.writable.getWriter();
    await 写入器.write(构造握手请求('www.cloudflare.com'));
    try {
      写入器.releaseLock();
    } catch (忽略) {}
    return await 读到判定(套接字.readable.getReader(), 超时毫秒);
  } catch (错误) {
    return 'dead';
  } finally {
    if (定时器) clearTimeout(定时器);
    try {
      if (套接字) 套接字.close();
    } catch (忽略) {}
  }
}

async function 测活候选(候选, 选项) {
  if (!选项.probe) return { nodes: (候选 || []).filter(稳定可下发), effective: true };
  // Workers 禁止 TCP 连接 Cloudflare 网段。公共入口由客户端测速，不能把平台拒绝记成节点故障。
  const 样本 = 挑选测活样本((候选 || []).filter(节点 =>
    节点?.pinned && 是公网地址(节点.ip) && !位于云墙网段(节点.ip)), 8);
  if (!样本.length) return { nodes: (候选 || []).filter(稳定可下发), effective: true };
  const 首轮 = await 并发映射(样本, 3, async 节点 => {
    const 端口 = 规范云墙端口(节点.port, !!节点.pinned);
    const 状态 = await 探测握手(节点.ip, 端口, 800);
    return { key: 节点键(节点), status: 状态 };
  });
  return 应用握手结果(候选, 首轮, 选项, true);
}

async function 域名仍可解析(域名) {
  const 控制器 = new AbortController();
  const 定时器 = setTimeout(() => 控制器.abort(), 2500);
  try {
    const 响应 = await fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(域名)}&type=A`, {
      signal: 控制器.signal,
      headers: { accept: 'application/dns-json' }
    });
    if (!响应.ok) return true;
    const 数据 = await 响应.json();
    if (数据.Status !== 0) return false;
    return Array.isArray(数据.Answer) && 数据.Answer.length > 0;
  } catch (错误) {
    return true;
  } finally {
    clearTimeout(定时器);
  }
}

async function 选取优选域名(数量) {
  const 候选 = 直连域名列表.map(项 => 项.domain).filter(Boolean).slice(0, 数量 + 4);
  const 结果 = await Promise.all(候选.map(async 域名 => (await 域名仍可解析(域名)) ? 域名 : ''));
  return 结果.filter(Boolean).slice(0, 数量).map(域名 => ({
    ip: 域名,
    port: 443,
    isp: '优选域名',
    tier: 4,
    kind: 'domain',
    latency: null,
    speed: 0,
    region: ''
  }));
}

function 自定义转节点() {
  const 地址 = 自定义优选地址列表.map(项 => ({
    ip: 项.ip,
    port: 项.port || 443,
    isp: 项.isp || '自定义优选',
    tier: 1,
    kind: 地址种类(项.ip),
    latency: null,
    speed: 0,
    region: '',
    pinned: true
  }));
  const 域名 = 自定义优选域名列表.map(项 => ({
    ip: 项.domain,
    port: 项.port || 443,
    isp: 项.name || '优选域名',
    tier: 1,
    kind: 'domain',
    latency: null,
    speed: 0,
    region: '',
    pinned: true
  }));
  return 地址.concat(域名).filter(项 => 项.kind);
}

function 收成云墙(列表) {
  return (列表 || []).filter(节点 => 可拨号节点(节点)).map(节点 => {
    if (!节点 || 节点.kind === 'domain') return 节点;
    return { ...节点, port: 规范云墙端口(节点.port, !!节点.pinned) };
  });
}

async function 读取仓库优选节点() {
  // Legacy YXURL feeds may supply addresses only. Use the same download
  // limits and network filtering as the built-in public feeds.
  const urls = 整理兜底池(String(优选地址源 || '').replace(/,/g, '\n'));
  const rows = [];
  for (const entry of urls) {
    const meta = 解析优选源(entry);
    const body = await 拉取优选文本(meta.url);
    for (const line of body.split(/\r?\n/)) {
      const m = /^(\[[a-f\d:]+\]|[\d.]+)(?::(\d{1,5}))?(?:#([^\r\n]*))?$/i.exec(line.trim());
      if (!m) continue;
      const ip = 规范化节点主机(m[1]);
      const port = Number(m[2] || 443);
      if (!位于云墙网段(ip) || !云墙安全端口.includes(port)) continue;
      rows.push({ip, port, isp:meta.isp || '多线', tier:1, kind:地址种类(ip),
        latency:null, speed:0, region:meta.region || ''});
      if (rows.length >= 30) return rows;
    }
  }
  return rows;
}

function 标成社区节点(列表, 是中转 = false) {
  return (列表 || []).map(节点 => {
    if (!节点 || 节点.kind === 'domain') return 节点;
    const 中转 = !!(是中转 && !位于云墙网段(节点.ip));
    return { ...节点, sourced: true, relay: 中转 || !!节点.relay };
  });
}

function 运营商仍启用(名称, 选项) {
  if (名称 === '移动') return !!选项.mobile;
  if (名称 === '联通') return !!选项.unicom;
  if (名称 === '电信') return !!选项.telecom;
  return true;
}

function 允许公共多线源() {
  return 开关值(当前环境.OPT_MULTILINE, true);
}

async function 拉取远程优选(选项) {
  const 任务 = [];
  if (启用优选地址) {
    const 已调度 = new Set();
    for (const 来源 of 主力优选源) {
      const 运营商列 = (来源.isps || []).filter(名称 => 运营商仍启用(名称, 选项));
      if (!运营商列.length) continue;
      已调度.add(来源.url);
      任务.push(() => 拉取并解析(来源.url, {
        tier: 来源.relay ? 2 : 1,
        fallbackName: 来源.relay ? '优选中转' : '优选IP',
        prefer: 来源.relay ? 'region' : 'isp',
        maxLines: 来源.maxLines
      }).then(列表 => {
        const 输出 = [];
        for (const 运营商 of 运营商列) {
          输出.push(...整理运营商优选节点(列表, {
            isp: 运营商,
            taggedOnly: 来源.taggedOnly,
            relay: 来源.relay,
            limit: (来源.limits && 来源.limits[运营商]) || 6
          }));
        }
        return 输出;
      }));
    }
    if (选项.ipv4) {
      for (const 来源 of 公开入口源(选项.region, 允许公共多线源(), 开关值(当前环境.OPT_REGIONAL, true))) {
        已调度.add(来源.url);
        任务.push(async () => 来源.parse(await 拉取优选文本(来源.url)));
      }
    }
    for (const 网址 of 选项.pool) {
      const 来源 = 解析优选源(网址);
      if (!来源 || 已调度.has(来源.url) || !运营商仍启用(来源.isp, 选项)) continue;
      任务.push(() => 拉取并解析(来源.url, {
        tier: 1, fallbackName: 来源.isp || '优选IP', fallbackRegion: 来源.region, prefer: 'isp', maxLines: 100
      }).then(列表 => 标成社区节点(列表.filter(项 => 项.kind !== 'domain'))));
    }
    if (选项.v6policy !== 'off' && 选项.ipv6) {
      任务.push(() => 拉取并解析(六版优选源, { tier: 3, fallbackName: 'IPv6优选', prefer: 'isp', maxLines: 30 }).then(列表 => 标成社区节点(列表.filter(项 => 项.kind === 'v6').slice(0, 8))));
    }
  }
  if (启用仓库优选 && 优选地址源) 任务.push(() => 读取仓库优选节点().then(列表 => 标成社区节点(列表)));
  // Workers Free 每次请求最多同时等待 6 个外连；保留一个余量给运行时其它请求。
  const 结算 = await 有限并发结算(任务, 5);
  let 节点 = [];
  for (const 项 of 结算) {
    if (项.status === 'fulfilled' && Array.isArray(项.value)) 节点 = 节点.concat(项.value);
  }
  节点 = 筛选优选(收成云墙(节点), 选项);
  节点 = 保留可用速度(节点, 4);
  const 质量 = 节点.filter(项 => 项.kind === 'v4' && 项.tier <= 2).length;
  if (启用优选地址 && 质量 < 5) {
    try {
      const 旧列表 = await 获取值地址列表();
      节点 = 节点.concat(标成社区节点(收成云墙((旧列表 || []).map(项 => ({
        ip: 项.ip,
        port: 443,
        isp: 项.isp || '优选IP',
        tier: 1,
        kind: 地址种类(项.ip),
        latency: null,
        speed: 0,
        region: ''
      })))));
    } catch (错误) {}
  }
  return 合并去重(节点);
}

async function 刷新线路候选(键, 选项, 本地候选, 独占, 历史节点 = []) {
  if (线路优化刷新任务 && 线路优化刷新键 === 键) return 线路优化刷新任务;
  线路优化刷新键 = 键;
  线路优化刷新任务 = (async () => {
    let 远程 = [];
    if (!独占 && (启用优选地址 || (启用仓库优选 && 优选地址源))) 远程 = await 拉取远程优选(选项);
    let 候选 = 收成云墙(本地候选.concat(远程));
    候选 = 保留可用速度(筛选优选(合并去重(候选), 选项), 4);
    const 测活 = await 测活候选(候选, 选项);
    候选 = 更新测活历史(测活.nodes, 历史节点).filter(稳定可下发);
    const 四版数 = 候选.filter(项 => 项.kind === 'v4').length;
    if (候选.length) await 写入线路缓存(键, 候选, 测活.effective && 四版数 > 0, 独占);
    return 候选;
  })().finally(() => {
    if (线路优化刷新键 === 键) 线路优化刷新任务 = null;
  });
  return 线路优化刷新任务;
}

async function 组装线路优化节点() {
  const 选项 = 读取当前线路选项();
  const 有自定义 = 自定义优选地址列表.length > 0 || 自定义优选域名列表.length > 0;
  const 独占 = 有自定义 && !选项.merge;
  const 本地 = [];
  if (有自定义) 本地.push(...自定义转节点());
  const 摘要 = 短哈希(JSON.stringify({
    本地: 本地.map(节点键),
    独占,
    域名: 启用优选域名 && !独占,
    地址: 启用优选地址 && !独占,
    仓库: 启用仓库优选 && !!优选地址源 && !独占,
    源: 优选地址源 || ''
  }));
  const 键 = 线路缓存键(选项, 摘要);
  const 缓存 = await 读取线路缓存(键);
  let 候选 = [];
  let 缓存状态 = 'miss';
  if (缓存 && 缓存.fresh) {
    候选 = 缓存.nodes;
    缓存状态 = 'fresh';
  } else if (缓存 && 缓存.nodes.length) {
    候选 = 缓存.nodes;
    缓存状态 = 'stale';
    const 刷新 = 刷新线路候选(键, 选项, 本地, 独占, 缓存.nodes).catch(() => []);
    if (执行上下文 && typeof 执行上下文.waitUntil === 'function') 执行上下文.waitUntil(刷新);
  } else {
    候选 = await 刷新线路候选(键, 选项, 本地, 独占, []);
    缓存状态 = 候选.length ? 'miss' : 'empty';
    if (!候选.length) 候选 = 筛选优选(合并去重(收成云墙(本地)), 选项);
  }
  候选 = (候选 || []).filter(稳定可下发);
  if (选项.anchor && !独占) 候选 = 标注保底(候选);
  const 入口 = 生成入口节点(线路入口域名);
  if (入口) 候选 = 合并去重(候选.concat([入口]));
  let 最终 = 编排优选节点(候选, 选项).filter(节点 => 节点 && (节点.kind === 'domain' || 可拨号节点(节点)));
  const 备用前置域名 = 读取备用前置域名();
  最终 = 分配前置域名(最终, 线路入口域名, 备用前置域名);
  const 池内 = 候选.filter(项 => 项.kind !== 'domain').length;
  const 已选地址 = 最终.filter(项 => 项.kind !== 'domain').length;
  const 边缘已测 = 最终.filter(项 => 项.kind !== 'domain' && 项.edgeStatus).length;
  const 边缘可达 = 最终.filter(项 => 项.kind !== 'domain' && 项.edgeStatus === 'ok').length;
  const 历史样本 = 最终.filter(项 => (Number(项.successes) || 0) + (Number(项.failures) || 0) > 0).length;
  const 稳定节点 = 最终.filter(项 => Number(项.successes) >= 2 && 历史成功率(项) >= 0.75 && !(Number(项.failureStreak) > 0)).length;
  const 区域统计 = ['AS', 'EU', 'NA'].map(区 => {
    const 项目 = 最终.filter(项 => 项.kind !== 'domain' && 地区大洲(项.region) === 区);
    return 区 + '=' + 项目.length + '/' + 项目.filter(项 => 项.speed >= 1).length;
  });
  线路优化摘要 = `on;count=${最终.length};selected=${已选地址};edge_ok=${边缘可达};edge_tested=${边缘已测};history=${历史样本};stable=${稳定节点};user_ok=unknown;fronts=${备用前置域名.length + 1};pool=${池内};cache=${缓存状态}`;
  线路优化摘要 += ';' + 区域统计.join(';');
  return 最终;
}

function 安静页面(状态 = 404) {
  const 页 = '<!DOCTYPE html><html lang="zh"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>页面</title></head><body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#f4f1ea;color:#1c2430;font-family:sans-serif"><p>这里没有内容。</p></body></html>';
  const 头 = { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' };
  if (状态 === 429) 头['Retry-After'] = '60';
  return new Response(页, { status: 状态, headers: 头 });
}

// v4 reads outbound policy exclusively from deployment bindings. Even an empty
// policy is explicit: direct only, never the legacy built-in or client fallback.
function 取反代池(环境, 机房) {
  const 模式 = String(环境.PROXYIP_MODE ?? 'auto').trim().toLowerCase();
  const 启用 = v4Yes(环境.REVERSE_PROXY_ENABLED ?? 'yes') && ['auto', 'fallback'].includes(模式);
  const 列表 = 启用 ? 解析反代池(环境.PROXYIP_POOL) : [];
  const 清单 = 启用 ? 授权清单地址(环境.PROXYIP_FEED_URL) : '';
  const 自动地区 = 整理地区(机房);
  const 指定地区 = 整理地区(环境.wk || 环境.WK || '');
  const 地区 = 指定地区 === 'all' ? 自动地区 : 指定地区;
  const 配置 = 环境.s || 环境.S;
  let 代理 = null;
  if (配置 && v4Yes(环境.OUTBOUND_PROXY_ENABLED)) {
    try { 代理 = 解析代理配置(配置); } catch {}
  }
  const 顺序 = String(环境.qj || 环境.QJ || '').toLowerCase();
  return {
    列表, 清单, 启用, 自动: 启用 && 模式 === 'auto',
    地区: (环境.rm || 环境.RM) === 'no' || 地区 === 'all' ? '' : 地区,
    代理, 仅走代理: 顺序 === 'only' || Boolean(配置 && !代理),
    启用代理降级: 顺序 === 'no'
  };
}

async function 建立自有反代连接(策略, 主机, 端口, 请求值) {
  const lease = 策略.lease;
  if (lease?.closed) throw Error('Session closed');
  // One dial per target. Never race duplicate sockets for the same destination.
  const 直连 = (地址, 端口值) => 限时建连(地址, 端口值, 连上游, 5000);
  // Track the raw socket before any SOCKS/CONNECT handshake. Timeouts and
  // stop requests must also close sockets still waiting for a proxy reply.
  const 尝试 = async (地址, 端口值, 信号, 代理) => {
    if (lease?.closed || 信号.aborted) throw Error('Session closed');
    let raw;
    const 关闭 = () => {
      const socket = raw;
      raw = null;
      try { socket?.close()?.catch?.(() => {}); } catch {}
    };
    const dial = {
      connect(...args) {
        if (lease?.closed || 信号.aborted) throw Error('Session closed');
        raw = 请求值?.connect ? 请求值.connect(...args) : 连接(...args);
        raw.closed?.catch(() => {});
        lease?.onClose(关闭);
        return raw;
      }
    };
    信号.addEventListener('abort', 关闭, {once: true});
    try {
      const socket = 代理
        ? await 处理值代理连接(地址类型_网址, 地址, 端口值, 策略.代理, dial, null)
        : 处理打开值套接字(地址, 端口值, dial);
      await socket.opened;
      if (lease?.closed || 信号.aborted) throw Error('Session closed');
      return socket;
    } catch (错误) {
      关闭();
      throw 错误;
    } finally {
      信号.removeEventListener('abort', 关闭);
    }
  };
  const 连上游 = (地址, 端口值, 信号) => 尝试(地址, 端口值, 信号, false);
  const 代理握手 = (地址, 端口值, 信号) => 尝试(地址, 端口值, 信号, true);
  const 走代理 = (地址, 端口值, 信号) => 信号
    ? 代理握手(地址, 端口值, 信号)
    : 限时建连(地址, 端口值, 代理握手, 5000);
  try {
    const socket = await 选择可信出站(策略, 主机, 端口, 开发工具分流, 直连, 走代理, 连上游);
    if (lease) {
      if (lease.closed) throw Error('Session closed');
      lease.connected();
    }
    return socket;
  } catch (error) {
    lease?.failed();
    throw error;
  }
}

async function 处理订阅请求(请求507, 用户506, 网址505 = null) {
/* ROUTE_OPT_END module */  if (!网址505) 网址505 = new URL(请求507.url);
  const 最终链接列表 = [];
  const 工作器域名504 = 网址505.hostname;
  const 目标503 = 网址505.searchParams.get('target') || 'base64';
  if (['vg','jk','jiakuan'].includes(目标503.toLowerCase())) return 安静页面();
  const 别名命名器502 = 创建值节点命名器(false);

/* ROUTE_OPT_START ech-subscription-static */
  // 只下发本域名自己的 ECHConfig。拿不到时留空，节点走普通 TLS，避免套用 cloudflare-ech.com 的配置后全部握手失败。
  let 加密客户端问候配置501 = null;
  线路ECH配置 = '';
  if (启用加密客户端问候) {
    线路ECH配置 = await 获取线路ECH配置(工作器域名504);
    加密客户端问候配置501 = 订阅用ECH值(true, 线路ECH配置) || null;
  }
/* ROUTE_OPT_END ech-subscription-static */
  async function 添加节点列表来源列表(列表498) {
    if (启用明文) {
      最终链接列表.push(...生成链接列表来源源(列表498, 用户506, 工作器域名504, 加密客户端问候配置501, false, 别名命名器502));
    }
    if (启用木马) {
      最终链接列表.push(...(await 生成木马链接列表来源源(列表498, 用户506, 工作器域名504, 加密客户端问候配置501, false, 别名命名器502)));
    }
    if (启用扩展传输) {
      最终链接列表.push(...生成扩展超文本链接列表来源源(列表498, 用户506, 工作器域名504, 加密客户端问候配置501, false, 别名命名器502));
    }
  }
/* ROUTE_OPT_START independent-node-builder */
  async function 添加独立入口节点列表(列表, 独立用户, 独立域名) {
    if (!列表.length) return;
    if (启用明文) {
      最终链接列表.push(...生成链接列表来源源(列表, 独立用户, 独立域名, 加密客户端问候配置501, false, 别名命名器502));
    }
    if (启用木马) {
      最终链接列表.push(...(await 生成木马链接列表来源源(列表, 独立用户, 独立域名, 加密客户端问候配置501, false, 别名命名器502)));
    }
    if (启用扩展传输) {
      最终链接列表.push(...生成扩展超文本链接列表来源源(列表, 独立用户, 独立域名, 加密客户端问候配置501, false, 别名命名器502));
    }
  }
  if (启用原生地址) await 添加节点列表来源列表([{ip: 工作器域名504, isp:'原生地址'}]);
/* ROUTE_OPT_END independent-node-builder */
/* ROUTE_OPT_START subscribe */
  if (!禁用优选 && 启用线路优化) {
    try {
      线路入口域名 = 工作器域名504;
      const 优化节点 = await 组装线路优化节点();
      if (优化节点.length > 0) {
        await 添加节点列表来源列表(优化节点);
        const 独立入口 = 读取独立入口(工作器域名504);
        const 独立候选 = 优化节点.filter(节点 => 节点 && 节点.kind !== 'domain').slice(0, 6);
        for (const 入口 of 独立入口) {
          const 入口节点 = 独立候选.map(节点 => ({
            ...节点,
            frontDomain: 入口.domain,
            isp: 入口.name + '·' + (节点.isp || '优选')
          }));
          await 添加独立入口节点列表(入口节点, 入口.uuid, 入口.domain);
        }
        if (线路优化摘要.startsWith('on;')) 线路优化摘要 += ';backends=' + (独立入口.length + 1);
      } else {
        线路优化摘要 = 'fallback';
      }
    } catch (优化错误) {
      线路优化摘要 = 'fallback';
    }
  } else {
    线路优化摘要 = 'off';
  }
  // Never replace a working local subscription with unrelated regions or a placeholder.
  if (!最终链接列表.length) return new Response(null, {status:503, headers:v4NoStore});
/* ROUTE_OPT_END subscribe */
  let 订阅内容;
  let 内容类型483 = 'text/plain; charset=utf-8';
  switch (目标503.toLowerCase()) {
    case atob('Y2xhc2g='):
    case atob('Y2xhc2hy'):
    case 解码64('c3Rhc2g='):
    case 'meta':
    case 解码64('Y2xhc2htZXRh'):
      订阅内容 = 生成值值589(最终链接列表);
      内容类型483 = 'text/yaml; charset=utf-8';
      break;
    case atob('c3VyZ2U='):
    case atob('c3VyZ2Uy'):
    case atob('c3VyZ2Uz'):
    case atob('c3VyZ2U0'):
      订阅内容 = 生成值值562(最终链接列表);
      内容类型483 = 'text/plain; charset=utf-8';
      break;
    case atob('cXVhbnR1bXVsdA=='):
    case atob('cXVhbng='):
    case 解码64('cXVhbng='):
      订阅内容 = 生成值值(最终链接列表);
      内容类型483 = 'text/plain; charset=utf-8';
      break;
    case atob('c3M='):
    case atob('c3Ny'):
      订阅内容 = btoa(最终链接列表.join('\n'));
      break;
    case atob('djJyYXk='):
      订阅内容 = btoa(最终链接列表.join('\n'));
      break;
    case atob('bG9vbg=='):
      订阅内容 = 生成值值552(最终链接列表);
      内容类型483 = 'text/plain; charset=utf-8';
      break;
    case atob('c2luZ2JveA=='):
    case 解码64('c2luZy1ib3g='):
    case 解码64('c2luZ2JveA=='):
      订阅内容 = 生成值值数据对象(最终链接列表);
      内容类型483 = 'application/json; charset=utf-8';
      break;
    default:
      订阅内容 = btoa(最终链接列表.join('\n'));
  }
  const 响应头部列表 = {
    'Content-Type': 内容类型483,
    'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0'
  };

/* ROUTE_OPT_START ech-response-header */
  // 添加ECH状态到响应头。没有本域名配置时标明跳过，节点仍按普通 TLS 下发。
  if (启用加密客户端问候 && 线路ECH配置) {
    响应头部列表['X-ECH-Status'] = 'ENABLED';
    响应头部列表['X-ECH-Mode'] = 线路ECH状态;
    响应头部列表['X-ECH-Config-Length'] = String(线路ECH配置.length);
  } else if (启用加密客户端问候) {
    响应头部列表['X-ECH-Status'] = 'SKIPPED';
    响应头部列表['X-ECH-Mode'] = 'off';
  }
/* ROUTE_OPT_END ech-response-header */
/* ROUTE_OPT_START header */
  响应头部列表['X-Iam5-Build'] = 入口版本;
  响应头部列表['Referrer-Policy'] = 'no-referrer';
  if (线路优化摘要) 响应头部列表['X-Opt'] = 线路优化摘要;
  return new Response(订阅内容, {
/* ROUTE_OPT_END header */    headers: 响应头部列表
  });
}
function 生成链接列表来源源(列表482, 用户481, 工作器域名480, 加密客户端问候配置479 = null, 跳过编号478 = false, 别名命名器477 = null) {
  const 云墙超文本端口476 = [80, 8080, 8880, 2052, 2082, 2086, 2095];
  const 云墙安全超文本端口475 = [443, 2053, 2083, 2087, 2096, 8443];
  const 默认安全超文本值474 = [443];
  const 默认超文本值473 = 禁用非传输层安全 ? [] : [80];
  const 链接列表472 = [];
  const 网页套接字路径471 = '/?ed=2048';
  const 协议470 = atob('dmxlc3M=');
  const 制作节点名称469 = 别名命名器477 || 创建值节点命名器(跳过编号478);
  for (const 项目468 of 列表482) {
/* ROUTE_OPT_START vless-source-server */
    const 服务器468 = 项目468.kind === 'domain' && 项目468.frontDomain ? 项目468.frontDomain : 项目468.ip;
    const 安全地址467 = 服务器468.includes(':') ? `[${服务器468}]` : 服务器468;
/* ROUTE_OPT_END vless-source-server */
    let 值值生成466 = [];
    if (项目468.port) {
      const 端口465 = 项目468.port;
      if (云墙安全超文本端口475.includes(端口465)) {
        值值生成466.push({
          port: 端口465,
          tls: true
        });
      } else if (云墙超文本端口476.includes(端口465)) {
        if (!禁用非传输层安全) {
          值值生成466.push({
            port: 端口465,
            tls: false
          });
        }
      } else {
        值值生成466.push({
          port: 端口465,
          tls: true
        });
      }
    } else {
      默认安全超文本值474.forEach(端口464 => {
        值值生成466.push({
          port: 端口464,
          tls: true
        });
      });
      默认超文本值473.forEach(端口463 => {
        值值生成466.push({
          port: 端口463,
          tls: false
        });
      });
    }
    for (const {
      port: 端口462,
      tls: 传输层安全461
    } of 值值生成466) {
      const 网页套接字节点名称460 = 制作节点名称469(项目468);
      if (传输层安全461) {
        const 网页套接字参数459 = new URLSearchParams({
          encryption: 'none',
          security: 'tls',
/* ROUTE_OPT_START vless-source-front */
          sni: 项目468.frontDomain || 工作器域名480,
          // randomized fingerprint may cause TLS compatibility issues with some Xray/uTLS clients.
          // Use chrome as default for better compatibility (chrome is also required when ECH is enabled).
          fp: 'chrome',
          type: 'ws',
          host: 项目468.frontDomain || 工作器域名480,
          path: 生成抗阻断路径(项目468, 用户481)
/* ROUTE_OPT_END vless-source-front */
        });
        处理值应用层协议协商值(网页套接字参数459);

/* ROUTE_OPT_START vless-source-ech */
        const 订阅ECH459 = 当前订阅ECH值();
        if (订阅ECH459) 网页套接字参数459.set('ech', 订阅ECH459);
/* ROUTE_OPT_END vless-source-ech */
        链接列表472.push(`${协议470}://${用户481}@${安全地址467}:${端口462}?${网页套接字参数459.toString()}#${encodeURIComponent(网页套接字节点名称460)}`);
      } else {
        const 网页套接字参数456 = new URLSearchParams({
          encryption: 'none',
          security: 'none',
          type: 'ws',
          host: 工作器域名480,
          path: 网页套接字路径471
        });
        链接列表472.push(`${协议470}://${用户481}@${安全地址467}:${端口462}?${网页套接字参数456.toString()}#${encodeURIComponent(网页套接字节点名称460)}`);
      }
    }
  }
  return 链接列表472;
}
async function 生成木马链接列表来源源(列表455, 用户454, 工作器域名453, 加密客户端问候配置452 = null, 跳过编号451 = false, 别名命名器450 = null) {
  const 云墙超文本端口449 = [80, 8080, 8880, 2052, 2082, 2086, 2095];
  const 云墙安全超文本端口448 = [443, 2053, 2083, 2087, 2096, 8443];
  const 默认安全超文本值 = [443];
  const 默认超文本值 = 禁用非传输层安全 ? [] : [80];
  const 链接列表447 = [];
  const 网页套接字路径446 = '/?ed=2048';
  const 密码445 = 传输路径 || 用户454;
  const 制作节点名称444 = 别名命名器450 || 创建值节点命名器(跳过编号451);
  for (const 项目443 of 列表455) {
/* ROUTE_OPT_START trojan-source-server */
    const 服务器443 = 项目443.kind === 'domain' && 项目443.frontDomain ? 项目443.frontDomain : 项目443.ip;
    const 安全地址442 = 服务器443.includes(':') ? `[${服务器443}]` : 服务器443;
/* ROUTE_OPT_END trojan-source-server */
    let 值值生成 = [];
    if (项目443.port) {
      const 端口441 = 项目443.port;
      if (云墙安全超文本端口448.includes(端口441)) {
        值值生成.push({
          port: 端口441,
          tls: true
        });
      } else if (云墙超文本端口449.includes(端口441)) {
        if (!禁用非传输层安全) {
          值值生成.push({
            port: 端口441,
            tls: false
          });
        }
      } else {
        值值生成.push({
          port: 端口441,
          tls: true
        });
      }
    } else {
      默认安全超文本值.forEach(端口440 => {
        值值生成.push({
          port: 端口440,
          tls: true
        });
      });
      默认超文本值.forEach(端口439 => {
        值值生成.push({
          port: 端口439,
          tls: false
        });
      });
    }
    for (const {
      port: 端口438,
      tls: 传输层安全
    } of 值值生成) {
      const 网页套接字节点名称437 = 制作节点名称444(项目443);
      if (传输层安全) {
        const 网页套接字参数436 = new URLSearchParams({
          security: 'tls',
/* ROUTE_OPT_START trojan-source-front */
          sni: 项目443.frontDomain || 工作器域名453,
          fp: 'chrome',
          type: 'ws',
          host: 项目443.frontDomain || 工作器域名453,
          path: 生成抗阻断路径(项目443, 用户454)
/* ROUTE_OPT_END trojan-source-front */
        });
        处理值应用层协议协商值(网页套接字参数436);

/* ROUTE_OPT_START trojan-source-ech */
        const 订阅ECH436 = 当前订阅ECH值();
        if (订阅ECH436) 网页套接字参数436.set('ech', 订阅ECH436);
/* ROUTE_OPT_END trojan-source-ech */
        链接列表447.push(`${atob('dHJvamFuOi8v')}${密码445}@${安全地址442}:${端口438}?${网页套接字参数436.toString()}#${encodeURIComponent(网页套接字节点名称437)}`);
      } else {
        const 网页套接字参数 = new URLSearchParams({
          security: 'none',
          type: 'ws',
          host: 工作器域名453,
          path: 网页套接字路径446
        });
        链接列表447.push(`${atob('dHJvamFuOi8v')}${密码445}@${安全地址442}:${端口438}?${网页套接字参数.toString()}#${encodeURIComponent(网页套接字节点名称437)}`);
      }
    }
  }
  return 链接列表447;
}
async function 计算值摘要(文本434) {
  const 缓冲区434 = await crypto.subtle.digest('MD5', new TextEncoder().encode(文本434));
  return Array.from(new Uint8Array(缓冲区434)).map(字节434 => 字节434.toString(16).padStart(2, '0')).join('');
}
async function 获取值地址列表() {
  const 分组线路映射 = {
    ctcc: '电信',
    cucc: '联通',
    cmcc: '移动',
    bgp: '多线',
    ipv6: 'IPv6'
  };
  const 值4已启用 = 获取配置值('ipv4', '') === '' || 获取配置值('ipv4', 'yes') !== 'no';
  const 值6已启用 = 获取配置值('ipv6', '') === '' || 获取配置值('ipv6', 'yes') !== 'no';
  const 值值432 = 获取配置值('ispMobile', '') === '' || 获取配置值('ispMobile', 'yes') !== 'no';
  const 值值431 = 获取配置值('ispUnicom', '') === '' || 获取配置值('ispUnicom', 'yes') !== 'no';
  const 值值430 = 获取配置值('ispTelecom', '') === '' || 获取配置值('ispTelecom', 'yes') !== 'no';
  try {
    const 时间戳434 = String(Date.now());
    const 内层摘要434 = await 计算值摘要(解码64('RGRsVHh0TjBzVU91'));
    const 请求密钥434 = await 计算值摘要(内层摘要434 + 解码64('NzBjbG91ZGZsYXJlYXBpa2V5') + 时间戳434);
/* ROUTE_OPT_START legacy-feed */
    const 数据434 = JSON.parse(await 拉取优选文本(`${解码64('aHR0cHM6Ly9hcGkudW91aW4uY29tL2luZGV4LnBocC9pbmRleC9DbG91ZGZsYXJl')}?key=${请求密钥434}&time=${时间戳434}`));
/* ROUTE_OPT_END legacy-feed */
    const 分组集合434 = 数据434 && 数据434.data;
    if (!分组集合434) return [];
    const 结果列表433 = [];
    for (const 分组名434 of Object.keys(分组线路映射)) {
      const 是否值6434 = 分组名434 === 'ipv6';
      if (是否值6434 && !值6已启用) continue;
      if (!是否值6434 && !值4已启用) continue;
      const 线路名434 = 分组线路映射[分组名434];
      if (线路名434 === '移动' && !值值432) continue;
      if (线路名434 === '联通' && !值值431) continue;
      if (线路名434 === '电信' && !值值430) continue;
      const 分组434 = 分组集合434[分组名434];
      const 条目列表434 = 分组434 && Array.isArray(分组434.info) ? 分组434.info : [];
      for (const 条目434 of 条目列表434) {
        const 地址434 = 规范化节点主机(条目434 && 条目434.ip);
        if (!地址434) continue;
        结果列表433.push({
          isp: 线路名434,
          ip: 地址434,
          colo: ''
        });
      }
    }
    return 结果列表433;
  } catch (事件值427) {}
  return [];
}
/* ROUTE_OPT_START v4-ws */
async function 处理网页套接字请求(req, lease, policy, u, env) {
  const vless = v4Yes(env.ev ?? env.EV ?? 'yes');
  const trojan = v4Yes(env.et ?? env.ET);
  if (!vless && !trojan) { lease.close(); return 安静页面(); }
  const [client, server] = Object.values(new WebSocketPair());
  server.accept();
  server.binaryType = 'arraybuffer';
  const ws = v4Socket(server, lease);
  const state = {反代策略: policy, fetcher: req.fetcher};
  // Bound queued data while the remote is connecting or applying backpressure.
  let queued = 0, pending = Promise.resolve();
  async function upload(bytes) {
    if (lease.closed) return;
    if (state.writer) {
      lease.count('up', bytes.byteLength);
      return state.writer.write(bytes);
    }
    let first;
    if (vless && bytes.length >= 24) first = 解析网页套接字值头部(bytes, u);
    if ((!first || first.hasError) && trojan && bytes.length >= 56) first = await 解析木马头部(bytes, u);
    if (!first || first.hasError || (first.isUDP && first.port !== 53)) return lease.invalid();
    if (lease.closed) return;
    lease.verified();
    const header = first.version ? new Uint8Array([first.version[0],0]) : null;
    // DNS-over-TCP shares the same caps and shutdown path as other streams.
    const host = first.isUDP ? '8.8.4.4' : first.hostname;
    await 处理值值384(first.addressType, host, first.port, first.rawClientData ?? bytes.subarray(first.rawIndex), ws, header, state);
  }
  function enqueue(input) {
    if (lease.closed) return;
    if (!(input instanceof ArrayBuffer || ArrayBuffer.isView(input))) return lease.invalid();
    const bytes = 处理值值8数组(input);
    queued += bytes.byteLength;
    if (!bytes.byteLength || queued > 传输上传队列上限) return lease.close();
    pending = pending.then(() => upload(bytes)).catch(() => lease.invalid())
      .finally(() => { queued -= bytes.byteLength; });
  }
  server.addEventListener('message', event => enqueue(event.data));
  const early = 处理基础64值数组(req.headers.get('sec-websocket-protocol') || '');
  if (early.error) lease.invalid();
  else if (early.earlyData) enqueue(early.earlyData);
  return new Response(null, {status:101, webSocket:client});
}

async function 处理值值384(type, host, port, data, ws, header, state) {
  const policy = state.反代策略;
  try {
    const socket = await 建立自有反代连接(policy, host, port, state.fetcher);
    state.writer = socket.writable.getWriter();
    // Start both directions before awaiting the write. Streams can apply
    // backpressure until the reader starts.
    if (data.byteLength) policy.lease?.count('up',data.byteLength);
    const sent = data.byteLength ? state.writer.write(data) : undefined;
    连接值279(socket, ws, header, null).finally(() => ws.close?.()).catch(() => {});
    await sent;
  } catch { ws.close?.(); }
}
/* ROUTE_OPT_END v4-ws */function 处理值值8数组(块356) {
  if (块356 instanceof Uint8Array) return 块356;
  if (块356 instanceof ArrayBuffer) return new Uint8Array(块356);
  if (ArrayBuffer.isView(块356)) return new Uint8Array(块356.buffer, 块356.byteOffset, 块356.byteLength);
  return new Uint8Array(块356);
}
function 拼接值8数组(头部355, 主体354) {
  const 头值353 = 处理值值8数组(头部355);
  const 乙值352 = 处理值值8数组(主体354);
  const 输出351 = new Uint8Array(头值353.byteLength + 乙值352.byteLength);
  输出351.set(头值353);
  输出351.set(乙值352, 头值353.byteLength);
  return 输出351;
}
function 创建块队列(本地值350, 值值349 = 本地值350, 项目列表上限 = Math.max(1, 值值349 >> 8)) {
  let 队列 = [];
  let 头部348 = 0;
  let 值字节347 = 0;
  let 值缓冲346 = null;
  function 处理本地值345() {
    if (头部348 > 32 && 头部348 * 2 >= 队列.length) {
      队列 = 队列.slice(头部348);
      头部348 = 0;
    }
  }
  function 处理本地值344() {
    if (头部348 >= 队列.length) return null;
    const 数据343 = 队列[头部348];
    队列[头部348++] = undefined;
    值字节347 -= 数据343.byteLength;
    处理本地值345();
    return 数据343;
  }
  return {
    get empty() {
      return 头部348 >= 队列.length;
    },
    clear() {
      队列 = [];
      头部348 = 0;
      值字节347 = 0;
    },
    sow(数据342) {
      const 数量值 = 数据342?.byteLength || 0;
      if (!数量值) return true;
      if (值字节347 + 数量值 > 值值349 || 队列.length - 头部348 >= 项目列表上限) return false;
      队列.push(数据342);
      值字节347 += 数量值;
      return true;
    },
    bundle(数据341 = null) {
      数据341 ||= 处理本地值344();
      if (!数据341 || 头部348 >= 队列.length || 数据341.byteLength >= 本地值350) return [数据341, false];
      let 本地值340 = 数据341.byteLength;
      let 结束 = 头部348;
      while (结束 < 队列.length) {
        const 本地值339 = 队列[结束];
        const 值值338 = 本地值340 + 本地值339.byteLength;
        if (值值338 > 本地值350) break;
        本地值340 = 值值338;
        结束++;
      }
      if (结束 === 头部348) return [数据341, false];
      const 输出 = 值缓冲346 ||= new Uint8Array(本地值350);
      输出.set(数据341);
      let 偏移337 = 数据341.byteLength;
      while (头部348 < 结束) {
        const 本地值336 = 队列[头部348];
        队列[头部348++] = undefined;
        值字节347 -= 本地值336.byteLength;
        输出.set(本地值336, 偏移337);
        偏移337 += 本地值336.byteLength;
      }
      处理本地值345();
      return [输出.subarray(0, 本地值340), true];
    }
  };
}
function 创建值值(网页套接字335) {
  const 本地值334 = 传输下载包大小;
  const 尾部 = 传输下载尾部;
  const 值值333 = Math.max(4096, 尾部 << 3);
  let 本地值332 = new Uint8Array(本地值334);
  let 值字节 = 0;
  let 计时器 = 0;
  let 值值331 = false;
  let 本地值330 = 0;
  let 值键 = 0;
  let 值值329 = 0;
  function 刷新() {
    if (计时器) clearTimeout(计时器);
    计时器 = 0;
    值值331 = false;
    if (!值字节) return;
    if (网页套接字335.readyState === 1) 网页套接字335.send(本地值332.subarray(0, 值字节).slice());
    本地值332 = new Uint8Array(本地值334);
    值字节 = 0;
    值值329 = 0;
  }
  function 处理本地值() {
    if (计时器 || 值值331) return;
    值值331 = true;
    值键 = 本地值330;
    queueMicrotask(() => {
      值值331 = false;
      if (!值字节 || 计时器) return;
      if (本地值334 - 值字节 < 尾部) return 刷新();
      计时器 = setTimeout(() => {
        计时器 = 0;
        if (!值字节) return;
        if (本地值334 - 值字节 < 尾部) return 刷新();
        if (值值329 < 2 && (本地值330 !== 值键 || 值字节 < 值值333)) {
          值值329++;
          值键 = 本地值330;
          return 处理本地值();
        }
        刷新();
      }, Math.max(传输下载延迟, 1));
    });
  }
  return {
    send(块328) {
      const 数据327 = 处理值值8数组(块328);
      let 偏移326 = 0;
      const 本地值325 = 数据327.byteLength;
      if (!本地值325) return;
      while (偏移326 < 本地值325) {
        if (!值字节 && 本地值325 - 偏移326 >= 本地值334) {
          const 大小324 = Math.min(本地值334, 本地值325 - 偏移326);
          if (网页套接字335.readyState === 1) 网页套接字335.send(偏移326 || 大小324 !== 本地值325 ? 数据327.subarray(偏移326, 偏移326 + 大小324) : 数据327);
          偏移326 += 大小324;
          continue;
        }
        const 大小323 = Math.min(本地值334 - 值字节, 本地值325 - 偏移326);
        本地值332.set(数据327.subarray(偏移326, 偏移326 + 大小323), 值字节);
        值字节 += 大小323;
        偏移326 += 大小323;
        本地值330++;
        if (值字节 === 本地值334 || 本地值334 - 值字节 < 尾部) 刷新();else 处理本地值();
      }
    },
    flush: 刷新
  };
}
function 处理打开值套接字(地址322, 端口321, 请求值320 = null) {
  const 目标 = {
    hostname: 地址322,
    port: 端口321
  };
  if (请求值320 && typeof 请求值320.connect === 'function') return 请求值320.connect(目标);
  return 连接(目标);
}
function 获取唯一标识字节(令牌305) {
  if (唯一标识字节缓存.has(令牌305)) return 唯一标识字节缓存.get(令牌305);
  const 十六进制 = String(令牌305 || '').replace(/-/g, '');
  if (十六进制.length !== 32) return null;
  const 字节304 = new Uint8Array(16);
  for (let 索引值303 = 0; 索引值303 < 16; 索引值303++) {
    const 值302 = Number.parseInt(十六进制.slice(索引值303 * 2, 索引值303 * 2 + 2), 16);
    if (Number.isNaN(值302)) return null;
    字节304[索引值303] = 值302;
  }
  if (唯一标识字节缓存.size > 16) 唯一标识字节缓存.clear();
  唯一标识字节缓存.set(令牌305, 字节304);
  return 字节304;
}
function 处理值唯一标识(字节301, 偏移300, 令牌299) {
  const 标识298 = 获取唯一标识字节(令牌299);
  return !!标识298 && 字节301[偏移300] === 标识298[0] && 字节301[偏移300 + 1] === 标识298[1] && 字节301[偏移300 + 2] === 标识298[2] && 字节301[偏移300 + 3] === 标识298[3] && 字节301[偏移300 + 4] === 标识298[4] && 字节301[偏移300 + 5] === 标识298[5] && 字节301[偏移300 + 6] === 标识298[6] && 字节301[偏移300 + 7] === 标识298[7] && 字节301[偏移300 + 8] === 标识298[8] && 字节301[偏移300 + 9] === 标识298[9] && 字节301[偏移300 + 10] === 标识298[10] && 字节301[偏移300 + 11] === 标识298[11] && 字节301[偏移300 + 12] === 标识298[12] && 字节301[偏移300 + 13] === 标识298[13] && 字节301[偏移300 + 14] === 标识298[14] && 字节301[偏移300 + 15] === 标识298[15];
}
function 解析网页套接字值头部(块297, 令牌) {
  const 字节296 = 处理值值8数组(块297);
  if (字节296.byteLength < 24) return {
    hasError: true,
    message: 错误_无效数据
  };
  const 本地值295 = 字节296.subarray(0, 1);
  if (!处理值唯一标识(字节296, 1, 令牌)) return {
    hasError: true,
    message: 错误_无效用户
  };
  const 值长度294 = 字节296[17];
  const 命令索引 = 18 + 值长度294;
  if (字节296.byteLength < 命令索引 + 5) return {
    hasError: true,
    message: 错误_无效数据
  };
  const 命令293 = 字节296[命令索引];
  let 是否用户数据报 = false;
  if (命令293 === 1) {} else if (命令293 === 2) {
    是否用户数据报 = true;
  } else {
    return {
      hasError: true,
      message: 错误_不支持命令
    };
  }
  const 端口索引292 = 19 + 值长度294;
  const 端口291 = 字节296[端口索引292] << 8 | 字节296[端口索引292 + 1];
  let 地址索引290 = 端口索引292 + 2,
    地址长度289 = 0,
    地址值索引 = 地址索引290 + 1,
    主机名288 = '';
  const 地址类型287 = 字节296[地址索引290];
  switch (地址类型287) {
    case 地址类型_四版:
      地址长度289 = 4;
      if (字节296.byteLength < 地址值索引 + 地址长度289) return {
        hasError: true,
        message: 错误_无效数据
      };
      主机名288 = `${字节296[地址值索引]}.${字节296[地址值索引 + 1]}.${字节296[地址值索引 + 2]}.${字节296[地址值索引 + 3]}`;
      break;
    case 地址类型_网址:
      if (字节296.byteLength < 地址值索引 + 1) return {
        hasError: true,
        message: 错误_无效数据
      };
      地址长度289 = 字节296[地址值索引++];
      if (字节296.byteLength < 地址值索引 + 地址长度289) return {
        hasError: true,
        message: 错误_无效数据
      };
      主机名288 = 共享解码器.decode(字节296.subarray(地址值索引, 地址值索引 + 地址长度289));
      break;
    case 地址类型_六版:
      地址长度289 = 16;
      if (字节296.byteLength < 地址值索引 + 地址长度289) return {
        hasError: true,
        message: 错误_无效数据
      };
      const 值6286 = [];
      const 值6视图 = new DataView(字节296.buffer, 字节296.byteOffset + 地址值索引, 地址长度289);
      for (let 索引值285 = 0; 索引值285 < 8; 索引值285++) 值6286.push(值6视图.getUint16(索引值285 * 2).toString(16));
      主机名288 = 值6286.join(':');
      break;
    default:
      return {
        hasError: true,
        message: `${错误_无效地址类型}: ${地址类型287}`
      };
  }
  if (!主机名288) return {
    hasError: true,
    message: `${错误_空地址}: ${地址类型287}`
  };
  return {
    hasError: false,
    addressType: 地址类型287,
    port: 端口291,
    hostname: 主机名288,
    isUDP: 是否用户数据报,
    rawIndex: 地址值索引 + 地址长度289,
    version: 本地值295
  };
}
async function 连接值279(远程套接字, 网页套接字278, 头部数据, 重试值) {
  let 头部277 = 头部数据,
    是否有数据 = false,
    本地值276 = false;

  // 关键：直连有时握手成功但远端长时间无数据，需要超时触发降级
  let 首次字节计时器 = null;
  if (重试值) {
    首次字节计时器 = setTimeout(() => {
      if (!是否有数据 && !本地值276) {
        本地值276 = true;
        try {
          远程套接字.close && 远程套接字.close();
        } catch (忽略值275) {}
        重试值();
      }
    }, 首字节超时);
  }
  const 本地值274 = 创建值值(网页套接字278);
  let 读取器273 = null;
  let 本地值272 = true;
  let 缓冲271 = new ArrayBuffer(传输块大小);
  try {
    try {
      读取器273 = 远程套接字.readable.getReader({
        mode: 'byob'
      });
    } catch (忽略值270) {
      本地值272 = false;
      读取器273 = 远程套接字.readable.getReader();
    }
    for (;;) {
      const 结果269 = 本地值272 ? await 读取器273.read(new Uint8Array(缓冲271, 0, 传输块大小)) : await 读取器273.read();
      if (结果269.done) break;
      const 读取值 = 结果269.value;
      let 块268 = 处理值值8数组(读取值);
      const 值缓冲 = 本地值272 && 读取值?.buffer instanceof ArrayBuffer && 读取值.buffer.byteLength >= 传输块大小 ? 读取值.buffer : new ArrayBuffer(传输块大小);
      if (!块268.byteLength) continue;
      if (!是否有数据) {
        是否有数据 = true;
        if (首次字节计时器) {
          clearTimeout(首次字节计时器);
          首次字节计时器 = null;
        }
      }
      if (网页套接字278.readyState !== 1) throw new Error(错误_网页套接字未打开);
      if (头部277) {
        块268 = 拼接值8数组(头部277, 块268);
        头部277 = null;
      }
      if (块268.byteLength >= 传输块大小 >> 1) {
        本地值274.flush();
        网页套接字278.send(块268);
        if (本地值272) 缓冲271 = new ArrayBuffer(传输块大小);
      } else {
        本地值274.send(块268.slice());
        if (本地值272) 缓冲271 = 值缓冲;
      }
    }
    本地值274.flush();
  } catch (错误267) {
    // 已经触发 retry 时不要关闭 WS（retry 会重新挂载新 socket）
    if (!本地值276) 关闭套接字值(网页套接字278);
  } finally {
    try {
      本地值274.flush();
    } catch (忽略值266) {}
    try {
      读取器273?.releaseLock();
    } catch (忽略值265) {}
  }
  if (首次字节计时器) {
    clearTimeout(首次字节计时器);
    首次字节计时器 = null;
  }
  if (!是否有数据 && !本地值276 && 重试值) 重试值();
}
async function 处理值代理连接(地址类型, 地址262, 端口261, 代理配置 = 已解析代理5配置, 请求值258 = null, 首包数据 = null) {
  // 按代理种类分派：隧道走建隧请求，其余保持套接字5 握手
  if (代理配置 && (代理配置.kind === 代理种类_隧道 || 代理配置.kind === 代理种类_安全隧道)) {
    return 处理值隧道连接(地址262, 端口261, 代理配置, 请求值258, 首包数据);
  }
  const {
    username: 本地值260,
    password: 密码259,
    hostname: 主机名258,
    socksPort: 代理端口257
  } = 代理配置;
  // 优先用请求自带的 fetcher 建连，回退到全局连接
  const 套接字256 = 处理打开值套接字(主机名258, 代理端口257, 请求值258);
  const 写入器255 = 套接字256.writable.getWriter();
  await 写入器255.write(new Uint8Array(本地值260 ? [5, 2, 0, 2] : [5, 1, 0]));
  const 读取器254 = 套接字256.readable.getReader();
  // 响应可能分片到达，按需累积到足够长度再解析；残留字节留给下一步
  let 残留字节 = new Uint8Array(0);
  async function 读满(需要长度) {
    while (残留字节.length < 需要长度) {
      const { value: 分片, done: 已结束 } = await 读取器254.read();
      if (已结束 || !分片) throw new Error(错误_代理连接失败);
      残留字节 = 拼接值8数组(残留字节, 分片);
    }
    return 残留字节;
  }
  function 取走(长度) {
    const 结果 = 残留字节.subarray(0, 长度);
    残留字节 = 残留字节.subarray(长度);
    return 结果;
  }
  let 本地值253 = await 读满(2);
  if (本地值253[0] !== 5 || 本地值253[1] === 255) throw new Error(错误_代理无可用方法);
  const 选中方法 = 本地值253[1];
  取走(2);
  if (选中方法 === 2) {
    if (!本地值260 || !密码259) throw new Error(错误_代理需要认证);
    const 编码器252 = new TextEncoder();
    const 认证请求 = new Uint8Array([1, 本地值260.length, ...编码器252.encode(本地值260), 密码259.length, ...编码器252.encode(密码259)]);
    await 写入器255.write(认证请求);
    本地值253 = await 读满(2);
    if (本地值253[0] !== 1 || 本地值253[1] !== 0) throw new Error(错误_代理认证失败);
    取走(2);
  }
  // 统一用域名型寻址：调用方的地址类型编号在不同协议下含义不一致（值协议 2=域名，
  // 木马协议 3=域名），按编号分支会把域名当成六版地址编错。交给代理自己解析更稳。
  const 编码器251 = new TextEncoder();
  const 目标字节 = 编码器251.encode(规范化目标地址(地址262));
  const 本地值250 = new Uint8Array([3, 目标字节.length, ...目标字节]);
  await 写入器255.write(new Uint8Array([5, 1, 0, ...本地值250, 端口261 >> 8, 端口261 & 255]));
  // 连接应答长度随绑定地址类型而变，先读固定的 4 字节头再按类型补齐
  本地值253 = await 读满(4);
  if (本地值253[1] !== 0) throw new Error(错误_代理连接失败);
  const 绑定地址类型 = 本地值253[3];
  let 应答长度;
  if (绑定地址类型 === 1) {
    应答长度 = 10;
  } else if (绑定地址类型 === 4) {
    应答长度 = 22;
  } else if (绑定地址类型 === 3) {
    应答长度 = 7 + (await 读满(5))[4];
  } else {
    throw new Error(错误_代理响应异常);
  }
  await 读满(应答长度);
  取走(应答长度);
  // 首包必须在释放写入器之前发出，与握手共用同一个写入器
  if (首包数据 && 首包数据.byteLength) await 写入器255.write(首包数据);
  写入器255.releaseLock();
  读取器254.releaseLock();
  // 应答之后若已捎带目标数据，重新挂回流首部，避免丢首包
  if (残留字节.length) return 包装残留套接字(套接字256, 残留字节);
  return 套接字256;
}
// 六版地址在域名型寻址里不带方括号
function 规范化目标地址(地址234值) {
  const 文本 = String(地址234值 || '');
  return /^\[.*\]$/.test(文本) ? 文本.slice(1, -1) : 文本;
}
async function 处理值隧道连接(地址238值, 端口237值, 代理配置, 请求值236值 = null, 首包数据235值 = null) {
  const {
    username: 隧道用户,
    password: 隧道密码,
    hostname: 隧道主机,
    socksPort: 隧道端口,
    kind: 隧道种类
  } = 代理配置;
  const 连接选项 = 隧道种类 === 代理种类_安全隧道 ? {
    secureTransport: 'on',
    allowHalfOpen: false
  } : undefined;
  const 目标参数 = {
    hostname: 隧道主机,
    port: 隧道端口
  };
  // 优先用请求自带的 fetcher 建连，回退到全局连接
  const 套接字 = 请求值236值 && typeof 请求值236值.connect === 'function' ? (连接选项 === undefined ? 请求值236值.connect(目标参数) : 请求值236值.connect(目标参数, 连接选项)) : 连接(目标参数, 连接选项);
  if (套接字?.opened) await 套接字.opened;
  // IPv6 目标在请求行里要带方括号
  const 目标主机 = 地址238值.includes(':') && !/^\[.*\]$/.test(地址238值) ? `[${地址238值}]` : 地址238值;
  const 目标地址 = `${目标主机}:${端口237值}`;
  let 请求头 = `${文本_连接方法} ${目标地址}${文本_协议版本}${文本_换行}` + `${文本_主机头}${目标地址}${文本_换行}` + `${文本_用户代理头}${文本_换行}` + `${文本_代理保持}${文本_换行}`;
  if (隧道用户) {
    请求头 += `${文本_代理认证头}${btoa(`${隧道用户}:${隧道密码 || ''}`)}${文本_换行}`;
  }
  请求头 += 文本_换行;
  const 写入器 = 套接字.writable.getWriter();
  const 读取器 = 套接字.readable.getReader();
  try {
    await 写入器.write(new TextEncoder().encode(请求头));
    // 响应可能分片到达，累积到头部结束（空行）为止
    const 分隔 = [13, 10, 13, 10];
    let 缓冲 = new Uint8Array(0);
    let 头部结束 = -1;
    while (头部结束 < 0) {
      const {
        value: 分片,
        done: 已结束
      } = await 读取器.read();
      if (已结束 || !分片) throw new Error(错误_代理隧道失败);
      缓冲 = 拼接值8数组(缓冲, 分片);
      for (let 位置 = 0; 位置 + 3 < 缓冲.length; 位置++) {
        if (缓冲[位置] === 分隔[0] && 缓冲[位置 + 1] === 分隔[1] && 缓冲[位置 + 2] === 分隔[2] && 缓冲[位置 + 3] === 分隔[3]) {
          头部结束 = 位置 + 4;
          break;
        }
      }
      if (头部结束 < 0 && 缓冲.length > 8192) throw new Error(错误_代理响应异常);
    }
    const 状态行 = 共享解码器.decode(缓冲.subarray(0, Math.min(头部结束, 128)));
    if (!状态行.startsWith(文本_响应前缀)) throw new Error(错误_代理响应异常);
    const 状态码 = Number(状态行.split(' ')[1]);
    if (!(状态码 >= 200 && 状态码 < 300)) throw new Error(错误_代理隧道失败);
    // 代理在头部之后可能已经捎带了目标数据，需要交还给下游
    const 残留数据 = 缓冲.subarray(头部结束);
    // 首包在释放写入器之前发出
    if (首包数据235值 && 首包数据235值.byteLength) await 写入器.write(首包数据235值);
    写入器.releaseLock();
    读取器.releaseLock();
    if (残留数据.byteLength) return 包装残留套接字(套接字, 残留数据);
    return 套接字;
  } catch (隧道错误) {
    try {
      写入器.releaseLock();
    } catch (忽略隧道1) {}
    try {
      读取器.releaseLock();
    } catch (忽略隧道2) {}
    try {
      套接字.close();
    } catch (忽略隧道3) {}
    throw 隧道错误;
  }
}
// 把建隧响应里捎带的目标数据重新挂回可读流首部
function 包装残留套接字(套接字, 残留数据) {
  let 上游读取器 = null;
  const 新可读 = new ReadableStream({
    start(控制器) {
      控制器.enqueue(残留数据);
      上游读取器 = 套接字.readable.getReader();
    },
    async pull(控制器) {
      const {
        value: 分片,
        done: 已结束
      } = await 上游读取器.read();
      if (已结束) {
        控制器.close();
        return;
      }
      控制器.enqueue(分片);
    },
    cancel(原因) {
      try {
        上游读取器?.cancel(原因);
      } catch (忽略取消) {}
    }
  });
  return {
    readable: 新可读,
    writable: 套接字.writable,
    closed: 套接字.closed,
    opened: 套接字.opened,
    close: () => 套接字.close()
  };
}
function 解析代理配置(地址249) {
  let 剩余地址 = String(地址249 || '').trim();
  // 按前缀识别代理种类，无前缀保持原有行为（套接字5）
  let 代理种类 = 代理种类_套接字5;
  const 小写地址 = 剩余地址.toLowerCase();
  if (小写地址.startsWith(前缀_安全超文本)) {
    代理种类 = 代理种类_安全隧道;
    剩余地址 = 剩余地址.slice(前缀_安全超文本.length);
  } else if (小写地址.startsWith(前缀_超文本)) {
    代理种类 = 代理种类_隧道;
    剩余地址 = 剩余地址.slice(前缀_超文本.length);
  } else if (小写地址.startsWith(前缀_套接字5)) {
    剩余地址 = 剩余地址.slice(前缀_套接字5.length);
  } else if (小写地址.startsWith(前缀_套接字)) {
    剩余地址 = 剩余地址.slice(前缀_套接字.length);
  }
  // 去掉可能存在的尾部路径，只留 认证@主机:端口
  const 路径位置 = 剩余地址.indexOf('/');
  if (路径位置 >= 0) 剩余地址 = 剩余地址.slice(0, 路径位置);
  if (!剩余地址) throw new Error(错误_无效代理地址);
  let [本地值248, 本地值247] = 剩余地址.split("@").reverse();
  let 本地值246, 密码245, 主机名244, 代理端口;
  if (本地值247) {
    const 本地值243 = 本地值247.split(":");
    if (本地值243.length !== 2) throw new Error(错误_无效代理地址);
    [本地值246, 密码245] = 本地值243;
  }
  const 本地值242 = 本地值248.split(":");
  const 末段值 = 本地值242.pop();
  代理端口 = Number(末段值);
  // 隧道模式允许省略端口，按明文 80 / 安全 443 兜底
  if (isNaN(代理端口)) {
    if (代理种类 === 代理种类_套接字5) throw new Error(错误_无效代理地址);
    本地值242.push(末段值);
    代理端口 = 代理种类 === 代理种类_安全隧道 ? 443 : 80;
  }
  主机名244 = 本地值242.join(":");
  if (!主机名244) throw new Error(错误_无效代理地址);
  if (主机名244.includes(":") && !/^\[.*\]$/.test(主机名244)) throw new Error(错误_无效代理地址);
  return {
    username: 本地值246,
    password: 密码245,
    hostname: 主机名244,
    socksPort: 代理端口,
    kind: 代理种类
  };
}
async function 解析木马头部(缓冲234, 本地值233) {
  const 字节 = 处理值值8数组(缓冲234);
  /* ROUTE_OPT_START v4-trojan */
const 密码值井号 = 本地值233;
/* ROUTE_OPT_END v4-trojan */
  const 值224密码 = await 处理值224井号(密码值井号);
  if (字节.byteLength < 56) {
    return {
      hasError: true,
      message: "invalid " + atob('dHJvamFu') + " data - too short"
    };
  }
  let 值值索引 = 56;
  if (字节[56] !== 0x0d || 字节[57] !== 0x0a) {
    return {
      hasError: true,
      message: "invalid " + atob('dHJvamFu') + " header format (missing CR LF)"
    };
  }
  const 密码232 = 共享解码器.decode(字节.subarray(0, 值值索引));
  if (密码232 !== 值224密码) {
    return {
      hasError: true,
      message: "invalid " + atob('dHJvamFu') + " password"
    };
  }
  const 代理5数据缓冲 = 字节.subarray(值值索引 + 2);
  if (代理5数据缓冲.byteLength < 6) {
    return {
      hasError: true,
      message: atob('aW52YWxpZCBTT0NLUzUgcmVxdWVzdCBkYXRh')
    };
  }
  const 视图231 = new DataView(代理5数据缓冲.buffer, 代理5数据缓冲.byteOffset, 代理5数据缓冲.byteLength);
  const 命令230 = 视图231.getUint8(0);
  if (命令230 !== 1) {
    return {
      hasError: true,
      message: "unsupported command, only TCP (CONNECT) is allowed"
    };
  }
  const 本地值229 = 视图231.getUint8(1);
  let 地址长度 = 0;
  let 地址索引228 = 2;
  let 地址227 = "";
  switch (本地值229) {
    case 1:
      地址长度 = 4;
      地址227 = 代理5数据缓冲.subarray(地址索引228, 地址索引228 + 地址长度).join(".");
      break;
    case 3:
      地址长度 = 代理5数据缓冲[地址索引228];
      地址索引228 += 1;
      地址227 = 共享解码器.decode(代理5数据缓冲.subarray(地址索引228, 地址索引228 + 地址长度));
      break;
    case 4:
      地址长度 = 16;
      const 数据视图 = new DataView(代理5数据缓冲.buffer, 代理5数据缓冲.byteOffset + 地址索引228, 地址长度);
      const 值6 = [];
      for (let 索引值226 = 0; 索引值226 < 8; 索引值226++) {
        值6.push(数据视图.getUint16(索引值226 * 2).toString(16));
      }
      地址227 = 值6.join(":");
      break;
    default:
      return {
        hasError: true,
        message: `invalid addressType is ${本地值229}`
      };
  }
  if (!地址227) {
    return {
      hasError: true,
      message: `address is empty, addressType is ${本地值229}`
    };
  }
  const 端口索引225 = 地址索引228 + 地址长度;
  const 端口远程 = new DataView(代理5数据缓冲.buffer, 代理5数据缓冲.byteOffset + 端口索引225, 2).getUint16(0);
  return {
    hasError: false,
    addressRemote: 地址227,
    addressType: 本地值229,
    port: 端口远程,
    hostname: 地址227,
    rawClientData: 代理5数据缓冲.subarray(端口索引225 + 4)
  };
}
async function 处理值224井号(文本224) {
  const 编码器 = new TextEncoder();
  const 数据223 = 编码器.encode(文本224);
  const 本地值222 = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
  let 头部游标 = [0xc1059ed8, 0x367cd507, 0x3070dd17, 0xf70e5939, 0xffc00b31, 0x68581511, 0x64f98fa7, 0xbefa4fa4];
  const 消息长度 = 数据223.length;
  const 值长度221 = 消息长度 * 8;
  const 值长度220 = Math.ceil((消息长度 + 9) / 64) * 64;
  const 本地值219 = new Uint8Array(值长度220);
  本地值219.set(数据223);
  本地值219[消息长度] = 0x80;
  const 视图 = new DataView(本地值219.buffer);
  视图.setUint32(值长度220 - 4, 值长度221, false);
  for (let 块218 = 0; 块218 < 值长度220; 块218 += 64) {
    const 写入器包装 = new Uint32Array(64);
    for (let 索引值217 = 0; 索引值217 < 16; 索引值217++) {
      写入器包装[索引值217] = 视图.getUint32(块218 + 索引值217 * 4, false);
    }
    for (let 索引值216 = 16; 索引值216 < 64; 索引值216++) {
      const 值0215 = 处理值值200(写入器包装[索引值216 - 15], 7) ^ 处理值值200(写入器包装[索引值216 - 15], 18) ^ 写入器包装[索引值216 - 15] >>> 3;
      const 值1214 = 处理值值200(写入器包装[索引值216 - 2], 17) ^ 处理值值200(写入器包装[索引值216 - 2], 19) ^ 写入器包装[索引值216 - 2] >>> 10;
      写入器包装[索引值216] = 写入器包装[索引值216 - 16] + 值0215 + 写入器包装[索引值216 - 7] + 值1214 >>> 0;
    }
    let [甲值213, 乙值, 丙值212, 丁值211, 事件值210, 表单值, 本地值209, 头值208] = 头部游标;
    for (let 索引值207 = 0; 索引值207 < 64; 索引值207++) {
      const 值1206 = 处理值值200(事件值210, 6) ^ 处理值值200(事件值210, 11) ^ 处理值值200(事件值210, 25);
      const 本地值205 = 事件值210 & 表单值 ^ ~事件值210 & 本地值209;
      const 值1 = 头值208 + 值1206 + 本地值205 + 本地值222[索引值207] + 写入器包装[索引值207] >>> 0;
      const 值0 = 处理值值200(甲值213, 2) ^ 处理值值200(甲值213, 13) ^ 处理值值200(甲值213, 22);
      const 本地值204 = 甲值213 & 乙值 ^ 甲值213 & 丙值212 ^ 乙值 & 丙值212;
      const 值2203 = 值0 + 本地值204 >>> 0;
      头值208 = 本地值209;
      本地值209 = 表单值;
      表单值 = 事件值210;
      事件值210 = 丁值211 + 值1 >>> 0;
      丁值211 = 丙值212;
      丙值212 = 乙值;
      乙值 = 甲值213;
      甲值213 = 值1 + 值2203 >>> 0;
    }
    头部游标[0] = 头部游标[0] + 甲值213 >>> 0;
    头部游标[1] = 头部游标[1] + 乙值 >>> 0;
    头部游标[2] = 头部游标[2] + 丙值212 >>> 0;
    头部游标[3] = 头部游标[3] + 丁值211 >>> 0;
    头部游标[4] = 头部游标[4] + 事件值210 >>> 0;
    头部游标[5] = 头部游标[5] + 表单值 >>> 0;
    头部游标[6] = 头部游标[6] + 本地值209 >>> 0;
    头部游标[7] = 头部游标[7] + 头值208 >>> 0;
  }
  const 结果202 = [];
  for (let 索引值201 = 0; 索引值201 < 7; 索引值201++) {
    结果202.push((头部游标[索引值201] >>> 24 & 0xff).toString(16).padStart(2, '0'), (头部游标[索引值201] >>> 16 & 0xff).toString(16).padStart(2, '0'), (头部游标[索引值201] >>> 8 & 0xff).toString(16).padStart(2, '0'), (头部游标[索引值201] & 0xff).toString(16).padStart(2, '0'));
  }
  return 结果202.join('');
}
function 处理值值200(值199, 本地值198) {
  return 值199 >>> 本地值198 | 值199 << 32 - 本地值198;
}
let 值值197 = 0;
const 值超文本缓冲大小 = 128 * 1024;
const 连接超时值 = 5000;
const 值超时值 = 45000;
const 上限值196 = 2;
const 上限值 = 32;
const 叉HTTP霍夫曼码长 = [
13, 23, 28, 28, 28, 28, 28, 28, 28, 24, 30, 28, 28, 30, 28, 28,
	28, 28, 28, 28, 28, 28, 30, 28, 28, 28, 28, 28, 28, 28, 28, 28,
	6, 10, 10, 12, 13, 6, 8, 11, 10, 10, 8, 11, 8, 6, 6, 6,
	5, 5, 5, 6, 6, 6, 6, 6, 6, 6, 7, 8, 15, 6, 12, 10,
	13, 6, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7,
	7, 7, 7, 7, 7, 7, 7, 7, 8, 7, 8, 13, 19, 13, 14, 6,
	15, 5, 6, 5, 6, 5, 6, 6, 6, 5, 7, 7, 6, 6, 6, 5,
	6, 7, 6, 5, 5, 6, 7, 7, 7, 7, 7, 15, 11, 14, 13, 28,
	20, 22, 20, 20, 22, 22, 22, 23, 22, 23, 23, 23, 23, 23, 24, 23,
	24, 24, 22, 23, 24, 23, 23, 23, 23, 21, 22, 23, 22, 23, 23, 24,
	22, 21, 20, 22, 22, 23, 23, 21, 23, 22, 22, 24, 21, 22, 23, 23,
	21, 21, 22, 21, 23, 22, 23, 23, 20, 22, 22, 22, 23, 22, 22, 23,
	26, 26, 20, 19, 22, 23, 22, 25, 26, 26, 26, 27, 27, 26, 24, 25,
	19, 21, 26, 27, 27, 26, 27, 24, 21, 21, 26, 26, 28, 27, 27, 27,
	20, 24, 20, 21, 22, 21, 21, 23, 22, 22, 25, 25, 24, 24, 26, 23,
	26, 27, 26, 26, 27, 27, 27, 27, 27, 28, 27, 27, 27, 27, 27, 26,
	30
];
// xhttp 抗指纹填充：从 UUID 派生隐蔽的头名/键名，与订阅侧 extra 约定一致
function 获取叉HTTP填充标识(标识串) {
  return { 头: 标识串.slice(1, 7), 键: '_' + 标识串.slice(25, 31) };
}
function 计算叉HTTP霍夫曼字节长度(字符串) {
  const 字节 = new TextEncoder().encode(字符串);
  let 总位数 = 0;
  for (let 索引 = 0; 索引 < 字节.length; 索引++) 总位数 += 叉HTTP霍夫曼码长[字节[索引]];
  return Math.ceil(总位数 / 8);
}
function 提取叉HTTP填充值(请求, 填充头, 填充键) {
  const 头值 = 请求.headers.get(填充头);
  if (头值) {
    try {
      const 解析 = new URL(头值, 'https://x.invalid');
      const 查询值 = 解析.searchParams.get(填充键);
      if (查询值) return 查询值;
    } catch (忽略) {}
    return 头值;
  }
  try {
    return new URL(请求.url).searchParams.get(填充键) || '';
  } catch (忽略) {
    return '';
  }
}
function 校验叉HTTP填充(请求, 填充头, 填充键) {
  const 填充 = 提取叉HTTP填充值(请求, 填充头, 填充键);
  if (!填充) return true;
  const 长度 = 计算叉HTTP霍夫曼字节长度(填充);
  return 长度 >= 98 && 长度 <= 1002;
}
const 叉HTTP填充字符集 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
function 生成叉HTTP填充串(长度) {
  const 字符集长度 = 叉HTTP填充字符集.length;
  let 结果 = '';
  for (let 索引 = 0; 索引 < 长度; 索引++) 结果 += 叉HTTP填充字符集[Math.floor(Math.random() * 字符集长度)];
  return 结果;
}
function 处理扩展超文本值195(本地值194) {
  return new Promise(结果值193 => setTimeout(结果值193, 本地值194));
}
function 验证唯一标识扩展超文本(标识192, 唯一标识191) {
  for (let 索引190 = 0; 索引190 < 16; 索引190++) {
    if (标识192[索引190] !== 唯一标识191[索引190]) {
      return false;
    }
  }
  return true;
}
class 扩展超文本计数器 {
  #total;
  constructor() {
    this.#total = 0;
  }
  get() {
    return this.#total;
  }
  add(大小189) {
    this.#total += 大小189;
  }
}
function 处理值值值(首次, ...本地值188) {
  let 长度 = 首次.length;
  for (let 甲值187 of 本地值188) {
    长度 += 甲值187.length;
  }
  const 结果值186 = new 首次.constructor(长度);
  结果值186.set(首次, 0);
  长度 = 首次.length;
  for (let 甲值185 of 本地值188) {
    结果值186.set(甲值185, 长度);
    长度 += 甲值185.length;
  }
  return 结果值186;
}
function 解析唯一标识扩展超文本(唯一标识184) {
  唯一标识184 = 唯一标识184.replaceAll('-', '');
  const 结果值183 = [];
  for (let 索引182 = 0; 索引182 < 16; 索引182++) {
    const 取值181 = parseInt(唯一标识184.substr(索引182 * 2, 2), 16);
    结果值183.push(取值181);
  }
  return 结果值183;
}
function 获取扩展超文本缓冲(大小) {
  return new Uint8Array(new ArrayBuffer(大小 || 值超文本缓冲大小));
}
/* ROUTE_OPT_START v4-reader */
async function 读取扩展超文本头部(本地值180, 唯一标识字符串, lease) {
  const 读取器179 = 本地值180.getReader({mode:'byob'});
  lease.onClose(() => 读取器179.cancel().catch(() => {}));
/* ROUTE_OPT_END v4-reader */
  try {
    let 结果值178 = await 读取器179.readAtLeast(1 + 16 + 1, 获取扩展超文本缓冲());
    let 本地值177 = 0;
    let 索引 = 0;
    let 缓存 = 结果值178.value;
    本地值177 += 结果值178.value.length;
    const 本地值176 = 缓存[0];
    const 标识175 = 缓存.slice(1, 1 + 16);
    const 唯一标识174 = 解析唯一标识扩展超文本(唯一标识字符串);
    if (!验证唯一标识扩展超文本(标识175, 唯一标识174)) {
      return `invalid UUID`;
    }
    const 值长度173 = 缓存[1 + 16];
    const 地址值1 = 1 + 16 + 1 + 值长度173 + 1 + 2 + 1;
    if (地址值1 + 1 > 本地值177) {
      if (结果值178.done) {
        return `header too short`;
      }
      索引 = 地址值1 + 1 - 本地值177;
      结果值178 = await 读取器179.readAtLeast(索引, 获取扩展超文本缓冲());
      本地值177 += 结果值178.value.length;
      缓存 = 处理值值值(缓存, 结果值178.value);
    }
    const 命令 = 缓存[1 + 16 + 1 + 值长度173];
    if (命令 !== 1) {
      return `unsupported command: ${命令}`;
    }
    const 端口172 = (缓存[地址值1 - 1 - 2] << 8) + 缓存[地址值1 - 1 - 1];
    const 本地值171 = 缓存[地址值1 - 1];
    let 头部长度 = -1;
    if (本地值171 === 地址类型_四版) {
      头部长度 = 地址值1 + 4;
    } else if (本地值171 === 地址类型_六版) {
      头部长度 = 地址值1 + 16;
    } else if (本地值171 === 地址类型_网址) {
      头部长度 = 地址值1 + 1 + 缓存[地址值1];
    }
    if (头部长度 < 0) {
      return 'read address type failed';
    }
    索引 = 头部长度 - 本地值177;
    if (索引 > 0) {
      if (结果值178.done) {
        return `read address failed`;
      }
      结果值178 = await 读取器179.readAtLeast(索引, 获取扩展超文本缓冲());
      本地值177 += 结果值178.value.length;
      缓存 = 处理值值值(缓存, 结果值178.value);
    }
    let 主机名170 = '';
    索引 = 地址值1;
    switch (本地值171) {
      case 地址类型_四版:
        主机名170 = 缓存.slice(索引, 索引 + 4).join('.');
        break;
      case 地址类型_网址:
        主机名170 = new TextDecoder().decode(缓存.slice(索引 + 1, 索引 + 1 + 缓存[索引]));
        break;
      case 地址类型_六版:
        主机名170 = 缓存.slice(索引, 索引 + 16).reduce((字符串值, 值2169, 值2, 甲值) => 值2 % 2 ? 字符串值.concat(((甲值[值2 - 1] << 8) + 值2169).toString(16)) : 字符串值, []).join(':');
        break;
    }
    if (主机名170.length < 1) {
      return 'failed to parse hostname';
    }
    const 数据 = 缓存.slice(头部长度);
    return {
      hostname: 主机名170,
      port: 端口172,
      data: 数据,
      resp: new Uint8Array([本地值176, 0]),
      reader: 读取器179,
      done: 结果值178.done
    };
  } catch (错误168) {
    try {
      读取器179.releaseLock();
    } catch (忽略值167) {}
    throw 错误168;
  }
}
/* ROUTE_OPT_START v4-xhttp */
async function 连接值远程扩展超文本(first, fetcher, policy) {
  const lease = policy.lease;
  let socket;
  try {
    socket = await 建立自有反代连接(policy, first.hostname, first.port, fetcher);
    const writer = socket.writable.getWriter();
    const reader = socket.readable.getReader();
    const close = () => {
      reader.cancel().catch(() => {});
      writer.abort().catch(() => {});
    };
    lease?.onClose(close);
    const up = (async () => {
      let chunk = first;
      for (;;) {
        const data = chunk.value ?? chunk.data;
        if (data?.length) {
          lease?.count('up',data.byteLength);
          await writer.write(data);
        }
        if (chunk.done) break;
        chunk = await first.reader.read(获取扩展超文本缓冲());
      }
      await writer.close();
    })();
    // Pump directly to an identity stream, including the protocol response
    // even on runtimes without support for TransformStream transformers.
    const pipe = new TransformStream();
    const output = pipe.writable.getWriter();
    lease?.onClose(() => output.abort().catch(() => {}));
    const down = (async () => {
      try {
        if (first.resp?.length) {
          lease?.count('down',first.resp.byteLength);
          await output.write(first.resp);
        }
        for (;;) {
          const {done, value} = await reader.read();
          if (done) break;
          lease?.count('down',value.byteLength);
          await output.write(value);
        }
        await output.close();
      } catch (error) {
        await output.abort().catch(() => {});
        throw error;
      }
    })();
    return {uploader:{done:up}, downloader:{done:down, readable:pipe.readable}, close};
  } catch {
    try { socket?.close()?.catch?.(() => {}); } catch {}
    return null;
  }
}

async function 处理扩展超文本客户端(body, u, fetcher, colo, policy) {
  const lease = policy.lease;
  if (!body) return null;
  let first;
  try { first = await 读取扩展超文本头部(body, u, lease); }
  catch { return null; }
  if (!first || typeof first !== 'object' || lease.closed) return null;
  lease.verified();
  const conn = await 连接值远程扩展超文本(first, fetcher, policy);
  if (!conn) { lease.close(); return null; }
  // An upload can finish before the server replies. Only a failed upload
  // or a finished download should tear down the session.
  conn.uploader.done.catch(() => lease.close());
  const closed = conn.downloader.done.catch(() => {}).finally(() => lease.close());
  return {readable:conn.downloader.readable, closed};
}
/* ROUTE_OPT_END v4-xhttp */function 处理基础64值数组(值64字符串) {
  if (!值64字符串) return {
    error: null
  };
  try {
    值64字符串 = 值64字符串.replace(/-/g, '+').replace(/_/g, '/');
    return {
      earlyData: Uint8Array.from(atob(值64字符串), 丙值117 => 丙值117.charCodeAt(0)).buffer,
      error: null
    };
  } catch (错误116) {
    return {
      error: 错误116
    };
  }
}
function 关闭套接字值(套接字) {
  try {
    if (套接字.readyState === 1 || 套接字.readyState === 2) 套接字.close();
  } catch (错误115) {}
}
const 十六进制值 = Array.from({
  length: 256
}, (取值, 索引值) => (索引值 + 256).toString(16).slice(1));
function 处理格式值(本地值114, 偏移 = 0) {
  const 标识 = (十六进制值[本地值114[偏移]] + 十六进制值[本地值114[偏移 + 1]] + 十六进制值[本地值114[偏移 + 2]] + 十六进制值[本地值114[偏移 + 3]] + "-" + 十六进制值[本地值114[偏移 + 4]] + 十六进制值[本地值114[偏移 + 5]] + "-" + 十六进制值[本地值114[偏移 + 6]] + 十六进制值[本地值114[偏移 + 7]] + "-" + 十六进制值[本地值114[偏移 + 8]] + 十六进制值[本地值114[偏移 + 9]] + "-" + 十六进制值[本地值114[偏移 + 10]] + 十六进制值[本地值114[偏移 + 11]] + 十六进制值[本地值114[偏移 + 12]] + 十六进制值[本地值114[偏移 + 13]] + 十六进制值[本地值114[偏移 + 14]] + 十六进制值[本地值114[偏移 + 15]]).toLowerCase();
  if (!是否有效格式(标识)) throw new TypeError(错误_无效标识字符串);
  return 标识;
}
function 生成扩展超文本链接列表来源源(列表76, 用户75, 工作器域名74, 加密客户端问候配置73 = null, 跳过编号72 = false, 别名命名器71 = null) {
  const 链接列表70 = [];
  const 节点路径 = 用户75.substring(0, 8);
  const 制作节点名称69 = 别名命名器71 || 创建值节点命名器(跳过编号72);
  for (const 项目68 of 列表76) {
    const 安全地址67 = 项目68.ip.includes(':') ? `[${项目68.ip}]` : 项目68.ip;
    const 端口66 = 项目68.port || 443;
    const 网页套接字节点名称65 = 制作节点名称69(项目68);
    const 参数 = new URLSearchParams({
      encryption: 'none',
      security: 'tls',
      sni: 工作器域名74,
      fp: 'chrome',
      type: 'xhttp',
      host: 工作器域名74,
      path: `/${节点路径}`,
      mode: 'stream-one'
    });
    const { 头: 叉填充头65, 键: 叉填充键65 } = 获取叉HTTP填充标识(用户75);
    参数.set('extra', JSON.stringify({
      xPaddingObfsMode: true,
      xPaddingMethod: 'tokenish',
      xPaddingPlacement: 'queryInHeader',
      xPaddingHeader: 叉填充头65,
      xPaddingKey: 叉填充键65
    }));
    处理值应用层协议协商值(参数);
/* ROUTE_OPT_START xhttp-ech */
    const 订阅ECH参数 = 当前订阅ECH值();
    if (订阅ECH参数) 参数.set('ech', 订阅ECH参数);
/* ROUTE_OPT_END xhttp-ech */
    链接列表70.push(`${解码64('dmxlc3M6Ly8=')}${用户75}@${安全地址67}:${端口66}?${参数.toString()}#${encodeURIComponent(网页套接字节点名称65)}`);
  }
  return 链接列表70;
}
