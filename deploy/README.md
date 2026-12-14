# 食刻服务端 Docker 部署

API-only 服务端：**不提供 Web 前端**。Android / iOS App 通过 HTTPS 调用 API，用户的饮食、体重和方案全部保存在服务端，并支持多设备同步。

```
Android / iOS App ──HTTPS──▶ 食刻 API
                              ├── 服务端调用视觉大模型
                              └── users.json（个人资料 / 饮食 / 体重）
```

## 目录内容

```text
deploy/
├── Dockerfile             API-only 镜像（不构建 Web）
├── docker-compose.yml     Compose 编排
├── .env.example           环境变量模板
├── Caddyfile.example      Caddy HTTPS 反向代理
├── nginx.conf.example     Nginx 反向代理
└── README.md              本文件
```

## 环境要求

- Docker 24+
- Docker Compose v2
- 一个域名（手机端必须 HTTPS）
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

默认只监听 `127.0.0.1:18787`，由 Caddy / Nginx 对外提供 HTTPS。

局域网内直接访问（没有 HTTPS）可以在 `deploy/.env` 设置：

```bash
BIND_ADDR=0.0.0.0
TRUST_PROXY=0
```

此时可通过 `http://服务器IP:18787` 访问 API。手机端正式使用仍需要 HTTPS。

## 镜像发布与更新

服务端镜像统一使用：

```bash
xswitch.tencentcloudcr.com/agora/foodkard:1.2.1
```

构建并推送：

```bash
docker build -f deploy/Dockerfile -t xswitch.tencentcloudcr.com/agora/foodkard:1.2.1 .
docker push xswitch.tencentcloudcr.com/agora/foodkard:1.2.1
```

服务器更新时先拉取再启动，不要在服务器上重新构建：

```bash
cd deploy
docker compose pull
docker compose up -d --no-build
```

`docker-compose.yml` 已设置 `pull_policy: always`，直接 `docker compose up -d` 也会先拉取同 tag 的最新镜像。

## 环境变量

| 变量 | 说明 |
|---|---|
| `LLM_BASE_URL` | OpenAI 兼容视觉模型地址，如 `https://api.deepseek.com` |
| `LLM_MODEL` | 模型名，如 `deepseek-flash` |
| `LLM_API_KEY` | 模型 API Key，只保存在服务端 |
| `ADMIN_TOKEN` | 管理接口令牌，生产必须设置 |
| `DEVICE_TOKEN_SECRET` | 用户令牌签名密钥，留空会自动生成到 `data/device-secret` |
| `FREE_DAILY_LIMIT` | 每台设备每日成功识别额度，默认 15 |
| `FREE_MONTHLY_LIMIT` | 每台设备每月成功识别额度，默认 200 |
| `IP_DAILY_LIMIT` | 每个 IP 每日保护额度，默认 60 |
| `USAGE_KEEP_IMAGES` | 是否留存识别缩略图，默认 `0` 关闭；设为 `1` 开启 |
| `USAGE_IMAGE_DAYS` | 缩略图保留天数，默认 7（范围 1–30） |
| `USAGE_IMAGE_LIMIT` | 每台设备最多保留的缩略图数量，默认 12（范围 1–40） |
| `BIND_ADDR` | 监听地址，默认 `127.0.0.1`；局域网直连设为 `0.0.0.0` |
| `TRUST_PROXY` | 放在反向代理后设为 1；直接暴露 18787 端口时设为 0 |
| `DATA_DIR` | Docker 内固定为 `/app/.data`，由 compose 注入 |

推荐模型服务：

```bash
LLM_BASE_URL=https://api.deepseek.com
LLM_MODEL=deepseek-flash
```

也可以使用通义千问 VL、智谱 GLM-4V 等允许商用的视觉模型。

不建议把 OpenCode Go 的个人订阅 Key 放到服务端共享给所有用户，这可能违反其使用条款。OpenCode Go 只适合作为用户自己填写的 BYOK 选项。

## HTTPS 反向代理

### Caddy

```bash
cp Caddyfile.example /etc/caddy/Caddyfile
# 修改域名
systemctl reload caddy
```

### Nginx

使用 `nginx.conf.example`，修改域名后用 certbot 配置证书：

```bash
certbot --nginx -d foodkard.example.com
```

反向代理需要传递真实 IP，`.env` 中保持：

```bash
TRUST_PROXY=1
```

## App 配置与同步

当前私有构建已经把服务端地址内置到 APK，用户不需要填写地址。开发构建可以在打包时注入：

```bash
VITE_API_BASE_URL=https://foodkard.example.com npm run build
npx cap sync android
```

App 首次连接服务端后会创建一个用户和 12 位同步码。在另一台设备：

**我的 → 数据同步 → 输入同步码 → 加入**

即可读取同一份服务端数据。饮食、体重和方案都会同步到服务端。

## 管理页面（根路径，不使用 /admin）

浏览器打开：

```text
https://foodkard.example.com/
```

输入 `ADMIN_TOKEN` 后可以：

- 查看所有用户和同步码
- 按用户展开查看全部饮食记录、体重记录和识别照片
- 查看 AI 用量和剩余额度
- 查看、修改或清除视觉模型配置

服务端不提供消费者 Web 前端，`/` 就是管理页；手机 App 是唯一用户界面。

## 管理 API

所有管理 API 都需要：

```bash
-H "Authorization: Bearer $ADMIN_TOKEN"
```

查看服务状态：

```bash
curl https://foodkard.example.com/health
```

查看所有用户：

```bash
curl https://foodkard.example.com/users \
  -H "Authorization: Bearer $ADMIN_TOKEN"
```

查看某个用户的完整数据：

```bash
curl https://foodkard.example.com/users/USER_ID \
  -H "Authorization: Bearer $ADMIN_TOKEN"
```

查看总用量：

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
    "baseUrl": "https://api.deepseek.com",
    "model": "deepseek-flash",
    "apiKey": "sk-..."
  }'
```

删除文件配置，回退到环境变量：

```bash
curl -X DELETE https://foodkard.example.com/config \
  -H "Authorization: Bearer $ADMIN_TOKEN"
```

## 数据同步接口

App 使用：

```text
POST /api/device/register   注册或使用同步码加入用户
GET  /api/sync              读取服务端数据
PUT  /api/sync              保存并合并服务端数据
```

同步采用按记录合并：

- 饮食和体重按 `id` 合并
- 删除使用 tombstone 删除标记
- 资料按 `profileUpdatedAt` 取最新
- 多设备分别新增的记录会合并，不会简单覆盖整份数据

## 数据与隐私

服务端保存：

- 个人资料（姓名、性别、年龄、身高、体重目标）
- 饮食记录
- 体重记录
- 匿名用户 ID、同步码、设备信息（手机厂商 / 型号、系统版本、App 版本）

服务端管理员可以查看所有用户数据。请只在可信的服务端部署，并在正式分发前向用户说明数据存储方式和隐私政策。

服务端默认只记录 AI 使用的次数、耗时和成功率，不保存食物照片和用户备注。只有在 `deploy/.env` 中显式设置 `USAGE_KEEP_IMAGES=1` 后，才会额外保存识别照片的小尺寸缩略图：

- 仅管理员可访问，原图不会保存
- 默认保留 7 天（`USAGE_IMAGE_DAYS`），每台设备最多 12 张（`USAGE_IMAGE_LIMIT`）
- 管理页按用户展开后，会在“全部照片”中汇总显示该用户的识别缩略图

启用照片留存会改变 App 对用户的隐私承诺。正式分发前必须同步更新 App 内提示和隐私政策，并取得用户同意；未完成这些步骤时请保持 `USAGE_KEEP_IMAGES=0`。

## 备份与恢复

数据都在 `deploy/data`：

```bash
cd deploy
docker compose stop foodkard
tar czf "foodkard-data-$(date +%F).tar.gz" data
docker compose start foodkard
```

至少需要备份：

- `data/users.json`（所有用户数据）
- `data/usage.json`
- `data/device-secret`
- `data/llm-config.json`（如果使用管理接口配置过模型）

恢复：

```bash
cd deploy
docker compose stop foodkard
rm -rf data
tar xzf foodkard-data-2026-12-11.tar.gz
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

**管理接口返回 503**

没有设置 `ADMIN_TOKEN`：

```bash
grep ADMIN_TOKEN deploy/.env
docker compose up -d
```

**App 提示同步失败**

- 服务端地址必须是 HTTPS
- 域名能正常访问
- 反向代理已启动
- `TRUST_PROXY=1`
- 防火墙放行 80/443
- 查看 `docker compose logs -f foodkard`

**同步码不正确**

同步码区分大小写；输入时 App 会自动转大写。确认输入的是另一台设备「数据同步」页显示的 12 位同步码。

**识别返回 502**

模型服务不可用或 Key 无效：

```bash
docker compose logs -f foodkard
```

检查 `.env` 里的 `LLM_BASE_URL`、`LLM_MODEL`、`LLM_API_KEY`。

**识别返回 429**

免费额度用完或请求太频繁。可以调整 `.env` 中的额度，或让用户切换到自带 Key。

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
- [ ] 正式分发前提供隐私说明和同步码保管提示

## 单实例说明

当前用户数据和使用量存储都是单实例 JSON 文件，适合个人 / 小规模部署。多实例或大量用户时应替换为：

- PostgreSQL 存用户、设备、饮食和体重
- Redis 做限流和额度计数
- 队列处理耗时识别任务
- 对象存储仅在用户明确同意时保存图片
