# Security

Please report a vulnerability through "Report a vulnerability" on the Security tab of this repository, not in a public issue. Only the newest version gets fixes.

## What the kit assumes

- Tasks are your own code. The workflow runs them without a sandbox.
- `parsePage` uses the browser's inert parser. Its result is text. Insert it with `textContent`.
- The crawler never makes requests itself. If visitors can choose addresses, your `load` function must block private networks. See [polite crawling](docs/guides/polite-crawling.md).
- A plan can only call tools you registered. Tools must check their own arguments.
- The command line runs the file you give it.
- A tape is plain data. Do not record secrets into it.
