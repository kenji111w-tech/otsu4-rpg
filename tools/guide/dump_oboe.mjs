// js/oboe.js の表（TABLES）と、分野ごとの「まちがえやすい」（TIP）を JSON にして出す
import fs from 'fs';
const src = fs.readFileSync(new URL('../../js/oboe.js', import.meta.url), 'utf8') + '\nexport const __TIP = TIP; export const __OTHER = (typeof OTHER !== "undefined" ? OTHER : []);';
const tmp = new URL('./_oboe_tmp.mjs', import.meta.url); fs.writeFileSync(tmp, src);
const m = await import(tmp.href); fs.unlinkSync(tmp);
process.stdout.write(JSON.stringify({ tables: m.TABLES, tip: m.__TIP, other: m.__OTHER }));
