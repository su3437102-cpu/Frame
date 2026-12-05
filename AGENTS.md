# FrameLab 开发与发布

## Frame 主站的界面设计与验收

每次修改主站前先读仓库根目录的 AGENTS.md 和 PROJECT_HANDOFF.md，检查适用的下级指引，再判断是界面、动效、后端还是文档改动。必须打开并遵守当前阶段所需 Skill 的实际 SKILL.md。仅列名字不算使用。必需 Skill 缺失或无法调用时先报告，不静默替换。

1. **设计基线。** 整体基调、设计系统、排版、色彩和组件规范以 `ui-ux-pro-max` 为主。`frontend-design`、`hallmark`、`frontend-agent-skills` 不作为重叠的默认流程。
2. **动效和微交互。** 按阶段调用 Emil Skills 中适用的 `animate`（实现）、`gestures`（手势）、`choreograph`（编排）、`animation-performance`（性能）或 `review-animations`（验收）。`motion-ref-skill` 和与当前改动无关的 Emil Skill（如 `write-swift`、`ask-sonner`、`remove-animations`）不进入默认流程。本规则不改变共享安装或全局设置。
3. **实现后检查。** 默认用 `impeccable` 检查拥挤、间距和视觉层次。以组件交互细节或布局跳动（CLS）为重点时，可以用 `finesse-ui` 的布局稳定性检查代替，包括 fix-layout-shift 或等效检查。常规视觉排错二选一。
4. **上线门槛。** 界面改动发布前，必须使用 taste-skill 在真实浏览器中验证桌面、平板、手机三档，保存实测截图和结果。本机已核对的安装名为 `design-taste-frontend`，其 SKILL.md 自称 **tasteskill v2**。必需 Skill 无法调用或三档验收缺失时如实记录阻塞，不得宣称通过或上线。纯后端或文档改动说明视觉验收不适用，执行相应回归。
5. **交付证据。** 记录实际使用的 Skill、对应检查结果与未验证项。视觉改动提供同场景的真实改前、改后截图。用户确认的设计优先，明确待验收、仅预览或已否决的方案不得推送至发布分支。重要阶段完成后更新根目录 PROJECT_HANDOFF.md。

## 开发与发布流程

1. 本地验证本轮变更。检查实际加载的资源和受影响的操作，可使用本机回环地址 `http://127.0.0.1:4311/`。
2. 验证通过后，将本轮改动提交并推送到 `su3437102-cpu/Frame` 的 `main`。Cloudflare Workers Builds 会自动发布到 `https://frame.su3437102.workers.dev/`。
3. 等待发布完成，在公网确认响应中的构建号与本轮构建一致，再报告上线结果。

- 本机常用入口固定为 http://127.0.0.1:4311/，后续提供本机验证地址时使用此入口。内部临时测试端口不作为用户常用入口；待验收变更若仍在隔离预览，须明确区分入口当前版本与验收版本。4311 同时服务局域网，按任务的发布范围决定是否同步正式运行副本。保持现有浏览器来源和画布数据，不跨端口自动迁移。
