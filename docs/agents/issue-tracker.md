# Issue tracker: GitHub

Issues are tracked in GitHub Issues at `juliherms/delivery-app-frontend` (this repo's `origin`), using the `gh` CLI.

## Commands

- Create: `gh issue create --title "<title>" --body "<body>" --label "<label>"`
- Read: `gh issue view <number> --comments`
- List: `gh issue list --label "<label>" --state open`
- Comment: `gh issue comment <number> --body "<text>"`
- Label: `gh issue edit <number> --add-label "<label>" --remove-label "<label>"`
- Close: `gh issue close <number> --comment "<reason>"`

A label must exist in the repo before `gh` can apply it: `gh label create "<label>"`. See `triage-labels.md`.

## Scope

External pull requests are **not** a triage surface; `/triage` only handles issues.
