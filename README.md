# 食刻 FoodKard

AI 拍照识别的每日热量与体重记录 App，Android / iOS 共用一套 React + Capacitor 代码。

## 架构

- **App 端**：React + Capacitor，饮食、体重、方案和个人资料全部保存在手机本地
- **服务端**：API-only Express 服务，只负责托管 AI、匿名额度和模型配置
- **不提供数据同步**：没有账号体系、同步码或服务端用户数据
- **不做 Web 前端**：服务端根路径 `/` 是管理页，手机 App 是唯一用户界面

```text
Android / iOS App ──HTTPS──▶ 食刻 API（18787）
                              ├── 服务端调用 DeepSeek / 通义 / 智谱等视觉模型
                              └── 仅保存匿名设备用量、额度和模型配置
```

## 功能

- 拍照 / 相册识别食物，自动估算份量和营养
- 每日热量、蛋白质、碳水、脂肪目标
- 早餐 / 午餐 / 晚餐 / 加餐记录
- 7 天 / 30 天趋势、体重曲线、目标进度
- 132 种常见食物库、手动记录、份量调整
- 数据导出 / 导入、演示数据
- 管理页查看模型配置、匿名设备用量和额度
- Android / iOS 原生相机、相册、触感反馈、启动图

## 开发

```bash
npm install
cp .env.example .env
# 编辑 .env，填写 LLM_API_KEY 和 ADMIN_TOKEN

npm run dev        # Vite + API（仅开发用）
npm run build      # 构建 App 前端资源
```

API 默认端口：`http://localhost:18787`。

## 服务端部署

Docker 部署文件和完整文档全部在 `deploy/`：

```bash
cd deploy
cp .env.example .env
# 填写 LLM_API_KEY、ADMIN_TOKEN
docker compose up -d --build
```

- API-only，不提供消费者 Web 前端
- 默认端口 `18787`
- 管理页在根路径 `/`
- 不保存饮食、体重、照片或同步数据
- 只记录匿名设备 ID、平台、版本、调用次数和耗时

完整说明见 [`deploy/README.md`](./deploy/README.md)。

## Android

```bash
npm run android:apk
```

私有构建固定服务端地址：

```bash
npm run android:apk:fixed
```

产物：`android/app/build/outputs/apk/release/app-release.apk`。

## iOS

需要 macOS + Xcode。工程步骤见 [`IOS.md`](./IOS.md)。

## AI 设置

- **托管识别**：App 内置服务端 HTTPS 地址，用户不需要配置
- **自带 Key**：仍保留在 App 高级设置中，可选择 OpenCode Go、OpenAI、通义、智谱等兼容接口

托管服务地址也可以在构建时注入：

```bash
VITE_API_BASE_URL=https://foodkard.example.com npm run build
```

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

`1.3.0`
