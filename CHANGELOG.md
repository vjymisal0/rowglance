# Changelog

## 0.1.2

- Fix files that mix line endings. When some rows ended in LF and others in CRLF, the last cell of a row could keep a hidden carriage return and show as changed, or the file could be refused as invalid CSV. Rows ending in CRLF or LF are now read the same way within one file, and CR alone also works in files whose first row ends with it. Line breaks inside quoted cells are kept as they are.
- Set `homepage` to https://rowglance.vijaymisal.tech.

## 0.1.1

- Set the npm `author` field to Vijay Misal (https://github.com/vjymisal0) and list `funding` URLs in the same form as the other packages.
- Ship CHANGELOG.md in the package.
- Add CI and a tag-triggered release workflow that publishes to npm with provenance, creates the GitHub release with the offline app attached, and mirrors to GitHub Packages.

## 0.1.0

- Initial release: compare two CSV or TSV exports by ID, with a CLI, a JavaScript API and a searchable offline HTML report.
