# YUYE · 器材展示页

独立页面（**未接入主站 `kangjs.cc` 与博客导航**），1:1 复刻首页顶栏、`YUYE` 蓝点字标、`Tall`/`DM` 字体、两层渐进毛玻璃与全屏菜单/检索弹窗。

- 预览：https://kangjunshu.github.io/yuye-studio/
- 53 件透明底真实器材图位于 `assets/gear/`（共 2.1 MB）
- 使用本地托管的官方 GSAP 3.13.0（`gsap`、`ScrollTrigger`、`Flip`、`Draggable`、`Observer`、`MorphSVGPlugin`、`DrawSVGPlugin`、`InertiaPlugin`）

## 核心动效

- **器材 3D 展台**：53 件透明底器材经视觉面积与重心居中归一化（含更新后的 `九号 Fz160`），旗舰与镜头优先排序（`Panasonic LUMIX S5M2` 首位），类别备注精简，非焦点设备柔和压暗虚化；保留三段呼吸光弧 `#aura`（精确居中、移动端放大）、iPhone 相机式三格液态玻璃分类滚轮、镜面地板倒影、GSAP `Flip` 全景阵列切换、`macOS Dock` 放大缩略条、`⌘K` 检索定位
- **作品水平光圈快门序列**：严格水平的 16:9 光圈快门切片轮播（保留环境色彩弥散与无大字背景），支持 `Draggable` + `InertiaPlugin` 惯性拖拽、速度倾斜与片内视差
- **长虹玻璃光学棱镜调色台**：无图、无色块；有机流体光场叠加竖向长虹玻璃与 Vaso 液态玻璃指针透镜，配合 `DrawSVGPlugin` / `MorphSVGPlugin` 实时形变色调曲线；右侧为 2×3 纯单色液态玻璃圆角卡片，`.cube` 作为右上角小角标；滑至页底继续上滑可经方向光幕返回 `kangjs.cc` 首页

## 更新数据

编辑 `data.js` 即可替换设备、作品或填入正式 `.cube` 下载地址。
