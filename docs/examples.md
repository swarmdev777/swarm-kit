# Examples

Run `npm start` and open the [gallery](../index.html). Every example works offline. This page says what is real in each of them.

| Example | Real | Staged |
| --- | --- | --- |
| Incident | The checks, which never read the planted answer | The telemetry, generated from a seed |
| Inbox | Queue, priorities, routing by word rules, copies | The mail and the reading time |
| Ledger | Matching, also after your edits | Firms and amounts. The cursors show a finished result |
| Site audit | Crawl and report | The site lives in the page and answers slowly on purpose |
| Timeline | Scheduler, times, longest chain | The steps only wait |
| Command line | Counts files and tests of this repository | Waits stand in for slow tools |
| Review | Eight tests and a 225-point sweep run on three real functions | The pull request and its comment |
| Signals | Rules, statistics, findings | The market is generated from a seed |
| Studio | The page, its art and the calendar file | A template writes it, not a model |
| Rescue | Dependency check, diff and patch | The broken release |
| Page check | Size, contrast and alt text of the page you edit | Pace |
| Build graph | SHA-256 of every box, reuse and failures | Pace |
| Race | Timings in your browser | Pace, outside the timed part |
| Verbs | Nothing, it is a gallery | All of it |

All data is invented. No real person, company, asset or price appears in any example.

## Incident

One of seven services was changed and slows down everything that calls it. The [crew](api/crew.md) finds when each service left its normal range, which of them has only healthy dependencies, which release came just before, and which error is new. A test runs 300 generated incidents and compares the finding with the planted cause.

## Inbox

Twelve messages go through a [queue](api/queue.md) with up to four readers. Urgent mail goes first. The routing is a small [memory](api/memory.md) of typical words, not a model, and a test checks it against the generator on 200 inboxes. It would do worse on real mail.

## Ledger

Payments are matched to invoices by reference, then by amount, then by two parts, and last as a short payment. An unclear match stays open. Edit any amount and the books are matched again.

## Site audit

A [crawler](api/crawler.md) walks an invented site and reports broken links, missing titles, pages that take too many clicks and pages without a link. Switch to depth first and see how depths get longer.

## Review

A binary search that breaks on equal timestamps. Select **Break and fix it** for the tour, or enter your own timestamps and let the page find a failing one. The download is a Node script that reproduces it.

## Signals

A [screen](api/screen.md) watches eight invented names. When a rule fires, a small [crew](api/crew.md) checks the trades known at that moment and files a finding. No real asset, price or person appears in it.
