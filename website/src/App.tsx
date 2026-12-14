import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import {
  ArrowRight,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  FolderGit2,
  Home,
  Lock,
  Moon,
  Play,
  ShieldCheck,
  Sparkles,
  Sun,
  Terminal,
} from 'lucide-react'
import {
  GlassActionButton,
  GlassBadge,
  GlassButton,
  GlassButtonGroup,
  GlassButtonGroupItem,
  GlassButtonGroupSeparator,
  GlassCard,
  GlassCounter,
  GlassTabs,
} from '@/components/liquid-glass'
import {
  GlassAccordion,
  GlassAccordionContent,
  GlassAccordionItem,
  GlassAccordionList,
  GlassAccordionNext,
  GlassAccordionPrevious,
  GlassAccordionTrigger,
} from '@/components/liquid-glass/glass-accordion'
import { GlassToaster, toast } from '@/components/liquid-glass/glass-toast'
import { PixelPetSprite } from '@/components/PixelPetSprite'
import { RainbowPonyBackdrop } from '@/components/RainbowPonyBackdrop'
import { getPixelPet, PIXEL_PETS } from '@/data/pixelPets'
import {
  computeDemoTotp,
  DEMO_ACCOUNTS,
  FAQ_ITEMS,
  FEATURES,
  THEME_PREVIEWS,
} from '@/data/vaultSiteData'

const GRID_COLS = 15
const GRID_ROWS = 11

const gridFade = (col: number, row: number) => {
  const distance = Math.hypot(
    (col - (GRID_COLS - 1) / 2) / (GRID_COLS / 2),
    (row - (GRID_ROWS - 1) / 2) / (GRID_ROWS / 2),
  )
  return Math.min(1, Math.max(0, (1 - distance) / 0.48))
}

const RANCH_PETS = ['cat', 'pikachu', 'kirby', 'robot', 'sprout', 'yoshi', 'eevee', 'star']

const REPO_URL = 'https://github.com/qy3116/pixel-vault'
const RELEASES_URL = 'https://github.com/qy3116/pixel-vault/releases'
const MOBILE_MQ = '(max-width: 639px)'
const subscribeMobile = (cb: () => void) => {
  const m = window.matchMedia(MOBILE_MQ)
  m.addEventListener('change', cb)
  return () => m.removeEventListener('change', cb)
}

export default function App() {
  const isMobile = useSyncExternalStore(
    subscribeMobile,
    () => window.matchMedia(MOBILE_MQ).matches,
    () => false,
  )
  const [dark, setDark] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false
    const saved = localStorage.getItem('pv_site_theme')
    if (saved) return saved === 'dark'
    return window.matchMedia('(prefers-color-scheme: dark)').matches
  })

  // Playground state
  const [demoTab, setDemoTab] = useState<'totp' | 'passport' | 'ranch'>('totp')
  const [tick, setTick] = useState(() => Date.now())
  const [bossMask, setBossMask] = useState(false)

  // Passport demo state
  const [loginCount, setLoginCount] = useState(24)
  const [heatmap, setHeatmap] = useState<number[]>([
    1, 0, 2, 1, 3, 2, 0, 1, 2, 3, 1, 0, 2, 1, 3, 4, 2, 1, 0, 2, 3, 2, 1, 3, 2, 4, 1, 2,
  ])

  // Ranch & Pets gallery state
  const [snackParty, setSnackParty] = useState(false)
  const [hoppingPetId, setHoppingPetId] = useState<string | null>(null)
  const [activeThemeId, setActiveThemeId] = useState<typeof THEME_PREVIEWS[number]['id']>(() =>
    dark ? 'twilight' : 'warm',
  )
  const [openFeature, setOpenFeature] = useState<string[]>(['glass'])
  const [copiedCmd, setCopiedCmd] = useState(false)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    localStorage.setItem('pv_site_theme', dark ? 'dark' : 'light')
  }, [dark])

  useEffect(() => {
    const id = window.setInterval(() => setTick(Date.now()), 500)
    return () => window.clearInterval(id)
  }, [])

  const secondsInPeriod = Math.floor(tick / 1000) % 30
  const remaining = 30 - secondsInPeriod
  const progressPct = (remaining / 30) * 100
  const showNextHint = remaining <= 7

  const activeTheme = useMemo(
    () => THEME_PREVIEWS.find((t) => t.id === activeThemeId) ?? THEME_PREVIEWS[0],
    [activeThemeId],
  )

  const activeFeature = useMemo(() => {
    const key = openFeature[0] ?? 'glass'
    return FEATURES.find((f) => f.value === key) ?? FEATURES[0]
  }, [openFeature])

  const rarity =
    loginCount >= 30
      ? { name: 'LEGENDARY', color: 'from-amber-400 via-pink-500 to-sky-400', label: '虹光传说' }
      : loginCount >= 26
        ? { name: 'EPIC', color: 'from-violet-500 to-fuchsia-500', label: '史诗通行证' }
        : { name: 'RARE', color: 'from-sky-500 to-emerald-500', label: '稀有通行证' }

  const handleDownloadAction = async () => {
    await new Promise((r) => setTimeout(r, 700))
    toast.success('正在前往 GitHub Releases', {
      description: '下载 portable.exe 双击即用，零安装门槛！',
      action: {
        label: '立即打开',
        href: RELEASES_URL,
      },
    })
    window.open(RELEASES_URL, '_blank', 'noopener,noreferrer')
  }

  const handleCopyTotp = async (alias: string, code: string) => {
    try {
      await navigator.clipboard.writeText(code)
    } catch {
      // ignore clipboard error in restricted context
    }
    toast.success(`已复制 ${alias} 演示码：${code.slice(0, 3)} ${code.slice(3)}`, {
      description: '真实桌面版会在 30 秒后自动清空剪贴板（阅后即焚）✨',
    })
  }

  const handleCheckIn = () => {
    setLoginCount((c) => c + 1)
    setHeatmap((prev) => {
      const next = [...prev]
      next[next.length - 1] = Math.min(4, next[next.length - 1] + 1)
      return next
    })
    setHoppingPetId('star')
    window.setTimeout(() => setHoppingPetId(null), 850)
    toast.success('+1 打卡成功！像素礼花绽放 🎆', {
      description:
        loginCount + 1 === 30
          ? '恭喜晋升 LEGENDARY 虹光传说稀有度！'
          : `累计登录 ${loginCount + 1} 次，再打卡 ${Math.max(0, 30 - (loginCount + 1))} 次解锁虹光传说`,
    })
  }

  const handleSnackParty = () => {
    setSnackParty(true)
    toast.success('🍖 撒了一大把像素小零食！', {
      description: '牧场全员守护灵正在欢呼蹦迪～',
    })
    window.setTimeout(() => setSnackParty(false), 1200)
  }

  const handlePetClick = (petId: string) => {
    const pet = getPixelPet(petId)
    setHoppingPetId(petId)
    const quote = pet.quotes[Math.floor(Math.random() * pet.quotes.length)]
    toast(`${pet.label} 对你说：`, { description: quote })
    window.setTimeout(() => setHoppingPetId(null), 850)
  }

  const handleCopyCloneCmd = async () => {
    const cmd = `git clone ${REPO_URL}.git && cd pixel-vault && npm start`
    try {
      await navigator.clipboard.writeText(cmd)
    } catch {
      // fallback
    }
    setCopiedCmd(true)
    toast.success('已复制一行启动命令', { description: '需要 Node.js 18+，无需 npm install 即可秒开！' })
    window.setTimeout(() => setCopiedCmd(false), 2000)
  }

  return (
    <div className="relative isolate min-h-dvh overflow-x-clip bg-[#f7f6f3] text-neutral-900 transition-colors duration-300 dark:bg-[#090c14] dark:text-neutral-100">
      <RainbowPonyBackdrop dark={dark} />

      {/* Top Floating Nav (responsive compact fit on 375px phones) */}
      <header className="sticky top-0 z-30 border-b border-black/[0.06] bg-white/55 backdrop-blur-lg backdrop-saturate-150 dark:border-white/[0.08] dark:bg-[#090c14]/55">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-3.5 sm:h-16 sm:gap-3 sm:px-6">
          <a href="#top" className="relative flex min-w-0 shrink-0 items-center gap-2">
            <img src="/favicon.png" alt="PixelVault" className="size-8 shrink-0 rounded-xl shadow-sm sm:size-9" />
            <span className="font-pixel whitespace-nowrap text-xs font-bold tracking-tight sm:text-base">
              PIXEL VAULT
            </span>
            {!isMobile && (
              <GlassBadge className="shrink-0 bg-emerald-600 text-white" dotColor="#a7f3d0">
                V3.0
              </GlassBadge>
            )}
          </a>

          <nav aria-label="页内导航" className="hidden items-center gap-5 text-sm font-medium whitespace-nowrap text-neutral-600 lg:flex dark:text-neutral-300">
            <a href="#playground" className="transition hover:text-emerald-600 dark:hover:text-emerald-400">互动试玩</a>
            <a href="#features" className="transition hover:text-emerald-600 dark:hover:text-emerald-400">核心亮点</a>
            <a href="#pets" className="transition hover:text-emerald-600 dark:hover:text-emerald-400">32 只萌宠</a>
            <a href="#download" className="transition hover:text-emerald-600 dark:hover:text-emerald-400">免费下载</a>
            <a href="#faq" className="transition hover:text-emerald-600 dark:hover:text-emerald-400">FAQ</a>
          </nav>

          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            <GlassButtonGroup
              aria-label="快捷入口"
              size={isMobile ? 'sm' : 'md'}
              className="bg-white text-neutral-900 dark:bg-neutral-800 dark:text-white"
            >
              <GlassButtonGroupItem
                aria-label={dark ? '切换浅色模式' : '切换深色模式'}
                reveal={isMobile ? undefined : dark ? '浅色' : '深色'}
                onClick={() => setDark((d) => !d)}
              >
                {dark ? <Sun /> : <Moon />}
              </GlassButtonGroupItem>
              <GlassButtonGroupSeparator />
              <GlassButtonGroupItem
                aria-label="访问作者主页 g2een.dpdns.org"
                reveal={isMobile ? undefined : '主页'}
                onClick={() => window.open('https://g2een.dpdns.org', '_blank', 'noopener,noreferrer')}
              >
                <Home />
              </GlassButtonGroupItem>
              <GlassButtonGroupItem
                aria-label="打开 GitHub 源码"
                reveal={isMobile ? undefined : 'GitHub'}
                onClick={() => window.open(REPO_URL, '_blank', 'noopener,noreferrer')}
              >
                <FolderGit2 />
              </GlassButtonGroupItem>
            </GlassButtonGroup>

            {!isMobile && (
              <GlassButton
                asChild
                size="md"
                material="tinted"
                className="whitespace-nowrap bg-emerald-600 text-white"
                icon={<Download />}
                iconPosition="start"
              >
                <a href="#download" draggable={false} onDragStart={(e) => e.preventDefault()}>
                  免费下载
                </a>
              </GlassButton>
            )}
          </div>
        </div>
      </header>

      <main id="top" className="relative z-10 mx-auto flex w-full max-w-6xl flex-col gap-10 px-3.5 pt-4 pb-20 sm:gap-12 sm:px-6 sm:pt-6">
        {/* HERO LAUNCH STAGE — Crystal-clear Liquid Glass Prism revealing the scrolling Rainbow Pony sky */}
        <section className="relative isolate w-full overflow-hidden rounded-[24px] border border-white/85 bg-white/30 px-4 py-8 text-neutral-900 shadow-[0_20px_50px_-20px_rgba(24,24,27,0.16),inset_0_1px_0_rgba(255,255,255,0.95)] backdrop-blur-[6px] backdrop-saturate-[165%] sm:rounded-[36px] sm:px-10 sm:py-14 dark:border-white/16 dark:bg-[#0b1020]/34 dark:text-white dark:shadow-[0_24px_60px_-20px_rgba(0,0,0,0.68),inset_0_1px_0_rgba(255,255,255,0.18)]">

          <div className="mx-auto flex max-w-3xl flex-col items-center text-center">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-white/60 px-3 py-1 text-[11px] font-medium text-neutral-700 shadow-xs backdrop-blur-sm sm:gap-2 sm:px-4 sm:py-1.5 sm:text-xs dark:border-white/16 dark:bg-white/10 dark:text-white/90">
              <ShieldCheck className="size-3.5 shrink-0 text-emerald-600 dark:text-emerald-300" />
              <span>100% 纯本地加密 · 0 外网上传 · MIT 开源</span>
            </div>

            <h1 className="mt-5 text-2xl leading-[1.22] font-semibold tracking-tight text-neutral-900 sm:mt-6 sm:text-5xl sm:leading-[1.12] dark:text-white">
              PixelVault · 离线账号与 2FA 手账
              <span className="mt-1.5 block bg-gradient-to-r from-emerald-600 via-sky-600 to-pink-600 bg-clip-text text-base text-transparent sm:mt-2 sm:text-3xl dark:from-emerald-200 dark:via-sky-200 dark:to-pink-200">
                给 Google 小号安一座软萌液态玻璃小家
              </span>
            </h1>

            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-neutral-700 sm:text-base dark:text-white/82">
              离线 2FA 动态码速查墙 · 32 只会呼吸眨眼的像素守护灵 · 6 套早晚自动换装皮肤 · AES-256-GCM 本地主口令加密。双击即用，把所有秘密稳稳留在自己硬盘里。
            </p>

            {/* CTA Row (md on mobile, lg on desktop; >= 10px gap) */}
            <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5 sm:mt-8 sm:gap-3">
              <GlassActionButton
                size={isMobile ? 'md' : 'lg'}
                material="tinted"
                className="bg-emerald-500 text-white"
                icon={<Download />}
                pendingLabel="准备跳转"
                successLabel="已打开下载页"
                resetAfter={2600}
                onAction={handleDownloadAction}
              >
                下载 Windows 版
              </GlassActionButton>

              <GlassButton
                asChild
                size={isMobile ? 'md' : 'lg'}
                tint={0.38}
                icon={<Play />}
                iconPosition="start"
              >
                <a href="#playground" draggable={false} onDragStart={(e) => e.preventDefault()}>
                  在线互动试玩
                </a>
              </GlassButton>

              <GlassButton
                asChild
                size={isMobile ? 'md' : 'lg'}
                tint={0.32}
                icon={<FolderGit2 />}
                iconPosition="start"
              >
                <a
                  href={REPO_URL}
                  target="_blank"
                  rel="noreferrer"
                  draggable={false}
                  onDragStart={(e) => e.preventDefault()}
                >
                  GitHub 源码
                </a>
              </GlassButton>
            </div>
          </div>

          {/* 3 Live-Refracting WebGL2 GlassCards over the moving Rainbow Pony sky */}
          <div className="mx-auto mt-8 grid w-full max-w-4xl grid-cols-1 gap-3.5 sm:mt-10 sm:grid-cols-3 sm:gap-4">
            <GlassCard live tint={0.34} blur={3} className="flex min-w-0 items-center gap-3.5 p-4">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-black/[0.06] dark:bg-white/14">
                <PixelPetSprite pet={getPixelPet('cat')} className="size-9" />
              </span>
              <div>
                <p className="text-xl font-semibold tracking-tight">32 只萌宠</p>
                <p className="text-xs opacity-75">防重领养 · 牧场撒零食派对</p>
              </div>
            </GlassCard>

            <GlassCard live tint={0.34} blur={3} className="flex items-center gap-3.5 p-4">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-black/[0.06] dark:bg-white/14">
                <PixelPetSprite pet={getPixelPet('key')} className="size-9" />
              </span>
              <div>
                <p className="text-xl font-semibold tracking-tight">离线 2FA</p>
                <p className="text-xs opacity-75">扫码双向迁移 · 最后 7 秒预告</p>
              </div>
            </GlassCard>

            <GlassCard live tint={0.34} blur={3} className="flex items-center gap-3.5 p-4">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-black/[0.06] dark:bg-white/14">
                <PixelPetSprite pet={getPixelPet('ghost')} className="size-9" />
              </span>
              <div>
                <p className="text-xl font-semibold tracking-tight">0 次上传</p>
                <p className="text-xs opacity-75">AES-256 加密 · 老板防窥键</p>
              </div>
            </GlassCard>
          </div>
        </section>

        {/* INTERACTIVE LIVE PLAYGROUND */}
        <section id="playground" className="scroll-mt-20">
          <div className="flex flex-col items-center text-center">
            <span className="font-pixel rounded-full bg-emerald-500/12 px-3 py-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
              INTERACTIVE DEMO
            </span>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
              不用下载，先在网页里亲手试玩 V3.0
            </h2>
            <p className="mt-2 max-w-xl text-sm text-neutral-600 dark:text-neutral-400">
              以下均为纯虚构演示数据。点一点滑块标签，体验会跟着手指跑的液态玻璃透镜 ✨
            </p>

            <div className="mt-6 flex max-w-full flex-wrap items-center justify-center gap-2.5 sm:gap-3">
              <div className="max-w-full overflow-x-auto [scrollbar-width:none]">
                <GlassTabs
                  aria-label="试玩视图切换"
                  size={isMobile ? 'sm' : 'lg'}
                  value={demoTab}
                  onValueChange={(v) => setDemoTab(v as 'totp' | 'passport' | 'ranch')}
                  options={[
                    { value: 'totp', label: isMobile ? '2FA 墙' : '2FA 速查墙' },
                    { value: 'passport', label: isMobile ? '3D 打卡' : '3D 打卡通行证' },
                    { value: 'ranch', label: isMobile ? '宠物牧场' : '像素宠物牧场' },
                  ]}
                />
              </div>
              <GlassButton
                size={isMobile ? 'sm' : 'lg'}
                tint={0.34}
                icon={bossMask ? <Eye /> : <EyeOff />}
                iconPosition="start"
                onClick={() => setBossMask((b) => !b)}
              >
                {bossMask ? '解除防窥' : '模拟老板键'}
              </GlassButton>
            </div>
          </div>

          {/* Playground Stage — Translucent theme-tinted frosted glass */}
          <div
            className={`relative isolate mt-6 overflow-hidden rounded-[28px] border border-white/80 bg-white/28 p-5 shadow-[0_18px_45px_-18px_rgba(24,24,27,0.14),inset_0_1px_0_rgba(255,255,255,0.92)] backdrop-blur-[6px] backdrop-saturate-[165%] sm:rounded-[32px] sm:p-8 dark:border-white/15 dark:bg-[#0b1020]/34 dark:shadow-[0_22px_54px_-18px_rgba(0,0,0,0.62),inset_0_1px_0_rgba(255,255,255,0.16)] ${
              activeTheme.darkText ? '[--glass-tint:#ffffff]' : '[--glass-tint:#141826]'
            }`}
          >
            <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
              <div
                className="absolute inset-0 opacity-24 transition-all duration-500 dark:opacity-30"
                style={{ background: activeTheme.backdrop }}
              />
            </div>

            {/* Boss Key Privacy Blur Overlay (separate blur backdrop so GlassButton WebGL snapshot stays crisp) */}
            {bossMask && (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 p-6 text-center">
                <div aria-hidden className="absolute inset-0 -z-10 bg-white/80 backdrop-blur-2xl dark:bg-neutral-950/85" />
                <span className="flex size-16 items-center justify-center rounded-2xl bg-neutral-900/10 dark:bg-white/10">
                  <Lock className="size-8 text-emerald-600 dark:text-emerald-400" />
                </span>
                <div>
                  <p className="text-lg font-semibold">防窥毛玻璃已开启（Ctrl+Shift+H）</p>
                  <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
                    同事走过也不怕偷看密码和验证码～
                  </p>
                </div>
                <GlassButton
                  size="md"
                  material="tinted"
                  className="bg-emerald-600 text-white"
                  icon={<Eye />}
                  iconPosition="start"
                  onClick={() => setBossMask(false)}
                >
                  一键恢复画面
                </GlassButton>
              </div>
            )}

            {/* TAB 1: Live 2FA Wall */}
            {demoTab === 'totp' && (
              <div className="flex flex-col gap-5">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/70 bg-white/62 px-4 py-3 backdrop-blur-md dark:border-white/12 dark:bg-neutral-900/58">
                  <div className="flex items-center gap-2.5 text-sm font-semibold">
                    <span className="size-2.5 rounded-full bg-emerald-500" />
                    <span>全局 30 秒同步倒计时</span>
                    {showNextHint && (
                      <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                        即将换码 · 已展开下一组预告！
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="h-2 w-32 overflow-hidden rounded-full bg-black/10 dark:bg-white/15">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          showNextHint ? 'bg-amber-500' : 'bg-emerald-500'
                        }`}
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                    <span className="font-mono-code w-8 text-right text-sm font-bold tabular-nums">
                      {remaining}s
                    </span>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {DEMO_ACCOUNTS.map((acc) => {
                    const pet = getPixelPet(acc.petId)
                    const code = computeDemoTotp(acc.seed, 0)
                    const nextCode = computeDemoTotp(acc.seed, 1)
                    return (
                      <GlassCard key={acc.id} live tint={0.56} blur={4} className="flex flex-col justify-between gap-4 p-5">
                        <div className="flex items-center gap-3">
                          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-black/[0.06] dark:bg-white/12">
                            <PixelPetSprite pet={pet} className="size-8" />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold">{acc.alias}</p>
                            <p className="font-mono-code truncate text-[11px] opacity-70">{acc.email}</p>
                          </div>
                        </div>

                        <div className="flex items-end justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-mono-code whitespace-nowrap text-2xl font-bold tracking-wide tabular-nums xl:text-[26px]">
                              {code.slice(0, 3)} {code.slice(3)}
                            </p>
                            <p className="mt-1 truncate text-[11px] opacity-75">
                              {showNextHint
                                ? `下一组预告：${nextCode.slice(0, 3)} ${nextCode.slice(3)}`
                                : `用途：${acc.tag} · 点击右侧复制`}
                            </p>
                          </div>
                          <GlassButton
                            size="sm"
                            aria-label={`复制 ${acc.alias} 验证码`}
                            className="w-9 shrink-0 !px-0"
                            onClick={() => void handleCopyTotp(acc.alias, code)}
                          >
                            <Copy />
                          </GlassButton>
                        </div>
                      </GlassCard>
                    )
                  })}
                </div>
              </div>
            )}

            {/* TAB 2: 3D Holographic Passport & +1 Check-in */}
            {demoTab === 'passport' && (
              <div className="mx-auto grid max-w-4xl items-center gap-6 md:grid-cols-2">
                <GlassCard live tint={0.56} blur={4} className="flex flex-col justify-between gap-5 p-6">
                  <div className="flex items-center justify-between">
                    <span
                      className={`font-pixel rounded-full bg-gradient-to-r px-3 py-1 text-[11px] font-bold text-white shadow-sm ${rarity.color}`}
                    >
                      {rarity.name} · {rarity.label}
                    </span>
                    <span className="font-mono-code text-xs opacity-65">#001</span>
                  </div>

                  <div className="flex items-center gap-4">
                    <span className="flex size-16 items-center justify-center rounded-2xl bg-amber-400/15 ring-1 ring-amber-400/30">
                      <PixelPetSprite
                        pet={getPixelPet('star')}
                        hopping={hoppingPetId === 'star'}
                        className="size-12"
                      />
                    </span>
                    <div>
                      <p className="text-lg font-semibold">主力开发号 · Pixel Pass</p>
                      <p className="font-mono-code text-xs opacity-65">dev.studio@gmail.com</p>
                    </div>
                  </div>

                  <div className="flex items-baseline justify-between border-t border-black/10 pt-4 dark:border-white/10">
                    <div>
                      <p className="text-xs opacity-65">累计登录打卡</p>
                      <p className="font-mono-code mt-1 text-4xl font-bold tabular-nums">
                        <GlassCounter value={loginCount} />
                        <span className="ml-1.5 text-sm font-medium opacity-60">次</span>
                      </p>
                    </div>
                    <GlassButton
                      size="md"
                      material="tinted"
                      className="bg-emerald-600 text-white"
                      icon={<Sparkles />}
                      iconPosition="start"
                      onClick={handleCheckIn}
                    >
                      +1 打卡升级
                    </GlassButton>
                  </div>
                </GlassCard>

                <GlassCard live tint={0.56} blur={4} className="flex flex-col gap-4 p-6">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold">近 28 天像素登录热力格</p>
                    <span className="text-xs opacity-65">点左侧 +1 点亮今天</span>
                  </div>
                  <div className="grid grid-cols-7 gap-2">
                    {heatmap.map((level, i) => {
                      const bg =
                        level === 0
                          ? 'bg-black/[0.07] dark:bg-white/10'
                          : level === 1
                            ? 'bg-emerald-300/80'
                            : level === 2
                              ? 'bg-emerald-400'
                              : level === 3
                                ? 'bg-emerald-500'
                                : 'bg-emerald-600 ring-2 ring-emerald-300'
                      return (
                        <span
                          key={i}
                          className={`aspect-square rounded-lg transition-all duration-300 ${bg}`}
                          title={`第 ${i + 1} 天 · ${level} 次登录`}
                        />
                      )
                    })}
                  </div>
                  <p className="text-xs leading-relaxed opacity-75">
                    每次打卡都能随手记一句“今天登录做了什么”（如 API 调试 / 账单续费），365 天总览还能一键导出脱敏高清年度战报卡！
                  </p>
                </GlassCard>
              </div>
            )}

            {/* TAB 3: Interactive Pixel Pet Ranch */}
            {demoTab === 'ranch' && (
              <div className="flex flex-col gap-5">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/70 bg-white/62 px-5 py-3.5 backdrop-blur-md dark:border-white/12 dark:bg-neutral-900/58">
                  <div>
                    <p className="text-sm font-semibold">🐾 像素宠物小牧场（点击任意萌宠听俏皮话！）</p>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400">
                      在 PixelVault 的 365 天总览页顶部，你所有账号的守护灵都会在这里一起撒欢～
                    </p>
                  </div>
                  <GlassButton
                    size="md"
                    material="tinted"
                    className="bg-amber-500 text-neutral-950"
                    onClick={handleSnackParty}
                  >
                    🍖 撒把小零食
                  </GlassButton>
                </div>

                <GlassCard live tint={0.50} blur={4} className="relative overflow-hidden px-6 py-10">
                  <div className="grid grid-cols-4 gap-5 sm:grid-cols-8">
                    {RANCH_PETS.map((id, idx) => {
                      const pet = getPixelPet(id)
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => handlePetClick(id)}
                          className="pet-stroll group flex cursor-pointer flex-col items-center gap-2"
                          style={{ animationDelay: `${idx * -0.7}s` }}
                        >
                          <span className="flex size-14 items-center justify-center rounded-2xl bg-white/60 shadow-sm transition group-hover:scale-110 dark:bg-white/10">
                            <PixelPetSprite
                              pet={pet}
                              hopping={snackParty || hoppingPetId === id}
                              className="size-10"
                            />
                          </span>
                          <span className="text-[11px] font-semibold opacity-80">{pet.label}</span>
                        </button>
                      )
                    })}
                  </div>
                </GlassCard>
              </div>
            )}
          </div>
        </section>

        {/* APPLE-STYLE GLASS ACCORDION FEATURE TOUR */}
        <section id="features" className="scroll-mt-20">
          <div className="mb-8 text-center">
            <span className="font-pixel rounded-full bg-sky-500/12 px-3 py-1 text-[11px] font-bold text-sky-700 dark:text-sky-300">
              CORE CRAFT
            </span>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
              每一处细节，都为手感与安心感打磨
            </h2>
          </div>

          <div className="relative isolate grid w-full grid-cols-1 items-center gap-6 overflow-hidden rounded-[24px] border border-white/80 bg-white/32 p-4 shadow-[0_16px_42px_-18px_rgba(24,24,27,0.13),inset_0_1px_0_rgba(255,255,255,0.92)] backdrop-blur-[6px] backdrop-saturate-[165%] sm:gap-8 sm:rounded-[32px] sm:p-9 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] dark:border-white/14 dark:bg-[#0b1020]/34 dark:shadow-[0_20px_50px_-18px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.15)]">
            <div
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-1/3 -z-10 grid -translate-x-1/2 -translate-y-1/2 grid-cols-[repeat(15,40px)]"
            >
              {Array.from({ length: GRID_COLS * GRID_ROWS }, (_, i) => (
                <span
                  key={i}
                  className="relative size-10"
                  style={{ opacity: gridFade(i % GRID_COLS, Math.floor(i / GRID_COLS)) }}
                >
                  <span className="absolute inset-x-0 top-0 h-px bg-black/10 dark:bg-white/10" />
                  <span className="absolute inset-y-0 left-0 w-px bg-black/10 dark:bg-white/10" />
                </span>
              ))}
            </div>

            <GlassAccordion
              value={openFeature}
              onValueChange={setOpenFeature}
              collapsible={false}
              tint={0.82}
              className="relative flex min-h-0 w-full min-w-0 max-w-full items-center gap-4 sm:min-h-[24rem] dark:[--glass-tint:#141826]"
            >
              <div className="hidden flex-col gap-3 sm:flex">
                <GlassAccordionPrevious aria-label="上一个亮点" />
                <GlassAccordionNext aria-label="下一个亮点" />
              </div>

              <GlassAccordionList aria-label="PixelVault 核心亮点" className="min-w-0 flex-1">
                {FEATURES.map((feat) => (
                  <GlassAccordionItem key={feat.value} value={feat.value}>
                    <GlassAccordionTrigger>{feat.title}</GlassAccordionTrigger>
                    <GlassAccordionContent>
                      <p className="mb-1.5 text-base font-semibold">{feat.title}</p>
                      <p className="text-sm leading-relaxed opacity-85">
                        <span className="font-medium">{feat.short}。</span> {feat.detail}
                      </p>
                    </GlassAccordionContent>
                  </GlassAccordionItem>
                ))}
              </GlassAccordionList>
            </GlassAccordion>

            {/* Right Synchronized Visual Spotlight Card — Translucent accent prism */}
            <div className="relative isolate flex min-h-[22rem] flex-col justify-between overflow-hidden rounded-[28px] border border-white/75 bg-white/34 p-6 text-neutral-900 shadow-lg backdrop-blur-[10px] backdrop-saturate-150 dark:border-white/16 dark:bg-[#10162c]/46 dark:text-white">
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 -z-10 opacity-26 transition-all duration-500 dark:opacity-45"
                style={{
                  background: `linear-gradient(145deg, ${activeFeature.accent} 0%, #312e81 100%)`,
                }}
              />
              <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
                <span className="absolute -top-12 -right-10 size-48 rounded-full bg-white/30 blur-2xl dark:bg-white/12" />
                <span className="absolute -bottom-16 -left-10 size-52 rounded-full bg-[#facc15]/28 blur-2xl dark:bg-[#facc15]/18" />
              </div>

              <GlassCard live tint={0.56} blur={4} className="flex flex-col gap-4 p-6">
                <div className="flex items-center gap-3.5">
                  <span className="flex size-14 items-center justify-center rounded-2xl bg-black/[0.06] dark:bg-white/14">
                    <PixelPetSprite pet={getPixelPet(activeFeature.petId)} className="size-10" />
                  </span>
                  <div>
                    <p className="text-base font-semibold">{activeFeature.title}</p>
                    <p className="text-xs opacity-75">{activeFeature.short}</p>
                  </div>
                </div>

                <ul className="mt-1 flex flex-col gap-2.5">
                  {activeFeature.highlights.map((h) => (
                    <li key={h} className="flex items-center gap-2.5 text-sm">
                      <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white shadow-sm">
                        <Check className="size-3" />
                      </span>
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </GlassCard>

              <p className="mt-4 text-xs font-medium text-neutral-700 dark:text-white/78">
                提示：点击左侧任意玻璃胶囊或上下箭头，感受 Apple 风格的物理弹簧展开 ✨
              </p>
            </div>
          </div>
        </section>

        {/* 32 PIXEL GUARDIANS + 6 THEMES GALLERY */}
        <section id="pets" className="scroll-mt-20">
          <div className="flex flex-col items-center text-center">
            <span className="font-pixel rounded-full bg-pink-500/12 px-3 py-1 text-[11px] font-bold text-pink-600 dark:text-pink-300">
              32 PIXEL GUARDIANS
            </span>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
              32 只活体守护灵 × 6 套液态玻璃皮肤
            </h2>
            <p className="mt-2 max-w-xl text-sm text-neutral-600 dark:text-neutral-400">
              切换下方主题色盘预览氛围，点击任意小宠物就能摸摸头听它说话！
            </p>

            <div className="mt-5 max-w-full overflow-x-auto pb-1 [scrollbar-width:none]">
              <GlassTabs
                aria-label="预览 6 套主题皮肤"
                size={isMobile ? 'sm' : 'md'}
                value={activeThemeId}
                onValueChange={(v) => setActiveThemeId(v as typeof activeThemeId)}
                options={THEME_PREVIEWS.map((t) => ({ value: t.id, label: t.label }))}
              />
            </div>
          </div>

          <div className="relative isolate mt-6 overflow-hidden rounded-[28px] border border-white/80 bg-white/28 p-5 shadow-[0_18px_45px_-18px_rgba(24,24,27,0.14),inset_0_1px_0_rgba(255,255,255,0.92)] backdrop-blur-[6px] backdrop-saturate-[165%] transition-all duration-500 sm:rounded-[32px] sm:p-7 dark:border-white/15 dark:bg-[#0b1020]/34">
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 -z-10 opacity-28 transition-all duration-500 dark:opacity-36"
              style={{ background: activeTheme.backdrop }}
            />
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <p className="rounded-full bg-white/68 px-3 py-1 text-xs font-semibold text-neutral-900 backdrop-blur-md sm:text-sm dark:bg-black/45 dark:text-white">
                当前皮肤：{activeTheme.label} · {activeTheme.desc}
              </p>
              <span className="font-mono-code rounded-full bg-white/62 px-2.5 py-1 text-xs text-neutral-700 backdrop-blur-md dark:bg-black/40 dark:text-white/80">
                共 {PIXEL_PETS.length} 只 · 点击互动
              </span>
            </div>

            <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-8">
              {PIXEL_PETS.map((pet) => (
                <button
                  key={pet.id}
                  type="button"
                  onClick={() => handlePetClick(pet.id)}
                  className="group flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl border border-white/55 bg-white/54 px-2 py-3 backdrop-blur-md transition duration-200 hover:-translate-y-1 hover:bg-white/82 hover:shadow-md dark:border-white/15 dark:bg-neutral-950/42 dark:hover:bg-neutral-900/72"
                >
                  <PixelPetSprite
                    pet={pet}
                    hopping={hoppingPetId === pet.id}
                    className="size-9 transition group-hover:scale-110"
                  />
                  <span className="truncate text-[11px] font-medium text-neutral-800 dark:text-neutral-200">
                    {pet.label}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* DOWNLOAD & DUAL EDITIONS */}
        <section id="download" className="scroll-mt-20">
          <div className="mb-8 text-center">
            <span className="font-pixel rounded-full bg-violet-500/12 px-3 py-1 text-[11px] font-bold text-violet-700 dark:text-violet-300">
              GET PIXEL VAULT
            </span>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
              两种形态，总有一种顺你的手
            </h2>
          </div>

          <div className="grid w-full grid-cols-1 gap-5 md:grid-cols-2">
            {/* Edition 1: Electron Portable .exe */}
            <div className="relative flex min-w-0 flex-col justify-between overflow-hidden rounded-[24px] border border-emerald-500/30 bg-white/34 p-5 shadow-[0_16px_40px_-18px_rgba(24,24,27,0.14),inset_0_1px_0_rgba(255,255,255,0.92)] backdrop-blur-[6px] backdrop-saturate-[165%] sm:rounded-[28px] sm:p-7 dark:border-emerald-400/22 dark:bg-[#0b1020]/36">
              <div>
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-emerald-500/12 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    推荐 · 零门槛
                  </span>
                  <span className="font-mono-code text-xs text-neutral-500">Windows x64</span>
                </div>
                <h3 className="mt-4 text-xl font-semibold">Electron 独立桌面版（.exe）</h3>
                <p className="mt-2 text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
                  绿色单文件便携版 & 标准安装版任选。零 HTTP 端口暴露，原生系统剪贴板自动清理，朋友电脑连 Node.js 都不必装！
                </p>
                <ul className="mt-4 flex flex-col gap-2 text-sm text-neutral-700 dark:text-neutral-300">
                  <li className="flex items-center gap-2"><Check className="size-4 text-emerald-500" /> 双击便携 .exe 立刻打开，数据放同级目录</li>
                  <li className="flex items-center gap-2"><Check className="size-4 text-emerald-500" /> 纯进程内 IPC 通信，支持单实例锁</li>
                </ul>
              </div>
              <div className="mt-6 flex flex-wrap gap-3">
                <GlassButton
                  asChild
                  size="lg"
                  material="tinted"
                  className="bg-emerald-600 text-white"
                  icon={<Download />}
                  iconPosition="start"
                >
                  <a
                    href={RELEASES_URL}
                    target="_blank"
                    rel="noreferrer"
                    draggable={false}
                    onDragStart={(e) => e.preventDefault()}
                  >
                    前往 Releases 下载
                  </a>
                </GlassButton>
              </div>
            </div>

            {/* Edition 2: Zero-dep Lightweight Node Window */}
            <div className="flex min-w-0 flex-col justify-between overflow-hidden rounded-[24px] border border-white/80 bg-white/34 p-5 shadow-[0_16px_40px_-18px_rgba(24,24,27,0.14),inset_0_1px_0_rgba(255,255,255,0.92)] backdrop-blur-[6px] backdrop-saturate-[165%] sm:rounded-[28px] sm:p-7 dark:border-white/14 dark:bg-[#0b1020]/36">
              <div className="min-w-0">
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-sky-500/12 px-3 py-1 text-xs font-semibold text-sky-700 dark:text-sky-300">
                    极客 · 零第三方依赖
                  </span>
                  <span className="font-mono-code text-xs text-neutral-500">Node.js 18+</span>
                </div>
                <h3 className="mt-4 text-xl font-semibold">轻量本地桌面窗口版</h3>
                <p className="mt-2 text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
                  不用装任何 npm 依赖，仅监听 127.0.0.1 回环地址，自动以无地址栏独立应用窗口打开，Windows 双击 .vbs 静默启动无黑框。
                </p>

                <div className="mt-4 flex min-w-0 items-center justify-between gap-2 overflow-hidden rounded-2xl border border-black/[0.08] bg-neutral-950 px-3.5 py-3 text-xs text-emerald-300 sm:px-4">
                  <code className="font-mono-code min-w-0 flex-1 truncate">
                    git clone {REPO_URL}.git && cd pixel-vault && npm start
                  </code>
                  <button
                    type="button"
                    onClick={handleCopyCloneCmd}
                    aria-label="复制启动命令"
                    className="shrink-0 cursor-pointer rounded-lg bg-white/10 p-1.5 text-white transition hover:bg-white/20"
                  >
                    {copiedCmd ? <Check className="size-3.5 text-emerald-400" /> : <Copy className="size-3.5" />}
                  </button>
                </div>
              </div>
              <div className="mt-6 flex flex-wrap gap-3">
                <GlassButton
                  asChild
                  size="lg"
                  icon={<Terminal />}
                  iconPosition="start"
                >
                  <a
                    href={REPO_URL}
                    target="_blank"
                    rel="noreferrer"
                    draggable={false}
                    onDragStart={(e) => e.preventDefault()}
                  >
                    查看 GitHub 仓库
                  </a>
                </GlassButton>
              </div>
            </div>
          </div>
        </section>

        {/* PARTING-TILES FAQ (GlassAccordion variant="tiles") */}
        <section id="faq" className="scroll-mt-20">
          <div className="mb-8 text-center">
            <span className="font-pixel rounded-full bg-amber-500/12 px-3 py-1 text-[11px] font-bold text-amber-700 dark:text-amber-300">
              FAQ
            </span>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
              常见小疑问
            </h2>
          </div>

          <div className="relative isolate mx-auto flex max-w-2xl items-center justify-center overflow-hidden rounded-[28px] py-4">
            <div
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-1/2 -z-10 grid -translate-x-1/2 -translate-y-1/2 grid-cols-[repeat(15,40px)]"
            >
              {Array.from({ length: GRID_COLS * 9 }, (_, i) => (
                <span
                  key={i}
                  className="relative size-10"
                  style={{ opacity: gridFade(i % GRID_COLS, Math.floor(i / GRID_COLS)) }}
                >
                  <span className="absolute inset-x-0 top-0 h-px bg-black/10 dark:bg-white/10" />
                  <span className="absolute inset-y-0 left-0 w-px bg-black/10 dark:bg-white/10" />
                </span>
              ))}
            </div>

            <GlassAccordion
              variant="tiles"
              defaultValue={['privacy']}
              tint={0.62}
              className="w-full max-w-xl dark:[--glass-tint:#141826]"
            >
              {FAQ_ITEMS.map((item) => (
                <GlassAccordionItem key={item.value} value={item.value}>
                  <GlassAccordionTrigger>{item.question}</GlassAccordionTrigger>
                  <GlassAccordionContent>{item.answer}</GlassAccordionContent>
                </GlassAccordionItem>
              ))}
            </GlassAccordion>
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-black/[0.06] bg-white/48 py-8 text-xs text-neutral-600 backdrop-blur-[10px] backdrop-saturate-150 dark:border-white/[0.08] dark:bg-[#090c14]/50 dark:text-neutral-400">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-2">
            <img src="/favicon.png" alt="" className="size-5 rounded-md" />
            <span>PixelVault V3.0 · MIT License · Crafted with </span>
            <a
              href="https://github.com/bilalgursen/liquid-glass"
              target="_blank"
              rel="noreferrer"
              className="underline decoration-current/30 underline-offset-2 hover:text-emerald-500"
            >
              bilalgursen/liquid-glass
            </a>
          </div>
          <div className="flex items-center gap-4">
            <a href="https://g2een.dpdns.org" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-emerald-500">
              作者主页 g2een.dpdns.org <ArrowRight className="size-3" />
            </a>
            <a href={REPO_URL} target="_blank" rel="noreferrer" className="hover:text-sky-500">
              GitHub
            </a>
          </div>
        </div>
      </footer>

      <GlassToaster title="PixelVault 通知" labels={{ less: '收起', clear: '清空' }} />
    </div>
  )
}
