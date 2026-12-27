---
name: phat-trien
description: Run the five-agent development loop (Business Analyst, Developer, QA, code reviewer, CI/CD) on the next backlog item, then wait for the owner's approval before merging. Use for "tiếp tục phát triển", "làm tiếp" or an approval of the last summary.
---

# Vòng phát triển 5 agent

The main session is the orchestrator: subagents cannot start each other, so it passes work between them. State lives in `.claude/workflow/backlog.md`, so any later session can continue. The five roles are in `.claude/agents/`. If a role is not available as an agent type, start a general-purpose agent and tell it to follow that role's file.

## Before starting

Fetch `main` and check the pull request of the last increment. Its state decides, not the backlog status, because a merge leaves `awaiting-approval` on `main`:

- Open: do not start another item. Act on the owner's answer to it, or resend its summary and stop.
- Merged, or none: go to step 1.

## One increment

1. **business-analyst** marks the last merged item `done`, moves its row and criteria to `.claude/workflow/done.md`, picks one item and writes its acceptance criteria. If it needs facts only the owner has, ask for them in one short list and take the next `ready` item meanwhile.
2. **developer** implements it on a working branch.
3. **qa** and **code-reviewer** check the same diff at the same time, without seeing each other's report.
4. Send every defect, `blocker` and `should-fix` to **developer**, then repeat step 3 for what changed. After three rounds without a pass, stop and tell the owner what is stuck.
5. **cicd** marks the item `awaiting-approval`, runs the gate, commits, pushes, waits for CI and writes the summary. Apart from that status line, any file changed after PASS and APPROVE, including a pipeline fix by cicd, goes back to step 3.
6. Send the summary to the owner and **stop**. Do not start the next item on the same branch: it would change what the owner is approving.
7. On approval, give **cicd** the owner's words and the commit from the summary. It merges that commit, or its update from `main` with an identical diff as defined in the role file. Then start again at step 1 from the new `main`, without waiting to be asked.

If the owner asks for changes, treat them as new acceptance criteria and return to step 2. Silence is not approval, and approval covers one summary only.

Give each agent the item id, the criteria, the base commit and the previous findings. Run one increment at a time.

## Summary for the owner

In Vietnamese and plain language. The owner does not review pull requests.

```md
**<Tên hạng mục>**: <kết quả trong một câu>

**Tính năng thay đổi:** trước đây thế nào, bây giờ thế nào
**File thay đổi:** từng file và vai trò, gồm file xóa hoặc đổi tên
**Kiểm tra:** PASS / FAIL / BLOCKED cho từng cổng
**Rủi ro và giới hạn:** điều chưa kiểm được, ảnh hưởng khi merge
**Tiếp theo:** hạng mục kế tiếp sau khi duyệt
**Bản chờ duyệt:** <SHA đầy đủ của commit>, dựa trên `main` <SHA>
```

## When the app is complete

Stop the loop when no item is `ready` or `in-progress`, business-analyst has rechecked the completion criteria in the backlog against the source, and QA has run the full customer and admin journeys. Report the remaining `needs-owner` items as the list of what the owner must supply before launch.
