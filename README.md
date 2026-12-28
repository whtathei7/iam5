# iam5 v4.1 · 授权反代与独立备用线路

[查看 v4.1 操作手册，了解 Cloudflare 手动部署、授权反代清单和 OpenClash 自动主备配置](deploy/V4.1-SETUP.md)

iam5 从公开测速文件筛选亚洲、欧洲、北美的 Cloudflare 入口，并为自己的服务生成 OpenClash / Mihomo 等客户端配置。公开 IP 清单可以免费获取，使用节点仍需要有权访问的服务和有效的代理凭据。多个入口可能指向同一后端。

**有授权上游时默认自动选路。** 转发总开关 `PROXY_ENABLED` 仍默认关闭。没有自有或已获授权的上游时，留空 `PROXYIP_POOL` 和 `PROXYIP_FEED_URL`，不会调用反代。本机行情采集、候选导出和已有 OpenClash 的检查可以独立运行。

**原 Cloudflare 项目已被停用。** 在平台明确允许并解除限制前，请勿发布或开启转发。请按控制台通知联系 [Cloudflare 复核团队](mailto:abusereply@cloudflare.com)，核实服务用途、授权范围和用量限制。这些控制用于限制滥用，无法解除原限制或保证不再被封禁。

## 在本机获取公开候选

使用 Node.js 24，在仓库根目录运行。无需 Cloudflare 账号、订阅或 API 密钥。

```sh
node scripts/export-candidates.mjs > candidates.csv
node scripts/export-candidates.mjs --region AS > asia.csv
```

可选地区为 `AS`、`EU`、`NA`。导出命令只读取下表中的 GitHub 公开文件，使用与 Worker 相同的解析器、地区筛选和去重规则，不访问候选地址。若环境要求出站 HTTP 代理，Node.js 可加 `--use-env-proxy` 使用系统设置。分地区运行时先过滤地区再应用数量上限，多线中缺少速度数据的候选每次最多保留 12 条，因此分区合计可能多于默认清单。无符合条件的记录时返回非零状态。定期运行时建议先输出到临时文件，成功后再替换旧清单。

速度和延迟来自发布者，留空表示仅有地区资料。所有记录的 `client_connectivity` 都标为 `unverified`。CSV 只供筛选，不能导入为 OpenClash 订阅。可用 `node scripts/summarize-regions.mjs result.csv` 汇总本地 CloudflareSpeedTest 原始记录。

## 本地验证

```sh
node --check _worker.js
node scripts/build-worker.mjs
node --test test/*.test.mjs
python3 -B -m unittest discover -s test -p 'test_*.py'
```

`_worker.js` 为完整入口。更新线路源码后运行 `node scripts/apply-route-optimizer.mjs` 重新生成，再执行上面的验证。构建会检查内容标识，只将入口文件复制到 `dist/`。默认测试使用本地样例，跳过一项真实 TCP 连接测试。GitHub Actions 仅读取仓库并运行测试，不自动覆盖上游源码或提交到 main。线上已有工作流的状态取决于 GitHub 中实际生效的版本。

可选运行 `node scripts/verify-workerd.mjs`，需要本地已安装 Miniflare 5。该脚本在 workerd 中以内存回传流代替外部 TCP 目标，验证两种传输的计量、限额和跨请求紧急停用。

## v4 迁移与访问控制

旧版 `/<UUID>`、自定义路径 `D`、旧面板和旧 KV 配置不再生效。升级前请备份 OpenClash 当前配置，轮换曾用于下载链接的 UUID。分别生成三份独立随机值，在服务端私密环境变量中储存。不要将真实值写入仓库、普通日志、命令历史或聊天。

| 凭据 | 用途 | 缺少时的行为 |
| --- | --- | --- |
| `U` | 代理协议的随机 UUID，可用 `crypto.randomUUID()` 生成 | 拒绝代理和订阅 |
| `SUB_TOKEN` | 下载订阅，保留大小写 | 订阅关闭 |
| `ADMIN_TOKEN` | 管理 API 的 `Authorization: Bearer <ADMIN_TOKEN>` | 管理关闭 |

后两种令牌各自使用独立的 32 字节随机数，编码为 base64url。允许 32–128 个英文字母、数字、短横线、下划线。任意两种凭据相同都会拒绝业务请求。若同时设置 `U` 和 `u`，两者须一致。订阅文件内含可用的代理凭据，订阅持有人能看到代理 UUID。泄露时需要同时轮换 `SUB_TOKEN` 和 `U`，并更新已导入的文件。

- OpenClash 下载地址为 `https://<你的域名>/<SUB_TOKEN>/sub?target=clash`。可在自己的电脑打开 [离线链接工具](deploy/openclash/subscription.html)，仅输入生产域名和订阅令牌。将链接作为独立配置订阅，关闭在线订阅转换。更新后先检查 YAML，再选择是否切换。改用 sing-box 时选择 `target=singbox`。
- `SUBSCRIPTION_ENABLED=no` 和 `ADMIN_ENABLED=no` 可分别停用下载和管理。代理数据转发默认关闭，即使订阅能下载也无法由此确认节点可连通。只有在用途获准且 `PROXY_ENABLED=yes` 时才接受转发。协议开关为 `EV`、`ET`、`EX`，默认分别为 `yes`、`no`、`no`。全部关闭时不会自动恢复。旧的 Trojan 密码覆盖 `tp` 已移除。
- 管理请求通过 HTTPS 发送，令牌只放请求头。使用 `GET /admin/status` 查看版本、转发开关、上游数量、限额、流量和熔断状态。`GET /admin/region` 仅返回上游模式和地区偏好。状态不含令牌、访问目标或上游主机名。
- 可选 KV 绑定 `C` 存储入口缓存和偏好。`GET /admin/config` 读取偏好，`PUT /admin/config` 用 JSON 整体替换，最多 2048 字节。允许 `optRegion`（`all/AS/EU/NA`）、`optLimit`（字符串 `8`–`120`）、`optAnchor` 和 `optBalance`（`yes/no`）。例如 `{"optRegion":"AS","optLimit":"24"}`。写入 `{}` 恢复环境默认值。管理 API 不能改密码、上游、限额或停用开关。
- 在本机用 Mihomo 检查生成配置。默认代理、控制器和 DNS 绑定回环地址。OpenClash 可能按本机设置覆盖监听地址，请在路由器核对防火墙和访问权限。

## 紧急停用与用量控制

1. **紧急停用** 设 `EMERGENCY_STOP=yes` 并使新的环境配置生效，该版本对所有入口返回 503，包括订阅、管理、WebSocket、XHTTP 和版本检查。设为 `no` 才恢复，无法识别的值按停用处理。新部署无法直接撤销旧实例已接受的会话。
2. **无需修改代码的运行时开关** 可另绑专用 KV 命名空间 `SAFETY`，键名为 `iam5:stop`。只有文本值 `no` 放行，设为 `yes`、删除键或读取失败都会拒绝业务。请先初始化再绑定。新业务请求会检查该键，活动连接约每 60 秒复查，检测到停用后关闭连接。KV 存在跨地区传播延迟，读取也会产生用量。`/robots.txt` 仅用于版本检查，不读取 KV。要求立即全站阻断时应同时在平台侧停用服务并撤销凭据。
3. **恢复** 先排查泄露或异常用量，再更换受影响的凭据，复核授权上游，恢复开关并检查状态。单独关闭订阅不会撤销已经下载的 UUID。Worker 开关不控制本机路由器的独立服务。

| 环境变量 | 默认值 | 效果 |
| --- | --- | --- |
| `MAX_CONNECTIONS` | 64 | 同时占用的 WS 和 XHTTP 连接总数，包含待认证连接 |
| `IDLE_SECONDS` | 300 | 空闲超时，未认证时最长 10 秒 |
| `MAX_BYTES_PER_MINUTE` | 268435456 | 每自然分钟上下行合计 256 MiB。超限时关闭活动连接，至少等到下一分钟且冷却结束 |
| `FAILURE_THRESHOLD` | 5 | 连续认证后建连失败触发熔断。建连成功或无新失败达 60 秒即清空连续失败数 |
| `CIRCUIT_SECONDS` | 60 | 熔断后暂停新连接的秒数 |

订阅和管理分别限制为每分钟 10、30 次。同一来源 60 秒内 10 次认证失败会被临时限流。并发超限或熔断返回 429。每个实例同时仅执行一次订阅生成，遇到并发刷新返回 503 并附重试时间。无法生成可用条目时返回错误，避免用占位节点覆盖上次配置。

**统计与限额仅对当前 Worker 实例生效。** `traffic` 提供 active、uploadBytes、downloadBytes、minuteBytes、dialFailures、trips、circuit 和 retryAfter 等字段。字节数基于应用流量，与平台计费口径可能不同。实例回收会重置数据，不提供跨区域总账。全局限制还需要平台自身的用量控制和告警。

### 三地入口与测速数据

刷新订阅后，查看响应头 `X-Opt`。例如 `AS=7/3;EU=5/1;NA=16/12` 表示亚洲、欧洲、北美各有 7、5、16 个 IP，其中各有 3、1、12 个在来源网络的下载测速达到 1 MB/s。数字随源数据、地区筛选和探测结果变化。`edge_ok` 只统计 Worker 测到的握手，`user_ok=unknown` 表示还需客户端实测。Cloudflare Anycast 可能将不同 IP 路由到同一机房。地区标签不能保证实际出口位置、当地网速或全球可达。

| 默认来源 | 处理方式 | 关闭变量 |
| --- | --- | --- |
| [cf-ip-screener](https://github.com/200111226011qw-debug/cf-ip-screener/tree/main/result) | 读取 clean-ips.txt 中的 443 测速记录 | `OPT_MULTILINE=no` |
| [CFOpt 北京移动测速](https://github.com/GuardSkill/CFOpt/blob/main/CMCC_BJ.csv) | 按机房归类，只接受 TLS 为 true 的 Cloudflare 安全端口，保留原测速端口 | `OPT_REGIONAL=no` |
| [CloudflareIP](https://github.com/gslege/CloudflareIP) | 日本、新加坡、德国、荷兰、美国各取最多 4 个 Cloudflare IPv4 的 443 候选，无下载数据的多线入口标为「候选」 | `OPT_REGIONAL=no` |

- 两个公开下载测速源各限 12 条，要求 Cloudflare 网段、零丢包、正延迟、下载速度至少 1 MB/s，每个 IPv4 /24 取一条。只读取数据，不导入外部配置。优选地址和反代配置分开管理。
- `OPT_REGION` 支持 `AS`、`EU`、`NA`。默认在三个洲有数据时分别留位。电信、移动、多线的高速候选各限 24 条，联通限 6 条。`OPT_LIMIT` 默认 36，可设 8–120。自定义节点独占时不读取公共源。
- `OPT_POOL` 支持 [CloudflareSpeedTest](https://github.com/XIU2/CloudflareSpeedTest) 的 result.csv。每行填写一个受信任的 HTTPS 地址，例如 `https://speed.example.org/result.csv#多线@EU`。支持电信、移动、联通、多线。表内机房优先，标签不会发给源站。最多 6 个不同地址，每份最多 256 KiB，不跟随重定向。不要填写含凭据的 URL。

默认不主动探测公共入口。`OPT_PROBE=yes` 只抽检自己指定并已获授权的非 Cloudflare 公网 IP。缓存有效期 10 分钟，6 小时内可以先用旧名单再后台刷新。使用 `OPT_MERGE=yes` 可将手动入口与公共候选合并。

### 反代什么时候自动工作

转发获准且通过认证后，默认使用 `REVERSE_PROXY_ENABLED=yes` 和 `PROXYIP_MODE=auto`。管理员可以配置静态池、远程清单或两者。旧 `p`、内置回退和公共测速名单均不会提供反代。客户端传入 `p/s/wk/rm/qj` 覆盖参数时拒绝转发。

| 配置 | 未设置单独出站代理时的行为 |
| --- | --- |
| 没有可用上游 | 仅尝试直连 |
| `PROXYIP_MODE=auto` | 已知 OpenAI、Antigravity 服务域名的 443 端口优先尝试授权池，失败后直连。共享 Google 认证端点和其他目标先直连，建连失败再尝试授权池 |
| `PROXYIP_MODE=fallback` | 原目标建连失败才使用授权池 |
| `REVERSE_PROXY_ENABLED=no` 或模式无效 | 忽略静态池和远程清单 |

单独的出站代理 `S` 需要 `OUTBOUND_PROXY_ENABLED=yes`。默认优先通过它出站，连接回退上游也经由它。`QJ=only` 仅允许指定出站代理，不走反代或直连。配置了未启用或格式错误的 `S` 会拒绝出站。不使用时请清除旧 `S/s`、`QJ/qj`。所有设置都受总停用开关约束。

### 授权清单如何更新

只使用自己控制或获明确授权的兼容 TCP 上游。管理员负责确认发布域及其子域的控制权和使用范围。下面的保留域名仅用于展示格式。

- `PROXYIP_POOL` 用于静态上游，每行例如 `owned.example.org:443#JP`。合并时按域名和端口去重，静态项优先，最多 12 个。彻底撤销某个上游时也要删除相同的静态项。
- `PROXYIP_FEED_URL` 指向一个专用域名下的 HTTPS 文本文件，例如 `https://gate.example.org/authorized.txt`。发布域名至少三段，仅允许 443 端口，禁止用户名、密码、查询参数、片段和重定向。响应须为 UTF-8 的 `text/plain`，上限 16 KiB，超时 2 秒。
- 清单每行一个发布域的直接子域，端口仅允许 443（默认）或 8443，末尾可附两字母地区代码。忽略空行、以 `#` 开头的注释、IP 地址、其他域名和无效行。远程上游只用于目标端口 443。

```text
jp.gate.example.org:443#JP
de.gate.example.org:8443#DE
us.gate.example.org:443#US
```

每个 Worker 实例在首次需要远程上游时读取清单，10 分钟后由下一次需要它的已认证连接触发复验。没有业务、静态池已满、查看状态或下载订阅时不发起请求。并发刷新合并为一次，有 ETag 时使用条件请求，304 延续原授权。空清单撤销远程项。刷新失败时不再使用过期项，仍按策略使用静态池或直连。普通错误等待 60 秒，429 和 503 按 Retry-After 等待 1 分钟至 24 小时，401、403、451 等待 1 小时。紧急撤销请同时停用转发，清单刷新不会中断已建立的连接。

### 怎样判断上游质量

仅统计实际 TCP 建连结果，无主动测速。每个实例为每个上游保留最近 30 分钟内最多 20 次结果。成功延迟用指数加权平均，新样本权重 30%。未测速显示为 `null`，排序暂按 350 毫秒估算。失败率越高、连续失败越多，排名越低。连续失败从降权 60 秒开始，每次翻倍，最长 10 分钟。优先使用状态正常的上游，再兼顾跨地区备选、机房偏好和质量。同一连接最多尝试 3 个上游，每次最多 1.8 秒。所有切换均在写入业务数据前进行，不重放 API 请求。

在 `GET /admin/status` 的 `reverse` 查看当前实例。`configuredMode` 是配置模式，`mode` 在没有有效上游时为 `off`。`feed` 会显示等待请求 `pending`、加载中 `loading`、可用 `ready`、空清单 `empty`、失败 `error` 等状态。`nextCheckSeconds` 表示距离允许再次检查的秒数。`quality` 按清单顺序提供序号、地区、尝试次数、成功次数、成功率（0 至 1）、建连延迟、连续失败次数和剩余降权秒数。记录随实例回收而清空。TCP 成功不代表已取得 API 数据，应用层验证见下文。

## 保留现有 OpenClash 机场作为独立备用

先在路由器本机备份原机场完整配置，并确认机场不依赖 iam5 服务。在原机场仍为现用配置时，使用 Python 3 和 PyYAML 运行[本机提取工具](scripts/openclash_backup.py)。以下命令从项目根目录执行。

```sh
# 仅显示可以独立使用的节点数
python3 -I scripts/openclash_backup.py
# 核对数量后首次写入
python3 -I scripts/openclash_backup.py --write
# 机场配置更新后，指定原配置的实际文件名重新提取
python3 -I scripts/openclash_backup.py --source config/original.yaml --refresh
```

工具只读取 UCI 中的现用配置路径或 `--source` 指定的本机文件，默认工作目录为 `/etc/openclash`。优先读取内联 `proxies`，也能识别唯一供应商的本地 YAML 缓存。可加 `--provider '原供应商名'` 选择特定缓存。工具不会请求订阅地址、修改 UCI 或切换配置。跳过依赖其他代理的节点，给导出的节点加上 `机场 · ` 前缀。输出为权限 0600 的 `./proxy_provider/iam5-authorized.yaml`，只含节点。`--refresh` 不覆盖手工维护的文件。也可以手工准备同路径、顶层只含 `proxies:` 的私有文件。文件含凭据，勿上传。原机场订阅更新后需重新提取并让内核重新加载。

1. 确认 Mihomo 工作目录下已有上述文件，再设置 `LOCAL_BACKUP_PROVIDER=yes` 并更新 OpenClash 订阅。先用 Mihomo 验证配置，保留可随时切回的原机场配置。
2. `⚡ 自动选择` 只测速主线路。`🚀 节点选择` 和 `iam5-Markets` 默认首选 `iam5-主备`。主线路健康时优先使用它，故障时按顺序使用机场节点，恢复后自动回切。也可手选 `iam5-机场备用`。旧配置保存过选择时，请核对实际选中的组。
3. Codex 与 Antigravity 的 API 回退组各自优先主节点，再使用本机机场。通用与 API 健康检查间隔分别为 3600 秒和 1800 秒，按需运行，实际切换取决于内核检测时间。若本机 `--failover` 脚本已固定某个节点，需要重新选中相应 API 组才能恢复内核自动回切。
4. 关闭 `LOCAL_BACKUP_PROVIDER` 并更新订阅即可移除文件引用。原机场配置仍可独立使用。

`INDEPENDENT_ENDPOINTS` 最多容纳两个兼容后端，格式为 `https://backup.example.org/<独立UUID>#备用`，每个最多生成 6 个条目。请仅填写获授权的独立服务。域名和 IP 数量无法证明后端独立。没有第二条可用链路时，故障切换无法保证连通性。

## OpenWrt 本机行情采集

需要 Python 3.8 或更新版本、完整标准库、CA 证书和准确的系统时钟。使用公开接口，无需交易账户或密钥。每轮分别获取 BTC/USD 和 ETH/USD，每个交易所每个交易对最多一次请求。Coinbase Exchange 使用产品 ticker，Kraken 使用最近成交 Trades。逐币种首选 Coinbase，缺失、错误或过期时选择 Kraken，下次恢复后重新优先 Coinbase。

```sh
# 先按路由器当前路由单次检查
python3 -I scripts/market_watch.py
# 已载入含 iam5-Markets 的规则时，验证实际经 OpenClash 的链路
python3 -I scripts/market_watch.py --openclash
```

默认按路由器系统路由发起 HTTPS，不依赖 Worker，也不改变现有机场。选用 `--openclash` 时，先核对连接确实经过 `iam5-Markets`。OpenClash 不可用时报告失败，不私自改用其他路径。启用本机备用时该组默认使用 `iam5-主备`，否则默认使用 `⚡ 自动选择`，也可手动指定。脚本只切换数据源，不主动修改策略。

```sh
# 按需在 OpenWrt 上安装 5 分钟轮询服务
mkdir -p /usr/libexec/iam5
cp scripts/openclash_health.py scripts/market_watch.py /usr/libexec/iam5/
cp deploy/openclash/iam5-market.init /etc/init.d/iam5-market
chmod 755 /etc/init.d/iam5-market
/etc/init.d/iam5-market enable
/etc/init.d/iam5-market restart
logread -e iam5-market
```

需要强制使用 OpenClash 时，先配置两条域名规则 `api.exchange.coinbase.com`、`api.kraken.com` 指向 `iam5-Markets`。v4 生成的 Clash 配置和独立模板均已包含。设置 `uci set iam5.market.openclash=1` 前先运行 `touch /etc/config/iam5`、`uci set iam5.market=market`，最后执行 `uci commit iam5` 并重启行情服务。改为 0 可恢复系统路由。前台运行可用 `--watch 300`，不要和开机任务重复启动。停用时执行 `/etc/init.d/iam5-market stop` 和 `/etc/init.d/iam5-market disable`。

每轮原子替换 `/tmp/iam5-market/latest.json`，位于内存文件系统，重启清空。文件权限 0600。读取时检查 `ok`、`checked_at` 和 `pairs["BTC/USD"].selected` 或 `pairs["ETH/USD"].selected`。价格为十进制字符串，`source` 标记来源，`trade_time` 为 Unix 秒。两源均失败时该币种为 `null`，整轮 `ok=false`。交易时间超过 600 秒或超前 30 秒、无效价格、非预期交易对和重定向均不采信。使用方仍应按当前时间检查新鲜度，防止采集服务停止后误用旧文件。429 按 Retry-After 暂停该来源 15 分钟至 24 小时，401/403/451 暂停一小时。暂停记录保存在当前进程内。

## Codex 与 Antigravity 健康检查

订阅默认将 `🤖 OpenAI` 和 `🪐 Antigravity` 分别指向 `Codex API` 和 `Antigravity API`。请检查客户端是否保留了旧的手动选择。通用测速间隔由 600 秒调整到 3600 秒，Clash 两个 API 回退组各自调整到 1800 秒且按需运行。按通用 16 个节点、每个 API 8 个节点持续使用估算，基础计划由每日 4608 次降至 1152 次。实际用量还取决于客户端、额外本地节点和故障复测。独立模板预检间隔为 3600 秒。HEAD 预检只判断网络，不能确认账号或配额。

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

匿名 401 只表示端点可达。所有 2xx 都校验实际内容，登录页和空响应不能通过。加 `--authenticated` 才会使用本机凭据。OpenAI 需返回至少一个非空模型 ID，Google 需返回当前层级 ID 或项目标识。空模型列表、空权限字段和仅有可选层级的响应均判为未通过。以当前用户持有、权限 0600 的单行私有文件保存凭据，默认路径为 `/etc/openclash/iam5-openai.key` 和 `/etc/openclash/iam5-google.token`。支持 `--credentials-dir` 和 `--service codex` 或 `--service antigravity`。Google 访问令牌过期后需更新。不要把凭据提交到 Git、写入订阅或发送到聊天。检查不发起付费推理，完整验收仍需在实际客户端登录并完成一次请求或补全。

连续两次网络错误、超时、HTTP 408 或 5xx 才触发脚本切换。持续监测时，收到 429 后按 Retry-After 将该服务暂停 15 分钟到 24 小时。脚本每次最多预检 3 个候选，优先交错不同来源，跳过重名和当前节点，切换后连续两次实际请求成功才保留，失败则恢复原选择。认证失败、403、429、证书错误和手动直连不触发切换。成功切换后该组保持选中的节点，持续监控依赖脚本运行。要恢复内核自动策略，在客户端重新选中对应 API 组。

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

服务默认每 900 秒匿名检查并自动切换。两份私有文件都就绪后，可用以下命令启用认证。改成 0 并重启即可恢复匿名。停用服务时依次执行 `/etc/init.d/iam5-health stop` 和 `/etc/init.d/iam5-health disable`。

```sh
touch /etc/config/iam5
uci set iam5.health=health
uci set iam5.health.authenticated=1
uci commit iam5
/etc/init.d/iam5-health restart
```

### 确认 Cloudflare Pages 上线

在允许恢复服务且 Pages 已完成构建后，先在 GitHub Checks 核对同一提交的 Pages 结果。在该提交的仓库根目录运行 `node scripts/verify-pages.mjs`，它只读取公开的 `/robots.txt`，校验响应头 `X-Iam5-Build` 与本地生成的 Worker 内容一致。排队中、旧站返回 200、单独的 Workers Builds 结果都不足以确认 Pages 新版本已上线。若没有 Pages 构建记录，检查控制台 Git 连接、生产分支和自动部署开关。构建命令为 `node scripts/build-worker.mjs`，发布目录仅限 `dist`。本地测试兼容日期为 `2026-01-20`。请勿恢复使用旧共享凭据的版本。


## 其他本机工具

### Codex 本地可信节点池

Worker 无法观察用户所在地的电信链路，因此项目增加了可选的两级筛选。第一层 Worker 只负责生成候选；第二层在运行 Codex 的同一局域网使用 [beck-8/subs-check](https://github.com/beck-8/subs-check) 做实际测活、小流量 GitHub 下载测试和 7 天历史复测。OpenClash 最终只读取第二层输出。

Windows 端使用 PowerShell 7 和已授权的 HTTPS 订阅。请先将地址安全保存在本机变量 `$sources` 中。以下命令只做参数检查。

```powershell
.\scripts\install-codex-node-pool.ps1 -SourceUrl $sources -CheckOnly
```

去掉 `-CheckOnly` 才会下载并核对 subs-check 的 SHA256，默认每 12 小时复测，管理页面关闭，输出仅监听本机回环。跨设备使用时，Windows 安装器需要明确传入 `-TrustedLanAddress` 和本机私网 IPv4 地址。请用防火墙将明文 HTTP 端口 8199 限制为可信路由器可访问。

OpenWrt 可以先执行本机检查。若从可信的 Windows 局域网主机导入，用实际地址替换第二行示例。

```sh
sh scripts/configure-openclash-codex.sh --check
sh scripts/configure-openclash-codex.sh --check --trusted-lan http://192.168.3.15:8199/sub/all.yaml
```

**移除 `--check` 会切换 OpenClash 的活动配置并重启服务。** 需要保留现有机场时不要执行安装。可在已有客户端中导入获授权的私有订阅。独立模板的 API 预检按需每小时执行一次。

GitHub、codeload、release-assets、npm、PyPI、crates、Go、Maven/Gradle 和 NuGet 等 Codex 开发依赖域名也进入 `🤖 OpenAI` 组。Worker 直接生成的 Clash 配置默认把这个组指到 `Codex API`。

这套链路不会把一个 Worker 复制成真正的多后端。至少两个 `SourceUrl` 应来自不同服务商、不同域名/SNI 和不同 ASN；最佳实践是再加入一个自有 WireGuard/VPS 出口。只有一个来源时安装器会明确警告共同故障仍然存在。
