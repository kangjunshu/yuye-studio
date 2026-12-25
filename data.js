/**
 * YUYE Studio 数据层
 * 替换占位器材型号或填入正式 .cube 下载地址时，只需编辑此文件。
 */
window.YUYE_STUDIO = {
  gearCategories: ["全部", "机身与镜头", "航拍与稳定", "收音与灯光", "后期与桌面"],

  gear: [
    {
      id: "cam-01",
      cat: "机身与镜头",
      code: "CAM-01",
      badge: "示例槽位 · data.js 可改",
      name: "主机位 · 全画幅微单",
      spec: "S-Log3 / V-Log · 4K 30p 10-bit",
      note: "日常活动与校园短片主力机位，固定白平衡配合 1/60s 快门，给后期留足暗部与高光余量。",
      workflow: [
        "常规基准：4K 3840×2160 / 30fps / 1/60s",
        "遇 LED 或 50Hz 频闪灯时切换 1/50s 或 1/100s 试录",
        "Log 模式依据波形与斑马纹曝光，后期先做色彩还原"
      ],
      icon: "camera"
    },
    {
      id: "lens-02",
      cat: "机身与镜头",
      code: "LENS-02",
      badge: "示例槽位 · data.js 可改",
      name: "标准变焦 · 24–70mm f/2.8",
      spec: "AF · 恒定大光圈 · 挂机主力",
      note: "校内纪实与现场跟拍用得最多的一支，单兵切换广角与中景不用频繁换头。",
      workflow: [
        "多人合影与颁奖适当收小光圈，避免前后排脱焦",
        "70mm 端近距离跟拍开启人脸追焦并盯紧实焦",
        "外拍常驻保护镜与遮光罩，逆光减少杂散眩光"
      ],
      icon: "lens"
    },
    {
      id: "lens-03",
      cat: "机身与镜头",
      code: "LENS-03",
      badge: "示例槽位 · data.js 可改",
      name: "人文定焦 · 35mm / 50mm",
      spec: "浅景深 · 扫街与人物",
      note: "留给傍晚的北海海岸、铁轨边和需要慢下来的空镜与近景特写。",
      workflow: [
        "弱光环境下优先利用大光圈进光，控制暗部噪点",
        "散场后多留三秒空镜，往往比台前正打更有味道",
        "搭配轻量化机身手持扫街，减少设备存在感"
      ],
      icon: "prime"
    },
    {
      id: "air-04",
      cat: "航拍与稳定",
      code: "AIR-04",
      badge: "工作流已确认",
      name: "大疆航拍无人机",
      spec: "D-Log M · 4K 30p · 锐化 -1",
      note: "用于《循光而来·Ⅲ》等校园与海岸俯拍，降锐度保留建筑与海面的自然过渡。",
      workflow: [
        "锐化统一设为 -1，避免树叶与水面出现数码生硬感",
        "起飞前锁定白平衡与曝光，防止摇镜时画面明暗跳变",
        "海边阵风注意起降风向，提前规划返航电量余量"
      ],
      icon: "drone"
    },
    {
      id: "rig-05",
      cat: "航拍与稳定",
      code: "RIG-05",
      badge: "示例槽位 · data.js 可改",
      name: "三轴手持稳定器",
      spec: "跟拍 · 移动长镜头",
      note: "迎新报到、操场穿行与走廊推进时的常用支架，兼顾画面平稳和单人作业重量。",
      workflow: [
        "换镜头后重新调平三轴，减少电机负载与抖动",
        "匀速小碎步配合低机位推进，过渡更自然",
        "短片转场时预留进出画速度，方便后期接剪"
      ],
      icon: "gimbal"
    },
    {
      id: "rig-06",
      cat: "航拍与稳定",
      code: "RIG-06",
      badge: "示例槽位 · data.js 可改",
      name: "碳纤维三脚架",
      spec: "液压云台 · 固定机位",
      note: "晚会全程、人物访谈和傍晚延时机位，需要纹丝不动的长画面都交给它。",
      workflow: [
        "室内平滑摇镜先调顺云台阻尼，起止各留 2 秒静帧",
        "户外海风较大时挂配重降低重心",
        "快装板统一规格，方便在脚架与稳定器间快切"
      ],
      icon: "tripod"
    },
    {
      id: "aud-07",
      cat: "收音与灯光",
      code: "AUD-07",
      badge: "示例槽位 · data.js 可改",
      name: "双通道无线领夹麦",
      spec: "2.4GHz · 内录备份",
      note: "主持人同期声与人物采访主力收音，现场吵闹时靠内录文件兜底。",
      workflow: [
        "开录前做 5 秒电平试音，避免爆音削波",
        "户外海边与操场务必安装防风毛套",
        "同步开启机内备份录音，后期双轨对齐更稳妥"
      ],
      icon: "mic"
    },
    {
      id: "lgt-08",
      cat: "收音与灯光",
      code: "LGT-08",
      badge: "示例槽位 · data.js 可改",
      name: "便携双色温补光灯",
      spec: "2700K–6500K · 高显指",
      note: "教室采访与夜景暗部补光，色温能迅速贴合现场环境光。",
      workflow: [
        "混合光环境以主体皮肤色温为基准手动锁定",
        "尽量配合柔光附件使用，避免面部出现硬影",
        "开灯后先回看画面，确认无频闪波纹再正式拍摄"
      ],
      icon: "light"
    },
    {
      id: "post-09",
      cat: "后期与桌面",
      code: "POST-09",
      badge: "工作流已确认",
      name: "Mac 剪辑主力机",
      spec: "DaVinci Resolve · FCP · Pr",
      note: "承担多机位剪辑、Log 还原、调色与最终成片导出，也用来跑网页和交互项目。",
      workflow: [
        "调色优先在 DaVinci Resolve 完成色彩空间转换",
        "成片交付常规采用 H.264 / H.265，按平台码率核验",
        "导出前完整回看声画同步、字幕错字与黑帧"
      ],
      icon: "mac"
    },
    {
      id: "ssd-10",
      cat: "后期与桌面",
      code: "SSD-10",
      badge: "示例槽位 · data.js 可改",
      name: "高速固态素材盘",
      spec: "USB 3.2 / NVMe · 现场双备份",
      note: "每次收工先清卡并做双份归档，工程文件、原始素材与 LUT 各自独立分目录。",
      workflow: [
        "按「日期_项目名_机位」命名，避免重名覆盖",
        "原始卡在双份校验完成前绝不格式化",
        "独立存放技术还原 LUT 与风格 LUT，减少误套"
      ],
      icon: "ssd"
    }
  ],

  works: [
    {
      id: "film-01",
      cat: "短片",
      title: "在场",
      sub: "北海艺术设计学院 · 记者节 · 03:40",
      year: "2026",
      img: "assets/media/film-01.webp",
      href: "https://www.douyin.com/video/7704967754818647801",
      action: "前往抖音观看"
    },
    {
      id: "film-02",
      cat: "短片",
      title: "循光",
      sub: "驻马店市第三高级中学 · 2026 · 05:53",
      year: "2026",
      img: "assets/media/film-02.webp",
      href: "https://www.douyin.com/video/7643778874521931043",
      action: "前往抖音观看"
    },
    {
      id: "film-03",
      cat: "短片",
      title: "求索",
      sub: "驻马店市第三高级中学 · 2025 · 04:55",
      year: "2025",
      img: "assets/media/film-03.webp",
      href: "https://www.douyin.com/video/7507226054604360995",
      action: "前往抖音观看"
    },
    {
      id: "film-04",
      cat: "短片",
      title: "循光而来，如约相见 · Ⅰ",
      sub: "驻马店市第三高级中学 · 开学报到 · 01:42",
      year: "2026",
      img: "assets/media/film-04.webp",
      href: "https://www.douyin.com/video/7666091699336236338",
      action: "前往抖音观看"
    },
    {
      id: "film-05",
      cat: "短片",
      title: "循光而来，如约相见 · Ⅱ",
      sub: "驻马店市第三高级中学 · 入班纪实 · 01:15",
      year: "2026",
      img: "assets/media/film-05.webp",
      href: "https://www.douyin.com/video/7677157239023891131",
      action: "前往抖音观看"
    },
    {
      id: "film-06",
      cat: "短片",
      title: "循光而来，如约相见 · Ⅲ",
      sub: "北海艺术设计学院 · 航拍 · 01:13",
      year: "2026",
      img: "assets/media/film-06.webp",
      href: "https://www.douyin.com/video/7681310667651898033",
      action: "前往抖音观看"
    },
    {
      id: "photo-01",
      cat: "摄影",
      title: "向海而生",
      sub: "北海渔港 · 摄影随笔",
      year: "2026",
      img: "assets/media/photo00.webp",
      href: "https://kangjs.cc/sea.html",
      action: "阅读摄影随笔"
    },
    {
      id: "photo-02",
      cat: "摄影",
      title: "放学以后",
      sub: "铁轨边 · 摄影随笔",
      year: "2026",
      img: "assets/media/photo10.webp",
      href: "https://kangjs.cc/rail.html",
      action: "阅读摄影随笔"
    },
    {
      id: "photo-03",
      cat: "摄影",
      title: "檐下有山海",
      sub: "北海秋日 · 摄影随笔",
      year: "2026",
      img: "assets/media/photo20.webp",
      href: "https://kangjs.cc/eaves.html",
      action: "阅读摄影随笔"
    }
  ],

  wallImages: [
    "assets/media/film-01.webp",
    "assets/media/photo00.webp",
    "assets/media/film-02.webp",
    "assets/media/photo10.webp",
    "assets/media/film-03.webp",
    "assets/media/port.webp",
    "assets/media/film-04.webp",
    "assets/media/photo20.webp",
    "assets/media/film-05.webp",
    "assets/media/sea1.webp",
    "assets/media/film-06.webp",
    "assets/media/summer.webp"
  ],

  lutStills: [
    { id: "sea", label: "向海而生", src: "assets/media/photo00.webp", srcSpace: "S-Log3" },
    { id: "rail", label: "放学以后", src: "assets/media/photo10.webp", srcSpace: "D-Log M" },
    { id: "eaves", label: "檐下有山海", src: "assets/media/photo20.webp", srcSpace: "V-Log" },
    { id: "present", label: "在场", src: "assets/media/film-01.webp", srcSpace: "S-Log3" }
  ],

  lutCategories: ["全部", "技术还原", "风格化", "夜景"],

  // 所有 href 为空占位链接，后续上传正式 .cube 文件后直接替换即可
  luts: [
    {
      id: "lut-01",
      code: "LUT-01",
      name: "北部湾蓝调",
      en: "Beihai Blue",
      cat: "风格化",
      pipeline: "S-Log3 → Rec.709",
      note: "暗部轻压青蓝，海面与晴天拉开层次，适合傍晚沿海空镜。",
      swatches: ["#102033", "#2b547e", "#76a8cc", "#dbe8f2"],
      filter: "contrast(1.14) saturate(1.16) brightness(0.97) hue-rotate(-8deg)",
      tint: "rgba(38, 118, 210, 0.14)",
      href: "#"
    },
    {
      id: "lut-02",
      code: "LUT-02",
      name: "铁轨余晖",
      en: "Late Rail",
      cat: "风格化",
      pipeline: "D-Log M → Rec.709",
      note: "高光偏暖杏色，低饱和过渡，留住散场后傍晚那一点温度。",
      swatches: ["#261d19", "#6e4f3e", "#c99666", "#f1dcc2"],
      filter: "contrast(1.12) saturate(1.08) sepia(0.18) brightness(0.99)",
      tint: "rgba(228, 160, 88, 0.13)",
      href: "#"
    },
    {
      id: "lut-03",
      code: "LUT-03",
      name: "标准还原 709",
      en: "Clean 709",
      cat: "技术还原",
      pipeline: "S-Log3 → Rec.709",
      note: "干净克制的基准还原，先保证肤色与中性灰准确，再叠加风格层。",
      swatches: ["#17191d", "#4f5560", "#9ba3ae", "#eceef1"],
      filter: "contrast(1.18) saturate(1.12) brightness(1.0)",
      tint: "rgba(255, 255, 255, 0.0)",
      href: "#"
    },
    {
      id: "lut-04",
      code: "LUT-04",
      name: "航拍晴海",
      en: "Aerial Coast",
      cat: "技术还原",
      pipeline: "D-Log M → Rec.709",
      note: "针对高空通透度与绿植偏黄做收敛，适合校园航拍与海岸俯瞰。",
      swatches: ["#16272c", "#316e7e", "#79b9c4", "#e3f2f4"],
      filter: "contrast(1.16) saturate(1.2) brightness(1.02) hue-rotate(-3deg)",
      tint: "rgba(56, 178, 198, 0.09)",
      href: "#"
    },
    {
      id: "lut-05",
      code: "LUT-05",
      name: "阴天胶片 35",
      en: "Overcast 35",
      cat: "风格化",
      pipeline: "V-Log → Rec.709",
      note: "微抬黑电平、柔和对比，在阴天教室与走廊里保留耐看的颗粒感。",
      swatches: ["#232629", "#5c6466", "#a4aba6", "#dfdfd6"],
      filter: "contrast(0.98) saturate(0.88) sepia(0.08) brightness(1.03)",
      tint: "rgba(182, 188, 170, 0.09)",
      href: "#"
    },
    {
      id: "lut-06",
      code: "LUT-06",
      name: "良夜青冷",
      en: "Night Air",
      cat: "夜景",
      pipeline: "S-Log3 → Rec.709",
      note: "收敛路灯暖黄，暗部保持清透青灰，避免夜戏黑成一团。",
      swatches: ["#091018", "#1c364d", "#4c738f", "#c9dce8"],
      filter: "contrast(1.22) saturate(0.94) brightness(0.92) hue-rotate(-14deg)",
      tint: "rgba(32, 92, 152, 0.18)",
      href: "#"
    }
  ]
};
