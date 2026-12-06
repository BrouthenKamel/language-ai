#!/usr/bin/env node
/**
 * Pont walkthrough capture: screenshots + a captioned tour video, all against the in-browser mock API.
 *
 *   pnpm walkthrough                 # everything
 *   pnpm walkthrough -- --only=shots # or --only=video
 *   WALKTHROUGH_URL=http://localhost:5173 pnpm walkthrough   # reuse a running `pnpm dev:mock`
 *
 * Outputs (relative to the repo root):
 *   docs/product/walkthrough/*.png                       screenshots
 *   frontend/public/onboarding/tour.{mp4,webm}   tour video (H.264 / VP9, with music)
 *   frontend/public/onboarding/tour-poster.jpg   poster frame
 *
 * Mock-only hooks: localStorage "pont-mock-firstrun"="1" makes the mock look like a brand-new account.
 * Audio never reaches ElevenLabs: the mock returns silent audio and external hosts are blocked here.
 */
import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:net";
import { mkdirSync, mkdtempSync, readdirSync, renameSync, rmSync, statSync, existsSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const FE = join(ROOT, "frontend");
const SHOTS = join(ROOT, "docs/product/walkthrough");
const MEDIA = join(FE, "public/onboarding");
const ASSETS = join(FE, "scripts/assets"); // tour-music.mp3 (ElevenLabs Music, generated once and committed)
const only = (process.argv.find((a) => a.startsWith("--only=")) ?? "").slice(7);
const MAX_KB = 250;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const freePort = () =>
  new Promise((res, rej) => {
    const s = createServer();
    s.listen(0, () => {
      const { port } = s.address();
      s.close(() => res(port));
    });
    s.on("error", rej);
  });

async function up(url) {
  try {
    return (await fetch(url)).ok;
  } catch {
    return false;
  }
}

async function startServer() {
  if (process.env.WALKTHROUGH_URL) return { url: process.env.WALKTHROUGH_URL, stop() {} };
  const port = await freePort();
  const url = `http://localhost:${port}`;
  const proc = spawn(join(FE, "node_modules/.bin/vite"), ["--port", String(port), "--strictPort"], {
    cwd: FE,
    env: { ...process.env, VITE_MOCK: "1" },
    stdio: "ignore",
  });
  for (let i = 0; i < 120 && !(await up(url)); i++) await sleep(500);
  if (!(await up(url))) throw new Error("mock dev server did not start");
  return { url, stop: () => proc.kill("SIGTERM") };
}

/** Injected into every page: tap ripple + caption bar. */
const INIT = () => {
  const style = document.createElement("style");
  style.textContent = `
    .pw-ripple{position:fixed;z-index:2147483647;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;
      background:rgba(193,84,58,.35);border:2px solid rgba(193,84,58,.9);pointer-events:none;animation:pw-r .55s ease-out forwards}
    @keyframes pw-r{from{transform:scale(.4);opacity:1}to{transform:scale(1.5);opacity:0}}
    .pw-cap{position:fixed;z-index:2147483646;left:12px;right:12px;top:10px;padding:10px 14px;border-radius:12px;
      background:rgba(28,25,22,.88);color:#fff;font:600 15px/1.3 Inter,system-ui,sans-serif;text-align:center;pointer-events:none;
      transition:opacity .3s}`;
  const add = () => document.head.appendChild(style);
  if (document.head) add();
  else document.addEventListener("DOMContentLoaded", add);
  addEventListener(
    "pointerdown",
    (e) => {
      const d = document.createElement("div");
      d.className = "pw-ripple";
      d.style.left = e.clientX + "px";
      d.style.top = e.clientY + "px";
      document.body.appendChild(d);
      setTimeout(() => d.remove(), 650);
    },
    true,
  );
  window.__caption = (t) => {
    let c = document.querySelector(".pw-cap");
    if (!t) return c && (c.style.opacity = "0");
    if (!c) {
      c = document.createElement("div");
      c.className = "pw-cap";
      document.body.appendChild(c);
    }
    c.textContent = t;
    c.style.opacity = "1";
  };
};

async function newContext(browser, opts) {
  const { mobile, dark, firstRun, video, mockOnboardingMedia } = opts;
  const ctx = await browser.newContext({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 },
    deviceScaleFactor: video ? 1 : mobile ? 2 : 1,
    isMobile: !!mobile,
    hasTouch: !!mobile,
    colorScheme: dark ? "dark" : "light",
    reducedMotion: video ? "no-preference" : "reduce",
    locale: "en-GB",
    timezoneId: "Europe/Madrid",
    ...(video ? { recordVideo: { dir: video, size: { width: 390, height: 844 } } } : {}),
  });
  // Never talk to ElevenLabs (or anything else off-origin).
  await ctx.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
  if (mockOnboardingMedia === false) await ctx.route("**/onboarding/tour*", (r) => r.abort());
  await ctx.addInitScript(INIT);
  await ctx.addInitScript(
    ({ firstRun, dark }) => {
      if (firstRun) localStorage.setItem("pont-mock-firstrun", "1");
      else localStorage.removeItem("pont-mock-firstrun");
      localStorage.setItem("pont.walkthrough", "1");
      void dark;
    },
    { firstRun: !!firstRun, dark: !!dark },
  );
  return ctx;
}

/** Wait until the app settled: network idle, no skeletons, fonts ready. */
async function settle(page, ms = 500) {
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForFunction(() => !document.querySelector(".skeleton")).catch(() => {});
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(ms);
}

async function go(page, base, path) {
  await page.goto(base + path);
  await page.waitForSelector("main, #root > *");
  await settle(page);
}

// ------------------------------------------------------------------ screenshots

/** Compress a PNG: palette-quantise with ffmpeg; if still large, downscale. */
function compress(file) {
  const kb = () => statSync(file).size / 1024;
  const tmp = file + ".tmp.png";
  for (const scale of [null, 1000, 800, 640]) {
    const vf = `${scale ? `scale=${scale}:-2:flags=lanczos,` : ""}split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=none`;
    const r = spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-i", file, "-vf", vf, tmp]);
    if (r.status !== 0) throw new Error("ffmpeg failed: " + r.stderr);
    renameSync(tmp, file);
    if (kb() <= MAX_KB) break;
    if (scale === 640) break;
  }
}

async function shot(page, name) {
  const file = join(SHOTS, name + ".png");
  await page.screenshot({ path: file });
  compress(file);
  console.log(`  ${name}.png  ${(statSync(file).size / 1024).toFixed(0)} KB`);
}

async function shots(browser, base) {
  mkdirSync(SHOTS, { recursive: true });
  for (const f of readdirSync(SHOTS)) if (f.endsWith(".png")) rmSync(join(SHOTS, f));

  // --- mobile, light
  {
    const ctx = await newContext(browser, { mobile: true, firstRun: true });
    const page = await ctx.newPage();
    await go(page, base, "/");
    await shot(page, "01-welcome");
    await page.evaluate(() => scrollTo(0, 0));
    await ctx.close();
  }
  {
    const ctx = await newContext(browser, { mobile: true });
    const page = await ctx.newPage();
    await go(page, base, "/");
    await shot(page, "02-today");
    await go(page, base, "/explore");
    await shot(page, "03-explore");
    await go(page, base, "/concept/food.oil");
    await shot(page, "04-concept");
    await page.getByRole("radio", { name: "Parallel" }).click().catch(async () => page.getByText("Parallel", { exact: true }).first().click());
    await settle(page, 600);
    await shot(page, "05-concept-parallel");
    await go(page, base, "/parallel");
    await shot(page, "06-parallel");
    await go(page, base, "/triage");
    await shot(page, "07-word-check");
    await page.getByRole("button", { name: /I knew it/ }).click();
    await page.waitForTimeout(400);
    await page.getByRole("button", { name: /New to me/ }).click();
    await page.waitForTimeout(500);
    await shot(page, "08-word-check-verdicts");
    // Add a few cards so Study has something realistic, then study.
    await go(page, base, "/study");
    await shot(page, "09-study");
    await page.getByRole("button", { name: /^Show/ }).click().catch(() => {});
    await page.waitForTimeout(600);
    await shot(page, "10-study-revealed");
    await go(page, base, "/scenarios");
    await shot(page, "11-scenarios");
    await go(page, base, "/scenarios/es_cafe_morning/play");
    await page.waitForTimeout(800);
    await shot(page, "12-scenario-play");
    await go(page, base, "/lab");
    await shot(page, "13-patterns");
    await go(page, base, "/drills");
    await shot(page, "14-practice");
    await go(page, base, "/progress");
    await shot(page, "15-progress");
    await go(page, base, "/settings");
    await shot(page, "16-settings");
    await ctx.close();
  }

  // --- desktop, light
  {
    const ctx = await newContext(browser, { mobile: false });
    const page = await ctx.newPage();
    await go(page, base, "/");
    await shot(page, "desktop-today");
    await go(page, base, "/concept/food.oil");
    await shot(page, "desktop-concept");
    await go(page, base, "/parallel");
    await shot(page, "desktop-parallel");
    await ctx.close();
  }

  // --- dark
  {
    const ctx = await newContext(browser, { mobile: true, dark: true });
    const page = await ctx.newPage();
    await go(page, base, "/");
    await shot(page, "dark-today");
    await go(page, base, "/concept/food.oil");
    await shot(page, "dark-concept");
    await ctx.close();
  }
  {
    const ctx = await newContext(browser, { mobile: false, dark: true });
    const page = await ctx.newPage();
    await go(page, base, "/parallel");
    await shot(page, "desktop-dark-parallel");
    await ctx.close();
  }
}

// ------------------------------------------------------------------ video

const caption = (page, t) => page.evaluate((x) => window.__caption?.(x), t);

async function smoothScroll(page, dy, ms = 1400) {
  await page.evaluate(
    ([dy, ms]) =>
      new Promise((done) => {
        const el = document.scrollingElement || document.documentElement;
        const start = el.scrollTop;
        const t0 = performance.now();
        const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
        const step = (now) => {
          const t = Math.min(1, (now - t0) / ms);
          el.scrollTop = start + dy * ease(t);
          t < 1 ? requestAnimationFrame(step) : done();
        };
        requestAnimationFrame(step);
      }),
    [dy, ms],
  );
}

/** Client-side navigation without a reload (keeps the caption and the mock state). */
async function spa(page, path) {
  await page.evaluate((p) => {
    history.pushState({}, "", p);
    dispatchEvent(new PopStateEvent("popstate"));
  }, path);
  await settle(page, 700);
}

async function tap(page, locator, pause = 900) {
  await locator.scrollIntoViewIfNeeded().catch(() => {});
  const b = await locator.boundingBox().catch(async (e) => {
    if (process.env.WT_DEBUG) await page.screenshot({ path: "/tmp/claude-1000/s/531913419815/scratchpad/dbg2.png" });
    throw e;
  });
  if (b) await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 12 });
  await page.waitForTimeout(250);
  await locator.click();
  await page.waitForTimeout(pause);
}

async function recordTour(browser, base) {
  const dir = mkdtempSync(join(tmpdir(), "pont-tour-"));
  const ctx = await newContext(browser, { mobile: true, video: dir, mockOnboardingMedia: false });
  const page = await ctx.newPage();
  const t0 = Date.now();
  page.setDefaultTimeout(8000);
  await go(page, base, "/");
  const marks = {};
  const mark = (k) => (marks[k] = (Date.now() - t0) / 1000);

  mark("start");
  await caption(page, "Pont · Spanish, Catalan and Italian from what you know");
  await page.waitForTimeout(2200);
  await smoothScroll(page, 260, 1200);
  await page.waitForTimeout(900);
  await smoothScroll(page, -260, 800);

  // 1 · see what you already know
  mark("s1");
  await caption(page, "1 · See what you already know");
  await tap(page, page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Explore" }), 1500);
  await spa(page, "/concept/food.oil");
  mark("concept");
  await page.waitForTimeout(1800);
  await smoothScroll(page, 360, 1600);
  await page.waitForTimeout(1500);
  await smoothScroll(page, 360, 1600);
  await page.waitForTimeout(1500);
  await smoothScroll(page, -720, 1200);
  await page.waitForTimeout(500);

  // 2 · all six languages side by side
  mark("s2");
  await caption(page, "2 · Compare all six languages side by side");
  await tap(page, page.getByRole("radio", { name: "Parallel" }), 2200);
  await smoothScroll(page, 300, 1500);
  await page.waitForTimeout(1200);
  await spa(page, "/parallel");
  mark("parallel");
  await page.waitForTimeout(2600);
  await smoothScroll(page, 400, 1800);
  await page.waitForTimeout(1800);
  await smoothScroll(page, -400, 1000);

  // 3 · word check
  mark("s3");
  await caption(page, "3 · Check new words: only surprises become cards");
  await spa(page, "/triage");
  mark("triage");
  if (process.env.WT_DEBUG) await page.screenshot({ path: "/tmp/claude-1000/s/531913419815/scratchpad/dbg.png" });
  await page.waitForTimeout(2200);
  for (const re of [/New to me/, /I knew it/, /New to me/, /I knew it/]) {
    const btn = page.getByRole("button", { name: re });
    if (await btn.count()) await tap(page, btn, 1300);
  }
  await page.waitForTimeout(800);

  // 4 · study
  mark("s4");
  await caption(page, "4 · Review a few minutes a day");
  await spa(page, "/study");
  mark("study");
  await page.waitForTimeout(2200);
  await tap(page, page.getByRole("button", { name: /^Show/ }), 2200);
  const good = page.getByRole("button", { name: /^Good/ });
  if (await good.count()) await tap(page, good.first(), 1800);
  await page.waitForTimeout(1500);

  // 5 · scenarios
  mark("s5");
  await caption(page, "5 · Rehearse real situations");
  await spa(page, "/scenarios");
  await page.waitForTimeout(2200);
  await spa(page, "/scenarios/es_cafe_morning/play");
  mark("scenario");
  await page.waitForTimeout(2200);
  for (let i = 0; i < 2; i++) {
    const choice = page.locator("button.w-full.rounded-md.border-border-strong").first();
    if (await choice.count()) await tap(page, choice, 1600);
    const cont = page.getByRole("button", { name: /^Continue/ });
    if (await cont.count()) await tap(page, cont, 1400);
  }
  await page.waitForTimeout(1200);

  // outro
  mark("outro");
  await caption(page, "Pont · a bridge, not a flashcard app");
  await spa(page, "/");
  await page.waitForTimeout(2600);
  mark("end");

  const vid = page.video();
  await ctx.close();
  const raw = await vid.path();
  return { raw, marks, dir };
}

function ff(args) {
  const r = spawnSync("ffmpeg", ["-y", "-loglevel", "error", ...args], { encoding: "utf8" });
  if (r.status !== 0) throw new Error("ffmpeg: " + r.stderr);
}

const W = 780;
const H = 1688;
const XF = 0.6; // transition length (s)
const TRANSITIONS = ["fade", "slideleft", "circleopen", "wipeleft", "slideup", "fade"];
const FONT = ["/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf"].find((f) => existsSync(f));

/** A branded title card: ink background, paper text, terracotta rule. */
function card(file, dur, lines) {
  const dir = mkdtempSync(join(tmpdir(), "pont-card-"));
  const draws = lines.map((l, i) => {
    const tf = join(dir, `l${i}.txt`);
    writeFileSync(tf, l.text);
    return `drawtext=fontfile=${FONT}:textfile=${tf}:fontcolor=${l.color ?? "0xf6f1e7"}:fontsize=${l.size}:x=(w-text_w)/2:y=${l.y}`;
  });
  const rule = "drawbox=x=(iw-120)/2:y=ih*0.47:w=120:h=6:color=0xc2562f:t=fill";
  ff(["-f", "lavfi", "-i", `color=c=0x1c1a17:s=${W}x${H}:r=24:d=${dur}`, "-vf", [rule, ...draws, `fade=t=in:d=0.5`].join(","), "-pix_fmt", "yuv420p", file]);
  rmSync(dir, { recursive: true, force: true });
}

function convertTour({ raw, marks, dir }) {
  mkdirSync(MEDIA, { recursive: true });
  const work = mkdtempSync(join(tmpdir(), "pont-cut-"));
  const names = ["start", "s1", "s2", "s3", "s4", "s5", "outro", "end"];
  const t = names.map((k) => marks[k]);
  t[0] = Math.max(0, t[0] - 0.2);
  // Segments of the screen recording, upscaled, 24 fps.
  const segs = [];
  for (let i = 0; i < names.length - 1; i++) {
    const f = join(work, `seg${i}.mp4`);
    ff(["-ss", String(t[i]), "-t", String(t[i + 1] - t[i]), "-i", raw, "-an", "-vf", `fps=24,scale=${W}:${H}:flags=lanczos,setsar=1`, "-c:v", "libx264", "-crf", "20", "-pix_fmt", "yuv420p", f]);
    segs.push(f);
  }
  const intro = join(work, "intro.mp4");
  const outro = join(work, "outro.mp4");
  card(intro, 3.2, [
    { text: "Pont", size: 150, y: "h*0.34" },
    { text: "Spanish · Catalan · Italian", size: 40, y: "h*0.52" },
    { text: "from the languages you already speak", size: 30, y: "h*0.57", color: "0xc9c2b4" },
  ]);
  card(outro, 4.2, [
    { text: "Pont", size: 150, y: "h*0.34" },
    { text: "Start building your bridge", size: 40, y: "h*0.52" },
    { text: "language-ai-production.up.railway.app", size: 27, y: "h*0.60", color: "0xe08a5f" },
  ]);
  const clips = [intro, ...segs, outro];
  const durs = clips.map((f) => Number(spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f], { encoding: "utf8" }).stdout));
  // Chain xfade transitions.
  let filter = "";
  let prev = "[0:v]";
  let acc = durs[0];
  for (let i = 1; i < clips.length; i++) {
    const out = i === clips.length - 1 ? "[v]" : `[x${i}]`;
    filter += `${prev}[${i}:v]xfade=transition=${TRANSITIONS[(i - 1) % TRANSITIONS.length]}:duration=${XF}:offset=${(acc - XF).toFixed(3)}${out};`;
    prev = out;
    acc += durs[i] - XF;
  }
  const total = acc;
  const music = join(ASSETS, "tour-music.mp3");
  const af = `[${clips.length}:a]atrim=0:${total.toFixed(2)},afade=t=in:d=1.2,afade=t=out:st=${(total - 2.5).toFixed(2)}:d=2.5,volume=0.9[a]`;
  const inputs = clips.flatMap((f) => ["-i", f]).concat(["-i", music]);
  const mp4 = join(MEDIA, "tour.mp4");
  const webm = join(MEDIA, "tour.webm");
  const base = [...inputs, "-filter_complex", filter + af, "-map", "[v]", "-map", "[a]", "-t", total.toFixed(2)];
  ff([...base, "-c:v", "libx264", "-preset", "slow", "-crf", "27", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", mp4]);
  ff([...base, "-c:v", "libvpx-vp9", "-crf", "36", "-b:v", "0", "-row-mt", "1", "-c:a", "libopus", "-b:a", "80k", webm]);
  // Poster: the concept page, mid-section.
  const at = durs[0] - XF + durs[1] - XF + (marks.concept - marks.s1) + 1.6;
  ff(["-ss", String(Math.max(0, at)), "-i", mp4, "-frames:v", "1", "-q:v", "4", join(MEDIA, "tour-poster.jpg")]);
  rmSync(dir, { recursive: true, force: true });
  rmSync(work, { recursive: true, force: true });
  for (const f of ["tour.mp4", "tour.webm", "tour-poster.jpg"]) console.log(`  ${f}  ${(statSync(join(MEDIA, f)).size / 1024).toFixed(0)} KB`);
  console.log(`  duration ${total.toFixed(1)}s`);
}

// ------------------------------------------------------------------ main

const server = await startServer();
console.log("mock server:", server.url);
const browser = await chromium.launch();
try {
  if (only !== "shots") {
    console.log("recording tour…");
    convertTour(await recordTour(browser, server.url));
  }
  if (only !== "video") {
    if (!existsSync(join(MEDIA, "tour-poster.jpg"))) console.warn("warning: no poster yet, the Welcome hero will show an empty video");
    console.log("screenshots…");
    await shots(browser, server.url);
  }
} finally {
  await browser.close();
  server.stop();
}
