// Builds index.html from the parts in src/ (in name order) and checks the script for syntax errors.
import fs from 'fs'; import path from 'path'; import { execFileSync } from 'child_process';
const dir = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..'), src = path.join(dir, 'src');
const parts = fs.readdirSync(src).filter(f => /^\d\d-.*\.(js|html)$/.test(f)).sort();
let head = '', js = '';
for (const f of parts) { const t = fs.readFileSync(path.join(src, f), 'utf8').replace(/\r\n/g, '\n'); if (f.endsWith('.html')) head += t; else js += '\n// ===== ' + f + ' =====\n' + t; }
const tail = '\n/*__DEVHOOK__*/\n}\n</script>\n</body>\n</html>\n';
const out = head + js + tail;
fs.writeFileSync(path.join(dir, 'index.html'), out);
// syntax check: the module body as a plain script
const chk = path.join(process.env.TEMP || '/tmp', 'cc-check.mjs');
fs.writeFileSync(chk, js.replace(/^import .*$/mg, '') + '\n');
try { execFileSync(process.execPath, ['--check', chk], { stdio: 'pipe' }); console.log('ok', parts.length, 'parts', (out.length/1024).toFixed(0) + ' KB'); }
catch (e) { console.log(String(e.stderr || e).slice(0, 2000)); process.exit(1); }
