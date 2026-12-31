# ASODock CLI for App Store and Google Play ranks

Use a public listing and one search phrase to add a dated evidence section to a release review. Keep the JSON for a second check. A teammate can read or compare the files without a connection, API key or developer account.

## Start from an app link in this checkout

Clone this repository or use the v1.3.0 tag. With Node.js 22.12 or later, authorize one public listing and the first search suggested by its text. The market comes from the URL or defaults to US. Add a country after the link to override it.

```sh
node cli.mjs start 'https://play.google.com/store/apps/details?id=org.isoron.uhabits' --allow-public > first.json
node cli.mjs resume first.json --allow-public > later.json
```

Inspect the checkpoint before resuming. Use a different output file so a failed attempt leaves the original intact. Resume checks the same phrase. If the store asks you to wait, the file keeps the earliest retry time. Add `--wait` to permit up to three calls in this invocation with a maximum wait of four minutes per interval. Exit 2 means the web observation is incomplete or the input failed. When there is no supported phrase, use `compare` with a phrase of your choice. Keep historical and iTunes Search evidence separate. These commands cannot save an account draft or enable tracking.

## Install or run once

Node.js 22.12+ and npm. The executable is `asodock`. This release has no runtime dependencies.

```sh
npx --yes github:ichbinhyeok/asodock-cli#v1.3.0 --help
npm install -g github:ichbinhyeok/asodock-cli#v1.3.0
```

## Warn when a Fastlane subtitle edit drops a ranked keyword

Run the offline review from a checkout. The two drafts are illustrative. The saved US App Store web observation is dated. The command reads local files and sends nothing.

```sh
node cli.mjs protect examples/before.json examples/after.json examples/scope.json --evidence examples/daily-planner.json
```

The sample changes “Daily Planner” to “Daily Organizer”. The word “planner” disappears from the title, subtitle and keyword field together. The saved evidence puts “daily planner” at #1 of 10. The expected exit code is 1. This flags a review, without predicting a future position. If a word moves to the keyword field it stays covered.

For real releases, use the [metadata diff tool](https://asodock.com/tools/app-store-metadata-diff) to download your scope. Obtain an approved comparison with `asodock compare APP_URL US "daily planner" --allow-public --json > saved.json`. Check its date before relying on it. Run this command inside the iOS repo with both commits available.

```sh
asodock protect "$BASE_SHA" "$HEAD_SHA" aso/rank-scope.json --evidence saved.json --fastlane
```

Use full commit hashes, a trusted base scope, a reviewed evidence file and an installed copy of the CLI. The default path is fastlane/metadata/en-US with per-field fallback to default. Set fastlane.locale and fastlane.metadataPath in the scope to override it. The scope can protect one to five exact phrases. Include one matching observation per affected phrase. Ambiguous observations, absent results, mismatched scopes and invalid inputs require review. This compares word coverage and uses no stemming or substring matches.

| Exit | Meaning |
| --- | --- |
| 0 | No previously covered phrase lost a word |
| 1 | Every lost phrase has a saved position to review |
| 2 | Invalid input or at least one lost phrase lacks valid evidence |

For a fresh lookup and a pull request comment, install the [Fastlane GitHub Action](https://github.com/ichbinhyeok/asodock-fastlane-rank-check). [See an actual PR comment](https://github.com/ichbinhyeok/asodock-fastlane-rank-check/pull/1#issuecomment-8172934889).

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
