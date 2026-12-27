# GifDrop · X GIF 下载器

GifDrop 让访客免登录预览 X 公开帖子中的动图，选择下载原始 MP4 或由 FFmpeg 转出的循环 GIF。支持手机与桌面、深浅色主题。首版只识别帖子自身标为 GIF 的附件，普通视频、静态图片、受保护的帖子和已删除的内容无法下载。

网页每次加载时读取浏览器语言 `navigator.language`，按语言代码匹配英语、简体中文、日语、韩语、法语、葡萄牙语或越南语。地区变体共用同一套译文，例如 `pt-BR` 和 `pt-PT` 都显示葡萄牙语。读取失败或语言不受支持时使用英语，预渲染页面也使用英语。手动切换仅对当前页面生效，刷新页面或更改浏览器语言后会重新匹配。

## 本地运行

准备 Node.js 22.13 或更新的 22.x 版本、npm、FFmpeg 和 ffprobe。确保后两者能从命令行调用。无需配置 X API 密钥。

在项目根目录安装依赖。

```sh
npm --prefix backend ci
npm --prefix frontend ci
```

在两个终端中分别启动后端和前端。

```sh
npm --prefix backend run dev
```

```sh
npm --prefix frontend run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

打开 [本地首页](http://127.0.0.1:5173/)，点击「试试示例」检查预览和下载。这个示例使用仓库内的原创像素猫短片，不会访问 X。粘贴一条有权使用的公开 GIF 帖子链接可验证真实解析。支持 `x.com` 和 `twitter.com` 的帖子地址，包括分享参数和 `/i/web/status/` 路径。

如果使用构建产物，先构建两个项目，再分别运行下面的两条启动命令。开发服务和预览服务不能同时占用相同端口。

```sh
npm --prefix backend run build
npm --prefix frontend run build
```

```sh
npm --prefix backend start
```

```sh
npm --prefix frontend run preview -- --host 127.0.0.1 --port 5173 --strictPort
```

## 目录与请求流程

- `frontend/` 使用 React、TypeScript 和 Vite。构建时渲染首页，生成带标题、简介、教程和常见问题的静态 HTML。前端请求同源的 `/api/`，开发和预览时由 Vite 转发。可用 `API_ORIGIN` 指定另一个后端地址。
- `backend/` 使用 Fastify 和 TypeScript。后端提取数字帖子编号，只把编号提交给 [FxEmbed v2](https://docs.fxembed.com/api/twitter/operations/2statusid/)。解析器位于 `src/provider.ts`，可以替换。并发查询相同帖子时共享一次请求。临时网络错误或超时仅重试一次，遇到限流不会立即重试。
- `nginx/` 的反向代理配置用于容器部署，统一提供静态资源和 API。前后端可独立构建和部署。
- `backend/assets/example.mp4` 是本地示例。需要重新生成时，在前端目录安装 Playwright Chromium 后运行 `node scripts/example.mjs`。
- 分享到 X 和支持 Open Graph 的平台时，抓取程序可直接从 `frontend/index.html` 读取英文标题、简介和[分享封面](https://gifdownloader.online/gifdrop-card.png)。1200 × 630 的 PNG 位于 `frontend/public/gifdrop-card.png`。修改 `frontend/scripts/share-card.html` 后，使用已安装的 Playwright Chromium 运行 `npm --prefix frontend run share-card` 重新生成，再构建前端。日常构建只复制 PNG。更换域名时同步更新 HTML 中的完整网址和分享卡片测试。

## API

| 方法及路径 | 用途 |
| --- | --- |
| `GET /api/health` | 检查后端是否运行。此检查不会请求 FxEmbed。 |
| `POST /api/resolve` | 提交 JSON 字段 `url`，获取 `postId` 与 `media` 数组。每项包含短期有效的 `id` 和可选的 `width`、`height`。 |
| `POST /api/example` | 提交空对象，获取相同结构的本地示例。 |
| `GET /api/media/{id}/preview` | 获取 MP4 预览，支持 HTTP 单字节范围请求。 |
| `GET /api/media/{id}/download?format=mp4` | 下载动图对应的源视频。 |
| `GET /api/media/{id}/download?format=gif` | 按需转换并下载循环动图。 |

本地接口示例可直接验证转码。

```sh
curl -fsS -X POST http://127.0.0.1:3000/api/example \
  -H 'Content-Type: application/json' -d '{}'
```

将响应中 `media[0].id` 的值填入下载路径中的 `{id}`。真实解析时改用 `/api/resolve` 并提交 `{"url":"https://x.com/用户名/status/帖子编号"}`，将占位内容换成真实链接。

常见错误使用 JSON 字段 `code`，例如 `INVALID_URL`（400）、`UNAVAILABLE`（404）、`EXPIRED`（410）、`TOO_LARGE`（413）、`NO_GIF`（422）、`RATE_LIMIT`（429）、`PROVIDER_BUSY`（503）和 `TIMEOUT`（504）。预览地址过期后需重新解析。

## 运行限制与配置

原生运行时读取 `backend/.env`，示例见 [后端配置](backend/.env.example)。Docker Compose 从根目录的 `.env` 读取配置，见 [容器配置](.env.example)。

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `HOST`、`PORT` | `127.0.0.1`、`3000` | 后端本地监听地址。容器内使用 `0.0.0.0:3000`，不直接映射到宿主机。 |
| `TRUST_PROXY` | `0` | 仅在直接上游为可信代理且会覆盖转发头时启用 `1`。Compose 已启用。 |
| `RESOLVE_PER_MINUTE` | 20 | 每个 IP 每分钟的解析请求上限。 |
| `DOWNLOADS_PER_MINUTE` | 10 | 每个 IP 每分钟的下载请求上限。 |
| `MAX_CONVERSIONS` | 2 | 同时生成 GIF 的任务数。 |
| `MAX_MEDIA_REQUESTS` | 8 | 同时处理的媒体请求数。应大于转码并发上限，给预览和 MP4 下载留出容量。 |
| `LINK_TTL_SECONDS` | 600 | 媒体标识有效期。重启后需重新解析。 |
| `WEB_BIND`、`WEB_PORT` | `127.0.0.1`、`8080` | Compose 对宿主机暴露的地址和端口。 |

- 后端只从允许的 X 媒体域名获取 MP4，不跟随重定向。源文件最多 16 MiB。缓存使用单进程内存，最多 2048 条媒体记录和 32 MiB 的源视频数据，不保存个人下载历史。
- GIF 转换使用 ffprobe 检查 H.264 视频，时长上限 30 秒。按比例缩放到 720 × 720 以内，以每秒 15 帧输出，文件上限 32 MiB，转码超时 45 秒。完成、出错或连接中断时清理临时文件。
- 真实帖子依赖服务器访问 `api.fxtwitter.com` 和 `video.twimg.com`。直接运行时后端支持 `HTTPS_PROXY`、`HTTP_PROXY`、`NO_PROXY`。若示例正常而真实链接失败，先检查帖子可见性、出口网络和[第三方调用限制](https://docs.fxembed.com/api/introduction/#rate-limiting)。

## 容器部署

在安装 Docker 和 Compose v2 的主机上，从项目根目录执行以下命令。

```sh
docker compose config --quiet
docker compose up -d --build
docker compose ps
curl -fsS http://127.0.0.1:8080/api/health
```

打开 [容器首页](http://127.0.0.1:8080/)。前端容器运行 Nginx，后端容器内置 FFmpeg 和 ffprobe。后端健康检查通过后前端才会启动。排查错误可使用 `docker compose logs --tail=80 backend frontend`，停止服务可使用 `docker compose down`。

默认只绑定本机。公开上线时，将已配置 HTTPS 的域名入口指向本机 8080 端口。剪贴板按钮需要浏览器允许读取，在非安全连接下可手动粘贴。如果另有 CDN 或网关，请只信任已知的代理地址并配置真实客户端 IP，避免所有用户共用一个限流额度。当前短期媒体标识只在单个后端进程中有效，扩容需要共享缓存或保持请求落在同一实例。

上线前请核实媒体权利、第三方接口使用条件和适用的 [X 内容再分发规定](https://docs.x.com/developer-terms/policy#content-redistribution)。本项目与 X 公司无关联。

## 测试

```sh
npm --prefix backend test
npm --prefix backend run build
npm --prefix frontend run build
(cd frontend && npx playwright install chromium)
npm --prefix frontend test
```

浏览器测试自动启动或复用 3000 和 5173 端口上的本项目服务。默认测试使用本地示例和模拟错误，覆盖桌面、手机视口、下载文件、表单、主题、语言与多种屏幕宽度。如需联网测试，提供你可使用的公开动图帖子地址。

```sh
LIVE_POST_URL='https://x.com/用户名/status/帖子编号' npm --prefix frontend test
```
