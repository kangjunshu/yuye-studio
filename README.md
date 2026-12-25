# YUYE · 器材展示页

独立页面（**未接入主站 `kangjs.cc` 与博客导航**），1:1 复刻首页顶栏、`YUYE` 蓝点字标、`Tall`/`DM` 字体、两层渐进毛玻璃与全屏菜单/检索弹窗。

- 预览：https://kangjunshu.github.io/yuye-studio/
- 53 件透明底真实器材图位于 `assets/gear/`（共 2.1 MB）
- 使用本地托管的官方 GSAP 3.12.7（`gsap`、`ScrollTrigger`、`Flip`、`Draggable`、`Observer`）

## 核心动效

- **器材 3D 展台**：流光光环画布 `#aura`、镜面地板倒影、微 3D 悬停倾斜、GSAP `Flip` 全景阵列切换、`macOS Dock` 放大缩略条、`⌘K` 检索定位
- **作品抛物线 3D 扇面**：参考 `gsap.com/showcase`，随 `ScrollTrigger` 扇形展开，带环境色彩弥散交叉淡入、背景反向巨字视差与拖拽/横向滚轮速度倾斜
- **3D LUT 色彩空间晶格立方体**：无图、无色块，216 个 RGB 晶格顶点随预设参数实时物理形变与旋转，可自由拖拽把玩

## 更新数据

编辑 `data.js` 即可替换设备、作品或填入正式 `.cube` 下载地址。
