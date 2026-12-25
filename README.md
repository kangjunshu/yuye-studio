# YUYE · 器材展示页

独立页面（**未接入主站 `kangjs.cc` 与博客导航**），1:1 复刻首页顶栏、`YUYE` 蓝点字标、`Tall`/`DM` 字体、两层渐进毛玻璃与全屏菜单/检索弹窗。

- 预览：https://kangjunshu.github.io/yuye-studio/
- 53 件透明底真实器材图位于 `assets/gear/`（共 2.1 MB）
- 使用本地托管的官方 GSAP 3.13.0（`gsap`、`ScrollTrigger`、`Flip`、`Draggable`、`Observer`、`MorphSVGPlugin`、`DrawSVGPlugin`、`InertiaPlugin`）

## 核心动效

- **器材 3D 展台**：一屏一类吸附翻页（`scroll-snap-type: y mandatory`）、去除大字与多余外圈，保留柔和背景光效；3D 设备位于单一 Vaso 液态玻璃圆环内部（SVG `feDisplacementMap` 透视放大与边缘折射，保留旋转蓝色高光线），配 iPhone 相机式三格液态玻璃分类滚轮、镜面地板倒影、GSAP `Flip` 全景阵列切换、`macOS Dock` 放大缩略条、`⌘K` 检索定位
- **作品 WebGL2 凸镜放大轮播**：参照 `davidguba.com` `scroll_bulge.js` 与 `grain.js`，无缝循环横向胶片带在居中处呈光学凸镜隆起放大，伴随速度驱动 RGB 色散、指针镜面光感与电影杂色，保留环境色彩弥散背景
- **长虹玻璃光学棱镜调色台**：无图、无色块；有机流体光场叠加竖向长虹玻璃与 Vaso 液态玻璃指针透镜，配合 `DrawSVGPlugin` / `MorphSVGPlugin` 实时形变色调曲线；右侧为 2×3 纯单色液态玻璃圆角卡片，`.cube` 作为右上角小角标，页脚收束于末屏底部

## 更新数据

编辑 `data.js` 即可替换设备、作品或填入正式 `.cube` 下载地址。
