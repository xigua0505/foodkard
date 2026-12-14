# 食刻服务端 Docker 部署

API-only 服务端：**不提供消费者 Web 前端，不保存用户饮食、体重、照片或同步数据**。服务端只负责托管视觉模型、匿名额度和模型配置。

```text
手机 App ──HTTPS──▶ 食刻服务端 ──HTTPS──▶ DeepSeek / 通义 / 智谱等视觉模型
                       │
                       └── 匿名设备 ID、调用次数、额度、模型配置
```

## 目录内容

```text
deploy/
├── Dockerfile             API-only 镜像（不构建 Web）
├── docker-compose.yml     Compose 编排
├── .env.example           环境变量模板
├── Caddyfile.example      Caddy HTTPS 反向代理示例
├── nginx.conf.example     Nginx 反向代理示例
├── README.md              本文件
└── data/                  运行时自动创建，存放模型配置和匿名用量
```

## 环境要求

- Docker 24+
- Docker Compose v2
- 一个域名（手机端托管识别必须 HTTPS）
- 可访问视觉模型 API 的网络

## 快速启动

```bash
cd deploy
cp .env.example .env
# 编辑 .env，至少填写 LLM_API_KEY 和 ADMIN_TOKEN
docker compose up -d --build

docker compose ps
curl http://127.0.0.1:18787/health
docker compose logs -f foodkard
```

默认只监听 `127.0.0.1:18787`，通过 Caddy / Nginx 对外提供 HTTPS。

本地临时测试如果不想配反向代理，可以在 `deploy/.env` 中设置：

```bash
BIND_ADDR=0.0.0.0
```

但手机端正式使用仍需要 HTTPS。

## 环境变量

在 `deploy/.env` 中配置：

| 变量 | 说明 |
|---|---|
| `PORT` | API 端口，默认 `18787` |
| `BIND_ADDR` | 监听地址，默认 `127.0.0.1`；局域网测试可改 `0.0.0.0` |
| `LLM_BASE_URL` | OpenAI 兼容视觉模型地址，如 `https://dashscope.aliyuncs.com/compatible-mode/v1` |
| `LLM_MODEL` | 模型名，如 `qwen-vl-plus` |
| `LLM_API_KEY` | 模型 API Key，只保存在服务端 |
| `ADMIN_TOKEN` | 管理页令牌，生产必须设置 |
| `DEVICE_TOKEN_SECRET` | 设备令牌签名密钥，留空会自动生成到 `data/device-secret` |
| `FREE_DAILY_LIMIT` | 每台设备每日成功识别额度，默认 15 |
| `FREE_MONTHLY_LIMIT` | 每台设备每月成功识别额度，默认 200 |
| `IP_DAILY_LIMIT` | 每个 IP 每日保护额度，默认 60 |
| `TRUST_PROXY` | 放在反向代理后设为 1 |
| `DATA_DIR` | Docker 内固定为 `/app/.data`，由 compose 注入 |

推荐视觉模型：

```bash
# 通义千问 VL
LLM_BASE_URL=https://dashscope.aliyuncs.com/compatible-mode/v1
LLM_MODEL=qwen-vl-plus

# 智谱
LLM_BASE_URL=https://open.bigmodel.cn/api/paas/v4
LLM_MODEL=glm-4v-flash
```

## HTTPS 反向代理

### Caddy

```bash
cp Caddyfile.example /etc/caddy/Caddyfile
# 修改域名
systemctl reload caddy
```

Caddy 会自动申请和续期证书。

### Nginx

使用 `nginx.conf.example` 作为基础，修改域名，然后用 certbot：

```bash
certbot --nginx -d foodkard.example.com
```

反向代理需要传递真实 IP，`.env` 中保持：

```bash
TRUST_PROXY=1
```

## App 配置

当前私有构建已经把服务端地址内置到 APK，用户不需要填写。开发构建可以在打包时注入：

```bash
VITE_API_BASE_URL=https://foodkard.example.com npm run build
npx cap sync android
```

App 内仍保留「自带 Key」高级选项；默认使用服务端托管识别。

## 管理页面

浏览器打开：

```text
https://foodkard.example.com/
```

输入 `ADMIN_TOKEN` 后可以：

- 查看和修改视觉模型配置
- 查看今日 / 本月 AI 识别次数、成功率和平均耗时
- 查看设备名（厂商 + 型号）、匿名设备 ID、平台、App 版本、额度和最后活跃时间
- 给设备添加备注
- 删除某条匿名设备用量记录

管理页不展示饮食、体重、照片或同步数据，因为服务端不保存这些内容。

服务端不提供消费者 Web 前端；`/` 就是管理页，手机 App 是唯一用户界面。

## 管理 API

所有管理 API 都需要：

```bash
-H "Authorization: Bearer $ADMIN_TOKEN"
```

查看服务状态：

```bash
curl https://foodkard.example.com/health
```

查看匿名用量和设备：

```bash
curl https://foodkard.example.com/usage \
  -H "Authorization: Bearer $ADMIN_TOKEN"
```

查看/设置模型：

```bash
curl https://foodkard.example.com/config \
  -H "Authorization: Bearer $ADMIN_TOKEN"

curl -X PUT https://foodkard.example.com/config \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "baseUrl": "https://dashscope.aliyuncs.com/compatible-mode/v1",
    "model": "qwen-vl-plus",
    "apiKey": "sk-..."
  }'
```

删除文件配置，回退到环境变量：

```bash
curl -X DELETE https://foodkard.example.com/config \
  -H "Authorization: Bearer $ADMIN_TOKEN"
```

## 数据与隐私

服务端只记录：

- 随机设备 ID
- 平台、App 版本和设备型号
- 识别次数、成功 / 失败次数、耗时
- 用于 IP 限流的哈希值（短期保存，自动清理）

不保存：

- 食物照片
- 用户备注
- 个人资料、饮食、体重、目标
- 账号、手机号、姓名

饮食和体重数据只保存在手机本地，App 不提供账号或数据同步。

## 备份与恢复

数据都在 `deploy/data`：

```bash
cd deploy
docker compose stop foodkard
tar czf "foodkard-data-$(date +%F).tar.gz" data
docker compose start foodkard
```

至少需要备份：

- `data/llm-config.json`（如果通过管理页配置过模型）
- `data/usage.json`
- `data/device-secret`

恢复：

```bash
cd deploy
docker compose stop foodkard
rm -rf data
tar xzf foodkard-data-2026-12-14.tar.gz
docker compose start foodkard
```

## 更新版本

```bash
cd deploy
git pull
docker compose up -d --build
```

数据在 `data/` 中，不会因重建容器丢失。

## 常见问题

**`docker compose up` 报错找不到 .env**

```bash
cd deploy
cp .env.example .env
```

**管理接口返回 503**

没有设置 `ADMIN_TOKEN`。填写后重启：

```bash
docker compose up -d
```

**App 提示托管服务未连接**

- 服务端地址必须是 HTTPS
- 域名能正常访问
- 反向代理已启动
- `TRUST_PROXY=1`
- 防火墙放行 80/443
- 查看 `docker compose logs -f foodkard`

**识别返回 502**

模型服务不可用或 Key 无效：

```bash
docker compose logs -f foodkard
```

检查 `.env` 里的 `LLM_BASE_URL`、`LLM_MODEL`、`LLM_API_KEY`。

**识别返回 429**

免费额度用完或请求太频繁。可以调整 `.env` 中的额度。

**容器启动后立刻退出**

```bash
docker compose logs foodkard
```

常见原因是 `.env` 格式错误、端口被占用或数据目录没有写权限。

## 安全清单

- [ ] `ADMIN_TOKEN` 是足够长的随机字符串
- [ ] 模型 Key 只在服务端，未写入 App
- [ ] 全站 HTTPS
- [ ] `TRUST_PROXY=1` 且只信任自己的反向代理
- [ ] `data/` 不在公开目录
- [ ] 免费额度符合成本预算
- [ ] 使用允许商用的模型接口
- [ ] 定期备份 `data/`

## 单实例说明

当前用量存储是单实例 JSON 文件，适合个人 / 小规模部署。多实例或大量用户时建议替换为：

- PostgreSQL / Redis 做限流和额度计数
- 对象存储仅在用户明确同意时保存图片
- 队列处理耗时识别任务
