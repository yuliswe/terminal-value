# 终值 Terminal Value

一款在线桌游：2–4 人，每人经营一家投资公司，十年之后按 DCF 的顺序算分。规则围绕
《The Little Book of Valuation》里的概念设计，价格、现金流、终值都由牌面和查找表给出，
不需要心算。

An online board game about valuing companies. One player opens a room and
shares the link; the others join from their browsers. Computer players can
fill empty seats.

## 怎么玩

1. 一个人打开网站，输入名字，开一个房间。
2. 把房间链接发给其他人，他们打开链接、输入名字就能加入。
3. 人不够可以由房主加电脑玩家。满 2 人就能开始，最多 4 人。
4. 服务器执行全部规则：能做的行动、价格、年末十步结算、里程碑和终局计分。

完整的规则在 `docs/v3-rules.txt`（第三版）。其中第 9 节的多空标记和研究报告还没有做进来。

每个回合做完行动后要点「结束回合」并确认才轮到下一位。确认之前可以撤销重来；
但看到新牌、或者别的玩家回应之后，只能撤回到那一刻，不能撤回到更早。

第一版的存档不能继续：服务器读到旧对局时，把房间放回等人的状态。

刷新页面或断线重连后会回到原来的座位。服务器每一步都把房间写到磁盘，重启后所有对局
从停下的地方继续。

## 运行

第一次使用先按下面「Start development」配置环境，然后：

```
npm run build     # 打包网页
npm run serve     # 启动服务器，默认 http://localhost:3000
```

开发时用 `npm start`，改动 `src` 下的文件会自动重新打包并重启。

### 让别人连进来

- 同一个局域网：把 `localhost` 换成你电脑的局域网 IP，例如 `http://192.168.1.20:3000`。
- 不在同一个网络：把它部署到一台有公网地址的服务器上，或者用 Cloudflare Tunnel、
  ngrok 这类隧道工具把本机的 3000 端口暴露出去，再把得到的地址发给朋友。

### 用 Docker 部署

```
docker build -t terminal-value .
docker run -d -p 3000:3000 -v terminal-value-data:/data terminal-value
```

存档在容器的 `/data`，一定要挂一个卷，否则重新部署会丢掉进行中的对局。任何能跑容器、
能挂持久磁盘的平台都可以用这个镜像。

### 部署在 Railway

目前跑在 Railway 上：<https://game-production-0b6fce4d.up.railway.app>

- 一个服务，从 `web-game` 分支用仓库里的 `Dockerfile` 构建。
- 一个 500 MB 的卷挂在 `/data`，变量 `DATA_DIR=/data`、`PORT=3000`。
- `Dockerfile` 里不能写 `VOLUME`，Railway 会拒绝构建，卷在 Railway 里单独挂。

### 环境变量

| 变量              | 默认值    | 作用                               |
| ----------------- | --------- | ---------------------------------- |
| `PORT`            | `3000`    | 监听端口                           |
| `HOST`            | `0.0.0.0` | 监听地址                           |
| `BOT_DELAY_MS`    | `700`     | 电脑玩家每一步之前的停顿，单位毫秒 |
| `ROOM_IDLE_HOURS` | `720`     | 没有人连接的房间保留多久，单位小时 |
| `DATA_DIR`        | `data`    | 房间存档所在的目录                 |

每个房间存成 `DATA_DIR/rooms/<房间号>.json`，里面有座位凭证，文件权限是只有运行服务器的
用户可读。备份或迁移服务器时带上这个目录即可。

## 命令

| 命令                        | 作用                                          |
| --------------------------- | --------------------------------------------- |
| `npm start`                 | 开发模式：监听文件改动，重新打包并重启        |
| `npm run build`             | 把网页打包到 `dist/client`                    |
| `npm run serve`             | 启动服务器                                    |
| `npm test`                  | 运行测试                                      |
| `npm run typecheck`         | 类型检查                                      |
| `npm run lint`              | ESLint                                        |
| `npm run simulate -- 4 4`   | 让电脑玩家自己打 4 局四人对局，输出每局的分数 |

## 代码结构

```
src/v3          规则引擎，纯函数，服务器、网页和电脑玩家共用
  data          牌库数据（公司、驱动牌、宏观牌、里程碑、理念），由 scripts/v3/gen-data.mjs 生成
  game.ts       入口：执行一个动作、撤销、终局分数
  rules.ts      现金流、价格、终值等查询，网页显示的数字也来自这里
  settlement.ts 年末十步结算
  options.ts    现在能做的合法动作，网页只提供这些
  bot           电脑玩家
src/server      房间服务器：HTTP 接口加 server-sent events，没有额外依赖
src/client      React 网页
  v3            牌桌、卡牌、五个行动和各种选择的界面
  help          点开就能看的规则说明
src/shared      服务器和网页共用的类型
scripts         打包脚本和对局模拟
tests           规则引擎、房间服务器和规则说明的测试
```

引擎的入口是 `applyAction(state, playerIndex, action)`：它不修改传入的状态，返回新的状态；
不合规则的动作会抛出英文的错误，服务器在 `src/server/engineErrors.ts` 里换成中文再显示给玩家。每位玩家只收到 `toView`
裁剪过的状态，看不到别人的手牌和牌库顺序。

# Start development

## MacOS

If you are setting up the repo for the first time, following these steps:

1. Make sure your ~/.zshrc file has the following lines:

```
   # Source .zshrc from current directory if it exists
   [ "$PWD" != "$HOME" ] && [ -f "$PWD/.zshrc" ] && source "$PWD/.zshrc"
```

2. Run the following commands: (You only need to do this once.)

```
   ./initenv.bash
```

3. Start a new terminal session.

# Toolchain

The template provisions its own toolchain, so that nothing needs to be installed
globally except Python, Poetry, and Homebrew. The versions below are what the
template currently pins in `package.json` and `pyproject.toml`.

| Tool          | Version    | Role                                                       |
| ------------- | ---------- | ---------------------------------------------------------- |
| Node.js       | latest LTS | Runtime, provisioned into `.nodevenv` by nodeenv           |
| npm           | bundled    | Package manager that ships with the provisioned Node       |
| nodeenv       | ^1.10.0    | Creates the local Node environment, installed via Poetry   |
| Python        | >=3.10     | Required by Poetry to run nodeenv                          |
| TypeScript    | ^6.0.3     | Type checking (`tsc --noEmit`)                             |
| tsx           | ^4.23.1    | Runs TypeScript directly during development                |
| ESLint        | ^9.39.5    | Linting, configured through the flat `eslint.config.js`    |
| Jest          | ^30.4.2    | Test runner, transforming sources with `esbuild-jest`      |
| Prettier      | ^3.9.6     | Code formatting, checked by the pre-commit hook            |
| nodemon       | ^3.1.14    | Restarts the app on file changes (`npm start`)             |
| React         | ^19.2.0    | Browser client                                             |
| esbuild       | ^0.28.1    | Bundles the browser client (`npm run build`)               |
| dotenv-linter | latest     | Lints `.env` files, installed with Homebrew at postinstall |

ESLint stays on the 9.x line because eslint-plugin-import, eslint-plugin-react,
and eslint-plugin-react-native do not yet support ESLint 10. TypeScript stays on
the 6.0.x line because typescript-eslint does not yet support a newer compiler.
