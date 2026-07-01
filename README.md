# 订阅到期提醒管理器 (Subscription Renewal Tracker)

微信小程序，帮用户记录各类订阅/会员服务，在到期前自动推送提醒，避免忘记续费或错过取消免费试用。

技术栈：微信小程序原生框架（WXML/WXSS/JS）+ 微信云开发（云函数 + 云数据库 + 定时触发器），无需自建服务器、无需域名备案。

## 目录结构

```
├── app.js / app.json / app.wxss     # 小程序入口配置
├── pages/
│   ├── index/                       # 订阅列表页（首页）
│   └── edit/                        # 添加/编辑订阅页
└── cloudfunctions/
    ├── addSubscription/             # 新增一条订阅
    ├── getSubscriptions/            # 获取当前用户的订阅列表
    ├── updateSubscription/          # 编辑一条订阅
    ├── deleteSubscription/          # 软删除一条订阅
    └── scanExpiring/                # 每日定时扫描，命中到期规则就推送提醒
```

## 首次运行前需要做的事（按顺序）

1. **用微信开发者工具打开本项目文件夹**：菜单选"导入项目"，目录选这个文件夹，AppID 填你在 mp.weixin.qq.com 后台"开发管理 -> 开发设置"里看到的那个。

2. **开通云开发环境**：工具栏点"云开发"，首次会引导你创建一个环境（有免费额度）。记下环境ID，填到 `app.js` 里 `wx.cloud.init` 的 `env` 字段。

3. **建数据库集合**：云开发控制台 -> 数据库 -> 新建集合，名字必须是 `subscriptions`（代码里写死了这个名字）。权限选"仅创建者可读写"（默认的"所有用户可读，仅创建者可写"也行，但更安全的做法是仅创建者读写）。

4. **上传并部署云函数**：在开发者工具左侧 `cloudfunctions` 目录下，右键每一个函数文件夹（addSubscription / getSubscriptions / updateSubscription / deleteSubscription / scanExpiring），选择"上传并部署：云端安装依赖"。五个都要传一遍。

5. **申请订阅消息模板**：mp.weixin.qq.com -> 基础功能 -> 订阅消息 -> 公共模板库，搜"到期提醒"或"续费提醒"相关的模板，选用后拿到模板ID，分别填到：
   - `pages/edit/edit.js` 里的 `TEMPLATE_ID`
   - `cloudfunctions/scanExpiring/index.js` 里的 `TEMPLATE_ID`
   （两处要填同一个ID）

6. **确认定时触发器生效**：`cloudfunctions/scanExpiring/config.json` 里配置了每天 9:00 自动跑一次（cron: `0 0 9 * * * *`）。部署完云函数后，去云开发控制台 -> 云函数 -> scanExpiring -> 触发管理，确认触发器已启用；开发调试阶段也可以在控制台手动点"测试"直接触发一次。

## 数据库字段说明（`subscriptions` 集合）

| 字段 | 类型 | 说明 |
|---|---|---|
| `_openid` | String | 云开发自动注入，天然按用户隔离数据 |
| `name` | String | 订阅名称 |
| `amount` | Number | 金额 |
| `currency` | String | 币种，默认 CNY |
| `cycleType` | String | `monthly` / `yearly` / `custom` |
| `cycleDays` | Number | 自定义周期天数 |
| `nextBillingDate` | String | 'YYYY-MM-DD' |
| `remindDaysBefore` | Number | 提前几天提醒，默认 3 |
| `isActive` | Boolean | 软删除标记 |
| `lastRemindedAt` | String | 最近一次提醒日期，防止同一天重复推送 |

## 已知简化点（后续可以继续做的方向）

- `pages/edit/edit.js` 的 `loadExisting` 目前是从上一页缓存的列表里找数据回显，正式做法应该是单独写一个 `getSubscriptionDetail` 云函数按 `_id` 查询。
- 订阅消息是"一次性"授权机制，`scanExpiring` 在用户没有最近重新授权的情况下会发送失败，这是微信平台限制导致的预期行为，不是 bug（详见项目开发计划书第 7 节）。
- 月度支出统计（`index.js` 里的 `monthlyTotal`）目前对 `custom` 周期类型做了简化处理，没有按 `cycleDays` 精确折算成月度等价支出。

## 相关文档

配套的完整开发计划书（需求范围、系统架构、8周开发排期、简历表述示例等）见：`订阅到期提醒管理器_开发计划书.md`
