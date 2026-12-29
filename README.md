# ASODock CLI for App Store and Google Play ranks

Use a public listing and one search phrase to add a dated evidence section to a release review. Keep the JSON for a second check. A teammate can read or compare the files without a connection, API key or developer account.

## Install or run once

Node.js 22+ and npm. The executable is `asodock`. This release has no runtime dependencies.

```sh
npx --yes github:ichbinhyeok/asodock-cli#v1.1.0 --help
npm install -g github:ichbinhyeok/asodock-cli#v1.1.0
```

## Add a check to an existing spreadsheet workflow

[Import the n8n workflow](https://github.com/ichbinhyeok/asodock-cli/releases/download/v1.1.0/asodock-sheet-review.json) or run `asodock sheet examples/sheet-rows.json --changes-only` from a clone. The eight synthetic rows yield one confirmed change. A #17 result absent from a later top ten stays unconfirmed. Keep the full review with its last successful reading by omitting `--changes-only`.

The sheet command runs offline unless both `--allow-public` and individual row approvals are present. One live batch sends at most five distinct phrases for one listing and country. The command returns original columns with review data attached. Inspect row statuses even when the process succeeds. [Read the field mapping, limits and replay instructions](n8n/README.md).

## Try an offline competitor report

From a clone, run `node cli.mjs format examples/private-calendar.json`. The [saved result](examples/private-calendar.json) comes from the [public evidence kit](https://asodock.com/developers/assets/asodock-rank-evidence.zip). At 17:09 UTC on December 28, 2026, Google Play web in the US placed Fossify Calendar #15 and Proton Calendar #1 for “private calendar” in 29 observed results. Both listing excerpts describe scheduling and reminders. Other observations may have different depths and positions.

## Bring one query into an existing review

Replace the sample URL, country and phrase. Only run a public command for searches approved for sharing with ASODock.

```sh
asodock compare 'https://apps.apple.com/us/app/id1499198946' US 'daily planner' --allow-public --json > before.json
asodock format before.json >> review.md
asodock search android US 'private calendar' --allow-public
```

The first command gets one app and requests a same-use comparison. The second appends a Markdown section locally. The third lists leading organic results for a phrase. Listing similarity needs separate evidence.

After the edit ships, run the first command again into `after.json`. Then run `asodock diff before.json after.json`. A repeated timestamp, changed source, language or different scope blocks a numeric change. An app outside the results stays outside, with no invented position. The difference alone cannot attribute a change to your edit.

## Privacy and errors

- `--allow-public` permits one POST to the [public API](https://asodock.com/developers/aso-rank-check-api). It sends only the canonical listing or store, market, phrase and comparison option. No credentials, listing draft, telemetry or tracking enrollment. Avoid private phrases in command history and shared reports.
- `asodock format before.json --link` adds an optional [browser recheck](https://asodock.com/tools/app-store-keyword-rank-checker) to your report. URLs expose the listing, market and phrase to readers, browser history and server logs. Leave it off for a private report.
- Use UTF-8 files. If your shell redirects text in another encoding, write UTF-8 explicitly. Check each exit code before appending any report. Code 2 means the command failed or the observation is incomplete. Honor retry hints. There are no automatic retries.
- Run `npm test` for offline checks. `npm uninstall -g asodock-cli` removes a global install.

[Metadata diff tool](https://asodock.com/tools/app-store-metadata-diff) · [Evidence templates and skills](https://github.com/ichbinhyeok/asodock-skills) · [MCP setup](https://github.com/ichbinhyeok/asodock-mcp)
