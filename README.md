# Fineprint

**18,916 open roles. How many are open to you?**

Fineprint reads every job post on the [a16z Speedrun talent network](https://speedrun-talent-network.com/jobs) and finds the sentence that would rule you out, before you spend an evening on the application.

**[Open the site](https://avantiikaa16.github.io/fineprint/)** · [Why I built it](https://avantiikaa16.github.io/fineprint/why/) · [Check a post](https://avantiikaa16.github.io/fineprint/check/)

![Fineprint showing 18,916 roles as a page of small print, with the ones still open highlighted](public/og.png)

## What it does

- **Home.** Fill in one sentence about yourself. Every role on the board is a mark on the page: grey if a filter would have caught it, red if only a line in the post does, highlighted if it's still open to you. Below that are the sentences responsible, then what's left.
- **Any role.** Loads the live post from Speedrun's API, highlights its conditions in place, lists what it doesn't say, and writes the question to send.
- **Check a post.** For people hiring: paste a post and see which of the four questions candidates ask first it leaves unanswered.

There's no account, no résumé upload and no server. Your answers stay in your browser.

## How it works

```
pipeline/fetch.ts   walks the public jobs API, caches each description once
pipeline/build.ts   runs the reader over every post, writes public/data and lib/summary.json
lib/read.ts         the reader: post text in, conditions out, each with its sentence
lib/board.ts        who each role is open to; pure functions, no framework
components/         the page (canvas), the role sheet, the post checker
```

The reader is a set of tested rules, not a language model. Every finding has to be a verbatim sentence from the post, the same post always reads the same way, and the code that reads 19,000 posts overnight also runs in your browser on the live text.

When a post is silent, Fineprint says so. Silence never rules a role out.

### How accurate is it?

Claude scored a random sample of 150 readings against the posts: 141 were right, including 58 of 60 on work authorization. The sample and the misses are listed in [docs/audit.md](docs/audit.md). Speedrun's own experience labels agree with the reader 98% of the time where both found a number.

## Run it

Needs Node 22.18 or newer. A snapshot of the data is committed, so this is enough:

```bash
npm install
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm test` | Tests for the reader and the matching logic |
| `npm run build` | Static site in `out/` |
| `npm run data` | Re-read the whole board. The first run fetches about 19,000 posts and takes around 15 minutes |
| `node pipeline/audit.ts auth:no_sponsor 30` | Print sample readings of one kind |

### Environment variables

All optional. There are no secrets.

| Variable | Default | Use |
| --- | --- | --- |
| `NEXT_PUBLIC_BASE_PATH` | none | Set to `/fineprint` when hosting under a subpath |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` | Origin for share images |
| `CACHE_DIR` | `.cache` | Where the pipeline keeps descriptions |
| `CONCURRENCY` | `6` | Parallel requests to the API |

`.github/workflows/deploy.yml` re-reads the board daily and publishes to GitHub Pages. The site is plain static files, so Vercel or any other host works too.

## Known limits

- The reader is wrong about 1 time in 16. Every role links to the original post.
- Work authorization is simplified to three choices and covers US rules only. Nothing here is legal or immigration advice.
- A role can close between daily reads. The role sheet checks its live status.
- Posts in languages other than English mostly read as silent.

## Notes for the Speedrun team

Two things I ran into while building on the API:

- Thousands of roles state pay in the description while `comp_min` and `comp_max` are null, so the site shows "Not posted" and pay filters skip them. `lib/summary.json` has the current count under `payOnlyInText`.
- The docs say `next_cursor` can be followed until it's null to walk a whole list. In practice it ends after 201 pages (10,050 roles), so the pipeline walks the board in slices.

## Credits

Job data comes from the public Speedrun API, used under its [ground rules](https://speedrun-talent-network.com/developers): requests identify themselves, full posts aren't re-hosted, and roles link back to Speedrun. Fineprint is independent and not affiliated with a16z.

Built by Avantika Chapegadikar with help from Claude Code.
