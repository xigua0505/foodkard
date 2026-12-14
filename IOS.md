# 好好吃饭 iOS 版构建说明

当前仓库已经包含完整的 Capacitor iOS 工程，版本 `1.4.8`，Bundle ID 为 `com.foodkard.app`，支持 iOS 15+，仅面向 iPhone 竖屏。

## 先说明构建限制

iOS 应用必须在 macOS + Xcode 环境中编译和签名。当前开发环境是 Linux，因此已经完成：

- 生成 `ios/` Xcode 工程
- 配置相机、相册权限描述
- 生成 iOS App 图标和启动图
- 复制最新前端资源
- 配置竖屏、版本号、iPhone 设备类型
- 完成 WebKit（iPhone Safari 内核）页面渲染自测

但无法在这里产出可安装的 IPA。下面的步骤需要在 Mac 上执行。

## 环境要求

- macOS 14 或更高版本
- Xcode 15 或更高版本
- CocoaPods
- Node.js 20+
- 一个 Apple ID（真机调试可用免费账号，上架需要 Apple Developer Program）

## 在 Mac 上运行

```bash
# 1. 进入项目目录
cd foodkard

# 2. 安装依赖并构建前端
npm install
npm run ios:sync

# 3. 安装 iOS 原生依赖（若 ios:sync 已自动执行可跳过）
cd ios/App
pod install
cd ../..

# 4. 打开 Xcode
npx cap open ios
```

也可以直接打开：

```bash
open ios/App/App.xcworkspace
```

注意：安装 Pods 后必须打开 `.xcworkspace`，不要打开 `.xcodeproj`。

## Xcode 配置

1. 左侧选择 `App` 工程 → `App` target
2. 打开 **Signing & Capabilities**
3. 选择你的 Apple 开发团队（Team）
4. 如果 `com.foodkard.app` 已被占用，改成你自己的唯一 Bundle ID
5. 选择连接的 iPhone 或模拟器，点击 Run

真机首次运行时，iPhone 需要：

- 设置 → 隐私与安全性 → 开发者模式 → 打开
- 设置 → 通用 → VPN 与设备管理 → 信任你的开发者证书

免费 Apple ID 签名的 App 有效期为 7 天，到期需要重新安装。长期使用或上架需要 Apple Developer Program（每年 99 美元）。

## 上架 / TestFlight

1. Xcode 菜单 **Product → Archive**
2. 在 Organizer 中选择 **Distribute App**
3. 选择 **App Store Connect** → **Upload**
4. 在 App Store Connect 中填写隐私政策、截图、分类等信息
5. 通过 TestFlight 邀请测试，或提交 App Store 审核

建议上架前补充：

- 隐私政策页面（说明饮食、体重、照片和 AI API Key 的处理方式）
- App Store 截图（iPhone 6.7 英寸和 6.1 英寸）
- 支持页面 URL

## iOS 端已配置内容

- `NSCameraUsageDescription`：相机拍摄食物照片
- `NSPhotoLibraryUsageDescription`：从相册选择食物照片
- 仅 iPhone、仅竖屏
- 状态栏深色图标、浅色背景
- 原生启动图与 App 图标
- 安全区适配（刘海、灵动岛、底部 Home Indicator）
- 已加入 Apple 隐私清单（PrivacyInfo.xcprivacy）
- 自带 Key 保存在 iOS 本机（UserDefaults）；托管模式的模型 Key 只保存在你的服务端
- 托管模式照片发送到你的服务端；自带 Key 模式照片直接发送给所选模型服务
- OpenCode Go / DeepSeek V4.1 Flash 视觉识别可直接使用

AI 设置路径：**我的 → AI 拍照识别**。

数据同步路径：**我的 → 数据同步**，查看同步码或输入另一台设备的同步码。

- 托管识别：填写你的好好吃饭服务端 HTTPS 地址，不需要模型 Key，按匿名设备额度使用
- 自带 Key：可配置 OpenCode Go / OpenAI / 通义 等 OpenAI 兼容视觉模型

服务端是 API-only，不提供 Web 前端；Docker 部署见 [`deploy/README.md`](./deploy/README.md)。

> iOS 的 ATS 默认只允许 HTTPS 接口；请使用 `https://` 开头的模型地址。

## 如果没有 Mac

可选方案：

1. 借用 Mac 或使用云 Mac（MacStadium、AWS EC2 Mac 等）执行上面的步骤
2. 使用 Codemagic、GitHub Actions macOS Runner 等云构建服务
3. 云构建需要配置 Apple 开发者证书、Provisioning Profile 和 App Store Connect API Key

注意：仅靠 Linux 无法生成可在 iPhone 上安装的签名 IPA。

### GitHub Actions 未签名包

仓库内置了 `.github/workflows/ios-unsigned.yml`，在 GitHub 的 macOS Runner 上构建未签名 IPA：

- 手动触发 workflow，或推送 `ios-*` 标签
- 构建完成后会创建预发布 Release，并上传 `haohaochifan-<版本>-unsigned.ipa`
- 未签名 IPA 不能直接安装，需要在 Windows / macOS 上用 Sideloadly 或 AltStore 用自己的 Apple ID 签名

也可以在 Mac 上本地执行同样的流程：

```bash
npm ci
VITE_API_BASE_URL=https://49.232.24.194 npm run build
npx cap sync ios
cd ios/App && pod install && cd ../..
xcodebuild -workspace ios/App/App.xcworkspace -scheme App -configuration Release \
  -sdk iphoneos -destination 'generic/platform=iOS' \
  -archivePath /tmp/App.xcarchive archive \
  CODE_SIGN_IDENTITY="" CODE_SIGNING_REQUIRED=NO CODE_SIGNING_ALLOWED=NO
mkdir -p /tmp/Payload
cp -R /tmp/App.xcarchive/Products/Applications/App.app /tmp/Payload/App.app
cd /tmp && zip -qry haohaochifan-unsigned.ipa Payload
```

## 版本发布时需要同步修改

- `package.json` 的 `version`
- `ios/App/App.xcodeproj/project.pbxproj` 中的 `MARKETING_VERSION` 和 `CURRENT_PROJECT_VERSION`
- 安卓的 `versionName` 和 `versionCode`
- `src/pages/Profile.tsx` 中的关于页版本号
