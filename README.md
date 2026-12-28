# iam5 线路优化

默认合并 BestCF 和多线测速结果，自动筛选的 IP 只采用 Cloudflare 网段。Clash、Surge、Loon、Quantumult X 和 sing-box 订阅都带「⚡ 自动选择」，默认按延迟挑当前最快的节点。从 cfnew 同步新版本后，工作流会重新套用这套补丁。

> **⚠️ 重要：部署后请将兼容日期设置为 `2026-01-20`**
>
> **Pages 部署：**
> 1. 登录 [Cloudflare 控制台](https://dash.cloudflare.com/)
> 2. 进入 **Workers 和 Pages** → 选择你的 Pages 项目
> 3. 点击 **设置** → **运行时**
> 4. 找到 **兼容性日期**，选择 `2026-01-20`，点击 **保存**
> 5. 返回 **部署** → 对最新一次部署点 **重试部署**，让新日期生效
>
> **Worker 部署：**
> 1. 登录 [Cloudflare 控制台](https://dash.cloudflare.com/)
> 2. 进入 **Workers 和 Pages** → 选择你的 Worker
> 3. 点击 **设置** → **运行时**
> 4. 找到 **兼容性日期**，选择 `2026-01-20`，点击 **保存**
>
> 这个设置只用改一次，之后每 6 小时的自动同步不会动它。

## 新版配置与验收

部署后刷新客户端订阅。Cloudflare 的兼容日期、KV 绑定和现有环境变量继续在控制台管理。生产环境应设置自己生成的私密 `U`（UUID），不要沿用源码里的示例值。以下设置都可选。

### 三地入口与测速数据

刷新订阅后，查看响应头 `X-Opt`。例如 `AS=7/3;EU=5/1;NA=16/12` 表示亚洲、欧洲、北美各有 7、5、16 个 IP，其中各有 3、1、12 个在来源网络的下载测速达到 1 MB/s。数字随源数据、地区筛选和探测结果变化。`edge_ok` 只统计 Worker 测到的握手，`user_ok=unknown` 表示还需客户端实测。Cloudflare Anycast 可能将不同 IP 路由到同一机房。地区标签不能保证实际出口位置、当地网速或全球可达。

| 默认来源 | 处理方式 | 关闭变量 |
| --- | --- | --- |
| [cf-ip-screener](https://github.com/200111226011qw-debug/cf-ip-screener/tree/main/result) | 读取 clean-ips.txt 中的 443 测速记录 | `OPT_MULTILINE=no` |
| [CFOpt 北京移动测速](https://github.com/GuardSkill/CFOpt/blob/main/CMCC_BJ.csv) | 按机房归类，只接受 TLS 为 true 的 Cloudflare 安全端口，保留原测速端口 | `OPT_REGIONAL=no` |
| [CloudflareIP](https://github.com/gslege/CloudflareIP) | 日本、新加坡、德国、荷兰、美国各取最多 4 个 Cloudflare IPv4 的 443 候选，无下载数据的多线入口标为「候选」 | `OPT_REGIONAL=no` |

- 两个公开下载测速源各限 12 条，要求 Cloudflare 网段、零丢包、正延迟、下载速度至少 1 MB/s，每个 IPv4 /24 取一条。只读取数据，不导入外部配置。优选地址和反代配置分开管理。
- 面板「地区优选」或 `OPT_REGION` 支持 `AS`、`EU`、`NA`。默认在三个洲有数据时分别留位。电信、移动、多线的高速候选各限 24 条，联通限 6 条。`OPT_LIMIT` 默认 36，可设 8–120。自定义节点独占时不读取公共源。
- 面板「额外测速源」或 `OPT_POOL` 支持 [CloudflareSpeedTest](https://github.com/XIU2/CloudflareSpeedTest) 的 result.csv。每行填写一个受信任的 HTTPS 地址，例如 `https://speed.example.org/result.csv#多线@EU`。支持电信、移动、联通、多线。表内机房优先，标签不会发给源站。最多 6 个不同地址，每份最多 256 KiB，不跟随重定向。不要填写含凭据的 URL。

### 自动识别反代配置

**没有自有上游时无需新增变量。** WebSocket 和 XHTTP 沿用原有出站设置。建连失败时按原有 `p`、手动 `wk` 或内置 CF 路径自动回退。内置模式最多尝试三个地址。程序不会把入口测速列表当作代理，也不能据此证明已有独立的三地出口。

有自有或获授权的兼容 TCP 反代后，可在 Cloudflare 变量 `PROXYIP_POOL` 中按行填写域名、可选端口和两位地区代码，重新部署生效。上游必须能接收原始客户端首包。以下示例域名需替换，不要填账号、URL、普通网站或 HTTP CONNECT、SOCKS 服务。

```text
jp.example.org:443#JP
de.example.org:443#DE
us.example.org:8443#US
```

- 识别到有效池后，默认 `PROXYIP_MODE=auto` 对已知 OpenAI、Antigravity 服务的 443 域名优先尝试自有池。Google 共享登录和授权域名不优先。手动 `wk` 优先，其次用请求的 Cloudflare 机房码选择地区。`rm=no` 关闭地区偏好。已指定的优先出站代理及 `qj=only` 仍有优先权。
- 按域名和端口去重，默认端口 443，最多 12 项。尽量跨地区尝试 3 项，每项建连上限 1.8 秒。建连失败的地址在当前实例内降权 60 秒。自有池只在建连阶段切换，成功后只写一次首包。TCP 建连成功无法证明服务可用。
- 设 `PROXYIP_MODE=fallback` 可仅在连接失败时尝试自有池。有池时即使配置格式错误也不会退到其他第三方反代。默认允许直连的模式仍可尝试原目标。`qj=only` 不允许直连。清空 `PROXYIP_POOL` 恢复原回退。私有路径下的 `/region` 和面板显示配置数量及模式，隐藏自有池主机名。

### Codex 与 Antigravity 健康检查

刷新订阅并确认 `🤖 OpenAI`、`🪐 Antigravity` 选择各自的 API 组。已有手动选择可能仍被客户端保存。Clash/Mihomo 默认对每个服务最多 8 个节点执行 HEAD 预检，使用时每 600 秒自动回退。独立 OpenClash 模板每 900 秒预检，已安装的路由器需要重新加载模板。HEAD 允许 2xx 和 4xx，因为未登录或仅支持 POST 的 API 也可能返回 401、404、405。sing-box 用各自的 URLTest 检测传输。Surge、Loon、Quantumult X 保留分组及通用测速，Surge 需启用 Trojan。Google 共享登录域名的分流也影响其他 Google 应用。

要检查实际 GET 和 POST，请在运行 Mihomo 的 Linux 或 OpenWrt 主机上使用下列脚本。要求 Python 3.8+ 完整标准库、CA 证书、规则模式、本机控制器、允许回环 CONNECT 的 HTTP 或混合端口。脚本检查 TLS 证书和实际连接所属策略组。OpenWrt 默认通过 UCI 读取控制器设置，普通 Linux 需指定 `--controller-port 9090`，有密码时加 `--controller-password-file /私有路径`。

```sh
# 默认只检查，不改变选择
sh scripts/verify-openclash-codex.sh
# 使用 ChatGPT 登录 Codex 时，可按本机 codex --version 输出替换版本号
sh scripts/verify-openclash-codex.sh --service codex --codex-client-version 0.180.0
# 每 5 分钟持续检查，启用故障自动切换
sh scripts/verify-openclash-codex.sh --watch 300 --failover
```

| 模式 | 请求 | 认证方式 |
| --- | --- | --- |
| Codex 开发者 API | GET `https://api.openai.com/v1/models` | 可选本机 OpenAI API key |
| Codex 的 ChatGPT 模式 | GET `https://chatgpt.com/backend-api/codex/models?client_version=X.Y.Z` | 只做匿名连通性检查 |
| Antigravity | POST `https://cloudcode-pa.googleapis.com/v1internal:loadCodeAssist` | 可选本机 Google OAuth 访问令牌 |

匿名 401 只表示端点可达。加 `--authenticated` 后还会核对 2xx 响应的实际内容。OpenAI 需返回至少一个非空模型 ID，Google 需返回当前层级 ID 或项目标识。空模型列表、空权限字段和仅有可选层级的响应均判为未通过。以当前用户持有、权限 0600 的单行私有文件保存凭据，默认路径为 `/etc/openclash/iam5-openai.key` 和 `/etc/openclash/iam5-google.token`。支持 `--credentials-dir` 和 `--service codex` 或 `--service antigravity`。Google 访问令牌过期后需更新。不要把凭据提交到 Git、写入订阅或发送到聊天。检查不发起付费推理，完整验收仍需在实际客户端登录并完成一次请求或补全。

连续两次网络错误、超时、HTTP 408 或 5xx 才触发脚本切换。候选最多 8 个，先 HEAD 预检，切换后连续两次实际请求成功才保留，失败则恢复原选择。认证失败、403、429、证书错误和手动直连不触发切换。成功切换后该组保持选中的节点，持续监控依赖脚本运行。要恢复内核自动策略，在客户端重新选中对应 API 组。

#### 在 OpenWrt 开机自动检查

按需在路由器仓库根目录执行，不要同时运行前台 `--watch`。Cloudflare 发布不会改动路由器。

```sh
mkdir -p /usr/libexec/iam5
cp scripts/openclash_health.py /usr/libexec/iam5/
cp deploy/openclash/iam5-health.init /etc/init.d/iam5-health
chmod 755 /etc/init.d/iam5-health
/etc/init.d/iam5-health enable
/etc/init.d/iam5-health restart
logread -e iam5-health
```

服务默认每 300 秒匿名检查并自动切换。两份私有文件都就绪后，可用以下命令启用认证。改成 0 并重启即可恢复匿名。停用服务时依次执行 `/etc/init.d/iam5-health stop` 和 `/etc/init.d/iam5-health disable`。

```sh
touch /etc/config/iam5
uci set iam5.health=health
uci set iam5.health.authenticated=1
uci commit iam5
/etc/init.d/iam5-health restart
```

### 确认 Cloudflare Pages 上线

继续由 GitHub 的 main 分支触发 Pages 自动部署。提交后在 GitHub Checks 核对同一提交的 Pages 结果。在该提交的仓库根目录运行 `node scripts/verify-pages.mjs`，它只读取公开的 `/robots.txt`，校验响应头 `X-Iam5-Build` 与本地生成的 Worker 内容一致。排队中、旧站返回 200、单独的 Workers Builds 结果都不足以确认 Pages 新版本已上线。若没有 Pages 构建记录，检查控制台 Git 连接、生产分支和自动部署开关。回滚可以在 Pages 的部署列表中选择上一版成功部署。

## 线路优化

方案参考 [CFNext](https://github.com/PAICNI/CFNext) 的公开做法：用带测速的优选结果挑节点、同一网段不扎堆、443 优先，并在订阅策略组里提供自动选择最快节点。代码是按当前 cfnew 订阅流程单独写的。

订阅里出现地址但客户端连不上，通常是地址本身到不了这个 Worker：客户端拿订阅里的 IP 当服务器，SNI 和 Host 仍是本 Worker 的域名。地址不在 Cloudflare 网段、握手没有完成，或者好几套自动分组各挑各的，都会出现“列表里有节点，选上去没反应”。

现在每次生成订阅按这个顺序组节点：

1. **持续获取**：主力运营商源是 [BestCF](https://bestcf.pages.dev/) 上的麒麟三网测速、微测、CFYes、vvHan。电信、移动按标签拆开，测速达到 1 MB/s 的地址尽量都留下，每家再补少量只有延迟的地址，并且尽量来自不同 /24；联通只留少量。各源独立超时，任一来源失效不会中断订阅生成。BestCF 标为随机、非实时的运营商接口，以及首页上的专线、地区随机列表，默认不拉取。另行合并上述多线测速结果。有下载速度的地址优先于只有延迟的地址；`Mbps` 会先换算成 MB/s，避免和 `mb/s` 混在一起比。
2. **只留能拨通的地址**：服务器地址必须落在 Cloudflare 网段。用户在面板里钉住的自定义地址按原样保留。私网地址丢弃。
3. **测活**：下发前只抽查速度靠前的少量地址，确认 443 是不是 TLS。返回明确拒绝的地址不再下发。Worker 内部超时不代表用户网络不通，这些已测速的 Cloudflare 地址仍按原来的 443 下发，不会整池改成 8443，也不会因为没轮到探测就被删掉。连续失败达到 2 次的地址不再下发。
4. **排序**：同一运营商里，连续失败少、历史成功率高、下载速度快、延迟低的排在前面。电信和移动交替填充。打开「最快节点前置」时，电信、移动、联通各把当前最快的一个放在最前，名字仍是运营商本身。
5. **入口**：订阅域名本身占一个节点，放在这几个最快地址后面，优选全灭时订阅里仍有本机域名。
6. **裁剪**：默认最多 36 个，实际通常更少。IPv6 默认不下发；选「仅备胎」时少量 IPv6 排到末尾；选「等权混合」时和 IPv4 交替。
7. **刷新**：内存和 KV 里的结果超过 10 分钟就在后台重新拉取，请求本身仍先返回 6 小时内的上一份。没有缓存时才等待本次拉取。KV 内容不变不写，10 分钟内不重复写，每个实例每天最多写 24 次。
8. **轮换**：默认关闭。需要时再打开「头部轮换」，前排地址每 5 分钟错开一位。
9. **自动最快**：Clash、Surge、Loon、Quantumult X 和 sing-box 都有一个 `⚡ 自动选择`。它按电信、移动交错取出最多 16 个已下发节点，用 `https://www.gstatic.com/generate_204` 做 URL-Test，每 600 秒检查一次，切换容差 50 ms，并启用 `lazy`。`🚀 节点选择` 的第一项就是这一组，后面是直连和单个节点。持续使用时，按 16 个节点估算每客户端每天约 2,304 次通用检查。两个 API 组各取最多 8 个节点，连续使用时额外合计每天约 2,304 次预检。
10. **稳定性历史**：线路缓存刷新时，把本次握手的成功次数写入 KV。连续失败会降级；成功率做平滑，避免只有一次成功的新节点压过长期稳定的节点。这个历史只代表 Worker 边缘测活。
11. **应用分流** 由 Codex 和 Antigravity 各自的 API 策略组执行。GitHub、npm、PyPI 等开发依赖域名仍进 `🤖 OpenAI` 组。

### Codex 本地可信节点池

Worker 无法观察用户所在地的电信链路，因此项目增加了可选的两级筛选。第一层 Worker 只负责生成候选；第二层在运行 Codex 的同一局域网使用 [beck-8/subs-check](https://github.com/beck-8/subs-check) 做实际测活、小流量 GitHub 下载测试和 7 天历史复测。OpenClash 最终只读取第二层输出。

Windows PowerShell 中运行（订阅地址不会写进 Git 仓库）：

```powershell
.\scripts\install-codex-node-pool.ps1 -SourceUrl @(
  'https://第一个可信订阅',
  'https://第二个独立可信订阅'
)
```

安装器会下载 GitHub 最新正式版 Windows x86_64 资产并核对发布者提供的 SHA256，配置为每 6 小时检测一次：

- 用 gstatic 204 做基础网络检查，两个服务的可用性分别在 Mihomo 中检测，避免按 GPT 标签提前删除适合 Google 的节点。
- 带宽测试并发为 1，每节点最多下载 1 MiB，避免消耗 Cloudflare 免费额度。
- 最终目标约 16～24 个节点，最近 7 天成功节点只会重新进入待测队列，不会绕过本轮检查。
- 示例配置明确清空 `sub-urls-remote`，不会混入 subs-check 上游示例中的公共免费节点。

检测完成后，输出地址类似：

```text
http://192.168.3.15:8199/sub/all.yaml
```

把整个仓库复制到 OpenWrt，使用安装器实际输出的地址配置 OpenClash：

```sh
sh scripts/configure-openclash-codex.sh 'http://192.168.3.15:8199/sub/all.yaml'
sh scripts/verify-openclash-codex.sh
```

路由器脚本会先用实际 Mihomo 内核校验新配置，再切换并重启；若进程未启动会恢复原配置路径。原配置路径同时记录在 `/etc/openclash/codex-smart.previous-config`。配置通过 `proxy-provider` 每 6 小时读取本地结果。`⚡ 自动选择` 每 600 秒用 gstatic 测速，`🧠 Codex智能` 和 `🛰 Antigravity 测速` 每 900 秒分别预检 API 并自动回退。LightGBM 和训练数据收集关闭，以减少路由器内存和闪存写入。

GitHub、codeload、release-assets、npm、PyPI、crates、Go、Maven/Gradle 和 NuGet 等 Codex 开发依赖域名也进入 `🤖 OpenAI` 组。Worker 直接生成的 Clash 配置默认把这个组指到 `Codex API`。

这套链路不会把一个 Worker 复制成真正的多后端。至少两个 `SourceUrl` 应来自不同服务商、不同域名/SNI 和不同 ASN；最佳实践是再加入一个自有 WireGuard/VPS 出口。只有一个来源时安装器会明确警告共同故障仍然存在。

### 独立入口容灾

仅绑定多个域名到同一个 Worker 不能抵御 Worker 故障。项目现在支持最多两个独立兼容入口：先分别部署相同程序，并给每个入口设置不同域名和 UUID，然后在主入口增加环境变量 `INDEPENDENT_ENDPOINTS`，每行格式为：

```text
https://backup-a.example.com/11111111-1111-4111-8111-111111111111#备用A
https://backup-b.example.net/22222222-2222-4222-8222-222222222222#备用B
```

每个备用入口只生成 6 个优选节点；自动测速组按 SNI/入口轮流取样，因此不会被主入口节点全部占满。这里直接生成节点，不从备用 Worker 拉取订阅，所以不会增加订阅生成时的外部子请求。两个 Worker 如果仍在同一个 Cloudflare 账号下，会共享账号级免费额度，也不能抵御整个账号被暂停；这项功能用于正常的域名、路由和单项目故障容灾，不应用于规避平台处置。

Cloudflare 当前公开的免费额度主要包括：[Workers](https://developers.cloudflare.com/workers/platform/limits/) 每账号每天 100,000 次请求、每次请求 10 ms CPU、50 个外部子请求和 6 个同时等待的外连；[KV](https://developers.cloudflare.com/kv/platform/limits/) 每天 100,000 次读取、1,000 次写入、1 GB 存储；[Pages](https://developers.cloudflare.com/pages/platform/limits/) 每月 500 次构建且同时只能构建 1 个。本项目超过 10 分钟就在后台刷新优选、旧结果保留 6 小时、KV 写入限制为每天 24 次，并把优选源抓取并发限制为 5；即使如此，实际代理连接和客户端健康检查仍计入 Workers 请求量，应在 Cloudflare 面板监控每日用量。

## SNI 阻断与多入口

ECH 只在能取到**本 Worker 域名自己的** ECHConfig 时写入订阅。Clash 把这份配置放进 `ech-opts.config`，分享链接的 `ech` 参数也是同一份 Base64，客户端不用再查 DNS。`cloudflare-ech.com` 只是 ECH 的对外伪装名，它自己的配置不能套到别的域名上，否则每个节点的 TLS 都会失败。本域名没有公布 ECHConfig 时，订阅不写 ECH，节点按普通 TLS 连接。如需关闭，设置环境变量 `ECH_REQUIRED=no`；也可以用 `ECH_CONFIG` 指定 Base64 ECHConfig。每个入口使用根据地址生成的不同 WebSocket 路径，避免所有节点共用 `/?ed=2048`。

如果已经在 Cloudflare 中把其他自定义域名绑定到同一个 Worker，可设置环境变量 `FRONT_DOMAINS`（逗号分隔）。订阅会在主域名和这些域名之间轮换 SNI 与 Host。未绑定到同一 Worker 的域名不能填写；Cloudflare 会拒绝跨站域前置。

ECH 和多路径可以降低单一 SNI、固定路径被阻断时的全灭风险，但同一个 Worker 和 UUID 仍是共享故障点。需要真正独立的容灾时，应另建 Worker、域名和凭据。

填写了自定义优选 IP 时，默认只下发这些地址和本机域名，不再把内置任播地址塞在前面。打开「自定义节点合并默认池」后，才会再并入优选池。

外部列表在内存里保留 10 分钟。超过这个时间先用上一份，再在后台刷新；连续拉取失败时，6 小时内继续用最后一份成功结果。

KV 只保存去掉随机补足和域名后的紧凑名单。名单没变不写，10 分钟内不重复写，每个实例每天最多写 24 次。没有可下发的地址，或只用自定义节点时，不写 KV。订阅响应头 `X-Opt` 中，`selected` 是下发的非域名入口数，`edge_ok/edge_tested` 仅代表 Worker 侧入口握手结果，`user_ok=unknown` 明确表示服务端无法知道用户网络是否可达；不再用 `alive` 冒充端到端存活数。

面板里的开关在「线路优化」。也可以用环境变量 `OPT`、`OPT_LIMIT`、`OPT_PROBE`、`OPT_BALANCE`、`OPT_ANCHOR`、`OPT_MERGE`、`V6_POLICY`、`OPT_REGION`、`OPT_POOL`。

自动同步只覆盖 `_worker.js`。同步脚本解压后会执行 `node scripts/apply-route-optimizer.mjs`，把这套逻辑重新打进去。补丁对不上新版本时，同步会停住，仓库里仍是上一份已经优化过的代码。

## 避免被停用

Cloudflare 停用这类 Worker，公开可见的原因主要是三条：免费额度被打满（请求、CPU、KV 写入）、出口流量大到收到滥用投诉，以及随机地址一律返回带项目特征的 JSON。后一条会让扫描器确认这是一个只做代理的站点。

现在的处理是：

- 订阅每分钟最多生成 10 次，首页和面板每分钟最多 30 次。超出后返回普通页面，并带 `Retry-After: 60`。代理连接本身不计入这个限制。
- 路径对不上时直接返回这句页面，不读 KV，也不占用上面的次数。
- `/robots.txt` 告诉爬虫不要抓取。
- 未知地址、错误令牌和内部错误都返回同一句「这里没有内容。」，不再带 UUID、变量名或堆栈。
- KV 仍按前面的规则少写。节点数量默认 36。
