// Makes the Meta Quest APK. Run:  npm install   (once)   then   npm run build
// Needs a JDK 17 and an Android SDK. It finds the ones that come with Unity; or set JAVA_HOME and ANDROID_HOME.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import crypto from 'node:crypto'; import os from 'node:os';
import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import core from '@meta-quest/bubblewrap-core';
const here = path.dirname(fileURLToPath(import.meta.url)), p = (...a) => path.join(here, ...a), win = process.platform === 'win32', exe = win ? '.exe' : '';
const json = f => JSON.parse(fs.readFileSync(f, 'utf8'));

// ---- tools ----
const unity = () => { const r = 'C:/Program Files/Unity/Hub/Editor'; if (!fs.existsSync(r)) return null;
  for (const v of fs.readdirSync(r).sort().reverse()) { const a = path.join(r, v, 'Editor/Data/PlaybackEngines/AndroidPlayer'); if (fs.existsSync(path.join(a, 'SDK/build-tools'))) return a; } return null; };
const U = unity(), JAVA = process.env.JAVA_HOME || (U && path.join(U, 'OpenJDK')), SDK = process.env.ANDROID_HOME || (U && path.join(U, 'SDK'));
if (!JAVA || !SDK) throw new Error('Set JAVA_HOME (JDK 17) and ANDROID_HOME first.');
const num = s => s.replace('android-', '').split('.').map(Number), newest = d => fs.readdirSync(d).sort((a, b) => num(a)[0] - num(b)[0]).pop();
const tools = newest(path.join(SDK, 'build-tools')), BT = path.join(SDK, 'build-tools', tools), java = path.join(JAVA, 'bin/java' + exe);
const COMPILE = 36, TARGET = 34;   // (Meta asks for target 34)

// ---- the signing key: made once, then the same one for ever. Updates only install over the old app if this never changes ----
const KEY = p('signing/vanilla-vr.keystore'), PASS = p('signing/password.txt'), ALIAS = 'vanillavr';
if (!fs.existsSync(KEY)) {
  if (json(p('version.json')).versionCode > 0) throw new Error('quest/signing is missing. Put your saved key back there: a new key could not update the app people already have.');
  fs.mkdirSync(p('signing'), { recursive: true }); fs.writeFileSync(PASS, crypto.randomBytes(24).toString('base64url'));
  execFileSync(path.join(JAVA, 'bin/keytool' + exe), ['-genkeypair', '-keystore', KEY, '-storetype', 'PKCS12', '-alias', ALIAS, '-keyalg', 'RSA', '-keysize', '3072', '-validity', '18250', '-dname', 'CN=Vanilla VR', '-storepass:env', 'VVR_PASS'], { env: { ...process.env, VVR_PASS: fs.readFileSync(PASS, 'utf8') }, stdio: 'inherit' });
}
// (on Windows, trust what Windows trusts: antivirus programs that check web traffic are in its list, not in Java's)
const env = { ...process.env, ...(win ? { JAVA_TOOL_OPTIONS: '-Djavax.net.ssl.trustStoreType=Windows-ROOT -Djavax.net.ssl.trustStore=NONE' } : {}), JAVA_HOME: JAVA, ANDROID_HOME: SDK, ANDROID_SDK_ROOT: SDK, VVR_PASS: fs.readFileSync(PASS, 'utf8').trim() };
const cert = execFileSync(path.join(JAVA, 'bin/keytool' + exe), ['-exportcert', '-keystore', KEY, '-alias', ALIAS, '-storepass:env', 'VVR_PASS'], { env });
const print = crypto.createHash('sha256').update(cert).digest('hex').toUpperCase().match(/../g).join(':');

// ---- the Android project ----
const app = json(p('app.json')), versionCode = json(p('version.json')).versionCode + 1;
const build = fs.readFileSync(p('../index.html'), 'utf8').match(/const BUILD = 'b(\d+)'/)[1], versionName = '1.' + build + '.' + versionCode;
const srv = http.createServer((q, r) => { const m = q.url.endsWith('.webmanifest'); r.writeHead(200, { 'content-type': m ? 'application/manifest+json' : 'image/png' }); r.end(fs.readFileSync(m ? p('../manifest.webmanifest') : p('../icons', path.basename(q.url)))); }); await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
const icons = `http://127.0.0.1:${srv.address().port}/`, out = p('android');
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
const tm = new core.TwaManifest({ ...app, iconUrl: icons + 'icon-512.png', maskableIconUrl: icons + 'maskable-512.png', webManifestUrl: icons + 'manifest.webmanifest', appVersion: versionName, appVersionCode: versionCode, signingKey: { path: KEY, alias: ALIAS }, shortcuts: [] });
await new core.TwaGenerator().createTwaProject(out, tm, new core.ConsoleLog('project')); srv.close();
const edit = (f, ...subs) => { const F = path.join(out, f); let s = fs.readFileSync(F, 'utf8'); for (const [a, b] of subs) { const t = s.replace(a, b); if (t === s) throw new Error('could not change ' + f + ': ' + a); s = t; } fs.writeFileSync(F, s); };
edit('build.gradle', [/jcenter\(\)/g, 'mavenCentral()']);
edit('app/build.gradle', [icons + 'manifest.webmanifest', app.webManifestUrl], [/compileSdkVersion 32/, `compileSdkVersion ${COMPILE}\n    buildToolsVersion "${tools}"`], [/targetSdkVersion 32/, `//noinspection ExpiredTargetSdkVersion\n            targetSdkVersion ${TARGET}`]);
edit('app/src/main/AndroidManifest.xml', [/(android:name="android.hardware.vr.headtracking"\s+android:required=)"false"/, '$1"true"'],
  ['<meta-data\n            android:name="twa_generator"', '<meta-data android:name="com.oculus.supportedDevices" android:value="quest2|questpro|quest3|quest3s" />\n\n        <meta-data\n            android:name="twa_generator"']);
fs.writeFileSync(path.join(out, 'local.properties'), 'sdk.dir=' + SDK.replace(/\\/g, '/').replace(/:/g, '\\:') + '\n');

// ---- build, line up, sign, check ----
execFileSync(java, ['-cp', path.join(out, 'gradle/wrapper/gradle-wrapper.jar'), 'org.gradle.wrapper.GradleWrapperMain', 'assembleRelease', '--no-daemon', '--console=plain'], { cwd: out, env, stdio: 'inherit' });
fs.mkdirSync(p('out'), { recursive: true });
const raw = path.join(out, 'app/build/outputs/apk/release/app-release-unsigned.apk'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vvr')), al = path.join(tmp, 'b.apk'),   // (zipalign can't open very long paths on Windows)
  apk = p('out', `VanillaVR-${versionName}.apk`), signer = path.join(BT, 'lib/apksigner.jar');
execFileSync(path.join(BT, 'zipalign' + exe), ['-f', '-p', '4', (fs.copyFileSync(raw, path.join(tmp, 'a.apk')), path.join(tmp, 'a.apk')), al]);
execFileSync(java, ['-jar', signer, 'sign', '--ks', KEY, '--ks-key-alias', ALIAS, '--ks-pass', 'env:VVR_PASS', '--v2-signing-enabled', 'true', '--v3-signing-enabled', 'true', '--v4-signing-enabled', 'false', '--out', apk, al], { env });
fs.rmSync(tmp, { recursive: true, force: true }); execFileSync(java, ['-jar', signer, 'verify', apk], { env, stdio: 'inherit' });
fs.writeFileSync(p('version.json'), JSON.stringify({ versionCode }) + '\n');
// the note that has to be on the website (https://<host>/.well-known/assetlinks.json) to say this app really belongs to it
fs.writeFileSync(p('assetlinks.json'), JSON.stringify([{ relation: ['delegate_permission/common.handle_all_urls'], target: { namespace: 'android_app', package_name: app.packageId, sha256_cert_fingerprints: [print] } }], null, 2) + '\n');
console.log('\nMade ' + path.relative(process.cwd(), apk) + '  (version ' + versionName + ', code ' + versionCode + ')');
