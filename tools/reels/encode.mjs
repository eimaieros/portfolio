// node tools/reels/encode.mjs <frames dir> <output prefix> [crf]
// For frames made outside record.mjs, such as the Rock in Rio pan (rir.py).
import { encode } from './rec.mjs';

const [dir, out, crf = '23'] = process.argv.slice(2);
if (!dir || !out) {
  console.error('usage: node tools/reels/encode.mjs <frames dir> <output prefix> [crf]');
  process.exit(1);
}
encode(dir, out, { crf: Number(crf) });
console.log(`${out}-1280.mp4, ${out}-1600.mp4`);
