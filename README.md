# 好好吃饭

AI 拍照识别的每日热量与体重记录 App，Android / iOS 共用一套 React + Capacitor 代码。

## 架构

- **App 端**：React + Capacitor，负责拍照、记录、趋势和交互
- **服务端**：API-only Express 服务，负责托管 AI、用户数据、多设备同步和管理接口
- **不提供 Web 前端**：生产环境只部署 API
- **All-in-server**：个人资料、饮食、体重和方案保存在服务端，App 本地保留离线缓存

```
Android / iOS App ──HTTPS──▶ 好好吃饭 API（18787）
                              ├── 服务端调用 DeepSeek / 通义 / 智谱等视觉模型
                              └── users.json（用户数据，支持同步码多设备共享）
```

## 功能

- 拍照 / 相册识别食物，自动估算份量和营养
- 每日热量、蛋白质、碳水、脂肪目标
- 减脂、减脂+增肌、增肌、保持四种目标，按目标体重、当前体重和达成周期反推热量缺口
- 早餐 / 午餐 / 晚餐 / 加餐记录
- 7 天 / 30 天趋势、体重曲线、目标进度
- 132 种常见食物库、手动记录、份量调整
- 服务端保存全部数据，多设备同步码
- 管理接口可查看所有用户数据
- 管理页按用户汇总全部饮食记录，可选留存并按用户查看识别缩略图
- 托管识别 + 自带 Key 双模式
- Android / iOS 原生相机、相册、触感反馈、启动图

## 开发

```bash
npm install
cp .env.example .env
# 编辑 .env，填入 LLM_API_KEY 和 ADMIN_TOKEN

npm run dev        # Vite 调试页面 + API（仅开发用）
npm run build      # 构建 App 前端资源
```

API 默认端口：`http://localhost:18787`。

## 服务端部署

Docker 部署文件和完整文档全部在 `deploy/`：

```bash
cd deploy
cp .env.example .env
# 填写 LLM_API_KEY、ADMIN_TOKEN
docker compose pull
docker compose up -d --no-build
```

完整说明见 [`deploy/README.md`](./deploy/README.md)。

- API-only，不提供 Web 前端
- 默认端口 `18787`
- 管理页面在根路径，不使用 `/admin`
- 用户数据保存在服务端，支持同步码
- 管理端可查看全部用户数据

## Android

```bash
npm run android:apk
```

产物：`android/app/build/outputs/apk/release/app-release.apk`。

## iOS

需要 macOS + Xcode。工程步骤见 [`IOS.md`](./IOS.md)。

## AI 与同步设置

- **托管识别**：服务端地址内置在 App，不需要模型 Key，也不需要用户配置
- **自带 Key**：App 内配置 OpenCode Go、OpenAI、通义、智谱等兼容接口
- **数据同步**：我的 → 数据同步，查看同步码或输入另一台设备的同步码

## 目录

```
src/                 React App
server/              API-only Express 服务
deploy/              Docker 部署文件与完整文档
android/             Capacitor Android 工程
ios/                 Capacitor iOS 工程
assets/              图标和启动图源文件
scripts/             资源生成脚本
IOS.md               iOS 构建说明
```

## 版本

`1.4.9`
