# Rowglance

Compare two CSV or TSV exports by ID, spot added, removed and edited rows, and review each changed cell in a searchable offline HTML report.

[![Sponsor on GitHub](https://img.shields.io/badge/Sponsor-EA4AAA?style=for-the-badge&logo=githubsponsors&logoColor=white)](https://github.com/sponsors/vjymisal0)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy_Me_a_Coffee-FFDD00?style=for-the-badge&logo=buymeacoffee&logoColor=black)](https://buymeacoffee.com/vjymisal0)

**[Download the offline app](https://github.com/vjymisal0/rowglance/releases/latest/download/rowglance.html)** · [GitHub releases](https://github.com/vjymisal0/rowglance/releases) · [Report an issue](https://github.com/vjymisal0/rowglance/issues)

Rowglance matches records even when someone sorts the rows or moves the columns. Everything runs on your device.

For example, Monday's order **1042** listed 12 notebooks at a total of 72.00. Tuesday's export lists 15 at 90.00. Rowglance shows both edits together under **1042**.

![Rowglance sample report showing order 1042 with two edits, plus new and removed orders](https://raw.githubusercontent.com/vjymisal0/rowglance/main/docs/sample.png)

## Everyday uses

| Work | Match rows by | What you can spot |
| --- | --- | --- |
| E-commerce | SKU and warehouse | Stock changes, new products and missing items |
| Accounting | Transaction ID | Revised amounts and missing entries |
| Sales | Contact ID | New contacts and changes in deal status |
| Scheduling | Booking reference | Changed times and cancellations |
| Development | Record ID | Unexpected changes between two data exports |

## Try it in a browser

Open the downloaded `rowglance.html` and click **Try sample orders**. To use your own data, select the earlier and later files, choose the columns that uniquely identify each row, then click **Compare files**. You can search, filter and save the report as an HTML file.

The HTML file works offline with JavaScript enabled. You can give someone just that file. No server, account or Node.js installation is needed to open it.

## Use the CLI

With Node.js 20 or later, install the [v0.1.0 package](https://github.com/vjymisal0/rowglance/releases/download/v0.1.0/rowglance-0.1.0.tgz) from GitHub. Run a comparison or create a reusable browser app.

```sh
npm install https://github.com/vjymisal0/rowglance/releases/download/v0.1.0/rowglance-0.1.0.tgz
npx rowglance monday.csv tuesday.csv --key Order --html changes.html
npx rowglance --app compare.html
```

To run the bundled example from a source checkout, use the following commands.

```sh
npm ci
npm run build
node src/cli.js examples/monday.csv examples/tuesday.csv -k Order -o orders.html
```

The example produces **3 changed · 2 added · 1 removed · 4 unchanged**. Open `orders.html` to see each change.

| Option | Effect |
| --- | --- |
| `-k, --key NAME` | Match rows by a column name. Repeat for a combined key. |
| `-i, --ignore NAME` | Exclude a column, such as a daily export timestamp. Repeat as needed. |
| `-d, --delimiter NAME` | Force `comma`, `semicolon` or `tab` for both files. Otherwise each file is detected separately. |
| `-o, --html PATH` | Save a searchable report to a new HTML file. Existing files are never overwritten. |
| `--app PATH` | Create a standalone comparison tool with sample data. Use alone. |
| `--json` | Write comparison data to standard output. |
| `--check` | Exit with 1 for differences. A successful run otherwise exits with 0. Input and output errors exit with 2. |

For a product stocked in several warehouses, match on two columns and skip the export timestamp.

```sh
npx rowglance old.csv new.csv -k Warehouse -k SKU -i "Export time" --json
```

## Use inside JavaScript or TypeScript

After installing the package in your project, import the functions you need.

```js
import { compareCsv, csvHeaders } from 'rowglance';

const before = 'sku,stock\n007,12';
const after = 'sku,stock\n007,9';

console.log(csvHeaders(before)); // ['sku', 'stock']
const result = compareCsv(before, after, { key: 'sku' });
console.log(result.changed[0]);
// { key: { sku: '007' }, changes: [{ column: 'stock', before: '12', after: '9' }] }
```

Both functions accept CSV text. The ESM package includes TypeScript declarations. Pass a string or array of names for `key` and `ignore`. The optional API delimiter is the character itself, such as `';'` or `'\t'`.

- `counts` includes added, removed, changed and unchanged row counts.
- `added` and `removed` contain the corresponding rows. `changed` contains only keys and edited cells.
- `columns.added` and `columns.removed` describe schema changes. Matched rows are compared using shared columns only.
- `different` includes row and column changes. Ignored columns are excluded from row data and comparisons.

## How matching works

Use UTF-8 CSV or TSV with a header row. Export Excel workbooks as CSV first. Row and column order do not matter. Surrounding whitespace is trimmed from headers. Cell values are compared as exact strings, so `01` differs from `1`. Completely empty lines are skipped. Blank or duplicate keys stop the comparison. An edited key appears as a removal and an addition.

Rowglance keeps both files in memory. Use it for exports that fit comfortably in memory. If auto-detection is ambiguous, choose the separator with the CLI. Comparisons run locally. Saved reports include the input file names, key values, changed cells and added or removed rows, including results hidden by filters. Review them before sharing.

## Development

Run `npm test` to rebuild and run the API and CLI tests. For the optional browser checks, set `CHROMIUM_PATH` to a local Chromium executable and run `node web/check.js`. Run `npm pack` to produce the installable archive.

## Support Rowglance

If Rowglance saves you time going through daily exports, you can [sponsor development on GitHub](https://github.com/sponsors/vjymisal0) or [buy me a coffee](https://buymeacoffee.com/vjymisal0). Feedback and sample cases with fictional data are welcome in [Issues](https://github.com/vjymisal0/rowglance/issues).

MIT license. The HTML build bundles the CSV parser. See `THIRD-PARTY.txt` for its notice.
