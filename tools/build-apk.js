/* ============================================================
   build-apk.js — compila o .apk sem Gradle
   Usa apenas o Android SDK instalado (aapt2, d8, zipalign,
   apksigner) + javac/keytool do JDK.
   ============================================================ */
"use strict";

const fs = require("fs");
const path = require("path");
const os = require("os");
const { spawnSync } = require("child_process");

const ROOT = path.join(__dirname, "..");
const AND = path.join(ROOT, "android");
const BUILD = path.join(AND, "build");
const DIST = path.join(ROOT, "dist");
const KS = path.join(AND, "keystore.jks");
const STOREPASS = "filiperemoto";
const ALIAS = "filiperemoto";

function die(msg) { console.error("\n✗ " + msg); process.exit(1); }
function step(msg) { console.log("\n▶ " + msg); }

function run(cmd, args, opts) {
  const arg = (a) => (/\s|["'&|<>^()]/.test(a) ? '"' + a.replace(/"/g, '\\"') + '"' : a);
  const line = cmd + " " + args.map(arg).join(" ");
  const r = spawnSync(line, { shell: true, encoding: "utf8", cwd: (opts && opts.cwd) || ROOT });
  if (r.status !== 0) {
    if (opts && opts.tolerant) return r;
    console.error(r.stdout || "");
    console.error(r.stderr || "");
    die("falhou: " + line);
  }
  return r;
}

/* ---------- 1. descobrir o SDK ---------- */
function findSdk() {
  const candidates = [
    process.env.ANDROID_HOME,
    process.env.ANDROID_SDK_ROOT,
    path.join(process.env.LOCALAPPDATA || "", "Android", "Sdk"),
    path.join(os.homedir(), "AppData", "Local", "Android", "Sdk"),
  ].filter(Boolean);

  for (const sdk of candidates) {
    if (!fs.existsSync(sdk)) continue;
    const bt = path.join(sdk, "build-tools");
    const pf = path.join(sdk, "platforms");
    if (!fs.existsSync(bt) || !fs.existsSync(pf)) continue;

    const tools = fs.readdirSync(bt).filter((v) => fs.existsSync(path.join(bt, v, "aapt2.exe"))).sort();
    const plats = fs.readdirSync(pf).filter((v) => fs.existsSync(path.join(pf, v, "android.jar"))).sort();
    if (!tools.length || !plats.length) continue;

    return {
      sdk,
      buildTools: path.join(bt, tools[tools.length - 1]),
      androidJar: path.join(pf, plats[plats.length - 1], "android.jar"),
      platform: plats[plats.length - 1],
    };
  }
  die("Android SDK não encontrado. Define ANDROID_HOME.");
}

const sdk = findSdk();
console.log("SDK         : " + sdk.sdk);
console.log("build-tools : " + path.basename(sdk.buildTools));
console.log("plataforma  : " + sdk.platform);

const aapt2 = path.join(sdk.buildTools, "aapt2.exe");
const d8 = path.join(sdk.buildTools, "d8.bat");
const zipalign = path.join(sdk.buildTools, "zipalign.exe");
const apksigner = path.join(sdk.buildTools, "apksigner.bat");

/* ---------- 2. preparar pastas ---------- */
step("limpar e preparar build/");
fs.rmSync(BUILD, { recursive: true, force: true });
fs.mkdirSync(BUILD, { recursive: true });
fs.mkdirSync(DIST, { recursive: true });

/* ---------- 3. compilar Java ---------- */
step("compilar Java (javac 1.8 → classes/)");
const classesDir = path.join(BUILD, "classes");
fs.mkdirSync(classesDir, { recursive: true });
run("javac", [
  "-source", "1.8", "-target", "1.8",
  "-bootclasspath", sdk.androidJar,
  "-nowarn", "-Xlint:none",
  "-encoding", "UTF-8",
  "-d", classesDir,
  path.join(AND, "java", "com", "filiperemoto", "MainActivity.java"),
]);

/* ---------- 4. dex ---------- */
step("converter para classes.dex (d8)");
const dexDir = path.join(BUILD, "dex");
fs.mkdirSync(dexDir, { recursive: true });
const classFiles = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith(".class")) classFiles.push(p);
  }
})(classesDir);
run(d8, ["--lib", sdk.androidJar, "--min-api", "24", "--output", dexDir].concat(classFiles));

/* ---------- 5. empacotar recursos + manifesto ---------- */
step("empacotar APK base (aapt2 link)");
const baseApk = path.join(BUILD, "base.apk");
run(aapt2, [
  "link",
  "-o", baseApk,
  "-I", sdk.androidJar,
  "--manifest", path.join(AND, "AndroidManifest.xml"),
  "--min-sdk-version", "24",
  "--target-sdk-version", "36",
  "--version-code", "10100",
  "--version-name", "1.1.0",
  "--auto-add-overlay",
]);

/* ---------- 6. juntar classes.dex ---------- */
step("juntar classes.dex ao APK");
const dexFile = path.join(dexDir, "classes.dex");
if (!fs.existsSync(dexFile)) die("d8 não produziu classes.dex");
const withDex = path.join(BUILD, "with-dex.apk");
fs.copyFileSync(baseApk, withDex);
const ps2 =
  `Add-Type -AssemblyName System.IO.Compression.FileSystem;` +
  `$z=[System.IO.Compression.ZipFile]::Open('${withDex.replace(/'/g, "''")}','Update');` +
  `[System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($z,'${dexFile.replace(/'/g, "''")}','classes.dex','Optimal')|Out-Null;` +
  `$z.Dispose();`;
run("powershell.exe", ["-NoProfile", "-Command", ps2]);

/* ---------- 7. alinhar ---------- */
step("alinhar (zipalign)");
const alignedApk = path.join(BUILD, "aligned.apk");
run(zipalign, ["-f", "-p", "4", withDex, alignedApk]);

/* ---------- 8. chave de assinatura ---------- */
if (!fs.existsSync(KS)) {
  step("gerar chave de assinatura (android/keystore.jks)");
  run("keytool", [
    "-genkeypair", "-v",
    "-keystore", KS,
    "-alias", ALIAS,
    "-keyalg", "RSA", "-keysize", "2048",
    "-validity", "10000",
    "-storepass", STOREPASS, "-keypass", STOREPASS,
    "-dname", "CN=Filipe Remoto, O=Filipe Remoto, C=PT",
  ]);
} else {
  console.log("· chave existente: android/keystore.jks");
}

/* ---------- 9. assinar ---------- */
step("assinar (apksigner)");
const outApk = path.join(DIST, "filiperemoto.apk");
run(apksigner, [
  "sign",
  "--ks", KS,
  "--ks-key-alias", ALIAS,
  "--ks-pass", "pass:" + STOREPASS,
  "--key-pass", "pass:" + STOREPASS,
  "--out", outApk,
  alignedApk,
]);

step("verificar assinatura");
const ver = run(apksigner, ["verify", "--verbose", outApk], { tolerant: true });
console.log(ver.stdout || ver.stderr);

const kb = (fs.statSync(outApk).size / 1024).toFixed(0);
console.log(`\n✓ APK pronto: ${outApk}  (${kb} KB)`);
console.log("  Instalar com: adb install -r \"" + outApk + "\"");
