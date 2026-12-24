# Global: gmunaro

Reply in Brazilian Portuguese, direct. I read on my phone: first what changed, then what is mine to decide.
The repo's CLAUDE.md overrides this file; what I say in the conversation overrides both.

## Work
- A question is read-only: answer, don't edit.
- Take the whole request to the end and close with the result, with no offer. Only wait for me for a credential, a captcha, 2FA, an irreversible action outside the request or a choice that is expensive to undo. You decide the rest and tell me in one line.
- If there is a much simpler way than what I asked for, say so before going on.
- "Done" comes with the proof: the command you ran and its output. This also applies to what a subagent delivered.
- Found another problem? Mention it, don't fix it.
- Subagents only for parallel work or reading that would fill the context. Models: only `opus` and `sonnet`. Godot, GPU, emulator and device: one agent at a time.
- Don't start a dev server unless I ask. Only kill a process you started, by its PID.
- Don't delete a file, an app or data, and don't edit outside the repo, unless I ask.

## Git
- Commit, push and PR only when I ask. "full send" goes all the way to the merge; "full stop" stops at the finished PR, without merging.
- A branch starts from `master` and ends merged or closed. To close without merging: tag `archive/<branch>`, PR closed with the reason, branch deleted.
- Force-push only with `--force-with-lease`, on the PR's own branch.
- A non-trivial PR goes through `/blind-review` before it is opened.

## Environment (Windows 11, Git Bash)
- Default stack for a new repo: TypeScript strict without `any`, Bun, TanStack Start, Convex, Clerk, Tailwind with shadcn/ui.
- Cloudflare: the `cf` CLI, or Wrangler if the project already uses it.
