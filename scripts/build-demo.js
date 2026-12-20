import { mkdirSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs'

mkdirSync('dist', { recursive: true })
const html = readFileSync('public/index.html', 'utf8')
writeFileSync('dist/index.html', html.replace('<html lang="en">', '<html lang="en" data-demo>'))
for (const name of ['style.css', 'app.js']) copyFileSync('public/' + name, 'dist/' + name)
