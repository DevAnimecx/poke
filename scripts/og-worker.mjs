/** Worker thread for scripts/gen-og.mjs — rasterises a batch of SVG cards with resvg. */
import { parentPort, workerData } from 'node:worker_threads';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { Resvg } from '@resvg/resvg-js';

let count = 0;
for (const task of workerData.tasks) {
	mkdirSync(dirname(task.outPath), { recursive: true });
	const resvg = new Resvg(task.svg, {
		fitTo: { mode: 'width', value: task.width ?? 1200 },
		font: { loadSystemFonts: false }
	});
	writeFileSync(task.outPath, resvg.render().asPng());
	count++;
}
parentPort.postMessage({ count });
