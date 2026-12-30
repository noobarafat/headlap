/** Built from src/engine. Change it there and run npm run build. */
var Engine = (function(exports) {
	Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
	// src/engine/dates.ts
	var MS = 864e5;
	var WEEKDAYS = [
		"Sunday",
		"Monday",
		"Tuesday",
		"Wednesday",
		"Thursday",
		"Friday",
		"Saturday"
	];
	var MONTHS = [
		"January",
		"February",
		"March",
		"April",
		"May",
		"June",
		"July",
		"August",
		"September",
		"October",
		"November",
		"December"
	];
	var num = (d) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / MS;
	var day = (n) => (/* @__PURE__ */ new Date(n * MS)).toISOString().slice(0, 10);
	var isDay = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && day(num(s)) === s;
	var addDays = (d, n) => day(num(d) + n);
	/** Whole days from a to b. Positive when b is later. */
	var between = (a, b) => num(b) - num(a);
	var weekday = (d) => (/* @__PURE__ */ new Date(num(d) * MS)).getUTCDay();
	var makeDay = (y, m, d) => day(Date.UTC(y, m - 1, d) / MS);
	var later = (a, b) => b && b > a ? b : a;
	/** New Year's Day, July 4, Thanksgiving and Christmas. Nobody wants a follow-up about a roof on those. */
	function holiday(d) {
		const md = d.slice(5), n = +d.slice(8, 10);
		return md === "01-01" || md === "07-04" || md === "12-25" || d.slice(5, 7) === "11" && weekday(d) === 4 && n >= 22 && n <= 28;
	}
	/** The first day on or after d when messages are allowed to go out. */
	function sendDay(d, rules) {
		if (!rules.days.length) return d;
		let x = d;
		while (!rules.days.includes(weekday(x)) || holiday(x)) x = addDays(x, 1);
		return x;
	}
	/** Dec 30 */
	var short = (d) => `${MONTHS[+d.slice(5, 7) - 1].slice(0, 3)} ${+d.slice(8, 10)}`;
	/** December 30 */
	var long = (d) => `${MONTHS[+d.slice(5, 7) - 1]} ${+d.slice(8, 10)}`;
	/** Wed, Dec 30 */
	var dated = (d) => `${WEEKDAYS[weekday(d)].slice(0, 3)}, ${short(d)}`;
	/** "on Tuesday" within the last week, "on December 12" before that. */
	var onWhen = (d, today) => between(d, today) < 7 ? `on ${WEEKDAYS[weekday(d)]}` : `on ${long(d)}`;
	/** today, tomorrow, Monday, Jan 14 */
	function soon(d, today) {
		const n = between(today, d);
		if (n <= 0) return "today";
		if (n === 1) return "tomorrow";
		if (n < 7) return WEEKDAYS[weekday(d)];
		return short(d);
	}
	/** today, yesterday, 12 days ago, 3 months ago */
	function ago(d, today) {
		const n = between(d, today);
		if (n <= 0) return "today";
		if (n === 1) return "yesterday";
		if (n < 60) return `${n} days ago`;
		return `${Math.round(n / 30)} months ago`;
	}
	// src/engine/write.ts
	/** "Whitlock, Dana" and "dana whitlock" both become Dana. "Mike & Dana Whitlock" becomes Mike and Dana. */
	function firstName(name) {
		let n = name.trim().replace(/\s+/g, " ");
		if (!n) return "there";
		if (/,/.test(n)) n = n.split(",").reverse().join(" ").trim();
		n = n.replace(/^(mr|mrs|ms|miss|dr)\.?\s+/i, (t) => n.split(" ").length > 2 ? "" : t);
		if (/^(mr|mrs|ms|miss|dr)\.?\s/i.test(n)) return n;
		if (/\b(llc|inc|ltd|corp|co\.?|church|school|hoa|properties|management|apartments|homes|group|company)\b/i.test(n)) return "there";
		if (/^the\s/i.test(n)) return "there";
		const pair = n.match(/^([\p{L}'’.-]+)\s*(?:&|\+|and)\s*([\p{L}'’.-]+)/iu);
		const cap = (w) => w === w.toLowerCase() || w === w.toUpperCase() ? w.toLowerCase().replace(/(^|[-'’])\p{L}/gu, (c) => c.toUpperCase()) : w;
		if (pair) return `${cap(pair[1])} and ${cap(pair[2])}`;
		return cap(n.split(" ")[0]);
	}
	/** "New Roof" → "the new roof". Keeps short all-caps words such as TPO or EPDM. */
	function theJob(job) {
		const j = job.trim().replace(/\s+/g, " ").replace(/[.;]+$/, "").replace(/^(the|a|an)\s+/i, "");
		if (!j) return "the work";
		const shouting = j === j.toUpperCase() && /[A-Z]{6}/.test(j.replace(/[^A-Z]/g, ""));
		return `the ${j.split(" ").map((w) => (shouting ? /^(TPO|EPDM|PVC|HVAC|HOA)$/ : /^[A-Z][A-Z0-9/-]{1,4}$/).test(w) ? w : w.toLowerCase()).join(" ")}`;
	}
	function trade(job) {
		const j = job.toLowerCase();
		if (/skylight/.test(j) && !/roof(?!light)/.test(j)) return "skylight";
		if (/repair|leak|flashing|patch|storm|hail|damage/.test(j)) return "repair";
		if (/gutter|downspout/.test(j) && !/\broof\b/.test(j)) return "gutters";
		if (/flat|epdm|tpo|membrane|rubber|torch/.test(j)) return "flat";
		if (/roof|shingle|slate|tile|metal|standing seam|cedar|shake/.test(j)) return "roof";
		return "other";
	}
	/** The one useful thing in message two. Each has to be true and worth knowing even if they hire someone else. */
	var TIPS = {
		roof: "ask everyone the same two things: is the old roof coming off, and who hauls it away. That is usually where a big price gap comes from.",
		repair: "ask everyone whether they will fix what is causing it or just the spot where it shows, and how long they stand behind the work.",
		gutters: "ask what gauge the metal is and how far apart the hangers go. That decides whether they sag in a few years.",
		flat: "ask how the seams are sealed and how the edges are finished. That is where flat roofs give out first.",
		skylight: "ask whether the flashing kit is new or reused. That is where skylights start to leak.",
		other: "ask everyone what is covered if something goes wrong, for how long, and whether you get it in writing."
	};
	var SUBJECT = {
		new: (b) => `Your quote for ${b.job}`,
		wake: (b) => `${cap(b.job)}${b.at}`,
		back: (b) => `Checking back about ${b.job}`
	};
	var BODY = {
		new: [
			{
				plain: (b) => `Hi ${b.hi},\n\nJust making sure the quote for ${b.job} reached you ${b.when}. If anything in it isn't clear, reply here and ask. I'd rather you asked than guessed.`,
				warm: (b) => `Hi ${b.hi},\n\nThanks again for having me out. I sent the quote for ${b.job} ${b.when} and wanted to be sure it landed. If any of it isn't clear, just reply and I'll walk you through it.`,
				short: (b) => `Hi ${b.hi},\n\nDid the quote for ${b.job} reach you? Any questions, just reply.`
			},
			{
				plain: (b) => `Hi ${b.hi},\n\nIf you're getting other quotes for ${b.job}, ${b.tip}${b.mine}\n\nI'm happy to look over the others with you.`,
				warm: (b) => `Hi ${b.hi},\n\nOne tip in case you're comparing quotes for ${b.job}: ${b.tip}${b.mine}\n\nIf you'd like a second pair of eyes on the others, send them over. No strings.`,
				short: (b) => `Hi ${b.hi},\n\nComparing quotes for ${b.job}? ${cap(b.tip)}${b.mine}`
			},
			{
				plain: (b) => `Hi ${b.hi},\n\nIs ${b.job} still on your list, or has it slid for now? Either is fine. If it's later, tell me roughly when and I'll check back then and leave you alone until it comes around.`,
				warm: (b) => `Hi ${b.hi},\n\nHope things are good at your end. Is ${b.job} still on your list, or has it slid for now? Either is fine. If later suits you better, tell me roughly when and I'll check back then.`,
				short: (b) => `Hi ${b.hi},\n\nIs ${b.job} still on, or is it one for later? If later, tell me when and I'll check back then.`
			},
			{
				plain: (b) => `Hi ${b.hi},\n\nI haven't heard back about ${b.job}, so I'll close the quote on my end this week. If you want me to keep it open, reply "keep it" and I will.\n\nIf you went with someone else, no hard feelings. I'd just like to know what decided it.`,
				warm: (b) => `Hi ${b.hi},\n\nI don't want to pester you, so I'll close the quote for ${b.job} this week. If you'd like me to keep it open, reply "keep it" and I will.\n\nAnd if you went with someone else, no hard feelings at all. Knowing what decided it helps me.`,
				short: (b) => `Hi ${b.hi},\n\nI'll close the quote for ${b.job} this week. Reply "keep it" if you want it left open.`
			}
		],
		wake: [
			{
				plain: (b) => `Hi ${b.hi},\n\nI quoted ${b.job}${b.at} ${b.back}. Did you ever get it done?`,
				warm: (b) => `Hi ${b.hi},\n\nI came out to quote ${b.job}${b.at} ${b.back} and it crossed my mind this week. Did you ever get it done?`,
				short: (b) => `Hi ${b.hi},\n\nDid you ever get ${b.job} done?`
			},
			{
				plain: (b) => `Hi ${b.hi},\n\nIf ${b.job} is still to do, I'd need to check ${b.price} against what materials cost today. Want me to do that? It doesn't commit you to anything.`,
				warm: (b) => `Hi ${b.hi},\n\nIf ${b.job} is still to do, I'm glad to check ${b.price} against what materials cost today. It doesn't commit you to anything. Shall I?`,
				short: (b) => `Hi ${b.hi},\n\nStill need ${b.job}? I can check ${b.price} against today's material costs. Just say so.`
			},
			{
				plain: (b) => `Hi ${b.hi},\n\nI'll stop here so I'm not filling up your inbox. If ${b.job} comes back around, reply to this and it reaches me directly.`,
				warm: (b) => `Hi ${b.hi},\n\nI'll stop here so I'm not filling up your inbox. If ${b.job} comes back around, reply to this any time and it reaches me directly. All the best until then.`,
				short: (b) => `Hi ${b.hi},\n\nI'll leave it there. If ${b.job} comes back around, just reply to this.`
			}
		],
		back: [{
			plain: (b) => `Hi ${b.hi},\n\nYou asked me to check back about ${b.job} around now. Is this a good time to pick it up again?`,
			warm: (b) => `Hi ${b.hi},\n\nYou asked me to check back about ${b.job} around now, so here I am. Is this a good time to pick it up again?`,
			short: (b) => `Hi ${b.hi},\n\nChecking back about ${b.job}, as you asked. Good time?`
		}, {
			plain: (b) => `Hi ${b.hi},\n\nNo rush on ${b.job}. I'll leave it with you now. When you're ready, reply here and I'll pull the quote back up.`,
			warm: (b) => `Hi ${b.hi},\n\nNo rush at all on ${b.job}. I'll leave it with you now. When you're ready, reply here and I'll pull the quote back up.`,
			short: (b) => `Hi ${b.hi},\n\nI'll leave ${b.job} with you. Reply here when you're ready.`
		}]
	};
	function cap(s) {
		return s.charAt(0).toUpperCase() + s.slice(1);
	}
	var steps = (track, rules) => track === "new" ? Math.min(rules.gaps.length, BODY.new.length) : track === "wake" ? Math.min(rules.wake.length, BODY.wake.length) : BODY.back.length;
	var signature = (rules) => [rules.owner, [rules.company, rules.phone].filter(Boolean).join(", ")].filter(Boolean).join("\n");
	var STOP_LINE = "Rather not hear from me about this? Reply \"stop\" and I won't write again.";
	/**
	* Goes under every message: where the business is, and a way out. US law (CAN-SPAM) asks for both, so the installed
	* system will not write to customers until it has an address.
	*/
	var smallPrint = (rules) => [rules.address && [rules.company, rules.address].filter(Boolean).join(", "), STOP_LINE].filter(Boolean).join("\n");
	/** With fewer messages than templates, the last one sent is always the one that closes the quote. */
	function template(track, step, of) {
		const set = BODY[track];
		return step === of - 1 ? set[set.length - 1] : set[Math.min(step, set.length - 2 < 0 ? 0 : set.length - 2)];
	}
	function write(q, step, rules, today) {
		const of = steps(q.track, rules);
		const month = MONTHS[+q.sentOn.slice(5, 7) - 1];
		const age = between(q.sentOn, today);
		const recent = age < 45 && q.sentOn.slice(0, 7) === today.slice(0, 7);
		const b = {
			hi: firstName(q.name),
			job: theJob(q.job),
			at: q.street ? ` at ${q.street}` : "",
			when: onWhen(q.sentOn, today),
			back: recent ? "a few weeks back" : age > 300 ? `in ${month} last year` : `back in ${month}`,
			price: recent ? "my price" : age > 300 ? `last year's price` : `my ${month} price`,
			tip: TIPS[trade(q.job)],
			mine: q.extra ? `\n\nMine includes ${lowerFirst(q.extra)}, so check for that too.` : ""
		};
		if (!q.email) return {
			via: "call",
			of,
			subject: `Call ${b.hi === "there" ? q.name : b.hi} about ${b.job}`,
			body: [step === of - 1 ? "Last try. Ask whether to close the quote or keep it open." : "Ask whether the quote made sense, who else is quoting, and when they want it done.", `If it goes to voicemail: "Hi ${b.hi === "there" ? "" : b.hi + ", "}it's ${rules.owner || "me"}${rules.company ? ` from ${rules.company}` : ""}, about ${b.job}. No rush. ${rules.phone ? `My number is ${rules.phone}.` : "Call me back when it suits you."}"`].join("\n\n")
		};
		const text = template(q.track, step, of)[rules.tone](b);
		return {
			via: "email",
			of,
			subject: SUBJECT[q.track](b),
			body: `${text}\n\n${signature(rules)}`
		};
	}
	function lowerFirst(s) {
		const t = s.trim().replace(/[.;]+$/, "");
		return /^[A-Z][a-z]/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t;
	}
	/** Checks a message somebody else wrote (AI or a hurried owner). Empty means it is safe to send. */
	function problems(body, q, rules) {
		const out = [];
		const main = body.replace(signature(rules), "");
		const words = main.trim().split(/\s+/).filter(Boolean).length;
		if (words < 4) out.push("It is empty or nearly empty.");
		if (words > 130) out.push(`It is ${words} words. Keep it under 130.`);
		if (/\[[^\]]*\]|\{[^}]*\}|<[^>]*>|\bXX+\b/.test(main)) out.push("It still has a blank to fill in.");
		if (/https?:|www\./i.test(main)) out.push("It has a link in it.");
		if ((main.match(/\$\s?[\d,]+(?:\.\d+)?\s?k?/gi) || []).some((m) => amount$1(m) !== Math.round(q.value))) out.push("It names a price that is not on the quote.");
		if (/\d+\s?%|\bper ?cent\b|\bdiscount|\bfree\b|\bguarantee|\blowest price|\bbeat any|\bdeal\b/i.test(main)) out.push("It promises something the quote does not.");
		if (q.note && q.note.length > 12 && main.toLowerCase().includes(q.note.toLowerCase())) out.push("It repeats your private note.");
		return out;
	}
	function amount$1(s) {
		const k = /k\s*$/i.test(s);
		const n = parseFloat(s.replace(/[^\d.]/g, ""));
		return Math.round(k ? n * 1e3 : n);
	}
	// src/engine/sort.ts
	/** Drops quoted history, phone signatures and legal footers so only their own words are read. */
	function ownWords(raw) {
		const lines = raw.replace(/\r/g, "").replace(/[‘’`]/g, "'").replace(/[“”]/g, "\"").split("\n");
		const out = [];
		for (let i = 0; i < lines.length; i++) {
			const l = lines[i], two = `${l} ${lines[i + 1] || ""}`;
			if (/^\s*>/.test(l)) continue;
			if (/^\s*on .{6,90}wrote:?\s*$/i.test(l) || /^\s*on .{6,}/i.test(l) && /wrote:\s*$/i.test(two)) break;
			if (/^\s*-{2,}\s*(original message|forwarded message)/i.test(l) || /^\s*_{8,}\s*$/.test(l)) break;
			if (/^\s*from:\s.+/i.test(l) && /^\s*(sent|to|date|subject):/im.test(lines.slice(i + 1, i + 4).join("\n"))) break;
			if (/^\s*(sent|get outlook|sent via) (from|for|using) /i.test(l) || /^\s*sent from my /i.test(l)) break;
			if (/^\s*--\s*$/.test(l)) break;
			out.push(l);
		}
		return out.join("\n").trim();
	}
	var ELSE = "(someone|somebody|another|a different|a local|the other|(my|our|a) (neighbou?r|brother|cousin|uncle|nephew|buddy|friend|son|dad|father|guy at work)[\\w' -]{0,16})";
	var RULES$1 = [
		[
			"stop",
			9,
			/^\W*stop\W*$/i
		],
		[
			"stop",
			9,
			/\bunsubscribe\b|\b(take|remove) (me|us|my (name|email)) (off|from)\b|\bremove me\b/i
		],
		[
			"stop",
			9,
			/\b(stop|quit) (emailing|e-mailing|contacting|messaging|calling|texting|bothering|writing|sending|with the)\b/i
		],
		[
			"stop",
			9,
			/\b(don'?t|do not|please don'?t|no need to) (ever )?(contact|email|e-mail|message|call|text|write( to)?|bother) (me|us)( again| any ?more)?\b(?! (until|till|before|this week|today|tomorrow|at work))/i
		],
		[
			"stop",
			8,
			/\bno (more|further) (emails?|messages?|contact|follow[- ]?ups?)\b|\bleave (me|us) alone\b|\blose my (number|email)\b/i
		],
		[
			"other",
			8,
			new RegExp(`\\b(went|go|going|gone|decided to go|chose to go|opted to go|signed|signing|sticking|moving forward|moved forward|move forward|proceed(ing)?) with ${ELSE}`, "i")
		],
		[
			"other",
			8,
			new RegExp(`\\b(chose|choosing|picked|hired|hiring|found|using|used|selected|awarded (it )?to|gave (it|the job) to|booked) ${ELSE}`, "i")
		],
		[
			"other",
			8,
			/\b(went|gone|going) (with )?(another|a different|the other) (direction|way|route|company|contractor|roofer|crew|guy|bid|quote)\b/i
		],
		[
			"other",
			8,
			/\b(went|going|gone|go) with (the|a|an) (\w+ )?(cheaper|cheapest|lower|lowest|bigger|smaller|other|local|bid|quote|company|contractor|crew|outfit)\b/i
		],
		[
			"other",
			8,
			/\b(got|had|have|getting) (it|that|this|the (roof|leak|gutters?|work|job)) (all )?(done|fixed|replaced|repaired|patched|finished|handled|taken care of)\b(?!.{0,12}\?)/i
		],
		[
			"other",
			8,
			/\b(already|just) (had|got|have|getting|had it|got it|have it)?\s?(it |the (roof|work|job|gutters?|repair) )?(done|fixed|finished|replaced|repaired|completed|taken care of|installed)\b/i
		],
		[
			"other",
			7,
			/\b(it|roof|job|work|that)('s| is| was| got| has been| already)+ (been )?(done|fixed|finished|replaced|repaired|completed|taken care of)( already| last \w+| now)?\b/i
		],
		[
			"other",
			6,
			/\b(we|i)('ve| have)? (already )?(have|got|found|signed) (a|our) (roofer|contractor|guy|company)\b/i
		],
		[
			"other",
			7,
			/\b(had|have|got|getting|having|let|paid) (someone|somebody|another|a different|a friend|my \w+|our \w+)( \w+)? (do|did|done|doing|fix|fixed|replace|replaced|handle|handled|put)\b/i
		],
		[
			"other",
			6,
			/\b(did|doing|do) (it|the (work|job|roof)) (my|our)sel(f|ves)\b/i
		],
		[
			"no",
			7,
			/\b(not|no longer|isn'?t|aren'?t) (really )?interested\b(?!.{0,24}\b(right now|at (this|the) (time|moment)|yet|today)\b)/i
		],
		[
			"no",
			7,
			/\b(no,? thanks?( you)?|no,? thank you|thanks,? but no|we'?ll pass|i'?ll pass|going to pass|have to pass|pass on (this|it))\b(?!.{0,30}\b(right now|for now|yet|at this time)\b)/i
		],
		[
			"no",
			6,
			/\b(decided|deciding|chosen|going) (not to|against)\b|\bnot (going|moving|planning) (ahead|forward|to (do|go|move|proceed|replace|fix))\b(?!.{0,24}\b(yet|right now|this (year|season|month|winter|spring|summer|fall))\b)/i
		],
		[
			"no",
			6,
			/\b(sold|sell|selling|no longer own|don'?t own)\b.{0,14}\b(house|home|place|property|building|it)\b|\b(we'?re|we are|i'?m) moving\b(?! (forward|ahead))|\bmov(ing|ed) out\b/i
		],
		[
			"no",
			6,
			/\b(don'?t|do not|no longer|won'?t) need (it|this|that|a roof|the|your|anything|any)\b/i
		],
		[
			"no",
			6,
			/^\W*(no|nope|nah|no sir|pass)\W*$/i
		],
		[
			"no",
			6,
			/\b(we'?re|we are|i'?m|i am|all) (all )?(set|good)\b(?! (to go|on our|with (that|the)))(?!.{0,16}\bfor now\b)/i
		],
		[
			"no",
			5,
			/\b(cancel|cancelled|canceled|cancelling) (it|this|the|my|our|your)\b/i
		],
		[
			"price",
			7,
			/\b(too|bit|little|so|very|pretty|quite|kind of|really) (high|expensive|pricey|steep|costly|rich)\b|\b(too|that) much\b|\bhighest\b.{0,20}\b(three|two|quotes?|bids?|lot|bunch|all)\b|\bexpensive\b|\bpricey\b|\bsteep\b/i
		],
		[
			"price",
			7,
			/\bcheaper\b|\bless money\b/i
		],
		[
			"price",
			7,
			/\b(cheaper|lower|better|best) (price|quote|bid|number|offer|rate|deal|cost)?\b.{0,20}|\bcome down\b|\bbring (it|the price|that) down\b|\b(knock|shave|take|get) (some|something|a|a few|\$?\d+|two|three) ?(hundred|thousand|grand|bucks|dollars|k)?( bucks| dollars)? off\b/i
		],
		[
			"price",
			7,
			/\b(beat|match|get (close|closer) to)\b.{0,24}\b(price|quote|bid|number|that|it|them|this|offer|\$?\d)/i
		],
		[
			"price",
			7,
			/\b(drop|lower|reduce|trim|cut|adjust|shave|move on|budge on|work with (us|me) on) (the|your|that|this|it)? ?(price|cost|number|quote|bid|total)\b/i
		],
		[
			"price",
			6,
			/\b(discount|over (our|my|the) budget|out of (our|my) (budget|price range)|can'?t (afford|swing|do that much)|(our|my|the) budget|too rich|price range)\b/i
		],
		[
			"price",
			6,
			/\b(financ(e|ing|ed)|payment plan|monthly payments?|pay (it )?(over|in installments))\b/i
		],
		[
			"price",
			6,
			/\b(got|have|had|received|other) (a |an |another |two |other )?(quotes?|bids?|estimates?|offers?|prices?)\b.{0,40}(\$ ?\d|\d{1,3}(,\d{3}|k)\b|\blower|\bless|\bcheaper|\bunder|\bhalf)/i
		],
		[
			"price",
			6,
			/\b(for|at|under|around|about|do it for|less than|below|closer to) \$? ?\d{1,3}(,\d{3}|k|,?\d{3})\b/i
		],
		[
			"price",
			4,
			/\b(price|cost|number|total) (is|was|seems|came|looks) (a |the )?/i
		],
		[
			"yes",
			8,
			/\blet'?s (do (it|this)|go|go ahead|move forward|get (it |this )?(started|scheduled|going|done|booked|on the (calendar|schedule))|book|schedule|proceed)\b/i
		],
		[
			"yes",
			8,
			/\b(go ahead|move forward|moving forward|proceed|get started|good to go)\b(?!.{0,20}\b(with (another|someone|a different|the other))\b)/i
		],
		[
			"yes",
			7,
			/\b(when|how soon|how quickly|what day|how early) (can|could|would|will|are) (you|y'?all|your)( (guys|folks|crew|team))? (be )?(able to )?(start|begin|come|get|do|fit|available|free)\b/i
		],
		[
			"yes",
			7,
			/\b(earliest|soonest)\b.{0,30}\b(you|start|get|come|out)\b|\bpull the trigger\b|\b(i|we)('ll| will) take it\b/i
		],
		[
			"yes",
			7,
			/\b(you'?re|you are|you guys are) (hired|on|in)\b|\b(you'?ve got|you have|you got) the job\b|\bsign (me|us) up\b|\bwe (want|choose|picked|chose|decided on|are going with|'re going with|'d like to go with) you\b/i
		],
		[
			"yes",
			7,
			/\b(send|email|forward|get) (me |us |over )?(the |a |over the )?(contract|paperwork|agreement|invoice for the deposit|deposit)\b|\bwhere do (i|we) sign\b|\bready to (go|start|sign|move|book|schedule)\b/i
		],
		[
			"yes",
			7,
			/\b(i|we)('d| would)? (want|like|love|accept|approve)( to)? (accept|approve|hire|book|schedule|have you do|get (this|it) (done|scheduled|booked)|go with you|use you)\b/i
		],
		[
			"yes",
			6,
			/^\W*(yes|yep|yeah|yup|sure|ok|okay|sounds good|sounds great|perfect|great|absolutely|definitely|please do)\b[\s,.!]*(please|thanks?|thank you|do|that works|works for (me|us)|let'?s|go|we'?re in|i'?m in)?[\s,.!]*$/i
		],
		[
			"yes",
			7,
			/\b(schedule|book|pencil|put|get) (us|me|it|this) (in|for|on|down)\b/i
		],
		[
			"yes",
			6,
			/^\W*((hi|hey|hello)\W+)?(sure|ok|okay|yes|great|perfect|sounds (good|great)|alright)\b.{0,30}\b(what('?s| is| do| are)|how do|where do)\b.{0,24}\b(next|need from|sign|start|first)\b/i
		],
		[
			"yes",
			5,
			/^\W*((hi|hey|hello)( \w+)?\W+)?(yes|yep|yeah|yup)\b(?!.{0,40}\b(got|done|had|already|but|still|we did|it did|it's done|received|reached)\b)/i
		],
		[
			"talk",
			7,
			/\bkeep it( open)?\b/i
		],
		[
			"talk",
			6,
			/\b(still|very|definitely|yes,?) (interested|thinking about using you|planning (on|to)|want(ing)? (it|to|the))\b/i
		],
		[
			"talk",
			6,
			/\b(call|ring|phone|text) (me|us|my (wife|husband))\b|\bgive (me|us|him|her) a (call|ring|shout)\b|\b(can|could) (we|you|i) (talk|chat|call|speak|meet|come (by|back|out|over)|stop by)\b/i
		],
		[
			"talk",
			5,
			/^\W*(yes|yeah|yep),? (but|only|if|as long)\b/i
		],
		[
			"talk",
			6,
			/\b(still )?on (the|our|my) list\b(?!.{0,6}\bfor\b)/i
		],
		[
			"talk",
			6,
			/\bstill (leaking|leaks|dripping|drips|need|needs|needing|want|wants|have to)\b|\bplease (call|phone|ring)\b/i
		],
		[
			"talk",
			5,
			/\b(come (by|back|out|over)|stop by|swing by|take another look|have another look)\b/i
		],
		[
			"later",
			7,
			/\b(good|set|fine|ok|okay|enough) for now\b/i
		],
		[
			"later",
			7,
			/\b(not|isn'?t|aren'?t|can'?t|won'?t|not going to) (really )?(interested |do it |doing it |be doing (it |the \w+ )?|swing it )?(right now|just yet|yet|at (this|the) (time|moment)|today|ready|this (year|season|month|winter|spring|summer|fall))\b/i
		],
		[
			"later",
			7,
			/\b(check|circle|reach|get|come|touch|follow|write|try|call) ?(back|base|out|up|me|again)( with (me|us))?( again)? (in|after|next|around|later|once|when|towards?|toward|at the|early|mid|late)\b/i
		],
		[
			"later",
			7,
			/\b(hold(ing)? off|on (hold|pause)|out of town|travell?ing|hold (the|this|that|our|my|your|on to) (price|quote|spot|number|it)?|put (it|this|that) off|postpon\w+|delay\w*|push(ed|ing)? (it|this)? ?(back|off|out)|wait(ing)? (on|for|until|till|to hear|and see)|down the road|back burner)\b/i
		],
		[
			"later",
			6,
			/\b(in|after|until|till|around|this|next|by|come|early|late|mid|end of|start of|beginning of|middle of) (the )?(spring|summer|fall|autumn|winter|new year|holidays?|christmas|thanksgiving|easter|tax(es| season| refund| return)?|year|month|january|february|march|april|may|june|july|august|september|october|november|december)\b/i
		],
		[
			"later",
			6,
			/\b(a |in )?(few|couple|couple of|several|\d{1,2}|two|three|four|six) (more )?(weeks?|months?)\b/i
		],
		[
			"later",
			5,
			/\b(insurance|adjuster|claim|refinanc\w+|home equity|heloc|loan)\b/i
		],
		[
			"later",
			6,
			/\b(getting|get|got|waiting (for|on)|have|expecting) .{0,14}\b(more|other) (bids?|quotes?|estimates?)\b(?!.{0,24}(\$|\d{4}|lower|less|cheaper))|\b(then|before) (i|we)('ll| will)? (decide|make (a|our|my|up))\b|\b(deciding|decide|decision|know more) (this|by|on|over|next|soon|tomorrow|after)\b|\bcheck with \w+/i
		],
		[
			"later",
			5,
			/\b(still|we'?re|i'?m|are|am) (deciding|thinking|considering|comparing|looking|getting (other|more|a few)|waiting|reviewing|weighing|mulling|undecided|shopping)\b|\b(haven'?t|have not|not) (decided|made (a|up|our|my)|had (a )?chance|looked|gotten to it|gotten around)\b/i
		],
		[
			"later",
			5,
			/\bneed (some |more |a (little|bit) (more )?)?time\b|\b(talk|discuss|run|check|go) (it |this |that )?(over )?(to|with|by|past) (my|the) (wife|husband|spouse|partner|board|landlord|son|daughter)\b|\b(get|getting) back to you\b|\blet you know\b|\bmaybe (later|some ?day|next)\b|\blater (on|this|in)\b/i
		],
		[
			"noted",
			5,
			/\b(got|received|have|seen|saw|found) (it|the (quote|estimate|email)|your (quote|estimate|email|note)|them|this)\b|\b(it )?(came|went) through\b|\bit (did|arrived|landed)\b/i
		],
		[
			"noted",
			4,
			/^\W*(ok(ay)?|great|perfect|got it|cool|alright|will do)?[\s,.!]*(thanks?( you)?|thank you|thx|ty|appreciate it|much appreciated)( so much| very much| a lot| again)?( dale)?\W*$/i
		],
		[
			"question",
			4,
			/\?/
		],
		[
			"question",
			3,
			/^\W*(does|do|is|are|can|could|what|how|when|who|which|will|would|did|if)\b/i
		],
		[
			"question",
			3,
			/\b(wondering|curious|quick question|a question|not sure (what|if|how|whether)|confus|unclear|don'?t understand|explain|clarify)\b/i
		]
	];
	var AUTO = /\bauto(matic|mated)?[- ]?(reply|response|responder)\b|\bout of (the )?office\b|\b(i am|i'm|we are|we're) (currently )?(away|out|on (leave|vacation|holiday|pto))\b.{0,120}\b(will|i'll|we'll) (respond|reply|return|get back|be back|answer)\b|\bthis (mailbox|inbox|address) is not monitored\b|\bno longer (with|employed)\b/is;
	var YES = /^\W*(yes|yep|yeah|yup|ya|sure|ok|okay|correct|we did|i did|it did|it is|we have)\b[\s,.!]*((we|i|it) (did|have|has|is|are|do)|please|sir|dale)?[\s,.!]*(it'?s (all )?done)?[\s,.!]*(thanks?( you)?|thank you)?\W*$/i;
	var NO = /^\W*(no|nope|nah|not yet|never did|didn'?t|haven'?t|we (never did|didn'?t|haven'?t)|still (leaking|need|needs|have|haven'?t|waiting|bad|there|looks))\b/i;
	/** What a bare yes or no means, given the question it answers. */
	var BARE = {
		new0: ["noted", "question"],
		new2: ["talk", "no"],
		wake0: ["other", "talk"],
		wake1: ["yes", "no"],
		back0: ["yes", "later"]
	};
	var YES_THEN = /^\W*(yes|yep|yeah|yup)\b[\s,.!]*((we|i|it) (did|have|has|is|are|do)\b)?(,? (it )?(came|got|went) through\b)?/i;
	function sort(raw, today, days = [
		1,
		2,
		3,
		4,
		5
	], asked) {
		const flat = ownWords(raw).replace(/\s+/g, " ").trim();
		if (!flat) return {
			kind: "unsure",
			because: "",
			backOn: ""
		};
		if (AUTO.test(flat)) return {
			kind: "auto",
			because: (flat.match(AUTO) || [""])[0].slice(0, 60),
			backOn: when(flat, today, days, 3)
		};
		const score = {}, why = {};
		for (const [kind, w, re] of RULES$1) {
			const m = flat.match(re);
			if (!m || !m[0].trim()) continue;
			score[kind] = Math.max(score[kind] || 0, w) + (score[kind] ? 1 : 0);
			if (!why[kind] || w > why[kind].w) why[kind] = {
				w,
				m: m[0].trim()
			};
		}
		const has = (k) => score[k] || 0;
		const say = (kind) => {
			if (kind !== "later") return {
				kind,
				because: tidy(why[kind]?.m || ""),
				backOn: ""
			};
			const t = timing(flat, today, days);
			return {
				kind,
				because: tidy(t.words || why.later?.m || ""),
				backOn: t.on
			};
		};
		if (has("stop") && !/\bstop by\b/i.test(flat)) return say("stop");
		const meant = asked && BARE[`${asked.track}${asked.step}`];
		if (meant) {
			const yes = YES.test(flat), no = !yes && NO.test(flat);
			const lead = yes ? null : flat.match(no ? NO : YES_THEN), rest = lead ? flat.slice(lead[0].length).replace(/^[\s,.!-]+/, "") : "";
			if (rest.length > 3) {
				const r = sort(rest, today, days);
				if (r.kind !== "unsure" && r.kind !== "noted") return r;
			}
			const kind = yes || lead && !no && !/^(but|except|only|if)\b/i.test(rest) ? meant[0] : no && (asked.track === "wake" && !asked.step || flat.length < 25) ? meant[1] : null;
			if (kind) return {
				kind,
				because: tidy(flat),
				backOn: kind === "later" ? when(flat, today, days) : ""
			};
		}
		if (has("no") && has("later") >= 6 && !has("other")) return say("later");
		if (has("other") >= 6 && !/\b(not|haven'?t|didn'?t|hasn'?t|never) (yet )?(gone?|went|chosen?|picked|hired|signed|found|decided|been|gotten|got|had|done)\b/i.test(flat)) return say("other");
		if (has("price") >= 6 && has("no") < 7) return say("price");
		if (has("no") >= 5) return say("no");
		if (has("yes") >= 5 && (has("later") < 7 || has("yes") > has("later")) && !(has("noted") && has("yes") < 7)) return say("yes");
		if (has("talk") >= 5 && has("later") < 6) return say("talk");
		if (has("later") >= 5) return say("later");
		if (has("noted") && !has("question")) return say("noted");
		if (has("talk")) return say("talk");
		if (has("question") >= 3) return say("question");
		if (has("price")) return say("price");
		return {
			kind: "unsure",
			because: "",
			backOn: ""
		};
	}
	var tidy = (s) => s === "?" ? "the question mark" : s.replace(/^[\s,.!?"]+|[\s,.!"]+$/g, "").slice(0, 70);
	var NUM = {
		a: 1,
		one: 1,
		couple: 2,
		"couple of": 2,
		two: 2,
		three: 3,
		few: 3,
		several: 4,
		four: 4,
		five: 5,
		six: 6
	};
	var MON = [
		"jan",
		"feb",
		"mar",
		"apr",
		"may",
		"jun",
		"jul",
		"aug",
		"sep",
		"oct",
		"nov",
		"dec"
	];
	/** The day to check back, worked out from what they wrote. Thirty days when they gave no hint. */
	var when = (text, today, days = [
		1,
		2,
		3,
		4,
		5
	], fallback = 30) => timing(text, today, days, fallback).on;
	function timing(text, today, days, fallback = 30) {
		const t = text.toLowerCase(), y = +today.slice(0, 4);
		const next = (m, d) => {
			const x = makeDay(y, m, d);
			return between(today, x) >= 5 ? x : makeDay(y + 1, m, d);
		};
		let m = null;
		const phrase = () => {
			if (!m) return "";
			const i = m.index || 0, lead = t.slice(0, i).match(/\b(in|after|until|till|by|around|this|next|before|over|come)( the| my| our)? $/)?.[0].length || 0;
			return text.slice(i - lead, i + m[0].length);
		};
		const at = (d, words = phrase()) => ({
			on: sendDay(between(today, d) < 3 ? addDays(today, 3) : d, { days }),
			words
		});
		const has = (re) => {
			m = t.match(re);
			return !!m;
		};
		if (m = t.match(/\b(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)\.? (\d{1,2})(?:st|nd|rd|th)?\b/)) return at(next(MON.indexOf(m[1].slice(0, 3)) + 1, Math.min(28, +m[2])));
		if ((m = t.match(/\b(early|mid|middle of|late|end of|beginning of|start of)?[- ]?(january|february|march|april|june|july|august|september|october|november|december)\b/)) || (m = t.match(/\b(in|until|till|til|after|around|early|mid|late|by|next|come) (jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)\b/))) {
			const how = m[1] || "", d = /mid/.test(how) ? 14 : /late|end|after/.test(how) ? 24 : 3;
			return at(next(MON.indexOf(m[2].slice(0, 3)) + 1, d));
		}
		if ((m = t.match(/\b(?:until|till|after|on|by|the week of|around) the (\d{1,2})(?:st|nd|rd|th)\b/)) && +m[1] >= 1 && +m[1] <= 28) {
			const mo = +today.slice(5, 7), x = makeDay(y, mo, +m[1]);
			return at(addDays(between(today, x) >= 1 ? x : makeDay(mo === 12 ? y + 1 : y, mo % 12 + 1, +m[1]), /until|till|after/.test(m[0]) ? 1 : 0));
		}
		if (m = t.match(/\b(couple of|couple|few|several|a|one|two|three|four|five|six|\d{1,2})(?: more| or (?:two|three|so))? (day|week|month)s?\b/)) {
			const n = NUM[m[1]] || +m[1] || 1;
			return at(addDays(today, m[2] === "day" ? n : m[2] === "week" ? n * 7 : n * 30));
		}
		if (has(/\bnext week\b/)) return at(addDays(today, 7));
		if (has(/\bnext month\b/)) return at(addDays(today, 30));
		if (has(/\bthanksgiving\b/)) return at(next(12, 1));
		if (has(/\b(holidays?|christmas|new year('?s)?)\b/)) return at(next(1, 6));
		if (has(/\btax(es)?\b/)) return at(next(/refund|return/.test(t) ? 3 : 4, 20));
		if (has(/\bspring\b|\bwarms? up\b|\bwarmer\b/)) return at(next(3, 15));
		if (has(/\bsummer\b/)) return at(next(/after/.test(t) ? 9 : 6, 8));
		if (has(/\b(in|this|next|until|the|come) (fall|autumn)\b/)) return at(next(9, 8));
		if (has(/\bwinter\b/)) return at(next(/after|over/.test(t) ? 3 : 12, 3));
		if (has(/\b(next|this) year\b/)) return at(makeDay(y + 1, 1, 12));
		if (has(/\b(insurance|adjuster|claim)\b/)) return at(addDays(today, 14));
		return at(addDays(today, fallback), "");
	}
	var KINDS = {
		yes: {
			is: "Wants to go ahead",
			does: "Follow-ups stop. They go to the top of your list so you can call today."
		},
		talk: {
			is: "Wants to talk",
			does: "Follow-ups stop and you get their number to call."
		},
		question: {
			is: "Asked a question",
			does: "Follow-ups stop. The question waits for you, because only you should answer it."
		},
		price: {
			is: "Talking about price",
			does: "Follow-ups stop. Headlap never haggles, so this one is yours."
		},
		later: {
			is: "Not yet",
			does: "Follow-ups stop and one message goes out when they said to try again."
		},
		noted: {
			is: "Only confirming",
			does: "They have the quote but have not decided, so the follow-ups carry on."
		},
		other: {
			is: "Went with someone else",
			does: "The quote closes and the reason goes in your results."
		},
		no: {
			is: "Not doing it",
			does: "The quote closes. Nothing more goes out."
		},
		stop: {
			is: "Asked you to stop",
			does: "Nothing goes to this address again, even if you add them later by mistake."
		},
		auto: {
			is: "Automatic reply",
			does: "It does not count as an answer. The next message waits until they are back."
		},
		unsure: {
			is: "Read this one yourself",
			does: "The words were not clear enough to act on, so nothing happens until you read it."
		}
	};
	// src/engine/state.ts
	var RULES = {
		company: "",
		owner: "",
		phone: "",
		address: "",
		gaps: [
			2,
			3,
			5,
			10
		],
		wake: [
			0,
			5,
			9
		],
		wakeAfter: 21,
		days: [
			1,
			2,
			3,
			4,
			5
		],
		from: "08:30",
		to: "17:30",
		perDay: 8,
		ask: "every",
		tone: "plain",
		grace: 7
	};
	var BACK = [0, 6];
	var start = (today, rules = {}) => ({
		v: 1,
		today,
		rules: {
			...RULES,
			...rules
		},
		quotes: [],
		messages: [],
		log: [],
		never: []
	});
	var money = (n) => `$${Math.round(n).toLocaleString("en-US")}`;
	var mail = (s) => s.trim().toLowerCase();
	var copy = (s) => structuredCloneSafe(s);
	/** Apps Script has no structuredClone. The state is plain data, so this is enough. */
	function structuredCloneSafe(x) {
		return JSON.parse(JSON.stringify(x));
	}
	function nextId(prefix, ids, from) {
		return prefix + (ids.reduce((m, id) => Math.max(m, +id.replace(/\D/g, "") || 0), from) + 1);
	}
	var note = (s, quote, type, text, on = s.today) => {
		s.log.push({
			on,
			quote,
			type,
			text
		});
	};
	var find = (s, id) => s.quotes.find((q) => q.id === id);
	var pending = (s, quote) => s.messages.find((m) => m.quote === quote && (m.state === "waiting" || m.state === "approved"));
	function makeQuote(d, s, source) {
		const sentOn = isDay(d.sentOn) && d.sentOn <= s.today ? d.sentOn : s.today;
		const lastOn = isDay(d.lastOn) && d.lastOn >= sentOn && d.lastOn <= s.today ? d.lastOn : sentOn;
		return {
			id: d.id || nextId("Q", s.quotes.map((q) => q.id), 1e3),
			name: d.name.trim(),
			email: mail(d.email || ""),
			phone: (d.phone || "").trim(),
			job: (d.job || "").trim(),
			street: (d.street || "").trim(),
			value: Math.max(0, Math.round(d.value || 0)),
			sentOn,
			extra: (d.extra || "").trim(),
			note: (d.note || "").trim(),
			status: "open",
			track: between(lastOn, s.today) >= s.rules.wakeAfter ? "wake" : "new",
			sent: 0,
			lastOn,
			holdUntil: "",
			backOn: "",
			closedOn: "",
			why: "",
			reply: null,
			source,
			thread: d.thread || ""
		};
	}
	/** The day the next message is due, or null when nothing more is planned. Never in the past. */
	function dueOn(q, s) {
		const { rules, today } = s;
		if (q.status === "later") return q.backOn ? sendDay(later(q.backOn, today), rules) : null;
		if (q.status !== "open" || q.sent >= steps(q.track, rules)) return null;
		const gap = (q.track === "new" ? rules.gaps : q.track === "wake" ? rules.wake : BACK)[q.sent] ?? 0;
		return sendDay(later(later(addDays(q.lastOn, gap), q.holdUntil), today), rules);
	}
	/** The days every remaining message would go out if nobody answered. Used to show the plan. */
	function ahead(q, s) {
		const out = [], x = { ...q };
		let today = s.today;
		for (let i = 0; i < 6; i++) {
			const d = dueOn(x, {
				today,
				rules: s.rules
			});
			if (!d) break;
			out.push(d);
			if (x.status === "later") {
				x.status = "open";
				x.track = "back";
				x.sent = 0;
			}
			x.sent++;
			x.lastOn = d;
			today = d;
		}
		return out;
	}
	/** When the message after this one would be ready if nobody answers, or null when this is the last. */
	function nextSay(q, m, s) {
		const day = sendDay(s.today, s.rules);
		return m.step + 1 >= m.of ? null : dueOn({
			...q,
			status: "open",
			track: m.track,
			sent: m.step + 1,
			lastOn: day,
			holdUntil: ""
		}, {
			today: day,
			rules: s.rules
		});
	}
	/** Morning run: closes what is finished, wakes what is due and writes today's messages. */
	function plan(state) {
		const s = copy(state);
		for (const q of s.quotes) {
			if (q.status === "later" && q.backOn && q.backOn <= s.today && !pending(s, q.id)) Object.assign(q, {
				status: "open",
				track: "back",
				sent: 0,
				holdUntil: ""
			});
			if (q.status === "open" && q.sent >= steps(q.track, s.rules) && !pending(s, q.id) && between(q.lastOn, s.today) >= s.rules.grace) {
				q.status = "quiet";
				q.closedOn = s.today;
				note(s, q.id, "quiet", "Closed. Every message went out and nobody answered.");
			}
		}
		for (const m of s.messages) {
			if (m.state !== "waiting" || m.edited || m.dueOn >= s.today) continue;
			const q = find(s, m.quote);
			if (q) Object.assign(m, write(q, m.step, s.rules, s.today));
		}
		if (sendDay(s.today, s.rules) !== s.today) return s;
		const made = s.messages.filter((m) => m.dueOn === s.today).length;
		const ready = s.quotes.filter((q) => !pending(s, q.id) && dueOn(q, s) === s.today && !(q.email && s.never.includes(q.email))).sort((a, b) => +(b.sent > 0) - +(a.sent > 0) || b.value - a.value);
		const room = Math.max(0, s.rules.perDay - made);
		const running = ready.filter((q) => q.sent > 0), fresh = ready.filter((q) => !q.sent).slice(0, Math.max(0, room - running.length));
		for (const q of [...running, ...fresh]) {
			const auto = s.rules.ask === "never" || s.rules.ask === "first" && q.sent > 0;
			s.messages.push({
				id: nextId("M", s.messages.map((m) => m.id), 0),
				quote: q.id,
				track: q.track,
				step: q.sent,
				...write(q, q.sent, s.rules, s.today),
				dueOn: s.today,
				state: auto && q.email ? "approved" : "waiting",
				sentOn: "",
				edited: false
			});
		}
		return s;
	}
	/** Call once a message has really gone out. */
	function sent(state, id, thread = "") {
		const s = copy(state), m = s.messages.find((x) => x.id === id), q = m && find(s, m.quote);
		if (!m || !q || m.state === "sent") return state;
		m.state = "sent";
		m.sentOn = s.today;
		q.sent = m.step + 1;
		q.lastOn = s.today;
		if (thread) q.thread = thread;
		note(s, q.id, m.via === "call" ? "called" : "sent", m.via === "call" ? "You called." : `Message ${m.step + 1} of ${m.of} sent.`);
		return s;
	}
	/** Moves to another day. The caller runs `plan` afterwards. */
	var setDay = (state, today) => ({
		...copy(state),
		today
	});
	var drop = (s, quote) => {
		for (const m of s.messages) if (m.quote === quote && (m.state === "waiting" || m.state === "approved")) m.state = "dropped";
	};
	function settle(s, q, kind, backOn) {
		q.closedOn = "";
		q.why = "";
		q.backOn = "";
		if (kind === "auto") {
			q.status = "open";
			q.holdUntil = backOn || addDays(s.today, 3);
			return;
		}
		if (kind === "noted") {
			q.status = "open";
			q.lastOn = s.today;
			return;
		}
		drop(s, q.id);
		q.lastOn = s.today;
		if (kind === "later") {
			q.status = "later";
			q.backOn = backOn || sendDay(addDays(s.today, 30), s.rules);
		} else if (kind === "other" || kind === "no") {
			q.status = "lost";
			q.closedOn = s.today;
			q.why = kind === "other" ? "Went with someone else" : "Not doing it";
		} else if (kind === "stop") {
			q.status = "stopped";
			q.closedOn = s.today;
			if (q.email && !s.never.includes(q.email)) s.never.push(q.email);
		} else q.status = "answered";
	}
	function act(state, a) {
		if (a.do === "approveAll") return state.messages.filter((m) => m.state === "waiting" && m.via === "email").reduce((s, m) => act(s, {
			do: "approve",
			id: m.id
		}), state);
		const s = copy(state);
		const m = "id" in a ? s.messages.find((x) => x.id === a.id) : void 0;
		const q = "quote" in a ? find(s, a.quote) : m ? find(s, m.quote) : void 0;
		if ("id" in a && (!m || !q)) return state;
		if ("quote" in a && !q) return state;
		switch (a.do) {
			case "approve":
				if (m.state !== "waiting") return state;
				if (a.body !== void 0 && a.body !== m.body) {
					m.body = a.body;
					m.edited = true;
				}
				if (a.subject !== void 0 && a.subject !== m.subject) {
					m.subject = a.subject;
					m.edited = true;
				}
				m.state = "approved";
				return s;
			case "unapprove":
				if (m.state !== "approved") return state;
				m.state = "waiting";
				return s;
			case "edit":
				Object.assign(m, {
					subject: a.subject,
					body: a.body,
					edited: true
				});
				return s;
			case "skip":
				m.state = "skipped";
				q.sent = m.step + 1;
				q.holdUntil = "";
				q.lastOn = later(q.lastOn, s.today);
				note(s, q.id, "skipped", `You skipped message ${m.step + 1} of ${m.of}.`);
				return s;
			case "called":
				if (a.text) return act(sent(s, m.id), {
					do: "hear",
					quote: q.id,
					text: a.text
				});
				return sent(s, m.id);
			case "win":
				drop(s, q.id);
				Object.assign(q, {
					status: "won",
					closedOn: s.today,
					lastOn: s.today,
					value: a.value ?? q.value,
					why: "",
					backOn: ""
				});
				note(s, q.id, "won", `Signed, ${money(q.value)}.`);
				return s;
			case "lose":
				drop(s, q.id);
				Object.assign(q, {
					status: "lost",
					closedOn: s.today,
					why: a.why,
					backOn: ""
				});
				note(s, q.id, "lost", `Closed. ${a.why}.`);
				return s;
			case "later":
				drop(s, q.id);
				Object.assign(q, {
					status: "later",
					backOn: sendDay(a.on, s.rules),
					closedOn: ""
				});
				note(s, q.id, "later", `You set this to come back ${soon(q.backOn, s.today)}.`);
				return s;
			case "stop":
				drop(s, q.id);
				Object.assign(q, {
					status: "stopped",
					closedOn: s.today,
					backOn: ""
				});
				note(s, q.id, "stopped", "You stopped the follow-ups.");
				return s;
			case "resume": {
				const done = q.sent >= steps(q.track, s.rules);
				Object.assign(q, {
					status: "open",
					closedOn: "",
					why: "",
					backOn: "",
					holdUntil: "",
					lastOn: s.today
				}, done ? {
					track: "back",
					sent: 1
				} : {});
				s.never = s.never.filter((e) => e !== q.email);
				note(s, q.id, "resumed", "You started the follow-ups again.");
				return s;
			}
			case "resort":
				if (!q.reply) return state;
				if (q.reply.kind === "stop" && a.kind !== "stop") s.never = s.never.filter((e) => e !== q.email);
				q.reply.kind = a.kind;
				settle(s, q, a.kind, a.kind === "later" ? sort(q.reply.text, s.today, s.rules.days).backOn : "");
				return s;
			case "hear": {
				const on = a.on && isDay(a.on) ? a.on : s.today;
				const last = [...s.messages].reverse().find((x) => x.quote === q.id && x.state === "sent");
				const r = sort(a.text, s.today, s.rules.days, last && {
					track: last.track,
					step: last.step === last.of - 1 && last.track === "new" ? 3 : last.step
				});
				q.reply = {
					on,
					kind: r.kind,
					text: a.text.trim(),
					because: r.because,
					after: q.sent
				};
				note(s, q.id, "reply", a.text.trim(), on);
				settle(s, q, r.kind, r.backOn);
				return s;
			}
			case "add":
				for (const d of a.quotes) {
					const fresh = makeQuote(d, s, a.source);
					if (!fresh.name || twin(s, fresh)) continue;
					if (fresh.email && s.never.includes(fresh.email)) {
						fresh.status = "stopped";
						fresh.closedOn = s.today;
					}
					s.quotes.push(fresh);
					note(s, fresh.id, "added", a.source === "sent mail" ? "Picked up from an email you sent." : "Added to the list.");
				}
				return s;
			case "change": {
				const set = { ...a.set };
				if (set.email !== void 0) set.email = mail(set.email);
				if (set.value !== void 0) set.value = Math.max(0, Math.round(Number(set.value) || 0));
				if (set.name !== void 0 && !set.name.trim()) delete set.name;
				Object.assign(q, set);
				for (const x of s.messages) if (x.quote === q.id && x.state === "waiting" && !x.edited) Object.assign(x, write(q, x.step, s.rules, s.today));
				return s;
			}
			case "remove": {
				const gone = new Set(a.quotes);
				s.quotes = s.quotes.filter((x) => !gone.has(x.id));
				s.messages = s.messages.filter((x) => !gone.has(x.quote));
				s.log = s.log.filter((x) => !gone.has(x.quote));
				return s;
			}
			case "restore":
				for (const old of a.quotes) {
					const i = s.quotes.findIndex((x) => x.id === old.id);
					if (i < 0) continue;
					if (s.messages.filter((x) => x.quote === old.id && x.state === "sent" && a.messages.some((y) => y.id === x.id && y.state !== "sent")).length) continue;
					s.quotes[i] = old;
					const mine = a.messages.filter((x) => x.quote === old.id);
					s.messages = s.messages.map((x) => mine.find((y) => y.id === x.id) || x);
					if (old.status !== "stopped") s.never = s.never.filter((e) => e !== old.email);
					note(s, old.id, "undone", "You took that back.");
				}
				return s;
			case "rules":
				s.rules = tidyRules({
					...s.rules,
					...a.rules
				});
				for (const x of s.messages) {
					if (x.state !== "waiting" || x.edited) continue;
					const about = find(s, x.quote);
					if (about) Object.assign(x, write(about, Math.min(x.step, steps(x.track, s.rules) - 1), s.rules, s.today));
				}
				return s;
		}
	}
	/** The same customer and job twice would mean two sets of messages. */
	var twin = (s, d) => s.quotes.find((q) => d.email && q.email === mail(d.email) && (theJob(q.job) === theJob(d.job) || !d.job) || q.name.toLowerCase() === d.name.toLowerCase() && q.value === d.value && theJob(q.job) === theJob(d.job));
	function tidyRules(r) {
		const n = (x, lo, hi, or) => {
			const v = Math.round(Number(x));
			return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : or;
		};
		const list = (x, lo, or) => {
			const v = (Array.isArray(x) ? x : []).map((g) => n(g, lo, 90, lo)).slice(0, 4);
			return v.length ? v : or;
		};
		const time = (x, or) => /^([01]\d|2[0-3]):[0-5]\d$/.test(x) ? x : or;
		const days = [...new Set((r.days || []).map(Number).filter((d) => d >= 0 && d <= 6))].sort();
		const from = time(r.from, RULES.from), to = time(r.to, RULES.to);
		return {
			company: String(r.company || "").slice(0, 60),
			owner: String(r.owner || "").slice(0, 40),
			phone: String(r.phone || "").slice(0, 30),
			address: String(r.address || "").replace(/\s+/g, " ").trim().slice(0, 140),
			gaps: list(r.gaps, 1, RULES.gaps),
			wake: list(r.wake, 0, RULES.wake).slice(0, 3),
			wakeAfter: n(r.wakeAfter, 7, 365, RULES.wakeAfter),
			days: days.length ? days : RULES.days,
			from: from < to ? from : RULES.from,
			to: from < to ? to : RULES.to,
			perDay: n(r.perDay, 1, 60, RULES.perDay),
			ask: [
				"every",
				"first",
				"never"
			].includes(r.ask) ? r.ask : "every",
			tone: [
				"plain",
				"warm",
				"short"
			].includes(r.tone) ? r.tone : "plain",
			grace: n(r.grace, 2, 60, RULES.grace)
		};
	}
	var HOT = {
		yes: 0,
		talk: 1,
		price: 2,
		question: 3,
		unsure: 4
	};
	function todo(s) {
		const replies = s.quotes.filter((q) => q.status === "answered" && q.reply).sort((a, b) => (HOT[a.reply.kind] ?? 5) - (HOT[b.reply.kind] ?? 5) || b.value - a.value);
		const waiting = s.messages.filter((m) => m.state === "waiting").map((m) => ({
			type: "message",
			message: m,
			quote: find(s, m.quote)
		})).filter((x) => x.quote);
		return [...replies.map((quote) => ({
			type: "reply",
			quote
		})), ...waiting.sort((a, b) => b.quote.value - a.quote.value)];
	}
	/** One line on where a quote stands, in the owner's words. */
	function standing(q, s) {
		const p = pending(s, q.id), first = firstName(q.name);
		if (q.status === "answered") return q.reply ? {
			yes: "Wants to go ahead",
			talk: "Wants to talk",
			price: "Talking about price",
			question: "Asked a question",
			unsure: "Wrote back"
		}[q.reply.kind] || "Wrote back" : "Wrote back";
		if (q.status === "won") return `Signed ${soonPast(q.closedOn, s.today)}`;
		if (q.status === "lost") return q.why || "Closed";
		if (q.status === "stopped") return "Follow-ups stopped";
		if (q.status === "quiet") return "Never answered";
		if (q.status === "later") return `Back ${soon(q.backOn, s.today)}`;
		if (p?.state === "approved") return p.via === "call" ? "Call today" : "Going out now";
		if (p) return p.via === "call" ? `Call ${first === "there" ? "" : first}`.trim() : "Ready for you to approve";
		const d = dueOn(q, s);
		if (!d) return "Waiting for an answer";
		if (d === s.today) return q.sent ? "Next message goes out today" : "In line for its first message";
		return `Message ${q.sent + 1} goes ${soon(d, s.today) === "tomorrow" ? "tomorrow" : `on ${soon(d, s.today)}`}`;
	}
	var soonPast = (d, today) => !d || d === today ? "today" : between(d, today) === 1 ? "yesterday" : `${between(d, today)} days ago`;
	// src/engine/numbers.ts
	var sum = (l) => l.reduce((a, q) => a + q.value, 0);
	var REAL = [
		"yes",
		"talk",
		"question",
		"price",
		"later",
		"other",
		"no",
		"stop",
		"unsure"
	];
	var answeredFor = (q) => q.reply && REAL.includes(q.reply.kind) || q.status === "won" || q.status === "lost";
	function numbers(s) {
		const by = (f) => {
			const l = s.quotes.filter(f);
			return {
				n: l.length,
				value: sum(l)
			};
		};
		const live = by((q) => [
			"open",
			"answered",
			"later"
		].includes(q.status));
		const sentMessages = s.messages.filter((m) => m.state === "sent");
		return {
			all: by(() => true),
			live,
			cold: by((q) => q.status === "open" && between(q.lastOn, s.today) >= 14),
			answered: by(answeredFor),
			won: by((q) => q.status === "won"),
			talking: by((q) => q.status === "answered"),
			later: by((q) => q.status === "later"),
			elsewhere: by((q) => q.status === "lost" && q.why === "Went with someone else"),
			no: by((q) => q.status === "lost" && q.why !== "Went with someone else"),
			stopped: by((q) => q.status === "stopped"),
			quiet: by((q) => q.status === "quiet"),
			open: by((q) => q.status === "open"),
			sent: sentMessages.length,
			/** Fifteen seconds to read and approve one message. */
			minutes: Math.round(sentMessages.filter((m) => m.via === "email").length * 15 / 60),
			/** Which follow-up got the answer. */
			byStep: [
				1,
				2,
				3,
				4
			].map((n) => s.quotes.filter((q) => q.reply && REAL.includes(q.reply.kind) && Math.min(4, q.reply.after) === n).length)
		};
	}
	/** The Monday email. Returned as text and as simple HTML that any mail app shows properly. */
	function weekly(s) {
		const from = addDays(s.today, -7), n = numbers(s);
		const inWeek = (t) => s.log.filter((e) => e.type === t && e.on > from && e.on <= s.today);
		const sent = inWeek("sent").length, replies = inWeek("reply").length;
		const wins = inWeek("won").map((e) => find(s, e.quote)).filter(Boolean);
		const need = todo(s).slice(0, 6);
		const subject = wins.length ? `${wins.length} signed last week, worth ${money(sum(wins))}` : replies ? `${replies} ${replies === 1 ? "person" : "people"} wrote back last week` : `Your quotes this week`;
		const lines = [
			`${sent} ${sent === 1 ? "message" : "messages"} went out and ${replies ? `${replies} ${replies === 1 ? "person" : "people"}` : "nobody"} wrote back.`,
			wins.length ? `Signed: ${wins.map((q) => `${q.name}, ${money(q.value)}`).join("; ")}.` : "Nothing signed last week.",
			`${n.live.n} quotes are still open, worth ${money(n.live.value)}.`
		];
		const list = need.map((t) => t.type === "reply" ? `${t.quote.name}: ${t.quote.reply.text.replace(/\s+/g, " ").slice(0, 90)}` : `${t.quote.name}: message ${t.message.step + 1} of ${t.message.of} is ready to approve`);
		return {
			subject,
			range: `${short(addDays(from, 1))} to ${short(s.today)}`,
			lines,
			list,
			day: dated(s.today)
		};
	}
	/** The short morning email. Null when nothing needs the owner, so it never becomes noise. */
	function morning(s) {
		const t = todo(s);
		if (!t.length) return null;
		const replies = t.filter((x) => x.type === "reply"), ready = t.length - replies.length;
		const people = (n) => n === 1 ? "1 person is" : `${n} people are`;
		return {
			subject: [replies.length && `${people(replies.length)} waiting to hear from you`, ready && `${ready} ${ready === 1 ? "message" : "messages"} to approve`].filter(Boolean).join(", "),
			lines: replies.map((x) => `${x.quote.name}, ${theJob(x.quote.job).replace(/^the /, "")}, ${money(x.quote.value)}. "${x.quote.reply.text.replace(/\s+/g, " ").slice(0, 120)}"${x.quote.phone ? ` ${x.quote.phone}` : ""}`),
			ready
		};
	}
	var spoken = (q, s) => `${firstName(q.name)}, ${theJob(q.job).replace(/^the /, "")}, quoted ${long(q.sentOn)}${q.backOn ? `, back ${soon(q.backOn, s.today)}` : ""}`;
	// src/engine/read.ts
	var FIELDS = {
		name: "Customer",
		value: "Amount",
		sentOn: "Date sent",
		email: "Email",
		phone: "Phone",
		job: "Job",
		street: "Address",
		lastOn: "Last contact",
		extra: "What the price includes",
		note: "Private note"
	};
	var HEAD = [
		["first", /^first( ?name)?$|^given name$/],
		["last", /^last( ?name)?$|^surname$|^family name$/],
		["email", /e-?mail/],
		["phone", /phone|mobile|cell|^tel/],
		["lastOn", /last (contact|touch|follow|activity|call|reply)|followed up|^contacted/],
		["extra", /includes?|extras?|inclusions/],
		["note", /notes?|comments?|remarks/],
		["status", /status|stage|outcome|result/],
		["sentOn", /date|sent|created|quoted on|estimate on|issued/],
		["value", /amount|total|price|value|cost|\$|quote ?(amt|total)|^quote$|^estimate$|^bid$|subtotal/],
		["street", /address|street|site|location|property/],
		["job", /job|work|project|title|description|service|scope|type|line item|^for$/],
		["name", /name|customer|client|contact|homeowner|lead|^who$|company/]
	];
	function cells(text) {
		const t = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
		const first = t.split("\n").find((l) => l.trim()) || "";
		const count = (d) => first.split(d).length - 1;
		const sep = count("	") ? "	" : count(";") > count(",") ? ";" : count("|") > count(",") ? "|" : ",";
		const rows = [];
		let row = [], cell = "", quoted = false;
		const push = () => {
			row.push(cell.trim());
			cell = "";
		};
		for (let i = 0; i < t.length; i++) {
			const c = t[i];
			if (quoted) {
				if (c === "\"" && t[i + 1] === "\"") {
					cell += "\"";
					i++;
				} else if (c === "\"") quoted = false;
				else cell += c;
			} else if (c === "\"" && !cell.trim()) {
				quoted = true;
				cell = "";
			} else if (c === sep && !(sep === "," && /\$\s?\d{1,3}(,\d{3})*$/.test(cell) && /^\d{3}(\D|$)/.test(t.slice(i + 1, i + 5)))) push();
			else if (c === "\n") {
				push();
				rows.push(row);
				row = [];
			} else cell += c;
		}
		push();
		rows.push(row);
		return rows.filter((r) => r.some(Boolean));
	}
	function amount(s) {
		const m = s.replace(/\s/g, "").match(/\(?-?[$£€]?(\d[\d,.]*)(k)?/i);
		if (!m) return 0;
		let n = m[1];
		if (/,\d{2}$/.test(n) && !/\.\d/.test(n.slice(-4))) n = n.replace(/\./g, "").replace(/,(\d{2})$/, ".$1");
		const v = parseFloat(n.replace(/,/g, ""));
		return Math.round(m[2] ? v * 1e3 : v) || 0;
	}
	/** Reads the date formats people really have: 2026-12-30, 12/30/26, 30/12/2026, Dec 30, 30 Dec 2026, Excel day numbers. */
	function readDay(raw, today, dayFirst = false) {
		const s = raw.trim().replace(/(\d)(st|nd|rd|th)\b/gi, "$1");
		let m;
		const y = +today.slice(0, 4);
		const year = (t) => !t ? 0 : t.length <= 2 ? 2e3 + +t : +t;
		const past = (mo, d, yr) => {
			if (mo < 1 || mo > 12 || d < 1 || d > 31) return "";
			const x = makeDay(yr || y, mo, d);
			const fixed = !yr && x > today ? makeDay(y - 1, mo, d) : x;
			return isDay(fixed) && +fixed.slice(5, 7) === mo ? fixed : "";
		};
		if (m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/)) return past(+m[2], +m[3], +m[1]);
		if (m = s.match(/^(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?(?=\D|$)/) || s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{2,4})(?=\D|$)/)) {
			const [a, b] = [+m[1], +m[2]];
			return a > 12 || dayFirst && b <= 12 ? past(b, a, year(m[3])) : past(a, b, year(m[3]));
		}
		const mon = (t) => MONTHS.findIndex((x) => x.toLowerCase().startsWith(t.toLowerCase().slice(0, 3))) + 1;
		if ((m = s.match(/(?:^|\s|,)([a-z]{3,9})\.? (\d{1,2})(?!\d)(?:,? (\d{4}))?/i)) && mon(m[1])) return past(mon(m[1]), +m[2], year(m[3]));
		if ((m = s.match(/^(\d{1,2})[ -]([a-z]{3,9})\.?(?:[ -](\d{2,4}))?/i)) && mon(m[2])) return past(mon(m[2]), +m[1], year(m[3]));
		if (/^\d{5}(\.\d+)?$/.test(s) && +s > 4e4 && +s < 6e4) return makeDay(1899, 12, 30 + Math.floor(+s));
		return "";
	}
	var looks = {
		email: (s) => /^\S+@\S+\.\S+$/.test(s),
		phone: (s) => /^[+()\d][\d\s().+-]{8,18}$/.test(s) && s.replace(/\D/g, "").length >= 10,
		money: (s) => /^[$£€]\s?\d/.test(s) || /^\d{1,3}(,\d{3})+(\.\d\d)?$/.test(s) || /^\d{3,6}(\.\d\d)?$/.test(s) || /^\d+(\.\d+)?k$/i.test(s),
		street: (s) => /^\d+\s+\S+/.test(s) && /[a-z]{3}/i.test(s) && !/^\d+\s*(ft|sq|square|k)\b/i.test(s)
	};
	function guess(table, today) {
		const width = Math.max(...table.map((r) => r.length));
		const share = (i, f) => {
			const c = table.map((r) => r[i] || "").filter(Boolean);
			return c.length ? c.filter(f).length / c.length : 0;
		};
		const out = Array(width).fill(null), used = /* @__PURE__ */ new Set();
		const take = (field, f, min = .6) => {
			if (used.has(field)) return;
			let best = -1, top = min;
			for (let i = 0; i < width; i++) if (!out[i]) {
				const v = share(i, f);
				if (v >= top && (best < 0 || v > top)) {
					best = i;
					top = v;
				}
			}
			if (best >= 0) {
				out[best] = field;
				used.add(field);
			}
		};
		take("email", looks.email);
		take("phone", looks.phone);
		take("sentOn", (s) => !!readDay(s, today) && !/^\d{3,6}$/.test(s));
		take("value", looks.money);
		take("street", looks.street);
		const words = (s) => /[a-z]{2}/i.test(s);
		take("name", words);
		take("job", words);
		take("note", words);
		return out;
	}
	var DONE = /\b(won|sold|signed|approved|accepted|complete|completed|paid|invoiced|lost|declined|rejected|cancel\w*|dead|closed|archived)\b/i;
	function read(text, today, choose) {
		const all = cells(text);
		if (!all.length) return {
			rows: [],
			left: [],
			columns: [],
			headers: [],
			table: [],
			hasHeader: false
		};
		const head = all[0].map((h) => {
			const k = h.toLowerCase().replace(/[_*:]+/g, " ").trim();
			return k && k.length < 40 && !looks.email(k) && !looks.money(h) ? HEAD.find(([, re]) => re.test(k))?.[0] || null : null;
		});
		const hasHeader = all.length > 1 && head.filter(Boolean).length >= Math.min(2, all[0].filter(Boolean).length) && !all[0].some((c) => looks.email(c) || /^\$?\d/.test(c) || looks.phone(c));
		const table = hasHeader ? all.slice(1) : all;
		const seen = /* @__PURE__ */ new Set();
		const columns = choose || (hasHeader ? head.map((f) => f && !seen.has(f) ? (seen.add(f), f) : null) : guess(table, today));
		if (hasHeader && !choose) {
			const g = guess(table, today);
			const need = [
				"name",
				"value",
				"sentOn",
				"email",
				"phone",
				"job"
			];
			if (!seen.has("first")) {
				for (const f of need) if (!seen.has(f)) {
					const i = g.indexOf(f);
					if (i >= 0 && !columns[i] && f !== "job") {
						columns[i] = f;
						seen.add(f);
					}
				}
			}
		}
		const at = (r, f) => {
			const i = columns.indexOf(f);
			return i >= 0 ? (r[i] || "").trim() : "";
		};
		const dates = table.map((r) => at(r, "sentOn"));
		const dayFirst = dates.some((d) => {
			const m = d.match(/^(\d{1,2})[/.-](\d{1,2})[/.-]/);
			return !!m && +m[1] > 12;
		}) && !dates.some((d) => {
			const m = d.match(/^(\d{1,2})[/.-](\d{1,2})[/.-]/);
			return !!m && +m[2] > 12;
		});
		const rows = [], left = [];
		table.forEach((r, i) => {
			const line = i + (hasHeader ? 2 : 1);
			const name = (at(r, "name") || [at(r, "first"), at(r, "last")].filter(Boolean).join(" ")).replace(/^([\p{L}'’ .-]+),\s*([\p{L}'’ .&-]+)$/u, (all, a, b) => /^(llc|inc|ltd|corp|co)\b/i.test(b) ? all : `${b} ${a}`).slice(0, 80);
			const text = r.filter(Boolean).join(", ").slice(0, 80);
			if (!name) return void left.push({
				line,
				text,
				why: "No customer name"
			});
			if (/^(sub)?total\b/i.test(name)) return void left.push({
				line,
				text,
				why: "Looks like a total"
			});
			if (DONE.test(at(r, "status"))) return void left.push({
				line,
				text,
				why: `Already ${at(r, "status").toLowerCase()}`
			});
			const sentOn = readDay(at(r, "sentOn"), today, dayFirst), lastOn = readDay(at(r, "lastOn"), today, dayFirst);
			const email = looks.email(at(r, "email")) ? at(r, "email").toLowerCase() : "";
			const value = amount(at(r, "value"));
			const draft = {
				name,
				email,
				value,
				phone: at(r, "phone").slice(0, 30),
				job: at(r, "job").slice(0, 60),
				street: at(r, "street").split(/,|\n/)[0].slice(0, 60),
				extra: at(r, "extra").slice(0, 120),
				note: at(r, "note").slice(0, 300),
				...sentOn ? { sentOn } : {},
				...lastOn ? { lastOn } : {}
			};
			rows.push({
				line,
				draft,
				missing: [
					...!email ? ["email"] : [],
					...!value ? ["value"] : [],
					...!sentOn ? ["sentOn"] : []
				]
			});
		});
		return {
			rows,
			left,
			columns,
			headers: hasHeader ? all[0] : [],
			table,
			hasHeader
		};
	}
	/**
	* Spots a quote in the owner's Sent folder, so nobody has to type it in.
	* It has to be called a quote (or estimate, proposal, bid) and either carry a file or name a price.
	*/
	function fromSentMail(m) {
		const to = m.to.split(",")[0].trim();
		const at = to.match(/^"?([^"<]*?)"?\s*<([^>]+)>$/) || [
			null,
			"",
			to
		];
		const email = String(at[2]).toLowerCase().trim();
		if (!looks.email(email) || /no-?reply|noreply|support@|info@google|notifications?@/.test(email)) return null;
		if (/^(re|fwd?|aw):/i.test(m.subject.trim())) return null;
		const QUOTE = /\b(quote|quotation|estimate|proposal|bid)\b/i;
		const files = (m.files || []).join(" ");
		if (!QUOTE.test(m.subject) && !QUOTE.test(files.replace(/[_-]/g, " "))) return null;
		const prices = [...m.body.matchAll(/\$\s?(\d{1,3}(?:,\d{3})+|\d{3,6})(?:\.\d\d)?/g)].map((x) => amount(x[0]));
		const total = m.body.match(/\btotal\b[^$\d]{0,20}\$?\s?(\d{1,3}(?:,\d{3})+|\d{3,6})/i);
		const value = total ? amount(total[1]) : prices.length ? Math.max(...prices) : 0;
		if (!value && !/\.pdf\b/i.test(files)) return null;
		const job = m.subject.replace(/\b(your|our|the|a|an)\b/gi, " ").replace(QUOTE, " ").replace(/\b(for|from|re|regarding|on|#?\d+|roofing|company|llc|inc)\b/gi, " ").replace(/[^\p{L}\d\s&/'-]/gu, " ").replace(/\s+/g, " ").trim();
		const hello = m.body.match(/^\s*(?:hi|hello|hey|dear)\s+([\p{L}'’.& -]{2,40}?)\s*[,!\n-]/iu);
		return {
			name: String(at[1] || "").trim() || (hello ? hello[1].trim() : "") || email.split("@")[0].replace(/[._\d]+/g, " ").trim(),
			email,
			value,
			job: /[a-z]{3}/i.test(job) ? job.slice(0, 60) : "",
			sentOn: m.on,
			thread: m.thread || ""
		};
	}
	exports.FIELDS = FIELDS;
	exports.KINDS = KINDS;
	exports.MONTHS = MONTHS;
	exports.RULES = RULES;
	exports.STOP_LINE = STOP_LINE;
	exports.TIPS = TIPS;
	exports.WEEKDAYS = WEEKDAYS;
	exports.act = act;
	exports.addDays = addDays;
	exports.ago = ago;
	exports.ahead = ahead;
	exports.amount = amount;
	exports.answeredFor = answeredFor;
	exports.between = between;
	exports.cells = cells;
	exports.dated = dated;
	exports.dueOn = dueOn;
	exports.find = find;
	exports.firstName = firstName;
	exports.fromSentMail = fromSentMail;
	exports.holiday = holiday;
	exports.isDay = isDay;
	exports.later = later;
	exports.long = long;
	exports.makeDay = makeDay;
	exports.makeQuote = makeQuote;
	exports.money = money;
	exports.morning = morning;
	exports.nextSay = nextSay;
	exports.numbers = numbers;
	exports.onWhen = onWhen;
	exports.ownWords = ownWords;
	exports.pending = pending;
	exports.plan = plan;
	exports.problems = problems;
	exports.read = read;
	exports.readDay = readDay;
	exports.sendDay = sendDay;
	exports.sent = sent;
	exports.setDay = setDay;
	exports.short = short;
	exports.signature = signature;
	exports.smallPrint = smallPrint;
	exports.soon = soon;
	exports.sort = sort;
	exports.spoken = spoken;
	exports.standing = standing;
	exports.start = start;
	exports.steps = steps;
	exports.theJob = theJob;
	exports.tidyRules = tidyRules;
	exports.todo = todo;
	exports.trade = trade;
	exports.twin = twin;
	exports.weekday = weekday;
	exports.weekly = weekly;
	exports.when = when;
	exports.write = write;
	return exports;
})({});
