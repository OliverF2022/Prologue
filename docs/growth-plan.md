# 成长计划 / Growth plan

新版为交易（12 周搭建系统）、英语（8 周 A1 → A2 初步）双主线，搭配周六小说精读与平日闲散阅读。跟踪学习安排、实际时段、成果和验收，不执行交易，也不因计时达标自动判定学会。

## 每周安排

| 日期 | 晨间 / 核心块 | 其他安排 |
| --- | --- | --- |
| 周一、三、五 | 英语 2h：30m 高频词 + 60m 四步听读 + 10m 休息 + 20m 泛读 / 复听 | 晚间休息，不补作业 |
| 周二 | 交易 2h：教材概念翻译为条件与动作的规则草稿 | 英语保温 20m；21:30–22:30 闲散阅读可选 |
| 周四 | 交易 2h：合书识图、正反例截图与位置标注 | 英语保温 20m；21:30–22:30 闲散阅读可选 |
| 周六 | 小说精读 3h：90m 理论 + 15m 休息 + 75m 短篇拆解 | 另择 1h 做英语周复盘 / 泛听 |
| 周日 | 交易 4h：90m 成文 + 15m 休息 + 90m 边界反例 + 15m 休息 + 30m 旧规则核对 | 英语保温 20m |

正常节奏核心安排：英语 8h、交易 8h、精读 3h，共 19h。其中休息合计 75 分钟，净专注参考 17h45m。可选闲散阅读另计，不进入核心目标。实际用时包含所有关联记录，由计时器和手动时段计算，不预填模板时长；休息时应暂停计时。

## 执行与记录

- 查看周安排及执行步骤，只在当天显式加入事项；“加入今日核心安排”不创建闲散阅读。闲散阅读可以单独“自愿记录”。重复创建不会重复计时；未完成计划事项不顺延，普通事项仍然顺延。
- 新版英语主线进入今日与周期完成率；休闲事项与旧版英语兴趣记录不进入完成率，实际用时都保留。普通手建事项可选择成长方向，便携导入后也可在主程序关联。
- 页面分别展示英语四个双周阶段与交易六个双周阶段。点击阶段进入验收周，在周成果中手动确认阶段交付。累计识别词汇、本周净增、听力和阅读样题正确率可手填；不会根据数值自动勾选达标。
- 每周保存成果、睡眠、精力、笔记位置与节奏；周复盘及单个 / 批量 Markdown 导出自动带入这些记录。月 / 年复盘汇总各方向实际投入。
- 新版降级为“仅英语保温 20 分钟”或“休息，优先睡眠”。降级不删除已建事项；它们可在“已建事项（旧版或其他档位）”中打开。
- 第 8 周评估是手动决定。设置中选“第 9 周起轻松维持”后，第 9–12 周英语改为每天 20m，周一、三、五的两小时晨间转为交易回测 / 规则复盘；未选择则继续强化听读。变更不改写既有事项。

计划设置保留起始周、工作日 / 周末晨间开始时间，深度英语固定两小时。已有计划事项的当前十二周未结束时，不改起始周。正常节奏以外的时长以动态统计为准。周六英语一小时单独择时；其余建议时间不强制停止计时器。

## 数值与内容口径

英语每天 20–25 个新词、每周三个深度日，对应 60–75 词；文档另给的周净增 80–100 词作为独立目标展示，软件不自动添出训练量。阶段词汇参考按文档的 600–700、800–950、1,000–1,200、1,200–1,400 展示，不视为保证结果。

交易页保留周二草稿、周四视觉识图、周日成文验证和下周再执行的流程，以及文档中的 A 股适配笔记；这些是待验证的个人计划条款，不触发自动操作。

## 版本、数据与同步

新版设置、周记录与生成事项带 `planVersion:2`，手动关联新版方向带 `growthPlanVersion:2`。新版时段 ID 使用 `v2-` 前缀，与旧版已建事项互不覆盖。旧版设置仍可读取，页面采用新版模板；已有时段、计时器、进度、成果与起始日期不被改写。

旧版周记录的模式及成果不自动映射到新语义；保存新版周成果时，将原记录放在 `previousPlan` 中保留，并可展开查看 / 随复盘导出。不同周仍独立合并，同周冲突保留恢复备份。服务拒绝旧标签页将已升级的计划配置 / 周记录降回旧结构，避免丢失新增词汇与验收记录。加载新版服务需要重启进程；升级无需清空数据库。

## English

The updated Growth plan has two primary tracks: an eight-week English listening/reading programme and a twelve-week trading-study curriculum. Fiction study closes on Saturday; Tuesday/Thursday evening reading is optional leisure. The normal plan allocates 19 hours including 75 minutes of breaks, for 17h45m of focused reference time.

Add only today's core blocks explicitly. Optional leisure can be recorded separately. New English tasks count toward completion; historical English-interest tasks and optional leisure keep their original exclusion. Recorded time is preserved regardless of completion. Weekly outcomes include vocabulary counts, listening/reading scores and explicit phase acceptance. Reviews and Markdown exports include these data.

Reduced modes preserve daily twenty-minute English practice or allow rest. The week-eight assessment is explicit: choosing maintenance reallocates Monday/Wednesday/Friday mornings to trading from week nine, while English becomes twenty minutes daily. Existing records are not rewritten. Versioned task IDs prevent collisions, old weekly records remain recoverable, and the server rejects schema downgrades from stale tabs.
