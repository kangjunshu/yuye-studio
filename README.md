# YUYE · 器材展示页

独立页面（从主站 `kangjs.cc` 相机图标进入），1:1 复刻首页顶栏、`YUYE` 蓝点字标、`Tall`/`DM` 字体、两层渐进毛玻璃与全屏菜单/检索弹窗。

- 预览：https://kangjunshu.github.io/yuye-studio/
- 53 件透明底真实器材图位于 `assets/gear/`（已压缩至 1.58 MB，带 `?v=v10` 防缓存版本参数）
- 使用本地托管的官方 GSAP 3.13.0（`gsap`、`ScrollTrigger`、`Flip`、`Draggable`、`Observer`、`MorphSVGPlugin`、`DrawSVGPlugin`、`InertiaPlugin`）

## 核心动效

- **器材 3D 展台**：53 件透明底器材经视觉面积与重心居中归一化（含更新后的 `九号 Fz160`，`?v=v10`），大幅放大主设备本体并略收 `#aura` 三段呼吸光弧，与缩小的虚化邻项形成鲜明聚焦对比；旗舰与镜头优先排序（`Panasonic LUMIX S5M2` 首位），类别备注精简；保留 iPhone 相机式三格液态玻璃分类滚轮、镜面地板倒影、GSAP `Flip` 全景阵列切换、`macOS Dock` 放大缩略条、`⌘K` 检索定位
- **作品水平光圈快门序列**：严格水平的 16:9 光圈快门切片轮播（保留环境色彩弥散与无大字背景），强化中心主片与两侧切片的大小层级对比，支持 `Draggable` + `InertiaPlugin` 惯性拖拽、速度倾斜与片内视差
- **长虹玻璃光学棱镜调色台与纯色转场**：无图、无色块；有机流体光场叠加竖向长虹玻璃与 Vaso 液态玻璃指针透镜，配合 `DrawSVGPlugin` / `MorphSVGPlugin` 实时形变色调曲线；右侧为 2×3 纯单色液态玻璃圆角卡片，`.cube` 作为右上角小角标；页底独立居中浮动上箭头提示（`#home-cue`），移动端改用 `y proximity` 吸附并修复上滑回主页触发；`v16` 与主页 `coast35` 共享纯色块（`#0a0c10`）自下而上的 S 曲线扫掠（`0.62s` 覆盖 / `0.68s` 揭幕、`cubic-bezier(.76,0,.24,1)`），支持 `?from=home#works` 直达锚点后揭幕，系统减少动态效果时直接跳转

## 更新数据

编辑 `data.js` 即可替换设备、作品或填入正式 `.cube` 下载地址。
