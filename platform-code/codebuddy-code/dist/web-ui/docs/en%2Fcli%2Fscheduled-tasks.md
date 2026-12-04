# Scheduled Tasks

CodeBuddy Code supports creating and managing scheduled tasks within a session. You can set up tasks that execute instructions on a recurring schedule or trigger a one-time action at a specific future time. Common use cases include: periodically checking build status, polling for task completion, setting reminders at specific times, and more.

> **Note**: Scheduled tasks created through conversation are session-scoped by default and are automatically cleared when CodeBuddy Code exits. When creating or editing a task in the Web UI, you can enable persistence so the task remains active after a restart.


## Creating One-Time Reminders

If you only need a reminder at a specific future time, you can describe it in natural language:

```
Remind me at 4:30 PM to sync today's progress
```

```
Check the build task output in one hour
```

```
Generate a daily work report for yesterday at 9 AM tomorrow
```

These tasks trigger once at the specified time and are automatically deleted after execution.

---

## Managing Existing Tasks

### View All Current Tasks

```
What scheduled tasks do I have right now?
```

The list includes the task ID, execution frequency, task type (recurring / one-time), and the associated instruction.

On the task page of the Web UI, you can also edit task configuration directly, pause or resume tasks, and expand a task to view its recent execution status, start time, duration, failure reason, and the execution process, session, and run ID. When a scheduled task fires, a corresponding trigger record appears in the conversation timeline.

### Cancel a Task

```
Cancel the deployment check scheduled task
```

Or cancel by task ID:

```
Delete the scheduled task with ID xxx
```

Under the hood, these correspond to the `CronList` and `CronDelete` tools, which can be operated through conversation without needing to remember specific commands.

---

## Task Execution Mechanism

### Execution Timing

When a task is due, it enters a queue and starts executing once the session is idle. Each task keeps at most one queued or running instance at a time; if the next scheduled run arrives while the previous instance has not finished, that trigger is skipped rather than queued again. Durable tasks use cross-process atomic claims to isolate execution; once the daemon is ready, regular instances stop durable scheduling and release the leader lock so the daemon can take over, and executions that have already been claimed are not started again by the new owner.

### Which Session Runs the Task

- **Default, including durable tasks**: The job belongs to the session that created it and is injected back into that session, keeping its context. Persisting only writes the job to disk so it survives a restart; it does not move the job to another session. If the creating session is not open at fire time, the job stays in `.codebuddy/scheduled_tasks.json`. It is not deleted early and it does not automatically run in a new session. Resuming a paused job from a new session moves it to that session. `CronList` shows the next fire time, and `CronDelete` cancels it. Reschedule with `CronDelete`, then `CronCreate`.
- **Durable tasks with an explicit `agentId`**: These are the only jobs that run in a dedicated task session. The session ID is derived from the task ID and the agent ID. That session cannot see the creating conversation, so the prompt must already contain the scope, the prohibitions, and the evidence paths.
- **Current-session-only tasks** (`/loop`, or `CronCreate` without `durable`): Not written to disk. They disappear when the session exits. Firing still targets the session that created them.

### Time Jitter

The system adds a small random offset to task trigger times to prevent congestion from many tasks firing simultaneously:

- **Recurring tasks**: Delayed by up to 10% of the cycle duration (capped at 15 minutes)
- **One-time tasks**: For tasks set to the hour or half-hour, may trigger up to 90 seconds early

For example, a task set to run `every hour` may actually trigger randomly within 0–6 minutes after the hour.

### Auto-Expiration

**Recurring tasks automatically expire and are deleted after 3 days**, with one final trigger before expiration.
If you need tasks to persist longer, you can recreate them after expiration or use an external scheduling solution (such as GitHub Actions).

---

## Cron Expression Reference

For precise schedules like "every Monday at 10 AM" or "the 1st of every month," simply describe your requirement to the AI, and it will automatically convert it to a cron expression and create the task:

```
Generate a weekly work plan every Monday at 10 AM
```

```
On the 1st of every month, compile last month's code commit statistics grouped by contributor
```

```
Every Friday at 5:30 PM, remind me to sync progress and update task status
```

```
Every day at noon, check if there are any PRs awaiting my review
```

```
On weekdays at 9:15 AM, list yesterday's unmerged PRs
```

The AI response will include the actual cron expression and execution frequency used, so you can confirm whether it matches your expectations.

**Format:**
```
Minute  Hour  Day  Month  Weekday
```

**Common expressions:**

| Expression | Meaning |
|--------|------|
| `*/5 * * * *` | Every 5 minutes |
| `*/15 * * * *` | Every 15 minutes |
| `0 * * * *` | Every hour on the hour |
| `0 9 * * *` | Every day at 9 AM |
| `0 9 * * 1-5` | Weekdays at 9 AM |
| `0 0 1 * *` | Midnight on the 1st of every month |
| `30 18 * * 5` | Every Friday at 6:30 PM |

**Field descriptions:**

| Field | Range | Special Characters |
|------|---------|---------|
| Minute | 0–59 | `*` (any), `*/N` (every N minutes), `N,M` (list), `N-M` (range) |
| Hour | 0–23 | Same as above |
| Day | 1–31 | Same as above |
| Month | 1–12 | Same as above |
| Weekday | 0–6 | 0 or 7 = Sunday, 1 = Monday, and so on |

---

## Notes

| Item | Description |
|------|------|
| **Session-bound** | A job stays in the session that created it. Durability only writes it to disk. While that session exists, a daemon may schedule it, but does not retarget an unassigned job. After that session is gone the job stays queued. Resuming it from pause in a new session moves it there. Only an explicit `agentId` uses a dedicated task session |
| **Recurring task limit** | A maximum of 50 scheduled tasks can exist simultaneously per session |
| **Minimum interval** | 1 minute (sub-minute intervals are automatically rounded up) |
| **Task expiration** | Recurring tasks are automatically cleared after 3 days |
| **No backfill** | Missed tasks during session interruptions are not retroactively executed |

---

## Disabling Scheduled Tasks

To completely disable the scheduled tasks feature, set the following environment variable:

```bash
CODEBUDDY_DISABLE_CRON=1 codebuddy
```

Once enabled, the `/loop` skill is no longer available, and the `CronCreate`, `CronList`, and `CronDelete` tools are also disabled.

---

## Related Documentation

- [Skills System](./skills.md)
- [Slash Command Reference](./slash-commands.md)
- [Sessions and Context Management](./cli-reference.md)
- [Hooks Event System](./hooks.md)
