# 环岛车队 · 进阶十关

**[打开游戏](https://lolibasuo-dotcom.github.io/huandao-chedui/)**

点下方三条车道的队首发车，凑齐一列五辆同色车就能消除。从 25 辆到 130 辆，试试能否不用道具拿满 30 颗星。

![游戏首页](docs/cover.png)

## 怎么玩

- 小车优先停入同色列，满列会把尾车挤回环路。环路满时可以先等一等，留意连锁消除。
- 第 4 关开始有闸门。锁上显示的是还需要消除几组。第 5 关开始有红绿灯。红灯数字表示另外两条车道还要发几辆。
- 随时可以点暂停，切换关卡、调整音乐或开启车色文字标记。演示模式可以接管练习，练习不计星级。
- 电脑键盘用 1、2、3 发车，空格暂停。手机直接点车即可。进度保存在当前浏览器中，换设备不会同步。

游戏需要支持 WebGL 2 的新版浏览器，无需登录。如果在微信内打不开，请用手机系统浏览器打开链接。电脑也可下载 [单文件离线版](https://lolibasuo-dotcom.github.io/huandao-chedui/index.html) 到本地，用浏览器打开即可游玩。

## 开发

安装 Node.js 22 或更新版本后执行 `npm ci`。游戏入口是 `docs/index.html`，GitHub Pages 从 main 分支的 docs 目录发布。

| 命令 | 用途 |
| --- | --- |
| `npm run build` | 将源代码、样式和关卡打包为一个 HTML 文件 |
| `npm test` | 检查十关解法、车辆守恒、闸门、信号灯和不同发车节奏 |
| `npm run replays` | 在本机 Chrome 逐关验证演示通关 |
| `npm run difficulty` | 分别用随机发车和优先同色两种策略比较关卡难度 |

关卡数据在 `config/game.json`，演示路线在 `config/replay.json`。自定义车阵可以在游戏暂停菜单中导入。修改默认车阵后请重新验证演示路线。

项目使用 Three.js，详见 [第三方许可](assets/THREE-LICENSE.txt)。
