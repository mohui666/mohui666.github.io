# Blog（GitHub Pages）

列表：https://mohui666.github.io/blog/

## 加一篇

1. 新 HTML：`blog/posts/<id>.html`
2. 附件：`blog/attachments/<id>/`
3. 登记：`blog/posts.json` 的 `posts` 数组

详见 `how-to-add.html`。

## 主题和检索

列表按写作日期倒序，同一天按登记顺序显示。标签 `lom_modkit` 和 `math` 对应两个专题。加上 `changelog` 后，条目会出现在文末的开发日志列表，`label` 用作当天的小标题。普通文章可选用 `excerpt` 作为短摘要，`drawing` 对应 `drawings.svg` 中的插图 ID。

两份目录是文章发布时的静态存档。更新时在 `posts/lom-modkit-versions.html` 或 `posts/math-index.html` 的 `.directory` 内沿用现有条目格式，分别以版本号或 Lean 模块名作为唯一 ID，并同步调整日期、数量和摘要。首页首次搜索时会读取这两份目录，无需额外生成搜索数据。

博客只读取 `../profile/` 的主题脚本和湖景素材。预览时从仓库根目录启动静态服务器，打开 `/blog/`。
