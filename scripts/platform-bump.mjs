#!/usr/bin/env node
// Піднімає @scm/platform до останнього тегу ядра і запускає pnpm check.
//   pnpm platform:bump           — оновити, встановити, перевірити
//   pnpm platform:bump --check   — лише показати, чи є новіша версія
import { execSync } from "node:child_process"
import { readFileSync, writeFileSync } from "node:fs"

const REPO = "https://github.com/mikelebedenko/scm-platform.git"
const pkgPath = new URL("../package.json", import.meta.url)
const pkg = readFileSync(pkgPath, "utf8")
const dep = pkg.match(/("@scm\/platform":\s*"git\+[^"#]+)#(v[\d.]+)"/)
if (!dep) {
  console.error("У package.json не знайдено @scm/platform з тегом (#vX.Y.Z).")
  process.exit(1)
}

const parse = (v) => v.slice(1).split(".").map(Number)
const cmp = (a, b) => {
  const [x, y] = [parse(a), parse(b)]
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i]
  return 0
}

const tags = execSync(`git ls-remote --tags --refs ${REPO}`, { encoding: "utf8" })
  .split("\n")
  .map((l) => l.match(/refs\/tags\/(v\d+\.\d+\.\d+)$/)?.[1])
  .filter(Boolean)
  .sort(cmp)
const latest = tags.at(-1)
const current = dep[2]

if (!latest) {
  console.error("Не вдалося отримати теги ядра (перевірте доступ до scm-platform).")
  process.exit(1)
}
if (cmp(latest, current) <= 0) {
  console.log(`Ядро вже актуальне: ${current}`)
  process.exit(0)
}
console.log(`Є нова версія ядра: ${current} -> ${latest}`)
if (process.argv.includes("--check")) process.exit(0)

writeFileSync(pkgPath, pkg.replace(dep[0], `${dep[1]}#${latest}"`))
const run = (cmd) => execSync(cmd, { stdio: "inherit" })
try {
  run("pnpm install")
  run("pnpm check")
  console.log(`\nГотово: ядро ${latest}, pnpm check пройшов. Перегляньте зміни (git diff) і закомітьте package.json та pnpm-lock.yaml.`)
} catch {
  console.error(`\nПісля оновлення до ${latest} pnpm check не пройшов. Щоб відкотити: git checkout package.json pnpm-lock.yaml && pnpm install`)
  process.exit(1)
}
