// Falla si encuentra emojis en el código o la documentación del proyecto.
// Regla del proyecto: nunca usar emojis (ver CLAUDE.md).
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, relative } from 'node:path';

const root = process.cwd();
const targets = ['src', 'scripts', 'app.json', 'package.json'];
const extensions = new Set(['.ts', '.tsx', '.js', '.mjs', '.json', '.md']);
const ignoredDirs = new Set(['node_modules', '.git', '.expo', 'dist', 'android', 'ios']);
const emoji = /\p{Extended_Pictographic}/u;

function collect(path, files) {
  if (!existsSync(path)) return;
  const stats = statSync(path);
  if (stats.isDirectory()) {
    for (const entry of readdirSync(path)) {
      if (!ignoredDirs.has(entry)) collect(join(path, entry), files);
    }
  } else if (extensions.has(extname(path))) {
    files.push(path);
  }
}

const files = [];
for (const target of targets) collect(join(root, target), files);
// Archivos Markdown de la raíz (CLAUDE.md, ROADMAP.md, README.md, ...).
for (const entry of readdirSync(root)) {
  if (extname(entry) === '.md') files.push(join(root, entry));
}

const problems = [];
for (const file of files) {
  const lines = readFileSync(file, 'utf8').split('\n');
  lines.forEach((line, index) => {
    if (emoji.test(line)) problems.push(`${relative(root, file)}:${index + 1}: ${line.trim()}`);
  });
}

if (problems.length > 0) {
  console.error('Se encontraron emojis (prohibidos por las reglas del proyecto):');
  for (const problem of problems) console.error(`  ${problem}`);
  process.exit(1);
}
console.log(`Sin emojis en ${files.length} archivos.`);
