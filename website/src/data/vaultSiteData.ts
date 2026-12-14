export interface FeatureItem {
  value: string
  title: string
  short: string
  detail: string
  petId: string
  accent: string
  highlights: string[]
}

export interface ThemePreview {
  id: 'warm' | 'matcha' | 'sakura' | 'twilight' | 'latte' | 'neon'
  label: string
  backdrop: string
  orbA: string
  orbB: string
  darkText?: boolean
  desc: string
}

export const DEMO_ACCOUNTS = [
  {
    id: 'acc-1',
    alias: '主力开发号',
    email: 'dev.studio@gmail.com',
    petId: 'cat',
    tag: 'API 调试',
    seed: 173921,
  },
  {
    id: 'acc-2',
    alias: 'Colab 炼丹号',
    email: 'colab.gpu@gmail.com',
    petId: 'robot',
    tag: '实验算力',
    seed: 482619,
  },
  {
    id: 'acc-3',
    alias: '云盘备用号',
    email: 'cloud.kirby@gmail.com',
    petId: 'kirby',
    tag: '资料同步',
    seed: 904512,
  },
]

export const FEATURES: FeatureItem[] = [
  {
    value: 'glass',
    title: '液态玻璃 & 6 套主题',
    short: '随昼夜自动换装，连声音都是治愈系 8-bit',
    detail:
      '内置暖石、抹茶、樱花、暮光星夜、焦糖拿铁与像素霓虹夜 6 套主题，支持「智能昼夜」自动暗色。打卡、复制、摸头都配有纯代码合成的清脆 ZzFX 8-bit 音效与像素礼花。',
    petId: 'crystal',
    accent: '#38bdf8',
    highlights: ['6 套精选皮肤自由定制日夜偏好', '窗口拖动全界面等比例缩放', '零音频文件的 Web Audio 8-bit 手感'],
  },
  {
    value: 'totp',
    title: '离线 2FA & 双向迁移',
    short: 'Ctrl+V 贴图导入，换机也能一键扫码带走',
    detail:
      '内置 RFC-6238 纯离线 TOTP 引擎，全局 30 秒倒计时条，最后 7 秒自动预告下一组 6 位码。支持直接粘贴手机 Google 身份验证器批量导出二维码，也能反向打包生成高清 PNG 二维码扫回新手机。',
    petId: 'key',
    accent: '#10b981',
    highlights: ['悬停账号卡 0.5 秒快捷复制', '支持 Google 批量迁移 Protobuf 解析', '恢复码余量 <= 2 组自动琥珀预警'],
  },
  {
    value: 'pets',
    title: '32 只守护灵 & 牧场',
    short: '每个小号都有专属萌宠看家，永不撞衫',
    detail:
      '收录 16 款软萌动物与 16 款复古像素角色，自带呼吸、眨眼、摸头俏皮话和专属氛围光晕。新建账号自动避开已选头像，在 365 天总览顶部的牧场里还能撒一把小零食开派对！',
    petId: 'pikachu',
    accent: '#f59e0b',
    highlights: ['防重选择器 + 仅看未用筛选', '选中账号触发专属宠物氛围取色', '365 天热力墙 + 脱敏年度战报导出'],
  },
  {
    value: 'security',
    title: 'AES-256 加密 & 防窥',
    short: '0 外网请求，剪贴板阅后即焚更安心',
    detail:
      '所有凭据 100% 落在你的本机硬盘，可选开启 PBKDF2-SHA256 (310,000 次迭代) + AES-256-GCM 主口令加密。复制密码后自动开启 15/30/60 秒剪贴板清空倒计时，按 Ctrl+Shift+H 秒切全屏毛玻璃防窥！',
    petId: 'ghost',
    accent: '#8b5cf6',
    highlights: ['运行期间 0 外网请求、绝不上传', '自动滚动保留 12 份本地防丢快照', '支持 .pvault 加密备份跨机迁移'],
  },
  {
    value: 'modes',
    title: '便携 .exe & 零依赖',
    short: '便携 .exe 免装环境，轻量版零第三方依赖',
    detail:
      '既可以用 Electron 打包成单文件绿色便携 .exe 发给朋友双击即用，也可以在安装 Node.js 18+ 后零依赖直接双击静默 .vbs 启动独立窗口，两种形态数据完全互通。',
    petId: 'gameboy',
    accent: '#ec4899',
    highlights: ['Electron 原生 IPC 零端口暴露', '轻量版只监听 127.0.0.1 安全回环', 'MIT 协议完全开源，欢迎任意魔改'],
  },
]

export const THEME_PREVIEWS: ThemePreview[] = [
  {
    id: 'warm',
    label: '暖石',
    backdrop: 'linear-gradient(135deg, #fef3c7 0%, #fde68a 45%, #fbcfe8 100%)',
    orbA: '#f59e0b',
    orbB: '#fb7185',
    darkText: true,
    desc: '温柔奶白石纹 · 日间默认治愈系',
  },
  {
    id: 'matcha',
    label: '抹茶',
    backdrop: 'linear-gradient(135deg, #dcfce7 0%, #bbf7d0 48%, #a7f3d0 100%)',
    orbA: '#10b981',
    orbB: '#84cc16',
    darkText: true,
    desc: '清新抹茶和纸 · 护眼专注办公感',
  },
  {
    id: 'sakura',
    label: '樱花',
    backdrop: 'linear-gradient(135deg, #fce7f3 0%, #fbcfe8 50%, #e0e7ff 100%)',
    orbA: '#ec4899',
    orbB: '#818cf8',
    darkText: true,
    desc: '微甜樱花汽水 · 软萌马卡龙高光',
  },
  {
    id: 'twilight',
    label: '星夜',
    backdrop: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 55%, #312e81 100%)',
    orbA: '#38bdf8',
    orbB: '#a855f7',
    desc: '深邃暮光星夜 · 夜间自动暗色系',
  },
  {
    id: 'latte',
    label: '拿铁',
    backdrop: 'linear-gradient(135deg, #291d18 0%, #432818 55%, #6f4518 100%)',
    orbA: '#f59e0b',
    orbB: '#d97706',
    desc: '焦糖拿铁暗黑 · 深夜写码不刺眼',
  },
  {
    id: 'neon',
    label: '霓虹',
    backdrop: 'linear-gradient(135deg, #090d16 0%, #161032 52%, #062c30 100%)',
    orbA: '#22d3ee',
    orbB: '#f43f5e',
    desc: '像素霓虹夜 · 复古掌机赛博风',
  },
]

export const FAQ_ITEMS = [
  {
    value: 'privacy',
    question: '我的 Google 账号密码真的不会上传到任何服务器吗？',
    answer:
      '100% 不会！PixelVault 所有字体、像素图标和 TOTP 验证码算法都内置在本地包里，运行期间 0 外网请求。数据只以 vault.json 存在你的硬盘里，开启主口令后还会用 AES-256-GCM 全量加密。',
  },
  {
    value: 'migrate',
    question: '换新电脑或者重装系统时，怎么把账号数据搬过去？',
    answer:
      '点击软件顶部的盾牌图标，选择「导出加密备份 (.pvault)」，把这一个加密文件拷到新电脑导入即可（支持合并或覆盖）。手机上的 2FA 也可以用内置迁移二维码批量扫码同步。',
  },
  {
    value: 'smartscreen',
    question: '为什么 Windows 第一次双击 .exe 时会弹 SmartScreen 蓝窗？',
    answer:
      '因为这是个人开源打包的免费软件，没有花几千元购买商业 EV 代码签名证书。首次运行点击弹窗里的「更多信息」→「仍要运行」即可；如果你更习惯看源码运行，直接 git clone 后 npm start 同样能开独立桌面窗！',
  },
  {
    value: 'authenticator',
    question: '怎么把手机 Google 身份验证器里已有的 2FA 导入进来？',
    answer:
      '在手机 Google Authenticator 里点「转移账号 → 导出账号」生成二维码，电脑上截个图，打开 PixelVault 直接按 Ctrl+V 粘贴即可自动离线拆解，还会按 Gmail 地址帮你智能匹配到对应账号！',
  },
]

/** Deterministic realistic 6-digit demo TOTP generator (for offline interactive showcase only) */
export function computeDemoTotp(seed: number, stepOffset = 0): string {
  const step = Math.floor(Date.now() / 30000) + stepOffset
  let x = (seed ^ Math.imul(step, 2654435761)) >>> 0
  x = Math.imul(x ^ (x >>> 15), 2246822519) >>> 0
  x = Math.imul(x ^ (x >>> 13), 3266489917) >>> 0
  x = (x ^ (x >>> 16)) >>> 0
  return String(x % 1_000_000).padStart(6, '0')
}
