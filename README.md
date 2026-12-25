# YUYE · 器材展示页

独立页面（**未接入主站 `kangjs.cc` 与博客导航**），1:1 复刻首页顶栏、`YUYE` 蓝点字标、`Tall`/`DM` 字体、两层渐进毛玻璃与全屏菜单/检索弹窗。

- 预览：https://kangjunshu.github.io/yuye-studio/
- 53 件透明底真实器材图位于 `assets/gear/`（共 2.1 MB）
- 使用本地托管的官方 GSAP 3.13.0（`gsap`、`ScrollTrigger`、`Flip`、`Draggable`、`Observer`、`MorphSVGPlugin`、`DrawSVGPlugin`、`InertiaPlugin`）

## 核心动效

- **器材 3D 展台**：一屏一类吸附翻页（`scroll-snap-type: y mandatory`）、去除大字背景、Vaso 程序化液态玻璃圆环（SVG `feDisplacementMap`，保留旋转蓝色高光线）、互动光学放大镜、iPhone 相机式三格液态玻璃分类滚轮（支持点击/拖拽/横向滚轮切换全 6 类）、镜面地板倒影、GSAP `Flip` 全景阵列切换、`macOS Dock` 放大缩略条、`⌘K` 检索定位
- **作品水平光圈快门序列**：保留环境色彩弥散并移除大字背景；居中画幅完整展开 16:9，两侧水平收窄为光圈切片，支持 `Draggable` + `InertiaPlugin` 惯性拖拽、速度倾斜与片内视差
- **长虹玻璃光学棱镜调色台**：无图、无色块；有机流体光场叠加竖向长虹玻璃与 Vaso 液态玻璃指针透镜，配合 `DrawSVGPlugin` 入场描边与 `MorphSVGPlugin` 实时形变色调曲线；右侧预设列表纯单色极简排版，页脚收束于末屏底部

## 更新数据

编辑 `data.js` 即可替换设备、作品或填入正式 `.cube` 下载地址。
