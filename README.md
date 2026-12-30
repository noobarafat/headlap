# Headlap

Headlap follows up on roofing quotes. It writes to every homeowner who went quiet, from the roofer's own email, until they say yes, no or not yet. The roofer approves each message with one tap.

**[See it work through a month](https://noobarafat.github.io/headlap/)** or **[open the dashboard](https://noobarafat.github.io/headlap/app.html)**

![Forty-six quotes drawn as a slate roof, two weeks in](docs/demo.webp)

Every slate is a quote. A wider slate is a bigger job, and the longer nobody has been in touch, the fainter it gets, until it slips and you see daylight. *Headlap* is how far a slate reaches over the one two rows below it. It keeps the water out when one slips.

## What it does

1. **Finds the quotes.** Paste them from a spreadsheet or CRM, type them into the Google Sheet, or let it notice the quotes you email.
2. **Writes the follow-ups.** Four messages over twenty days for a new quote, three for an old one. Each has a job to do, and the second one is useful even to someone who hires another roofer.
3. **Waits for approval.** Nothing goes out unread until the owner decides otherwise.
4. **Reads the answers.** Yes, price, question, not yet, went elsewhere, stop. "Check back after the holidays" becomes one message on January 6.
5. **Gets out of the way.** Any answer stops the sequence. Someone who says yes reaches the owner within fifteen minutes.

![The dashboard on a morning with three answers waiting](docs/dashboard.webp)

## What is real and what is a demo

The site is a demo. Two Ladders Roofing, its customers and their replies are invented, and nothing is ever sent. The rules are not a demo: `src/engine` is the same code the installed system runs, and quotes you paste into the dashboard are read in your browser and stay there.

The installed system lives in [`google/`](google/). It runs inside one Google account, on a Sheet, Gmail and Apps Script, with no server and no monthly software bill. [How to install it](google/README.md).

## How it is put together

| Folder | What is in it |
| --- | --- |
| `src/engine` | Every rule: when a message is due, what it says, what a reply means. Plain functions, no dependencies |
| `src/site` | The page a roofer sees first |
| `src/app` | The dashboard, used by both the demo and the installed system |
| `src/demo` | The sample company and the homeowners who write back |
| `google` | The Sheet and Gmail side, plus the two files built from `src` |
| `test` | Tests for the rules, the sample month and the Google side, which runs against a stand-in for Sheets and Gmail |

A few decisions worth knowing about:

- **The rules come before AI.** Messages are templates and replies are read by rules, so it works with no AI at all. With a Gemini key, AI may reword a message or read a reply the rules could not. What it writes has to pass the same checks: no prices, discounts or promises that are not on the quote.
- **Unsure is an answer.** When a reply is not clear, nothing happens until a person reads it.
- **A bare "no" depends on the question.** After "Did you ever get it done?" it means the job is still open.
- **It will not go live without a postal address.** US law asks for one, and for a way to opt out, in email that promotes a business. Both go under every message.
- **The recipient is checked twice.** A reply to your own mail can end up addressed to you, so every message is drafted first and only sent if it goes to that customer and nobody else.

## Running it

```
npm install
npm run dev      the site and the demo dashboard
npm test         75 tests
npm run build    builds the site into dist and refreshes the files in google/
npm run google   the installed system on your own computer, with a stand-in for Gmail
```

Needs Node 22.18 or later. To put your own contact link on the page, edit `src/config.ts`.
