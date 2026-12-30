# Installing Headlap

It takes about ten minutes. Do it in the Google account the quotes are sent from.

**Use a browser window where only that account is signed in.** A private window will do. With several accounts signed in, Google opens script windows with the first one, and then the script editor and the dashboard may refuse to open.

## 1. Put the code in a Sheet

1. Make a new Google Sheet and call it Headlap.
2. Open **Extensions > Apps Script**.
3. Open **Project Settings** (the gear) and tick **Show "appsscript.json" manifest file in editor**.
4. Go back to the editor and fill in four files. Copy each one whole, replacing anything already there.

| File in the editor | Copy from |
| --- | --- |
| `appsscript.json` | [appsscript.json](appsscript.json), with your own time zone |
| `Code.gs` | [Code.js](Code.js) |
| `Engine.gs` (add a script file called Engine) | [Engine.js](Engine.js) |
| `Dashboard.html` (add an HTML file called Dashboard) | [Dashboard.html](Dashboard.html) |

5. Save, then reload the Sheet. A **Headlap** menu appears next to Help.

## 2. Set it up

1. Choose **Headlap > Set up**. Google asks for permission to use this Sheet and Gmail. Because the script is your own and not in a store, Google says it has not verified it. Choose **Advanced** and continue.
2. Choose **Headlap > Open the dashboard**.
3. In **Rules**, put in your name, company, phone and postal address. The address goes in small print under every message.
4. In **Add quotes**, paste the quotes nobody has answered.

## 3. Try it on yourself

Until you switch it on, every message goes to you and never to a customer. An orange bar says so.

1. In **Rules**, send the test messages to a second address of yours.
2. Approve a few. They arrive within fifteen minutes, on working days between the hours you set.
3. Answer from that second address: "yes", "too expensive", "try me in March", "stop". Watch what each one does.

Do this for two days. The tests in this repository run against a stand-in for Gmail. In a real Gmail account it has had one short run so far: setting up, sending, a second message in the same thread, the check every fifteen minutes, and answers of yes, later and stop.

## 4. Switch it on

**Rules > Start writing to customers.** Whatever happened while testing is cleared and everyone starts from the first message. You still approve each one.

## On a phone

In Apps Script choose **Deploy > New deployment > Web app**, run it as **you** and give access to **only myself**. Open the address on the phone and add it to the home screen. The morning email links to it.

## When the dashboard will not open

That is nearly always the browser being signed in to more than one Google account. Open the Sheet in a private window with only the right account. Or stay where you are and choose **Headlap > Approve today's messages**, which shows every message and works with any number of accounts. The wording can be changed in the **Text** column of the Messages tab.

## Good to know

- **Limits.** Google lets a normal Gmail account write to 100 people a day and a Workspace account to 1,500. Headlap stops ten short.
- **The Sheet is the record.** Edit names, amounts and addresses there and Headlap follows. Mark a quote Signed or Stop with the **Change to** column. Move columns if you like, but keep their titles.
- **Do not contact.** Anyone who says stop lands on that tab. You can add email addresses yourself.
- **Postal address.** US law asks for one, and for a way to opt out, in email that promotes a business. The [FTC guide](https://www.ftc.gov/business-guidance/resources/can-spam-act-compliance-guide-business) covers both. Headlap puts them under every message and will not go live without the address.
- **Turning it off.** **Headlap > Turn everything off** stops all sending. Nothing is deleted.

## AI, if you want it

It works without. To let Gemini loosen up the wording and read the replies the rules could not, add a script property called `GEMINI_KEY` in Project Settings. Use a key from a paid project: on the free tier Google may use what you send to improve its products, and these are your customers' messages.

## Changing the wording or the rules

Everything is in `src/engine`. Change it there, run `npm test` and `npm run build`, then copy `Engine.js` and `Dashboard.html` across again. For repeated changes, [clasp](https://github.com/google/clasp) can push the folder for you.
