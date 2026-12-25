# YUYE Studio · 器材、影像与色彩库

独立暗色实验站（**未接入主站 `kangjs.cc` 与博客导航**），使用本地托管的官方 **GSAP 3.12.7** 驱动交互。

- **在线预览**：https://kangjunshu.github.io/yuye-studio/
- **主站与博客**：`kangjunshu/kangjunshu.github.io`（完全独立，互不影响）

## 用到的 GSAP 插件（`vendor/gsap/`）

| 插件 | 用途 |
| --- | --- |
| `gsap` Core | 启动预加载时间线、Hero 蒙版标题入场、光斑 `quickTo`、速度倾斜 `quickSetter` |
| `ScrollTrigger` | 英雄区媒体墙视差滚动、分段入场动画、顶栏胶囊当前态 |
| `Flip` | 器材分类、作品索引、LUT 分类切换布局过渡 |
| `Draggable` | 作品胶片带拖拽、LUT 前后对比滑杆拖动 |
| `Observer` | 作品胶片带横向滚轮惯性切换 |

## 如何替换器材型号或上传正式 LUT

只需编辑根目录的 **`data.js`**：

1. **器材库 (`gear`)**：找到标有 `"示例槽位 · data.js 可改"` 的条目，替换为真实型号、规格说明与拍摄心得。
2. **LUT 调色库 (`luts`)**：将空占位链接 `href: "#"` 替换为 `.cube` 文件地址（如 `assets/luts/beihai-blue.cube`），点击即直接下载。
3. **作品 (`works`)**：已收录 6 部抖音短片与 3 篇摄影随笔，新增作品按同字段追加即可。

## 本地预览

```sh
python3 -m http.server 8098 --bind 127.0.0.1
```
