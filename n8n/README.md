# Track public keyword positions in n8n

## Scheduled App Store and Google Play checks

Import [rank-alerts.json](rank-alerts.json) into a new workflow and [ledger.csv](ledger.csv) into a new private Google Sheets tab named ASODock. Use the same document ID and credential in both Sheets nodes. Keep one workflow per ledger, serialize runs and use raw cell values. Select your own approved public listings, markets and keywords. Enable the inputs after review and run manually at or after the configured UTC hour. Leave Slack off for rehearsal.

The first fresh rank establishes a baseline. Two consecutive lower observations for the same listing, country, phrase, source, language and depth reserve one alert. A failed, mismatched or incomplete reading interrupts an unconfirmed decline. Repeated observations cannot establish movement. A recovery permits a later alert. Review retry rows and failed deliveries manually. Use a new ledger for a different scope. The workflow does not send private notes or Google credentials to ASODock. The n8n instance may retain execution data.

Only after verifying the intended Slack audience, choose the Slack credential, set the channel and enable postToSlack. Activate the schedule after a successful manual check. The workflow reserves a notification before delivery, so inspect the run to verify that it arrived. Run `node --test n8n/alerts.test.mjs` locally to simulate both stores without a network request.

## Compare existing ASO sheet rows in n8n

[Download asodock-sheet-review.json](https://github.com/ichbinhyeok/asodock-cli/releases/download/v1.1.0/asodock-sheet-review.json). Import it into a **new** workflow. It ships inactive, with built-in nodes only. A manual run compares eight synthetic rows locally. No store accounts, Google credentials, webhook, scheduled trigger, chat message or sheet write are included.

Open **Reviewed rows** for the full audit. The **Changes only** output should contain exactly one movement, from #17 to #23 in 50 results, down six positions. Another row has an identical reading and produces no second change. Missing from the first ten results cannot establish that an app previously at #17 lost rank.

## Supply your rows

1. In a private copy, replace **Offline sample rows** with a [Google Sheets Get Row(s) step](https://docs.n8n.io/integrations/builtin/app-nodes/n8n-nodes-base.googlesheets/sheet-operations/) or an existing CSV reader. Connect its output to **Plan public lookup**. Keep one item per row and map your column names. Keep group, date and notes if your project permits it.
2. To use an existing n8n parent, save the reviewed workflow in your own instance and publish it there only if required for sub-workflows. Use Execute Sub-workflow once for all items, with the **Rows from a parent workflow** trigger. Your parent receives the last output, **Changes only**. For the full audit, use **Reviewed rows** in the workflow itself. The bundled workflow never updates your original sheet.
3. For a saved comparison, supply `evidence` as a JSON object, such as a public REST response, MCP structuredContent or a single complete observation. Parse JSON cells before joining. When the evidence is already present the workflow uses it offline. Try [the eight input rows](../examples/sheet-rows.json) first.
4. For live use, inspect your inputs in a trusted step. Explicitly authorize each row permitted to send a public query. Never accept an approval flag from an untrusted spreadsheet. Then change the first setting in **Plan public lookup** from `const allowPublic = false;` to `true`. The other input fields are below. Disable this switch to return to offline operation.

| Column | Type and meaning |
| --- | --- |
| appUrl, country, keyword | Public App Store or Google Play listing, two-letter country and one trimmed phrase of up to 80 characters |
| rank, observedDepth | Positive integers for the earlier reading. Leave rank empty for an unconfirmed baseline. |
| source, checkedAt, language | Exact provider label, ISO UTC observation time ending in Z and the reported language when known. A mismatch blocks movement. |
| evidence | Optional saved result. For a single observation supply store, id, country, keyword, dataStatus, rank, source, checkedAt, observedDepth and language when known. |
| request | Use `missing` for a gap or `recheck` for a selected new observation. Leave blank to skip a live request. |
| allowPublic | Boolean true on each approved live row. Strings such as “true” are ignored. |
| includeLink | Optional boolean true to include a browser recheck link under asodock. Listing, country and phrase will appear in the URL and may appear in history and logs. |
| asodock | Reserved result object. Retain this separately in a review copy to carry state across runs. Rename an unrelated column of this name. |

**Request budget.** One run admits 1–5000 input rows. Only one canonical listing and country and up to five distinct phrases go to [the public endpoint](https://asodock.com/developers/aso-rank-check-api). Extra scopes are marked `separate-batch`. Use another run for them. A request does not contain group, original ranks, draft text, private notes or spreadsheet IDs. Only approve non-confidential search terms. The host processes original rows and may retain execution data, so follow your instance’s access and retention policy.

**Interpreting results.** Inspect `asodock.status` and `asodock.current`. Only a later positive position for the same listing, country, phrase, source, language and depth can trigger a numeric change. The first confirmed reading adds a baseline. A different source, shorter depth, outside-range result, stale timestamp or failed request leaves the earlier confirmed rank and `lastSuccessAt` intact. A 429 carries `retryAfterSeconds` when the response supplies it. No automatic retry. An empty change output can mean no verified movement, missing input or a failed lookup. Read the audit before declaring a successful check.

**Next run.** Preserve the complete `asodock` object with the same row in your private copy. Remove the old `evidence` before attaching a newer response or authorizing a fresh lookup. If you have only the original rows, the workflow cannot know that you already reviewed them. A sub-workflow parent receiving only changes needs its own deduplication or a separate audit export. No external notifications or automatic writes are configured. Treat all values as untrusted text when exporting to spreadsheets.

## Run the same comparison without n8n

Use a fresh directory and a shell with UTF-8 redirection. Download the example as `sheet-rows.json`. Review the original and the output separately.

```sh
npx --yes github:ichbinhyeok/asodock-cli#v1.6.0 sheet sheet-rows.json > reviewed.json
npx --yes github:ichbinhyeok/asodock-cli#v1.6.0 sheet sheet-rows.json --changes-only
npx --yes github:ichbinhyeok/asodock-cli#v1.6.0 sheet reviewed.json --changes-only
```

Expect one distinct change in the second command and an empty list on replay. To make a **single** approved live batch, use `asodock sheet approved.json --allow-public` with the per-row flags above. Save the full output and retain it. Do not send a second public request to filter results. Filter `asodock.status === "changed"` in your saved audit instead. The sheet command records provider errors per row. A valid run can finish successfully while a lookup is rate-limited.

## Reproduce and inspect

From the repository root, `node n8n/build.mjs` generates the import file from the shared comparison function and the example data. `node --test` runs offline checks. On n8n 2.8.4 in an isolated instance we tested the built-in sample and a parent reading two synthetic CSV baselines with a saved observation. Only the matching-source row reached the parent. A separate approved US App Store request returned a 120-second retry hint. We waited before a manual recheck. The [result](../examples/sheet-observation.json) records the accepted baseline. The live test did not access a customer spreadsheet or send an alert.
