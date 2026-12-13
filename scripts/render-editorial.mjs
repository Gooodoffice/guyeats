import { spawn } from "node:child_process";
import { once } from "node:events";
import { access, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";

const directory = join(import.meta.dirname, "../public/media");
const width = 960;
const height = 540;
const fps = 24;
const duration = 23;
const palette = {
  background: "#1a1313",
  glow: "#4c2820",
  dark: "#211817",
  panel: "#30221e",
  raised: "#3d2b25",
  border: "#765548",
  muted: "#e2ccbf",
  cream: "#fff8ed",
  accent: "#f8c5a4",
  copper: "#aa715b",
};
const { accent, muted, cream } = palette;
const font = "Arial";
const localAssets = ["counter.jpg", "service.jpg", "pizza.jpg"];
const photos = await Promise.all(localAssets.map(async (name) =>
  "data:image/jpeg;base64," + (await readFile(join(directory, name))).toString("base64")));

const escape = (text) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const limit = (x) => Math.min(1, Math.max(0, x));
const ease = (x) => 1 - (1 - limit(x)) ** 3;
const rect = (x, y, w, h, fill, radius = 0, extra = "") =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" fill="${fill}" ${extra}/>`;
const label = (copy, x, y, size = 13, color = muted, weight = 650, anchor = "start", tracking = 0) =>
  `<text x="${x}" y="${y}" fill="${color}" font-family="${font}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}" letter-spacing="${tracking}">${escape(copy)}</text>`;
const image = (index, x, y, w, h, id, radius = 14) =>
  `<clipPath id="${id}">${rect(x, y, w, h, "#fff", radius)}</clipPath><image href="${photos[index]}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id})"/>`;
const group = (markup, attributes) => `<g ${attributes}>${markup}</g>`;
const line = (x1, y1, x2, y2, stroke, opacity = 1) =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" opacity="${opacity}"/>`;

function reveal(markup, progress, distance = 23) {
  const value = ease(progress);
  return group(markup, `opacity="${value.toFixed(3)}" transform="translate(0 ${((1 - value) * distance).toFixed(2)})"`);
}

function imagePanel(index, x, y, w, h, id) {
  return rect(x - 3, y - 3, w + 6, h + 6, palette.panel, 18, `stroke="${palette.border}"`) +
    image(index, x, y, w, h, id) + rect(x, y, w, h, "url(#shade)", 14);
}

function intro(t) {
  return reveal(label("WHAT MAKES THEM", 480, 234, 67, cream, 760, "middle", -3), t / .6) +
    reveal(label("COME BACK?", 480, 306, 82, accent, 790, "middle", -5), (t - .38) / .69) +
    reveal(label("Independent Editorial Review", 480, 370, 22, muted, 650, "middle"), (t - 1.27) / .54);
}

function story(t) {
  const x = 540 - 28 * (1 - ease(t / .7));
  return group(imagePanel(0, x, 85, 355, 398, "counter"), `opacity="${ease(t / .85)}"`) +
    reveal(label("THE RESTAURANT", 65, 122, 14, accent, 700, "start", 2), t / .49) +
    reveal(label("Find your", 65, 205, 73, cream, 800, "start", -4) +
      label("signature story.", 65, 274, 64, accent, 800, "start", -4), (t - .14) / .58) +
    ["The dish guests remember", "The team behind it", "The place you call home"].map((copy, i) =>
      reveal(rect(65, 324 + i * 44, 384, 35, palette.panel, 6, `stroke="${palette.border}"`) +
        rect(78, 338 + i * 44, 8, 8, accent, 4) + label(copy, 98, 347 + i * 44, 16, cream, 550), (t - .46 - i * .21) / .57)).join("");
}

function desk(t) {
  const rows = [["Menu story", "Find the signature"], ["Guest experience", "Identify what stands out"],
    ["Local visibility", "Monitor"]];
  return reveal(label("AN INDEPENDENT LOOK.", 480, 131, 54, cream, 790, "middle", -2.8), t / .72) +
    reveal(rect(83, 166, 794, 230, palette.panel, 17, `stroke="${palette.border}"`), (t - .16) / .57) +
    rows.map(([title, value], i) => {
      const y = 191 + i * 64;
      return reveal(rect(102, y, 756, 52, palette.dark, 6) +
        label(title, 123, y + 33, 19, cream, 680) +
        rect(340, y + 23, 149, 7, palette.raised, 3) +
        rect(340, y + 23, 149 * ease((t - .7 - i * .22) / .85) * (.8 - i * .12), 7, accent, 3) +
        label(value, 610, y + 33, 16, muted, 580), (t - .54 - i * .18) / .62);
    }).join("");
}

function impact(t) {
  const chartTop = 235;
  const bars = [31, 68, 53, 88, 102, 121, 102, 134];
  return reveal(label("WHAT YOU DO", 65, 192, 15, accent, 740, "start", 2), t / .56) +
    reveal(label("Turn insight", 65, 264, 66, cream, 800, "start", -3.2) +
      label("into action.", 65, 334, 71, accent, 800, "start", -3.2), (t - .12) / .6) +
    reveal(rect(536, 143, 359, 307, palette.panel, 18, `stroke="${palette.border}"`) +
      label("START WITH A BASELINE", 559, 181, 16, cream, 720, "start", 1) +
      label("Menu visits · directions · inquiries", 559, 209, 15, muted, 500) +
      [0, 1, 2, 3].map((v) => line(561, chartTop + v * 48, 868, chartTop + v * 48, palette.border, .66)).join("") +
      bars.map((bar, i) => {
        const h = bar * ease((t - .63 - i * .095) / 1.1);
        return rect(567 + i * 37, 379 - h, 19, h, i > 4 ? accent : palette.copper, 4);
      }).join("") + label("value >>", 559, 420, 14, muted), (t - .27) / .6);
}

function finish(t) {
  return reveal(label("Good food deserves", 480, 244, 58, cream, 780, "middle", -2.5) +
      label("a real story.", 480, 324, 86, accent, 800, "middle", -5), t / .62) +
    reveal(rect(319, 366, 322, 48, palette.raised, 24, `stroke="${palette.copper}"`) +
      label("Explore Independent Editorial Review", 480, 396, 16, cream, 680, "middle"), (t - .72) / .61);
}

const timeline = [
  { start: 0, end: 4, render: intro }, { start: 4, end: 8.5, render: story },
  { start: 8.5, end: 13.5, render: desk }, { start: 13.5, end: 18.5, render: impact },
  { start: 18.5, end: duration, render: finish },
];

function frame(time) {
  const scene = timeline.find((part) => time < part.end) ?? timeline.at(-1);
  const now = time - scene.start;
  const remaining = scene.end - time;
  const fade = remaining < .23 ? limit(remaining / .23) : 1;
  const particles = Array.from({ length: 38 }, (_, i) => {
    const x = (i * 139 + time * (i % 4 + 1) * 5) % width;
    const y = (i * 73 - time * (i % 3 + 1) * 2 + height) % height;
    const opacity = .12 + .17 * (Math.sin(time * .8 + i) + 1) / 2;
    return `<circle cx="${x}" cy="${y}" r="${i % 5 === 0 ? 1.6 : .9}" fill="${palette.copper}" opacity="${opacity}"/>`;
  }).join("");
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 960 540">
    <defs><radialGradient id="bg" cx="57%" cy="44%" r="74%"><stop stop-color="${palette.glow}"/><stop offset=".63" stop-color="${palette.dark}"/><stop offset="1" stop-color="${palette.background}"/></radialGradient>
    <linearGradient id="shade" x1="0" x2="0" y1="0" y2="1"><stop offset=".37" stop-color="${palette.background}" stop-opacity="0"/><stop offset="1" stop-color="${palette.background}" stop-opacity=".65"/></linearGradient></defs>
    ${rect(0, 0, width, height, "url(#bg)")}
    ${particles}
    ${group(scene.render(now), `opacity="${fade.toFixed(3)}"`)}
  </svg>`);
}

const executable = process.env.FFMPEG_PATH ?? "ffmpeg";
const soundtrack = process.env.EDITORIAL_AUDIO_PATH;
if (soundtrack) await access(soundtrack);
const audioInput = soundtrack ? ["-stream_loop", "-1", "-i", soundtrack]
  : ["-f", "lavfi", "-i", "aevalsrc=0.10*sin(2*PI*61*t)*exp(-7*mod(t\\,0.57))+0.022*sin(2*PI*307*t)*exp(-10*mod(t\\,0.285)):s=48000"];
const audioFilter = `${soundtrack ? "volume=0.3," : ""}afade=t=in:d=0.3,afade=t=out:st=22:d=1`;
const encoder = spawn(executable, [
  "-hide_banner", "-loglevel", "error", "-y", "-f", "image2pipe", "-framerate", String(fps), "-c:v", "png", "-i", "pipe:0",
  ...audioInput,
  "-map", "0:v", "-map", "1:a:0", "-t", String(duration), "-c:v", "libx264", "-threads", "2", "-pix_fmt", "yuv420p",
  "-preset", "fast", "-crf", "20", "-af", audioFilter, "-c:a", "aac",
  "-b:a", "96k", "-movflags", "+faststart", join(directory, "editorial-review.mp4"),
], { stdio: ["pipe", "inherit", "inherit"] });
const finished = once(encoder, "exit");
await sharp(frame(2.8)).jpeg({ quality: 89 }).toFile(join(directory, "editorial-poster.jpg"));
for (let count = 0; count < duration * fps; count += 6) {
  const frames = await Promise.all(Array.from({ length: Math.min(6, duration * fps - count) }, (_, n) =>
    sharp(frame((count + n) / fps)).png({ compressionLevel: 2 }).toBuffer()));
  for (const png of frames) {
    if (!encoder.stdin.write(png)) await once(encoder.stdin, "drain");
  }
  if (count % 120 === 0) process.stdout.write("Rendered " + count + " frames\n");
}
encoder.stdin.end();
const [status] = await finished;
if (status !== 0) process.exitCode = 1;
else await writeFile(join(directory, "editorial-review.vtt"), `WEBVTT

00:00:00.000 --> 00:00:04.000
What makes them come back?
Independent Editorial Review.

00:00:04.000 --> 00:00:08.500
Find your signature story.
The dish, the team, and the place guests remember.

00:00:08.500 --> 00:00:13.500
Review your menu story and guest experience.
Monitor local visibility.

00:00:13.500 --> 00:00:18.500
Turn insight into action. Start with a baseline.
Track menu visits, directions, or inquiries.

00:00:18.500 --> 00:00:23.000
Good food deserves a real story.
Explore Independent Editorial Review.
`);
