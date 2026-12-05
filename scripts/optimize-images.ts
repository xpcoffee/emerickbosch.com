/**
 * Converts PNG/JPG images in public/images to WebP, capped at MAX_WIDTH px wide,
 * and rewrites references to them in articles/ and src/.
 *
 * Usage: npx tsx scripts/optimize-images.ts
 * Run it after adding new images; originals are replaced (git keeps history).
 */
import fs from "fs";
import path from "path";
import sharp from "sharp";

const IMAGES_DIR = "public/images";
const MAX_WIDTH = 1200;
const REFERENCE_DIRS = ["articles", "src"];

function listFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? listFiles(full) : [full];
  });
}

async function main() {
  const sources = fs
    .readdirSync(IMAGES_DIR)
    .filter((name) => /\.(png|jpe?g)$/i.test(name));

  const renames: Array<[string, string]> = [];
  let before = 0;
  let after = 0;

  for (const name of sources) {
    const input = path.join(IMAGES_DIR, name);
    const outputName = name.replace(/\.(png|jpe?g)$/i, ".webp");
    const output = path.join(IMAGES_DIR, outputName);

    const image = sharp(input);
    const { width = MAX_WIDTH } = await image.metadata();
    await image
      .resize({ width: Math.min(width, MAX_WIDTH), withoutEnlargement: true })
      .webp({ quality: 82 })
      .toFile(output);

    const inSize = fs.statSync(input).size;
    const outSize = fs.statSync(output).size;
    before += inSize;
    after += outSize;
    console.log(
      `${name} ${Math.round(inSize / 1024)} KB -> ${outputName} ${Math.round(outSize / 1024)} KB`,
    );

    fs.unlinkSync(input);
    renames.push([`/images/${name}`, `/images/${outputName}`]);
  }

  for (const file of REFERENCE_DIRS.flatMap(listFiles)) {
    if (!/\.(mdx|tsx?|css)$/.test(file)) continue;
    const contents = fs.readFileSync(file, "utf8");
    let updated = contents;
    for (const [from, to] of renames) {
      updated = updated.split(from).join(to);
    }
    if (updated !== contents) {
      fs.writeFileSync(file, updated);
      console.log(`updated references in ${file}`);
    }
  }

  console.log(
    `Total: ${Math.round(before / 1024)} KB -> ${Math.round(after / 1024)} KB`,
  );
}

await main();
