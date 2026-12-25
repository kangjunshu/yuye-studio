# YUYE · 器材展示页

独立页面（**未接入主站 `kangjs.cc` 与博客导航**），1:1 复刻首页顶栏、`YUYE` 蓝点字标、`Tall`/`DM` 字体、两层渐进毛玻璃与全屏菜单/检索弹窗。

- 预览：https://kangjunshu.github.io/yuye-studio/
- 53 件透明底真实器材图位于 `assets/gear/`（共 2.1 MB）
- 使用本地托管的官方 GSAP 3.13.0（`gsap`、`ScrollTrigger`、`Flip`、`Draggable`、`Observer`、`MorphSVGPlugin`、`DrawSVGPlugin`、`InertiaPlugin`）

## 核心动效

- **器材 3D 展台**：流光光环画布 `#aura`、镜面地板倒影、微 3D 悬停倾斜、GSAP `Flip` 全景阵列切换、`macOS Dock` 放大缩略条、`⌘K` 检索定位
- **作品水平光圈快门序列**：保留环境色彩弥散与反向巨字视差，取消弧形扇面；居中画幅完整展开 16:9，两侧水平收窄为光圈切片，支持 `Draggable` + `InertiaPlugin` 惯性拖拽、速度倾斜与片内视差
- **长虹玻璃光学棱镜调色台**：无图、无色块；有机流体光场叠加竖向长虹玻璃与指针光学透镜，配合 `DrawSVGPlugin` 入场描边与 `MorphSVGPlugin` 实时形变色调曲线；右侧预设列表纯单色极简排版

## 更新数据

编辑 `data.js` 即可替换设备、作品或填入正式 `.cube` 下载地址。
