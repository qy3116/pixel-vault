<p align="center">
  <img src="public/favicon.png" alt="PixelVault Icon" width="88" height="88" />
</p>

<h1 align="center">✨ PIXEL VAULT V3.0 ✨</h1>

<p align="center">
  <strong>给你的 Google 小号们，安一个软萌又安心的本地液态玻璃小家 🐾</strong>
</p>

<p align="center">
  <a href="https://vault.g2een.dpdns.org"><img src="https://img.shields.io/badge/官网预览-vault.g2een.dpdns.org-10b981?style=flat-square" alt="Website" /></a>
  <img src="https://img.shields.io/badge/100%25%20纯本地-0%20上传-38bdf8?style=flat-square" alt="Local First" />
  <img src="https://img.shields.io/badge/像素守护灵-32%20只萌宠-f472b6?style=flat-square" alt="32 Pixel Pets" />
  <img src="https://img.shields.io/badge/License-MIT-a855f7?style=flat-square" alt="MIT License" />
</p>

---

### 🌸 这是什么可爱的小软件？

如果你也有好几个 Google 账号，总在翻备忘录找密码、翻手机找 2FA 验证码、记不清哪个号用过什么用途——**PixelVault** 就是为你做的桌面小手账！

没有广告、不用联网、不收月费。它安安静静躺在你的电脑硬盘里，用**液态玻璃质感**和 **32 只活蹦乱跳的像素小宠物**，帮你把每一个账号都打理得井井有条。

---

### 🍬 让人一见钟情的小亮点

- **🐾 32 只活体像素守护灵 + 牧场派对**
  橘猫、机器人、粉团子、小幽灵、电鼠、绿恐龙……每个账号都能领养一只不重样的像素小伙伴！它们会呼吸眨眼、摸头会冒泡说俏皮话，还会一起在草地牧场里溜达，点一下 **「🍖 撒把小零食」** 全员欢呼！
- **🫧 光学液态玻璃 + 6 套早晚自动换装皮肤**
  暖石 / 抹茶 / 樱花 / 星夜 / 焦糖拿铁 / 像素霓虹夜 6 套皮肤随心切，支持智能昼夜自动暗色，还能听到清脆治愈的 8-bit 小音效和像素礼花 🎆
- **🔢 纯离线 2FA 速查墙 & 手机双向搬家**
  内置 30 秒倒计时动态验证码，最后 7 秒自动剧透下一组码；截图 `Ctrl+V` 一贴就能把手机 **Google 身份验证器** 批量导入，换新手机时还能反向生成迁移二维码一键带走！
- **📅 365 天打卡手账 & 3D 全息通行证**
  点一下 `+1` 就能记录每次登录干了啥，点亮全年像素热力格；用得越久，账号的 3D 通行证卡还会一路进化到 **LEGENDARY 虹光稀有度**！
- **🛡️ 剪贴板阅后即焚 + 老板防窥键**
  复制完密码/验证码自动倒计时清空剪贴板，按 `Ctrl+Shift+H` 一秒全屏毛玻璃防窥，安心感拉满。

---

### 🚀 怎么领回家玩？

- **懒人推荐（直接双击用）**：去右侧 **Releases** 下载 `PixelVault-*-portable.exe`，连 Node.js 都不用装，双击即开！
- **源码党秒开**（需 Node.js 18+）：
  ```bash
  # 轻量桌面窗口版（零依赖）
  npm start

  # 或者启动 Electron 独立桌面版
  npm install
  npm run desktop
  ```
  Windows 也可以直接双击根目录的 **`启动-轻量桌面窗口（静默无黑框）.vbs`** 优雅启动～

---

### 🔒 放心，你的秘密 100% 只属于你

- 所有账号、密码、2FA 密钥和恢复码**只保存在你的本机硬盘**，运行期间 **0 外网请求、绝不上传云端**，还支持 **AES-256-GCM 主口令加密** 与 `.pvault` 加密备份迁移。
- 仓库已配好 `.gitignore`，克隆或下载后默认展示虚构示例数据，点击「清空示例」就能立刻开始记录你自己的小号世界。

---

<p align="center">
  Made with ❤️ & pixels · 官网 <a href="https://vault.g2een.dpdns.org">vault.g2een.dpdns.org</a> · MIT License
</p>
