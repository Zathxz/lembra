#!/usr/bin/env node
// Liga o Lembra nas IAs deste computador. Windows, Mac e Linux. Precisa do Node 18 ou mais novo.
//   node instalar.mjs                     acha as IAs e o cofre, mostra o plano e pergunta
//   node instalar.mjs --sim               não pergunta
//   node instalar.mjs --cofre PASTA --ias codex,gemini
//   node instalar.mjs --tirar             desliga de todas; as notas ficam
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createInterface } from 'node:readline/promises'
import { fileURLToPath } from 'node:url'

const AQUI = path.dirname(fileURLToPath(import.meta.url))
const LAR = os.homedir()
const CASA = process.env.LEMBRA_CASA || path.join(LAR, '.lembra')
const args = process.argv.slice(2)
const tem = (n) => args.includes(n)
const valor = (n) => (tem(n) ? args[args.indexOf(n) + 1] : null)
const ler = (p) => { try { return fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, '') } catch { return null } }
const PROGRAMA = path.join(CASA, 'programa', 'outras', 'lembra.mjs')
const comando = (ia, acao) => `node "${PROGRAMA.replace(/\\/g, '/')}" ${ia} ${acao}`
const NOSSO = /\.lembra\/programa\/outras\/lembra\.mjs|programa\/outras\/lembra\.mjs/

const grupo = (ia, acao, tempo) => ({ hooks: [{ type: 'command', command: comando(ia, acao), timeout: tempo }] })
const IAS = {
  codex: { nome: 'Codex', pasta: path.join(process.env.CODEX_HOME || path.join(LAR, '.codex')), arquivo: 'hooks.json', eventos: { SessionStart: grupo('codex', 'inicio', 15), UserPromptSubmit: grupo('codex', 'pedido', 10), Stop: grupo('codex', 'resposta', 10) }, depois: 'Abra o Codex, escreva /hooks e aceite os três gatilhos do Lembra. Sem isso ele não anota.' },
  gemini: { nome: 'Gemini CLI', pasta: path.join(LAR, '.gemini'), arquivo: 'settings.json', eventos: { SessionStart: grupo('gemini', 'inicio', 15000), BeforeAgent: grupo('gemini', 'pedido', 10000), AfterAgent: grupo('gemini', 'resposta', 10000) } },
  cursor: { nome: 'Cursor', pasta: path.join(LAR, '.cursor'), arquivo: 'hooks.json', extra: { version: 1 }, eventos: { sessionStart: { command: comando('cursor', 'inicio'), timeout: 15 }, beforeSubmitPrompt: { command: comando('cursor', 'pedido'), timeout: 10 }, afterAgentResponse: { command: comando('cursor', 'resposta'), timeout: 10 } }, depois: 'Precisa também do programa cursor-agent, que faz o resumo.' },
}

function cofres() {
  for (const p of [process.env.APPDATA && path.join(process.env.APPDATA, 'obsidian/obsidian.json'), path.join(LAR, 'Library/Application Support/obsidian/obsidian.json'), path.join(LAR, '.config/obsidian/obsidian.json'), path.join(LAR, '.var/app/md.obsidian.Obsidian/config/obsidian/obsidian.json')]) {
    try { const v = Object.values(JSON.parse(ler(p)).vaults || {}).map((x) => x.path).filter((x) => fs.existsSync(x)); if (v.length) return v } catch { /* não é este */ }
  }
  return []
}

const semNosso = (lista) => (Array.isArray(lista) ? lista : []).map((g) => (g?.hooks ? { ...g, hooks: g.hooks.filter((h) => !NOSSO.test(h?.command || '')) } : g)).filter((g) => (g?.hooks ? g.hooks.length : !NOSSO.test(g?.command || '')))

// Mexe só nos gatilhos do Lembra; o resto do arquivo fica igual. Guarda uma cópia antes.
function mudarConfig(ia, ligar) {
  const p = path.join(ia.pasta, ia.arquivo)
  const texto = ler(p)
  if (texto === null && (!ligar || fs.existsSync(p))) return ligar ? `${ia.nome}: não consegui ler ${p}. Não mexi.` : null
  let d
  try { d = texto?.trim() ? JSON.parse(texto) : {} } catch { return `${ia.nome}: ${p} não é um JSON comum. Não mexi.` }
  const antes = JSON.stringify(d)
  d.hooks ??= {}
  for (const [evento, g] of Object.entries(ia.eventos)) {
    const resto = semNosso(d.hooks[evento])
    if (ligar) resto.push(g)
    if (resto.length) d.hooks[evento] = resto; else delete d.hooks[evento]
  }
  if (ligar) for (const [k, v] of Object.entries(ia.extra || {})) d[k] ??= v
  if (!ligar && !Object.keys(d.hooks).length) delete d.hooks
  if (JSON.stringify(d) === antes) return `${ia.nome}: já estava ${ligar ? 'ligado' : 'desligado'}.`
  if (texto !== null) fs.writeFileSync(`${p}.antes-do-lembra-${new Date().toISOString().replace(/\D/g, '').slice(0, 14)}`, texto)
  fs.mkdirSync(ia.pasta, { recursive: true })
  const novo = `${p}.lembra.tmp`
  fs.writeFileSync(novo, `${JSON.stringify(d, null, 2)}\n`)
  fs.renameSync(novo, p)
  return `${ia.nome}: ${ligar ? 'ligado' : 'desligado'}.${ligar && ia.depois ? ` ${ia.depois}` : ''}`
}

const win = process.platform === 'win32'
const claude = (...a) => (win ? spawnSync(['claude', ...a.map((x) => (/[^\w.@-]/.test(x) ? `"${x}"` : x))].join(' '), { encoding: 'utf8', shell: true, windowsHide: true, timeout: 120000 }) : spawnSync('claude', a, { encoding: 'utf8', timeout: 120000 }))

async function main() {
  const existe = Object.keys(IAS).filter((k) => fs.existsSync(IAS[k].pasta))
  if (tem('--tirar')) {
    for (const k of Object.keys(IAS)) { const r = mudarConfig(IAS[k], false); if (r) console.log(r) }
    if (claude('--version').status === 0) console.log(claude('plugin', 'uninstall', 'lembra@lembra').status === 0 ? 'Claude: desligado.' : 'Claude: não estava ligado.')
    return console.log('Suas notas continuam no Obsidian.')
  }
  const temClaude = claude('--version').status === 0
  const pedidas = valor('--ias')?.split(',').map((x) => x.trim().toLowerCase()) || [...(temClaude ? ['claude'] : []), ...existe]
  const estranhas = pedidas.filter((k) => k !== 'claude' && !IAS[k])
  if (estranhas.length) { console.log(`Não conheço: ${estranhas.join(', ')}. Conheço: claude, ${Object.keys(IAS).join(', ')}.`); process.exit(1) }
  const conversa = tem('--sim') || !process.stdin.isTTY ? null : createInterface({ input: process.stdin, output: process.stdout })
  try {
    let atual = null
    try { atual = JSON.parse(ler(path.join(CASA, 'config.json'))) } catch { /* primeira vez */ }
    let cofre = valor('--cofre') || atual?.cofre
    const achados = cofres()
    if (!cofre && achados.length === 1) cofre = achados[0]
    if (!cofre && conversa) {
      console.log(achados.length ? `Seus cofres do Obsidian:\n${achados.map((c, i) => `  ${i + 1}. ${c}`).join('\n')}` : 'Não achei nenhum cofre do Obsidian.')
      const r = (await conversa.question(achados.length ? 'Qual usar? Número ou caminho: ' : 'Caminho da pasta: ')).trim()
      cofre = achados[Number(r) - 1] || r
    }
    if (!cofre || !fs.statSync(cofre, { throwIfNoEntry: false })?.isDirectory()) { console.log(`Escolha o cofre com --cofre PASTA.${achados.length ? `\nAchei:\n${achados.map((c) => `  ${c}`).join('\n')}` : ''}`); process.exit(1) }
    cofre = path.resolve(cofre)
    console.log(`Plano:\n  Notas em: ${path.join(cofre, 'Lembra')}\n  Ligar em: ${pedidas.map((k) => (k === 'claude' ? 'Claude' : IAS[k].nome)).join(', ') || 'nenhuma IA encontrada'}`)
    if (conversa && !/^(s|sim|y|yes)$/i.test((await conversa.question('Fazer isso? (s/n) ')).trim())) return console.log('Nada mudou.')
    fs.mkdirSync(CASA, { recursive: true, mode: 0o700 })
    for (const parte of ['outras', 'hooks', 'package.json']) fs.cpSync(path.join(AQUI, parte), path.join(CASA, 'programa', parte), { recursive: true })
    fs.writeFileSync(path.join(CASA, 'config.json'), `${JSON.stringify({ ...atual, cofre }, null, 2)}\n`)
    for (const k of pedidas) {
      if (k !== 'claude') { console.log(mudarConfig(IAS[k], true)); continue }
      const a = claude('plugin', 'marketplace', 'add', path.dirname(AQUI))
      const b = claude('plugin', 'install', 'lembra@lembra', '--config', `cofre=${cofre}`)
      console.log(b.status === 0 ? 'Claude: ligado. Vale nas conversas novas.' : `Claude: não liguei. ${(b.stderr || b.stdout || a.stderr || '').trim().slice(-300)}`)
    }
  } finally { conversa?.close() }
}
await main()
