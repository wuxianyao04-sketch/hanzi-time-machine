# 汉字时光机（Hanzi Time Machine）

一款面向创新创业大赛打造的新中式数字人文交互 Web 应用：输入任意汉字，即可通过**五体丝滑形变时间轴**（甲骨文 → 金文 → 小篆 → 隶书 → 楷书）、**标准笔顺动画与手写描红评测**、**普通话/慢速跟读**、**常见词语与历史成语**、**字源典故**及**文创藏书票 PNG 导出**，沉浸式探索三千年中华文字演变。

## 环境与依赖管理（全栈干净隔离）

本项目使用 **`mise`** 统一托管全部运行时与包管理器版本（配置见 `mise.toml`），零系统全局污染：

- **Node.js 22 + pnpm 10**：由 `mise` 托管，前端依赖严格锁定在 `pnpm-lock.yaml`。
- **Python 3.12 + uv**：由 `mise` 托管，字库校验与扩库脚本运行在项目独立虚拟环境 `tools/.venv` 中。

### 首次在新电脑启动

```bash
mise install
pnpm install
pnpm dev
```

打开终端显示的 `http://localhost:5173`（或同局域网 IP 地址供手机扫码体验）。

### 常用命令

```bash
pnpm dev            # 启动本地开发与热更新服务（支持局域网访问）
pnpm build          # TypeScript 类型检查 + 生产环境静态打包（产物在 dist/）
pnpm test           # 运行 Flubber 形变引擎与三层字库服务单元测试
pnpm validate:data  # 通过 uv 隔离环境校验字库 JSON 与 SVG 路径合法性
```

## 后期如何扩展文字库（四级扩展路径）

1. **可视化「字库工坊」（零代码即时扩展）**：点击页面右上角「字库工坊」，录入新字信息与五体 `200×200` SVG 路径，实时拖动预览形变动画，一键注入体验或导出标准 JSON。
2. **标准 JSON 字包解耦**：字库位于 `public/data/index.json` 与 `public/data/packs/*.json`，新增字包无需修改任何前端代码。
3. **Python 开源古文字字体批量提取（20 字 → 3,500+ 字）**：
   ```bash
   uv sync --project tools --extra font-extract
   uv run --project tools --extra font-extract tools/font_to_svg_template.py \
     --chars "春夏秋冬风云雷电" \
     --oracle fonts/oracle.ttf --bronze fonts/bronze.ttf \
     --seal fonts/seal.ttf --clerical fonts/clerical.ttf --regular fonts/regular.ttf \
     --out public/data/packs/season_pack.json
   ```
4. **L3 可选 AI 实时解析**：在页面右上角「AI 引擎」配置 DeepSeek / 通义千问 / OpenAI 兼容接口后，输入任意生僻字或姓氏均可实时生成字源典故并本地缓存。
