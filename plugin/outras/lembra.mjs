#!/usr/bin/env node
// Lembra para as outras IAs (Codex, Gemini CLI, Cursor). Elas chamam este arquivo nos momentos certos e mandam os dados pela entrada.
//   node lembra.mjs <ia> inicio | pedido | resposta      chamado pela IA
//   node lembra.mjs trabalhar                            resume a fila, em segundo plano
//   node lembra.mjs estado                               mostra o que está acontecendo
// Nada da conversa se perde se a IA fechar no meio: fica na fila até dar certo.
import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  aplicar, aplicarSobre, buscarAntigos, lerJson, nomeSeguro, NOTA_SOBRE, notaNova, paraLembrar, pastaDaNota, pedidoDeResumo, raizPrincipal,
  semSegredo, trecho,
} from '../hooks/memoria.js'

export const CASA = process.env.LEMBRA_CASA || path.join(os.homedir(), '.lembra')
const FILA = path.join(CASA, 'fila')
const NOMES = { codex: 'Codex', gemini: 'Gemini', cursor: 'Cursor' }
const barra = (p) => String(p).replace(/\\/g, '/').replace(/(?<!^[a-z]:)\/+$/i, '')
const dois = (n) => String(n).padStart(2, '0')
const dia = (d = new Date()) => `${dois(d.getDate())}/${dois(d.getMonth() + 1)}/${d.getFullYear()}`
const carimbo = (d = new Date()) => `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())} ${dois(d.getHours())}h${dois(d.getMinutes())}`
const dormir = (ms) => new Promise((k) => setTimeout(k, ms))
const ler = (p) => { try { return fs.readFileSync(p, 'utf8') } catch { return null } }
export const config = () => { try { return JSON.parse(ler(path.join(CASA, 'config.json'))) || {} } catch { return {} } }
const anotar = (t) => { try { fs.mkdirSync(CASA, { recursive: true }); const p = path.join(CASA, 'registro.txt'); if ((fs.statSync(p, { throwIfNoEntry: false })?.size || 0) > 200000) fs.renameSync(p, `${p}.antigo`); fs.appendFileSync(p, `${carimbo()} ${semSegredo(t)}\n`) } catch { /* registro não é essencial */ } }

// Troca o arquivo de uma vez: quem lê vê o velho ou o novo, nunca a metade.
function gravar(p, texto) {
  fs.mkdirSync(path.dirname(p), { recursive: true })
  const novo = `${p}.${process.pid}.tmp`
  fs.writeFileSync(novo, texto)
  try { fs.renameSync(novo, p) } catch (e) { fs.rmSync(novo, { force: true }); throw e }
}

function base() {
  const c = config().cofre
  try { return c && fs.statSync(c).isDirectory() ? `${barra(c)}/Lembra` : null } catch { return null } // cofre fora do ar: espera
}

function raizDoProjeto(onde) {
  let p = path.resolve(onde || process.cwd())
  try { p = fs.realpathSync.native(p) } catch { /* usa como veio */ }
  for (let q = p; ; q = path.dirname(q)) {
    if (fs.existsSync(path.join(q, '.git'))) return barra(raizPrincipal(barra(q), fs.statSync(path.join(q, '.git')).isFile() ? ler(path.join(q, '.git')) : ''))
    if (path.dirname(q) === q) return barra(p)
  }
}

export function lugar(onde) {
  const b = base()
  if (!b) return null
  const raiz = raizDoProjeto(onde)
  const nome = nomeSeguro(raiz.split('/').pop())
  for (let n = 1; n < 50; n++) {
    const pasta = `${b}/${nome}${n > 1 ? ` (${n})` : ''}`
    const caminho = `${pasta}/Memória.md`
    const nota = ler(caminho)
    if (nota === null && fs.existsSync(caminho)) return null
    const dona = nota === null ? null : pastaDaNota(nota)
    if (dona === null || barra(dona).toLowerCase() === raiz.toLowerCase()) return { base: b, pasta, nome, raiz, caminho }
  }
  return null
}

async function comVez(pasta, f) {
  const vez = `${pasta}/.lembra-ocupado`
  fs.mkdirSync(pasta, { recursive: true })
  for (let n = 0; ; n++) {
    try { fs.writeFileSync(vez, String(Date.now()), { flag: 'wx' }); break } catch { /* outra IA está com a vez */ }
    try { if (Date.now() - fs.statSync(vez).mtimeMs > 30000) fs.rmSync(vez, { force: true }) } catch { /* já liberaram */ }
    if (n >= 60) throw new Error('outra conversa está gravando')
    await dormir(200)
  }
  try { return await f() } finally { fs.rmSync(vez, { force: true }) }
}

// Confere de novo logo antes de trocar: se a pessoa salvou a nota agora, recomeça com o texto dela.
async function mudarNota(caminho, nova, mudar) {
  for (let vez = 0; vez < 5; vez++) {
    const antes = ler(caminho)
    if (antes === null && fs.existsSync(caminho)) throw new Error('a nota existe e não abriu')
    const r = mudar(antes ?? nova)
    if (!r.feito.length && !r.mudou) return r
    if (ler(caminho) === antes) {
      try { gravar(caminho, r.nota); return r } catch (e) { if (vez === 4) throw e }
    }
    await dormir(150 * (vez + 1))
  }
  throw new Error('a nota estava sendo editada')
}

// ---------- o que a IA manda ----------
const idDe = (d) => String(d.session_id || d.conversation_id || 'sem-id').replace(/[^\w-]/g, '_').slice(0, 80)
const ondeDe = (d) => (d.workspace_roots?.[0] || d.cwd || process.cwd()).replace(/^\/([a-z]:)/i, '$1')

function enfileirar(ia, d, falas) {
  if (!falas.some((f) => f.text)) return
  fs.mkdirSync(FILA, { recursive: true, mode: 0o700 })
  const linhas = falas.filter((f) => f.text).map((f) => JSON.stringify({ ...f, text: semSegredo(f.text).slice(0, 60000), onde: ondeDe(d) })).join('\n')
  fs.appendFileSync(path.join(FILA, `${ia}--${idDe(d)}.jsonl`), `${linhas}\n`, { mode: 0o600 })
}

function chamarTrabalho() {
  if (process.env.LEMBRA_SEM_FILHO) return
  spawn(process.execPath, [fileURLToPath(import.meta.url), 'trabalhar'], { detached: true, stdio: 'ignore', windowsHide: true, cwd: CASA, env: process.env }).unref()
}

function responder(ia, evento, texto) {
  if (!texto) return {}
  if (ia === 'cursor') return { additional_context: texto }
  return { hookSpecificOutput: { hookEventName: evento, additionalContext: texto } }
}

// Conversa em pasta temporária é quase sempre de robô: não entra na memória, a não ser com "automaticas": true em config.json.
function robo(onde) {
  if (config().automaticas === true) return false
  let p = path.resolve(onde)
  try { p = fs.realpathSync.native(p) } catch { /* usa como veio */ }
  const dentro = (t) => { try { return `${barra(p)}/`.toLowerCase().startsWith(`${barra(fs.realpathSync.native(t))}/`.toLowerCase()) } catch { return false } }
  return dentro(os.tmpdir()) || (process.platform !== 'win32' && dentro('/tmp'))
}

export function atender(ia, acao, d) {
  if (robo(ondeDe(d))) return {}
  const evento = d.hook_event_name
  if (acao === 'inicio') {
    const l = lugar(ondeDe(d))
    if (fs.existsSync(FILA) && fs.readdirSync(FILA).length) chamarTrabalho() // sobra de uma conversa que fechou antes
    return responder(ia, evento || 'SessionStart', l && paraLembrar(ler(l.caminho), l.caminho, undefined, ler(`${l.base}/Sobre você.md`)))
  }
  if (acao === 'pedido') {
    enfileirar(ia, d, [{ role: 'user', text: d.prompt }])
    const l = lugar(ondeDe(d))
    return ia === 'cursor' ? { continue: true } : responder(ia, evento || 'UserPromptSubmit', l && buscarAntigos(ler(l.caminho), d.prompt || ''))
  }
  if (acao === 'resposta') {
    const texto = d.last_assistant_message ?? d.prompt_response ?? d.text
    enfileirar(ia, d, [{ role: 'assistant', text: texto }])
    chamarTrabalho()
  }
  return {}
}

// ---------- resumo, com a mesma IA da conversa ----------
const RESUMIR = {
  codex: (c) => ['codex', ['exec', '--ephemeral', '--ignore-user-config', '--ignore-rules', '--skip-git-repo-check', '--sandbox', 'read-only', '--disable', 'hooks', '-c', 'model_reasoning_effort="low"', ...(c.modelo_codex ? ['-m', c.modelo_codex] : []), '-']],
  gemini: (c) => ['gemini', ['--output-format', 'json', ...(c.modelo_gemini ? ['-m', c.modelo_gemini] : ['-m', 'flash'])]],
  cursor: (c) => ['cursor-agent', ['-p', '--output-format', 'text', '--mode', 'ask', ...(c.modelo_cursor ? ['--model', c.modelo_cursor] : [])]],
}

function resumir(ia, pedido) {
  const [programa, args] = RESUMIR[ia](config())
  const vazia = path.join(CASA, 'vazia')
  fs.mkdirSync(vazia, { recursive: true })
  const win = process.platform === 'win32' // no Windows estes programas são arquivos .cmd: precisam do shell. Os argumentos são fixos; a conversa vai pela entrada.
const opcoes = { cwd: vazia, input: pedido, encoding: 'utf8', timeout: 180000, maxBuffer: 1 << 25, windowsHide: true, env: { ...process.env, LEMBRA_FILHO: '1' } }
  const r = win ? spawnSync([programa, ...args.map((a) => (/[^\w.-]/.test(a) ? `"${a.replace(/"/g, '\\"')}"` : a))].join(' '), { ...opcoes, shell: true }) : spawnSync(programa, args, opcoes)
  if (r.error || r.status !== 0) throw new Error(`${NOMES[ia]} não resumiu: ${(r.error?.message || r.stderr || `código ${r.status}`).trim().slice(-300)}`)
  let texto = r.stdout
  if (ia === 'gemini') texto = lerJson(texto)?.response ?? texto
  const m = lerJson(texto)
  if (!m) throw new Error('o resumo veio ilegível')
  return m
}

async function resumirArquivo(nomeDoArquivo) {
  const p = path.join(FILA, nomeDoArquivo)
  const [ia, id] = nomeDoArquivo.replace(/\.jsonl$/, '').split('--')
  if (!NOMES[ia]) return
  const bruto = ler(p)
  const falas = (bruto || '').split('\n').filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)] } catch { return [] } })
  if (!falas.some((f) => f.role === 'assistant') && Date.now() - fs.statSync(p).mtimeMs < 600000) return // a resposta ainda vem
  const l = lugar(falas.at(-1)?.onde)
  if (!l) throw new Error('falta escolher o cofre do Obsidian')
  const novo = trecho(falas)
  const ctx = path.join(CASA, 'antes', `${ia}--${id}.txt`)
  if (novo) {
    const sobre = `${l.base}/Sobre você.md`
    const m = resumir(ia, pedidoDeResumo(semSegredo(ler(l.caminho) ?? notaNova(l.nome, l.raiz)), ler(ctx) || '', novo, semSegredo(ler(sobre) || '')))
    const { feito } = await comVez(l.pasta, () => mudarNota(l.caminho, notaNova(l.nome, l.raiz), (n) => aplicar(n, m, dia())))
    if (Array.isArray(m.sobre_voce) && m.sobre_voce.length) feito.push(...(await comVez(l.base, () => mudarNota(sobre, NOTA_SOBRE, (n) => aplicarSobre(n, m, dia())))).feito.map((f) => `Sobre você: ${f.replace(/^Preferências: /, '')}`))
    if (feito.length) {
      const pasta = `${l.pasta}/Conversas`
      fs.mkdirSync(pasta, { recursive: true })
      const curto = id.replace(/[^a-z0-9]/gi, '').slice(-8)
      const diario = fs.readdirSync(pasta).find((n) => n.endsWith(` ${curto}.md`)) || `${carimbo()} ${curto}.md`
      const antes = ler(`${pasta}/${diario}`) ?? `# Conversa de ${dia()} com o ${NOMES[ia]}\n\nProjeto: [[Lembra/${l.pasta.split('/').pop()}/Memória|${l.nome}]]\n`
      gravar(`${pasta}/${diario}`, `${antes.replace(/\s*$/, '')}\n\n**${carimbo().slice(11)}**\n${feito.map((f) => `- ${f}`).join('\n')}\n`)
    }
    anotar(`${NOMES[ia]}: guardei ${feito.length} em ${l.nome}`)
    gravar(ctx, novo.slice(-4000))
  }
  const agora = ler(p) || '' // falas que chegaram durante o resumo continuam na fila
  const resto = agora.startsWith(bruto) ? agora.slice(bruto.length) : ''
  if (resto) gravar(p, resto); else fs.rmSync(p, { force: true })
  return Boolean(resto)
}

export async function trabalhar() {
  if (!fs.existsSync(FILA)) return
  const vez = path.join(CASA, 'trabalhando')
  try { if (Date.now() - fs.statSync(vez).mtimeMs > 600000) fs.rmSync(vez, { force: true }) } catch { /* ninguém trabalhando */ }
  try { fs.writeFileSync(vez, String(process.pid), { flag: 'wx' }) } catch { return } // já há um; ele olha a fila de novo antes de sair
  try {
    for (let volta = 0; volta < 5; volta++) {
      let mais = false
      for (const f of fs.readdirSync(FILA).filter((n) => n.endsWith('.jsonl'))) {
        const t = new Date()
        fs.utimesSync(vez, t, t)
        try { mais = (await resumirArquivo(f)) || mais } catch (e) { anotar(`não guardei ${f.split('--')[0]}: ${e.message}. Fica na fila.`) }
      }
      if (!mais) { await dormir(1500); if (!fs.readdirSync(FILA).some((n) => n.endsWith('.jsonl') && Date.now() - fs.statSync(path.join(FILA, n)).mtimeMs < 4000)) break }
    }
  } finally { fs.rmSync(vez, { force: true }) }
}

function estado() {
  const l = lugar(process.cwd())
  const fila = fs.existsSync(FILA) ? fs.readdirSync(FILA).length : 0
  console.log(`Cofre: ${config().cofre || 'não escolhido'}\nNotas desta pasta: ${l?.caminho || '-'}\nConversas esperando para guardar: ${fila}\nÚltimas anotações:\n${(ler(path.join(CASA, 'registro.txt')) || 'nenhuma').trim().split('\n').slice(-5).join('\n')}`)
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) {
  const [ia, acao] = process.argv.slice(2)
  if (ia === 'trabalhar') await trabalhar()
  else if (ia === 'estado') estado()
  else {
    let saida = {}
    if (!process.env.LEMBRA_FILHO && NOMES[ia]) { // o resumo também é uma conversa da IA: não guarda a si mesmo
      try { saida = atender(ia, acao, JSON.parse(fs.readFileSync(0, 'utf8').replace(/^\uFEFF/, '') || '{}')) } catch (e) { anotar(`${ia} ${acao}: ${e.message}`) } // defeito nosso nunca atrapalha a IA
    }
    process.stdout.write(JSON.stringify(saida))
  }
}
