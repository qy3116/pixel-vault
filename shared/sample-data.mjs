/**
 * Demo / sample accounts generator for first-run preview.
 * Dates are computed dynamically relative to the user's current local date.
 */

function pad2(n) {
  return String(n).padStart(2, '0');
}

function dayOffset(daysAgo) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function makeCodes(pairs) {
  return pairs.map(([code, used]) => ({
    code,
    used: Boolean(used),
    usedAt: used ? `${dayOffset(14)} 15:20` : null
  }));
}

export function createSampleAccounts() {
  return [
    {
      id: 'acc-demo-1',
      avatar: 'shiba',
      alias: '主力开发 · AI Studio',
      email: 'dev.main.demo@gmail.com',
      password: 'K9#mP2vQ!x8R',
      phone: '+86 138 0013 5621',
      recoveryEmail: 'backup.main@outlook.com',
      totpSecret: 'JBSWY3DPEHPK3PXP',
      recoveryCodes: makeCodes([
        ['8492 1034', false],
        ['3175 6920', false],
        ['5821 4409', true],
        ['9043 7261', false],
        ['1658 3392', false],
        ['7410 8854', true],
        ['2936 5178', false],
        ['6204 9513', false],
        ['4781 2640', false],
        ['8159 0376', false]
      ]),
      category: '自建号',
      status: 'active',
      tags: ['#Gemini', '#主号', '#API'],
      note: '个人长期自建主号，已开启 Google Authenticator 2FA + Passkey（Windows Hello）；用于主力 API 调试与 Cloud Console。',
      pinned: true,
      loginCount: 24,
      baseActivity: {
        [dayOffset(25)]: 1,
        [dayOffset(22)]: 2,
        [dayOffset(19)]: 1,
        [dayOffset(16)]: 2,
        [dayOffset(14)]: 1,
        [dayOffset(12)]: 3,
        [dayOffset(9)]: 2,
        [dayOffset(6)]: 2,
        [dayOffset(3)]: 1,
        [dayOffset(1)]: 2
      },
      logs: [
        {
          id: 'log-demo-101',
          timestamp: `${dayOffset(0)} 10:24`,
          actionTag: 'API调试',
          memo: '在 AI Studio 生成了新版 Gemini 调试 Key，并核对本月免费与付费配额余量。'
        },
        {
          id: 'log-demo-102',
          timestamp: `${dayOffset(1)} 19:42`,
          actionTag: '查邮件',
          memo: '查收 Google Cloud 账单提醒与 GitHub 安全登录通知，确认无异常扣费。'
        },
        {
          id: 'log-demo-103',
          timestamp: `${dayOffset(4)} 15:18`,
          actionTag: 'API调试',
          memo: '排查 OAuth 回调域名配置，补充了本地 localhost 测试白名单。'
        },
        {
          id: 'log-demo-104',
          timestamp: `${dayOffset(8)} 22:05`,
          actionTag: '账单订阅',
          memo: '确认 Google One 100GB 自动续费状态，下载月度账单 PDF。'
        }
      ]
    },
    {
      id: 'acc-demo-2',
      avatar: 'robot',
      alias: 'API 专用 · 免费额度号',
      email: 'neon.api.demo@gmail.com',
      password: 'R4$bT7nL@w3K',
      phone: '+1 (415) 555-0194',
      recoveryEmail: 'dev.main.demo@gmail.com',
      totpSecret: 'NB2HI4DTHIXS653X',
      recoveryCodes: makeCodes([
        ['4219 7830', false],
        ['9583 1142', false],
        ['6074 2951', false],
        ['1392 8467', false],
        ['7745 0328', true],
        ['2861 5590', false],
        ['5138 6604', false],
        ['8920 4173', false]
      ]),
      category: '购入号',
      status: 'active',
      tags: ['#Gemini', '#API池', '#美区老号'],
      note: '购入的美区老号，已第一时间修改密码、更换辅助邮箱并重新生成 2FA 恢复码；固定节点登录。',
      pinned: true,
      loginCount: 16,
      baseActivity: {
        [dayOffset(24)]: 1,
        [dayOffset(20)]: 2,
        [dayOffset(15)]: 1,
        [dayOffset(11)]: 2,
        [dayOffset(7)]: 2,
        [dayOffset(2)]: 1
      },
      logs: [
        {
          id: 'log-demo-105',
          timestamp: `${dayOffset(0)} 09:15`,
          actionTag: 'API调试',
          memo: '轮换批处理脚本的 API Key，验证限流重试逻辑，响应延迟正常。'
        },
        {
          id: 'log-demo-106',
          timestamp: `${dayOffset(2)} 21:30`,
          actionTag: 'API调试',
          memo: '在 AI Studio 查看每日 RPM 消耗曲线，关闭了闲置测试项目。'
        },
        {
          id: 'log-demo-107',
          timestamp: `${dayOffset(5)} 14:12`,
          actionTag: '查邮件',
          memo: '查收开发者政策更新邮件，清理推广通知保持收件箱整洁。'
        }
      ]
    },
    {
      id: 'acc-demo-3',
      avatar: 'bunny',
      alias: '实验室共享 · Colab Pro',
      email: 'lab.research.demo@gmail.com',
      password: 'S6!pV9cE#m2H',
      phone: '+86 139 0019 8842',
      recoveryEmail: 'research.lab@edu.cn',
      totpSecret: 'ORSXG5CTMVRXEZLU',
      recoveryCodes: makeCodes([
        ['1194 6027', false],
        ['6540 3812', false],
        ['8827 5941', false],
        ['3401 7765', false],
        ['9276 1483', false],
        ['5038 2294', false]
      ]),
      category: '他人号',
      status: 'active',
      tags: ['#Colab', '#同门共享', '#论文'],
      note: '师兄借用的 Colab Pro 算力号，使用前先在群里打招呼避免顶号；不要改动原辅助邮箱和绑定手机。',
      pinned: true,
      loginCount: 14,
      baseActivity: {
        [dayOffset(26)]: 1,
        [dayOffset(21)]: 2,
        [dayOffset(17)]: 1,
        [dayOffset(13)]: 2,
        [dayOffset(8)]: 2,
        [dayOffset(3)]: 2
      },
      logs: [
        {
          id: 'log-demo-108',
          timestamp: `${dayOffset(1)} 23:10`,
          actionTag: 'Colab实验',
          memo: '挂载 Drive 跑完 40 轮参数灵敏度消融实验，导出误差对比图。'
        },
        {
          id: 'log-demo-109',
          timestamp: `${dayOffset(4)} 16:05`,
          actionTag: '云盘同步',
          memo: '上传论文修改稿备份与审稿意见回复清单到共享目录。'
        },
        {
          id: 'log-demo-110',
          timestamp: `${dayOffset(9)} 10:48`,
          actionTag: '查邮件',
          memo: '收取 Google Scholar 新引用提醒（+2）及期刊状态变更通知。'
        }
      ]
    },
    {
      id: 'acc-demo-4',
      avatar: 'penguin',
      alias: '日常订阅 · YouTube & 云盘',
      email: 'mocha.chill.demo@gmail.com',
      password: 'C8@fN3zW%q5J',
      phone: '+86 150 0015 3319',
      recoveryEmail: 'backup.main@outlook.com',
      totpSecret: '',
      recoveryCodes: makeCodes([
        ['7312 4908', false],
        ['2056 8134', false],
        ['9641 3725', true],
        ['4870 1592', false]
      ]),
      category: '自建号',
      status: 'active',
      tags: ['#YouTube', '#GoogleOne', '#相册'],
      note: '自己注册的日常娱乐与相册云盘号，绑定了常规订阅与家庭组。',
      pinned: false,
      loginCount: 11,
      baseActivity: {
        [dayOffset(210)]: 1,
        [dayOffset(195)]: 2
      },
      logs: [
        {
          id: 'log-demo-111',
          timestamp: `${dayOffset(195)} 22:18`,
          actionTag: '账单订阅',
          memo: '检查 YouTube Premium 月度扣款记录（超半年未登录，用于演示防 Google 2年删号保活提醒）。'
        },
        {
          id: 'log-demo-112',
          timestamp: `${dayOffset(230)} 18:30`,
          actionTag: '云盘同步',
          memo: '整理手机导出的调试照片，释放本地 4.2 GB 空间。'
        }
      ]
    },
    {
      id: 'acc-demo-5',
      avatar: 'frog',
      alias: '测试沙盒 · 冷却观察号',
      email: 'star.sandbox.demo@gmail.com',
      password: 'T5&hY8uB*d1M',
      phone: '',
      recoveryEmail: 'backup.main@outlook.com',
      recoveryCodes: makeCodes([
        ['3904 6182', true],
        ['8147 2509', true],
        ['5562 9410', true],
        ['1728 4036', false],
        ['6395 8821', false]
      ]),
      category: '购入号',
      status: 'attention',
      tags: ['#沙盒', '#需验证', '#OAuth'],
      note: '购入的测试小号，最近一次切换节点登录触发了手机短信校验，静置冷却 7 天再尝试；剩余恢复码仅 2 组！',
      pinned: false,
      loginCount: 7,
      baseActivity: {
        [dayOffset(21)]: 1,
        [dayOffset(15)]: 1,
        [dayOffset(8)]: 1
      },
      logs: [
        {
          id: 'log-demo-113',
          timestamp: `${dayOffset(1)} 16:40`,
          actionTag: '登录失败',
          memo: '切换新节点登录时触发风控，弹窗要求接码验证且暂未绑定手机号，已停止重试进入冷却。'
        },
        {
          id: 'log-demo-114',
          timestamp: `${dayOffset(6)} 11:20`,
          actionTag: 'API调试',
          memo: '测试第三方应用 Google Sign-In 授权流程，完成后撤销测试权限。'
        },
        {
          id: 'log-demo-115',
          timestamp: `${dayOffset(11)} 09:50`,
          actionTag: '其他',
          memo: '更新账号辅助邮箱并录入一次性恢复码。'
        }
      ]
    }
  ];
}
