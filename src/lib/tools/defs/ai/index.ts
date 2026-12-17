import { defineTool } from '../../engine';

/* ------------------------------------------------------------------ */
/*  Text Summarizer — extractive (TextRank-style), zero model download  */
/* ------------------------------------------------------------------ */

const STOP = new Set(('a,about,above,after,again,against,all,am,an,and,any,are,aren\'t,as,at,be,because,been,before,being,below,between,both,but,by,can\'t,cannot,could,couldn\'t,did,didn\'t,do,does,doesn\'t,doing,don\'t,down,during,each,few,for,from,further,had,hadn\'t,has,hasn\'t,have,haven\'t,having,he,he\'d,he\'ll,he\'s,her,here,here\'s,hers,herself,him,himself,his,how,how\'s,i,i\'d,i\'ll,i\'m,i\'ve,if,in,into,is,isn\'t,it,it\'s,its,itself,let\'s,me,more,most,mustn\'t,my,myself,no,nor,not,of,off,on,once,only,or,other,ought,our,ours,ourselves,out,over,own,same,shan\'t,she,she\'d,she\'ll,she\'s,should,shouldn\'t,so,some,such,than,that,that\'s,the,their,theirs,them,themselves,then,there,there\'s,these,they,they\'d,they\'ll,they\'re,they\'ve,this,those,through,to,too,under,until,up,very,was,wasn\'t,we,we\'d,we\'ll,we\'re,we\'ve,were,weren\'t,what,what\'s,when,when\'s,where,where\'s,which,while,who,who\'s,whom,why,why\'s,with,won\'t,would,wouldn\'t,you,you\'d,you\'ll,you\'re,you\'ve,your,yours,yourself,yourselves,also,will,just,may,might,one,two,us').split(','));

function words(s: string): string[] {
	return s.toLowerCase().match(/[a-zà-ÿ0-9']+/g) ?? [];
}

function splitSentences(text: string): string[] {
	// Split on sentence punctuation, keeping the punctuation. Handles common abbreviations poorly — fine for summarization.
	return text
		.replace(/\s+/g, ' ')
		.split(/(?<=[.!?])\s+(?=[A-Z0-9"'“”‘’(])|(?<=[।!?])\s*/u)
		.map((s) => s.trim())
		.filter((s) => s.length > 12);
}

export const textSummarize = defineTool({
	slug: 'text-summarize',
	name: 'Summarize Text',
	category: 'ai',
	tagline: 'Pick out the most important sentences — a fast, private abstract-free summary.',
	description: 'Summarize any text in your browser. Extractive summary: ranks sentences by word importance — no upload, no signup, no model download.',
	answer: "Poke's Text Summarizer builds a summary entirely in your browser by scoring each sentence against the document's most important words (a classic extraction method) and returning the top-scoring sentences in their original order. No language model, no downloads, nothing uploaded — instant and free.",
	keywords: ['summarize text', 'text summarizer', 'summary generator', 'condense text', 'article summary'],
	input: { mode: 'text', label: 'Paste text to summarize', placeholder: 'Paste an article, report or long note…' },
	options: [
		{ id: 'ratio', label: 'Summary length (% of sentences)', type: 'range', default: 25, min: 5, max: 60, step: 5 },
		{ id: 'bullets', label: 'Format as bullet list', type: 'checkbox', default: true }
	],
	related: ['word-count', 'text-diff', 'markdown-to-html', 'text-compare'],
	faq: [
		{ q: 'How does it work without AI?', a: 'It uses an extractive method: word frequencies decide which words carry the document\'s topic, each sentence is scored by the topic words it contains (with a penalty for very long sentences), and the best sentences are kept in their original order. So every sentence in the summary is copied verbatim from your text.' },
		{ q: 'Is this an abstractive summary like ChatGPT?', a: 'No — it selects the most representative sentences rather than rewriting them. It runs instantly with zero model downloads. For true rewriting you would need a language model of hundreds of megabytes to gigabytes; Poke keeps this tool free and private instead.' },
		{ q: 'Any tips for better results?', a: 'Feed clean paragraphs with proper punctuation. Very long documents work best at 10–20%; short notes at 30–50%.' }
	],
	async run({ text, options }) {
		const src = text.trim();
		if (!src) throw new Error('Paste some text first.');
		if (src.length < 200) throw new Error('This text is too short to summarize meaningfully — paste at least a few paragraphs (200+ characters).');
		const sents = splitSentences(src);
		if (sents.length < 3) throw new Error('Could not find at least three sentences to summarize — check the punctuation in your text.');
		// word frequencies over non-stopwords
		const freq = new Map<string, number>();
		for (const w of words(src)) {
			if (STOP.has(w) || w.length < 3) continue;
			freq.set(w, (freq.get(w) ?? 0) + 1);
		}
		const maxFreq = Math.max(1, ...freq.values());
		const scores = sents.map((s, i) => {
			const ws = words(s).filter((w) => !STOP.has(w) && w.length >= 3);
			if (!ws.length) return { i, score: 0 };
			let sum = 0;
			for (const w of ws) sum += (freq.get(w) ?? 0) / maxFreq;
			const lenPenalty = ws.length > 40 ? 0.82 : 1;
			const positionBonus = i === 0 ? 1.25 : i === 1 ? 1.08 : 1;
			return { i, score: (sum / Math.sqrt(ws.length)) * lenPenalty * positionBonus };
		});
		const ratio = Math.min(0.6, Math.max(0.05, (Number(options.ratio) || 25) / 100));
		const keep = Math.max(1, Math.round(sents.length * ratio));
		const top = [...scores].sort((a, b) => b.score - a.score).slice(0, keep).sort((a, b) => a.i - b.i);
		const summary = top.map((t) => sents[t.i]).join(options.bullets ? '\n' : ' ');
		const out = options.bullets ? top.map((t) => `• ${sents[t.i]}`).join('\n') : summary;
		const wordsIn = words(src).length;
		const wordsOut = words(summary).length;
		const readingMins = Math.max(0.1, Math.round((wordsOut / 220) * 10) / 10);
		return {
			text: out,
			artifacts: [{ name: 'summary.txt', blob: new Blob([out], { type: 'text/plain' }), kind: 'text' }],
			stats: [
				{ label: 'Sentences', value: `${top.length} of ${sents.length} kept` },
				{ label: 'Words', value: `${wordsIn.toLocaleString()} → ${wordsOut.toLocaleString()} (${Math.round((wordsOut / Math.max(1, wordsIn)) * 100)}%)` },
				{ label: 'Reading time', value: `≈ ${readingMins} min` }
			],
			note: `Extractive summary — sentences are kept verbatim. ~${Math.round((1 - ratio) * 100)}% shorter.`
		};
	}
});

