# Issue tracker: GitHub

Issues are tracked in GitHub Issues for this repo's remote, using the `gh` CLI.
Note: this folder is not a git repository yet. Run `git init` and `gh repo create` (or `git remote add origin <url>`) before using these commands.

## Commands

- Create: `gh issue create --title "<title>" --body "<body>" --label "<label>"`
- Read: `gh issue view <number> --comments`
- List: `gh issue list --label "<label>" --state open`
- Comment: `gh issue comment <number> --body "<text>"`
- Label: `gh issue edit <number> --add-label "<label>" --remove-label "<label>"`
- Close: `gh issue close <number> --comment "<reason>"`

## Scope

External pull requests are **not** a triage surface; `/triage` only handles issues.
