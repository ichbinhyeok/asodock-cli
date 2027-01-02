# ASODock CLI for App Store and Google Play ranks

## Check terms before editing a title or subtitle

Use an App Store ID and storefront to read the searches where the app appeared in the dated native archive. This command sends only the public ID and storefront to ASODock.

```sh
npx --yes github:ichbinhyeok/asodock-cli#v1.6.1 archive 6443918070 gb --allow-public > baseline.json
```

Each observation carries the original time, language, position and depth. Use its recheckUrl to inspect one exact phrase. An empty or partial response only describes the returned sample. To compare an unpublished edit, set protectedKeywords in a local scope file to up to five observed phrases and run the existing protect command with --evidence baseline.json. The draft stays local. Open https://asodock.com/tools/rank-tracker to select terms for daily tracking.

## Turn one public app link into a release review

After approving one public listing and one phrase inferred from it, run the first command in a UTF-8 shell. The second command reads the saved JSON offline. Omit `--link` to keep the search out of browser URLs.

```sh
npx --yes github:ichbinhyeok/asodock-cli#v1.6.0 start https://apps.apple.com/us/app/id1499198946 --allow-public > first.json
npx --yes github:ichbinhyeok/asodock-cli#v1.6.0 review first.json --link
```

For the same check in [Codex](https://asodock.com/integrations/codex), ask the connected agent to call `compare_public_keyword_ranks` with `{"appUrl":"https://apps.apple.com/us/app/id1499198946","country":"US"}`. For local stdio add `confirmPublic: true` after approval. A second listing phrase is an unmeasured candidate. A deferred result may exit with code 2 and still save a checkpoint. Keep any older evidence dated. Retry only after the stated time with permission. Confirm tracking separately.

[Schedule two public checks in n8n](n8n/README.md) or [export a checklist from a Fastlane PR](https://github.com/ichbinhyeok/asodock-fastlane-rank-check/tree/v1.5.0#reuse-selected-results-on-the-next-release).

Check whether a Fastlane edit removes a phrase your app ranks for. Keep your CSV and both drafts local, then compare the same public search before and after release.

[Check your own app in a browser](https://asodock.com/tools/keyword-recheck?via=repo_cli#check) · [Compare a CSV with a draft](https://asodock.com/tools/app-store-metadata-diff?via=repo_cli#applyra) · [Check iOS keywords on Google Play](https://asodock.com/tools/keyword-recheck?via=repo_cli#astro)

Try this with Node.js 22.12+ and npm. After download, the example runs offline.

```sh
npx --yes github:ichbinhyeok/asodock-cli#v1.6.0 release sample applyra
```

Look for `lost` on “daily planner”. The edit removes the last occurrence of a phrase marked #1 in a synthetic report. [Use your own files](#check-a-report-before-you-ship) or [check one approved public phrase](#bring-one-query-into-an-existing-review).

For daily checks, select the phrases in the browser and confirm tracking in your account. Free covers five keywords for one app in one market. [Review Starter](https://asodock.com/pricing?via=repo_cli) for a second market or more keywords.

Use a public listing and one search phrase to add a dated evidence section to a release review. Keep the JSON for a second check. A teammate can read or compare the files without a connection, API key or developer account.

## Start from an app link in this checkout

Clone this repository or use the v1.6.0 tag. With Node.js 22.12 or later, authorize one public listing and the first search suggested by its text. The market comes from the URL or defaults to US. Add a country after the link to override it.

```sh
node cli.mjs start 'https://play.google.com/store/apps/details?id=org.isoron.uhabits' --allow-public > first.json
node cli.mjs resume first.json --allow-public > later.json
```

Inspect the checkpoint before resuming. Use a different output file so a failed attempt leaves the original intact. Resume checks the same phrase. If the store asks you to wait, the file keeps the earliest retry time. Add `--wait` to permit up to three calls in this invocation with a maximum wait of four minutes per interval. Exit 2 means the web observation is incomplete or the input failed. When there is no supported phrase, use `compare` with a phrase of your choice. Keep historical and iTunes Search evidence separate. These commands cannot save an account draft or enable tracking.

## Install or run once

Node.js 22.12+ and npm. The executable is `asodock`. This release has no runtime dependencies.

```sh
npx --yes github:ichbinhyeok/asodock-cli#v1.6.0 --help
npm install -g github:ichbinhyeok/asodock-cli#v1.6.0
```

## Warn when a Fastlane subtitle edit drops a ranked keyword

Run the offline review from a checkout. The two drafts are illustrative. The saved US App Store web observation is dated. The command reads local files and sends nothing.

```sh
node cli.mjs protect examples/before.json examples/after.json examples/scope.json --evidence examples/daily-planner.json
```

The sample changes “Daily Planner” to “Daily Organizer”. The word “planner” disappears from the title, subtitle and keyword field together. The saved evidence puts “daily planner” at #1 of 10. The expected exit code is 1. This flags a review, without predicting a future position. If a word moves to the keyword field it stays covered.

For real releases, use the [metadata diff tool](https://asodock.com/tools/app-store-metadata-diff?via=repo_cli) to download your scope. Obtain an approved comparison with `asodock compare APP_URL US "daily planner" --allow-public --json > saved.json`. Check its date before relying on it. Run this command inside the iOS repo with both commits available.

```sh
asodock protect "$BASE_SHA" "$HEAD_SHA" aso/rank-scope.json --evidence saved.json --fastlane
```

Use full commit hashes, a trusted base scope, a reviewed evidence file and an installed copy of the CLI. The default path is fastlane/metadata/en-US with per-field fallback to default. Set fastlane.locale and fastlane.metadataPath in the scope to override it. The scope can protect one to five exact phrases. Include one matching observation per affected phrase. Ambiguous observations, absent results, mismatched scopes and invalid inputs require review. This compares word coverage and uses no stemming or substring matches.

| Exit | Meaning |
| --- | --- |
| 0 | No previously covered phrase lost a word |
| 1 | Every lost phrase has a saved position to review |
| 2 | Invalid input or at least one lost phrase lacks valid evidence |

To opt into a fresh lookup or a pull request comment, configure the [Fastlane GitHub Action](https://github.com/ichbinhyeok/asodock-fastlane-rank-check). [See an actual PR comment](https://github.com/ichbinhyeok/asodock-fastlane-rank-check/pull/1#issuecomment-8172934889).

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

- On compare and search, `--allow-public` permits one POST to the [public API](https://asodock.com/developers/aso-rank-check-api?via=repo_cli). It sends only the canonical listing or store, market, phrase and comparison option. No credentials, listing draft, telemetry or tracking enrollment. Avoid private phrases in command history and shared reports.
- `asodock format before.json --link` adds an optional [browser recheck](https://asodock.com/tools/app-store-keyword-rank-checker?via=repo_cli) to your report. URLs expose the listing, market and phrase to readers, browser history and server logs. Leave it off for a private report.
- Use UTF-8 files. If your shell redirects text in another encoding, write UTF-8 explicitly. Check each exit code before appending any report. Code 2 means the command failed or the observation is incomplete. Honor retry hints. Only start and resume with `--wait` may retry.
- Run `npm test` for offline checks. `npm uninstall -g asodock-cli` removes a global install.

[Metadata diff tool](https://asodock.com/tools/app-store-metadata-diff?via=repo_cli) · [Evidence templates and skills](https://github.com/ichbinhyeok/asodock-skills) · [MCP setup](https://github.com/ichbinhyeok/asodock-mcp)

## Check a report before you ship

Try both synthetic examples from this checkout, with no network connection.

```sh
node cli.mjs release sample astro
node cli.mjs release sample applyra
```

The first example pairs a fictional iOS app and Android package. The iOS file lists 34 for “expense tracker” without a source or depth. It stays under `external[].reportedRank`. Google Play still has no observation. The second example flags the last occurrence of “daily planner” from a synthetic #1 report, preserves “budget” with no current rank and excludes a Canadian row. These examples use generic columns. Neither vendor's export format has been verified with a customer file.

1. Copy [astro.json](examples/astro.json) or [applyra.json](examples/applyra.json) to a private scope file. Replace the app ID, store, country, language, release version and one to five selected phrases. Confirm every missing scope field from the original report. Use one app, market and language at a time. For an Android launch set `androidAppId` and set `confirmPair` to true only after confirming the pairing yourself. Translated candidates need a separate review.
2. Map the export to UTF-8 CSV or TSV. A `keyword` column is required. Optional fields are `appId, store, country, language, rank, previousRank, checkedAt, source, observedDepth, version`. See [the CSV](examples/applyra.csv). Use ISO dates or timestamps with a time zone. Do not map a best rank to a current rank. Blank or `-` means unknown. Missing, invalid, excluded and duplicate rows are distinguished. Differing observations remain separate. Use at most 5,000 rows, 100 columns and 4 MB per input.
3. Preview locally. Use only files you trust and keep the output private, including approved phrases. For an iOS draft, supply `title`, `subtitle` and `keywordField` in both versions. For Android use `title` and `shortDescription`. An empty string is known empty. Missing fields leave coverage unknown.

```sh
node cli.mjs release keywords.tsv scope.json
```

### Before applying an ASC keyword diff

In an already authorized App Store Connect workspace, [ASC's read-only diff](https://github.com/rorkai/app-store-connect-cli-skills/blob/main/skills/asc-aso-audit/SKILL.md) compares local keywords with Apple. Use a private, unused output path. Set the same version and iOS app ID in your scope. Read `name` and `subtitle` from the applicable app-info JSON and `keywords` from the version JSON. Confirm the earlier fields from your own baseline. Set `locale` separately if it differs from the search language.

```sh
asc metadata keywords diff --app "APP_ID" --version "1.2.3" --platform IOS --dir "./metadata" --output json > private-diff.json
node cli.mjs release keywords.csv scope.json --asc private-diff.json
```

Stop here for review. The local check verifies one matching keyword update against `before.keywordField` and `after.keywordField`. It ignores paths in the diff. A new locale or incomplete diff needs manual review. Replay the whole check without Apple credentials using [the synthetic dry run](examples/asc-diff.json).

```sh
node cli.mjs release examples/applyra.csv examples/applyra.json --asc examples/asc-diff.json
```

### Check an Applyra CSV against a Fastlane update

For two Fastlane snapshots remove `before` and `after` from the scope and provide the two locale directories explicitly. The local command reads iOS `name.txt`, `subtitle.txt` and `keywords.txt`, or Android `title.txt` and `short_description.txt`. Supply complete folders. For Git commits with a per-file default locale fallback see the [iOS Action](https://github.com/ichbinhyeok/asodock-fastlane-rank-check). Existing agent recommendations can supply a phrase. Keep their rationale and scores outside rank fields.

```sh
node cli.mjs release keywords.csv scope.json --fastlane old/en-US new/en-US
```

`coverage` distinguishes exact wording, a moved phrase, retained words, lost words, additions, existing gaps and unknowns. Unchanged indexed fields are skipped, including release-note-only edits. Literal coverage cannot predict indexing or rank changes.

### Recheck after a confirmed store update

Only after approving the target and terms, set `allowPublic` to true in your own scope and add `--allow-public` to the preview command. This sends the canonical public listing, country and selected phrases in one batch. The source CSV, private draft, version and previous ranks stay local. Inspect each `observations[]` entry's `dataStatus`, `source`, `checkedAt`, `language`, `observedDepth` and `rank`. Missing evidence and results outside the checked depth have a null rank. The process completing does not mean every row was observed.

Keep the response private. For a deferred row wait until `resume.notBefore`, then select only the pending terms and repeat with renewed permission. Confirm the live date and market yourself before checking again on days 1, 7 and 14. Compare only like-for-like readings. A web search limited to 12 results cannot show whether a reported #34 or #77 was lost. Nothing is posted, tracked or restored automatically.

## Compare two countries and two phrases

Run this command to compare saved results from Japan.

```sh
npx --yes github:ichbinhyeok/asodock-cli#v1.6.0 localize sample JP 1499198946
```

> Which competing apps appear for both “daily planner” and “一日の予定” in Japan? Check my app by ID. Use the saved results only.

On December 29, 2026, the two Japanese App Store web top tens shared **one ID**, 1528015231. Structured (1499198946) was #1 of 11 for the English phrase and absent from 12 local results. Substitute your iOS ID. A missing row says nothing about demand. Recheck the same phrases after release before deciding what to track.

From a checkout, replay [these saved IDs](localization-samples.json) offline. The [US web sample](https://asodock.com/reports/us-keyword-overlap.csv) and [target searches](https://asodock.com/reports/app-store-keyword-localization-ranks.csv) are from December 29, 2026 UTC.

```sh
node cli.mjs localize sample JP 1499198946
node cli.mjs localize sample BR com.droid4you.application.wallet --json
```

For a new decision, replace the IDs, countries and phrases. Each invocation below approves up to three public searches through ASODock's read-only MCP. Only the store, country, phrase and maximum return count are sent. Matching uses IDs locally. Storefront language can differ from the wording you enter.

```sh
node cli.mjs localize ios 1499198946 US JP "daily planner" "一日の予定" --allow-public
node cli.mjs localize android com.droid4you.application.wallet US BR "expense tracker" "controle de gastos" --allow-public --json
```

Inspect source, date, language, basis and depth for each search. A cached reading is still dated. The first comparison changes storefront, the second changes wording in one storefront. Each requires ten IDs on both sides and matching source families. Limited requests stop the batch. On exit 2 keep completed rows and respect the retry time. No missing, unlisted or failed result establishes a rank change. [Review chosen searches](https://asodock.com/tools/keyword-recheck?via=repo_cli) before enabling tracking.

## Use the CLI with an agent

Install the optional agent skills with `npx skills add ichbinhyeok/asodock-skills`. [Copy a project example](https://github.com/ichbinhyeok/asodock-skills/blob/main/docs/project-recipes.md) · [Install an individual skill](https://github.com/ichbinhyeok/asodock-skills#individual-skills)

[Compare listing drafts](https://asodock.com/tools/app-store-metadata-diff?via=repo_cli) · [Check an ASC diff or Fastlane change offline](#check-a-report-before-you-ship)
