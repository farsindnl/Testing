# Truepick embed test

A small website that embeds Truepick jobs in every way Truepick offers, so the embeds can be checked on a real outside website.

Hosted at https://testing-gamma-five-76.vercel.app (Vercel deploys every push to `main`).

## What is on the page

| Box | What it embeds |
|---|---|
| 1, 2 | The job listings, in English and Arabic |
| 3 | The job listings with one job per page (Previous / Next) |
| 4, 5 | One job with its apply form, in English and Arabic |
| 6 | One job in a phone-width frame |
| 7, 8, 9 | Cases that must show no jobs: wrong token, no token, another company's job |
| Last | The RadixHR careers embed, kept from the earlier page |

Each box shows the result of the automatic check and the embed code.

## The automatic check

`api/check.js` runs on Vercel. For each box it asks Truepick for the embed page and reports:

- the HTTP status,
- which websites Truepick lets show the page in a frame (the `frame-ancestors` rule it sends),
- what the page contains (job list, job, "Embed unavailable", ...).

A browser gives no reason for an empty frame, and a page cannot read another site's response headers, so this has to run on the server. It only calls Truepick's embed pages.

## Where the values come from

- **Truepick:** production, `app.truepick.ai`, the Royal Ford test workspace.
- **Embed token:** attached to that workspace's "Default API Key" (Jobs, then Embed Jobs). An embed token is meant to be public: it sits in the page of every site that embeds the jobs.
- **Allowed websites:** `testing-gamma-five-76.vercel.app` and `testing-farsin1.vercel.app` are on the key's allowed list. A website that is not on the list gets an empty frame.
- **Jobs:** "Junior Node.js Developer" and "Senior React Developer".

To test another workspace or job, replace the token and the job ids in `index.html`. The check reads the addresses from the frames, so nothing else needs changing.

## Files

- `index.html`: the boxes, with the embed code pasted as Truepick gives it.
- `script.js`: shows the check result and the embed code in each box.
- `api/check.js`: the automatic check.
- `style.css`: the page's look.

## The same embeds on other kinds of website

The pages in `hosts/` put the same embed code on websites that behave differently, for the stability check in taqatechno/taqat-ai-ats issue 991.

| Page | What it checks |
|---|---|
| `hosts/css.html?css=wordpress` | A WordPress theme's CSS around the frames |
| `hosts/css.html?css=tailwind` | A utility framework's base CSS around the frames |
| `hosts/css.html?css=harsh` | Worst-case CSS: rules on every element with `!important` |
| `hosts/csp-allowed.html` | A strict Content-Security-Policy that lists Truepick as a frame source |
| `hosts/csp-blocked.html` | A strict policy that does not list Truepick; the frame must stay empty |
| `hosts/multiple.html` | Five embeds on one page |
| `hosts/empty.html` | The message shown when a company has no open jobs (uses a staging test workspace) |
| `hosts/containers.html` | A scrolling box, a pop-up, a flexbox row, a tab that starts hidden, a 300px column |

