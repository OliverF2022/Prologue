# 成长计划 / Growth plan

将一主（交易学习）、一副（小说阅读）、一兴趣（英语听读）的六周计划转为日常执行。此功能跟踪学习安排、产出和实际用时，不执行交易，也不会因计时达标自动判定规则验证通过。

## 使用

1. 打开“成长计划”，在“计划设置与时间口径”确认起始周。默认当前周一；可调整英语每次 60 / 75 / 90 分钟，以及工作日和周末晨间开始时间。工作日晚间阅读固定 21:30–22:30。
2. 查看七天安排及各块“执行步骤”。当天在“今日记录”点击“加入今日安排”，或在计划页逐项加入。浏览和切周不会创建任务，重复点击不会重复创建。
3. 计划事项复用普通事项的进度、计时、手动时段、中断和完成能力。每天独立，不自动顺延。历史未完成事项可回到对应计划周“查看事项”，仍可补记实际时段。普通手建事项仍然顺延。
4. 手动创建或编辑普通事项时，可指定成长方向。方向与原有主类型 / 子类型独立，归类后的实际时段进入成长统计。便携客户端记录导入后也可在主程序编辑关联方向。
5. 在本周成果中勾选“小成功”，记录笔记位置、睡眠、精力和调整，显式保存。周档位为正常、暂缓英语、只保主线；切换只减少模板安排，不删除既有事项或时间。英语不进入今日或周期完成率，用时与成果仍可查看。
6. 周复盘自动附带方向用时、安排参考、成果勾选和体感记录。月 / 年复盘汇总实际投入。单个和批量 Markdown 导出包含对应成长摘要。

## 时间口径

周六和周日的四小时窗口各含 30 分钟休息，净专注各 210 分钟。交易每周安排 10h，净专注参考 9.5h；阅读安排 6h，净专注参考 5.5h；英语每周 2.5–3.5h（两次 60–90 分钟与两次 15 分钟泛听）。总安排 18.5–19.5h，净专注参考 17.5–18.5h。默认英语每次 75 分钟，总安排 19h，净专注 18h。

参考时长不会作为已用时间写入记录，实际投入仅来自计时器和手动用时。一个周末块作为一条事项执行，休息时应暂停计时。工作日晨间为建议窗口；系统不强制停止计时。周一、三、五晚上只展示休息提示，不补建任务。

## 数据与同步

`growthSettings` 保存本轮起始周与模板参数，`growthWeeks` 按周一 ID 保存档位、成果、睡眠、精力和笔记。两者参与版本校验和按记录三方合并：不同周独立合并，同周冲突保留本地恢复备份。旧客户端提交缺少这些集合时，服务保留已存在的计划数据。

计划事项使用稳定的 `growth:日期:时段` ID，附带 `growthModule` 和 `growth` 来源元数据。实际用时仍使用原有 sessions / timeEntries，不另造一套时间账本。所有计划集合与事项一起原子保存、留存历史。新一轮只能在已有事项的六周阶段结束后调整起始周，历史事项不清除。

正式环境的重装清空通过服务脚本 `-Action Reinstall -ResetData` 执行：停服后备份，生成新的 generation、空事项与空复盘，再注册启动。原标签页的旧 generation 无法写回空库。演示库独立，仍用于演示。

## English

The Growth plan turns a six-week curriculum into a weekly schedule, explicit daily task creation, weekly outcomes and linked time reports. Trading study is the primary track, fiction reading the secondary track, and English an optional interest. English time remains visible but is excluded from completion rates.

Choose the starting week and morning times in Plan settings. Add today's scheduled blocks explicitly; duplicate clicks are safe. Plan tasks do not roll over, while ordinary tasks retain normal rollover. Revisit earlier weeks to open unfinished historical tasks. Timers, manual intervals, progress and interruptions use the existing task system. Associate manually created/imported tasks with a growth track to include their time.

Save weekly outcomes, sleep/energy notes and a reduced workload mode. Changing modes retains recorded tasks and effort. Weekly reviews and Markdown exports include outcomes and time summaries; monthly/yearly reports show actual time by track. Weekend windows include breaks: the default 19-hour allocation represents 18 hours of focused reference time, never pre-filled actual effort. The schedule is guidance and does not forcibly stop timers.
