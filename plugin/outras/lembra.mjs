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
  aplicar, aplicarSobre, buscarAntigos, ESPERA, falasDe, lerJson, LOTE, nomeSeguro, NOTA_SOBRE, notaNova, paraLembrar, pastaDaNota, pedidoDeResumo, raizPrincipal,
  recente, semSegredo, trecho,
} from '../hooks/memoria.js'

export const CASA = process.env.LEMBRA_CASA || path.join(os.homedir(), '.lembra')
const FILA = path.join(CASA, 'fila')
const PAUSA = Number(process.env.LEMBRA_ESPERA_MS ?? ESPERA)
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
  const boas = falasDe(falas)
  if (!boas.length) return
  fs.mkdirSync(FILA, { recursive: true, mode: 0o700 })
  const raiz = raizDoProjeto(ondeDe(d))
  fs.appendFileSync(path.join(FILA, `${ia}--${idDe(d)}.jsonl`), boas.map((f) => `${JSON.stringify({ ...f, raiz })}\n`).join(''), { mode: 0o600 })
}

const lerFila = () => (fs.existsSync(FILA) ? fs.readdirSync(FILA) : []).filter((n) => n.endsWith('.jsonl')).flatMap((nome) => {
  const p = path.join(FILA, nome)
  const bruto = ler(p)
  if (!bruto) return []
  const falas = bruto.split('\n').flatMap((l) => { try { return [JSON.parse(l)] } catch { return [] } })
  return falas.length ? [{ nome, p, bruto, falas, ia: nome.split('--')[0], parada: Date.now() - fs.statSync(p).mtimeMs, tamanho: falas.reduce((s, f) => s + String(f.text).length, 0) }] : []
})
// As do Claude quem resume é ele. As outras viram nota quando juntam um lote ou quando a conversa para.
const pronta = (x) => NOMES[x.ia] && x.falas.some((f) => f.role === 'assistant') && (x.tamanho >= LOTE || x.parada >= PAUSA) || (NOMES[x.ia] && x.parada >= PAUSA + 600000)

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
    const fila = lerFila()
    if (fila.some((x) => NOMES[x.ia])) chamarTrabalho() // sobra de uma conversa que fechou antes
    const cru = l ? recente(fila.filter((x) => String(x.falas.at(-1).raiz).toLowerCase() === l.raiz.toLowerCase() && !x.nome.includes(idDe(d))).sort((a, b) => b.parada - a.parada).flatMap((x) => x.falas)) : ''
    return responder(ia, evento || 'SessionStart', l && paraLembrar(ler(l.caminho), l.caminho, undefined, ler(`${l.base}/Sobre você.md`), cru))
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
// O Codex carrega uns 19 mil tokens de instruções e ferramentas antes de ler o pedido. Resumir não usa nada disso: sem eles, uns 3 mil.
const SEM = ['hooks', 'shell_tool', 'unified_exec', 'sleep_tool', 'code_mode_host', 'workspace_dependencies', 'shell_snapshot', 'apps', 'plugins', 'multi_agent', 'browser_use', 'browser_use_external', 'browser_use_full_cdp_access', 'computer_use', 'image_generation', 'goals', 'memories', 'tool_suggest', 'in_app_browser', 'remote_plugin', 'plugin_sharing', 'skill_mcp_dependency_install']
const BASE = 'Você resume conversas em notas. Responda só com JSON, sem usar ferramentas.'
const win = process.platform === 'win32' // no Windows estes programas são arquivos .cmd: precisam do shell. Os argumentos são fixos; a conversa vai pela entrada.
function rodar(programa, args, mais = {}) {
  const opcoes = { cwd: path.join(CASA, 'vazia'), encoding: 'utf8', timeout: 180000, maxBuffer: 1 << 25, windowsHide: true, ...mais, env: { ...process.env, LEMBRA_FILHO: '1', ...mais.env } }
  return win ? spawnSync([programa, ...args.map((a) => (/[^\w.-]/.test(a) ? `"${a.replace(/"/g, '\\"')}"` : a))].join(' '), { ...opcoes, shell: true }) : spawnSync(programa, args, opcoes)
}
const doCodex = ['exec', '--ephemeral', '--ignore-user-config', '--ignore-rules', '--skip-git-repo-check', '--sandbox', 'read-only', '--json', '-c', 'model_reasoning_effort="low"']
const RESUMIR = {
  codex: (c, instrucoes) => {
    const existem = new Set((rodar('codex', ['features', 'list']).stdout || '').split('\n').map((l) => l.trim().split(/\s+/)[0]))
    const enxuto = [...SEM.filter((f) => existem.has(f)).flatMap((f) => ['--disable', f]), ...[`model_instructions_file="${barra(instrucoes)}"`, 'include_permissions_instructions=false', 'include_environment_context=false', 'include_collaboration_mode_instructions=false', 'include_apps_instructions=false', 'skills.include_instructions=false', 'project_doc_max_bytes=0', 'web_search="disabled"', 'agents.enabled=false'].flatMap((x) => ['-c', x])]
    const modelo = c.modelo_codex ? ['-m', c.modelo_codex] : []
    return [['codex', [...doCodex, ...enxuto, ...modelo, '-']], ['codex', [...doCodex, '--disable', 'hooks', ...modelo, '-']]] // o segundo só se esta versão recusar o modo enxuto
  },
  gemini: (c, instrucoes) => [['gemini', ['--output-format', 'json', '-m', c.modelo_gemini || 'flash'], { env: { GEMINI_SYSTEM_MD: instrucoes } }]],
  cursor: (c) => [['cursor-agent', ['-p', '--output-format', 'text', '--mode', 'ask', ...(c.modelo_cursor ? ['--model', c.modelo_cursor] : [])]]],
}

function lerResposta(ia, saida) {
  if (ia === 'gemini') {
    const d = lerJson(saida)
    const tokens = Object.values(d?.stats?.models || {}).reduce((s, m) => s + (m.tokens?.total || 0), 0)
    return { texto: d?.response ?? saida, tokens }
  }
  if (ia !== 'codex') return { texto: saida, tokens: 0 }
  const eventos = saida.split('\n').flatMap((l) => { try { return [JSON.parse(l)] } catch { return [] } })
  const fala = eventos.filter((e) => e.item?.type === 'agent_message').at(-1)?.item.text
  const u = eventos.filter((e) => e.usage).at(-1)?.usage
  return { texto: fala ?? saida, tokens: (u?.input_tokens || 0) + (u?.output_tokens || 0) }
}

function somarGasto(ia, tokens) {
  const p = path.join(CASA, 'gasto.json')
  let g = {}
  try { g = JSON.parse(ler(p)) || {} } catch { /* primeira vez */ }
  if (g.dia !== dia()) g = { dia: dia() }
  g[ia] = { vezes: (g[ia]?.vezes || 0) + 1, tokens: (g[ia]?.tokens || 0) + tokens }
  gravar(p, JSON.stringify(g))
}

function resumir(ia, pedido) {
  fs.mkdirSync(path.join(CASA, 'vazia'), { recursive: true })
  const instrucoes = path.join(CASA, 'instrucoes.md')
  if (ler(instrucoes) !== BASE) gravar(instrucoes, BASE)
  let r
  for (const [programa, args, mais] of RESUMIR[ia](config(), instrucoes)) {
    r = rodar(programa, args, { input: pedido, ...mais })
    if (!r.error && r.status === 0) break
  }
  if (r.error || r.status !== 0) throw new Error(`${NOMES[ia]} não resumiu: ${(r.error?.message || r.stderr || `código ${r.status}`).trim().slice(-300)}`)
  const { texto, tokens } = lerResposta(ia, r.stdout)
  somarGasto(ia, tokens)
  const m = lerJson(texto)
  if (!m) throw new Error('o resumo veio ilegível')
  return { m, tokens }
}

async function resumirArquivo({ nome, p, bruto, falas, ia }) {
  const id = nome.replace(/\.jsonl$/, '').split('--')[1]
  const l = lugar(falas.at(-1).raiz)
  if (!l) throw new Error('falta escolher o cofre do Obsidian')
  const novo = trecho(falas)
  const ctx = path.join(CASA, 'antes', `${ia}--${id}.txt`)
  if (novo) {
    const sobre = `${l.base}/Sobre você.md`
    const { m, tokens } = resumir(ia, pedidoDeResumo(semSegredo(ler(l.caminho) ?? notaNova(l.nome, l.raiz)), ler(ctx) || '', novo, semSegredo(ler(sobre) || '')))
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
    anotar(`${NOMES[ia]}: guardei ${feito.length} em ${l.nome}, ${tokens || '?'} tokens`)
    gravar(ctx, novo.slice(-1500))
  }
  const agora = ler(p) || '' // falas que chegaram durante o resumo continuam na fila
  const resto = agora.startsWith(bruto) ? agora.slice(bruto.length) : ''
  if (resto) gravar(p, resto); else fs.rmSync(p, { force: true })
}

export async function trabalhar() {
  if (!fs.existsSync(FILA)) return
  const vez = path.join(CASA, 'trabalhando')
  try { if (Date.now() - fs.statSync(vez).mtimeMs > 600000) fs.rmSync(vez, { force: true }) } catch { /* ninguém trabalhando */ }
  try { fs.writeFileSync(vez, String(process.pid), { flag: 'wx' }) } catch { return } // já há um; ele olha a fila de novo antes de sair
  const falhas = {}
  try {
    for (;;) { // fica por perto enquanto houver conversa esperando para juntar um lote; dormindo, não gasta nada
      const fila = lerFila().filter((x) => NOMES[x.ia] && (falhas[x.nome] || 0) < 2)
      if (!fila.length) break
      for (const x of fila.filter(pronta)) {
        const agora = new Date()
        fs.utimesSync(vez, agora, agora)
        try { await resumirArquivo(x) } catch (e) { falhas[x.nome] = (falhas[x.nome] || 0) + 1; anotar(`não guardei ${x.ia}: ${e.message}. Fica na fila.`) } // tenta de novo na próxima conversa
      }
      if (process.env.LEMBRA_SEM_FILHO) break
      const agora = new Date()
      fs.utimesSync(vez, agora, agora)
      await dormir(Math.min(15000, PAUSA || 1000))
    }
  } finally { fs.rmSync(vez, { force: true }) }
}

function estado() {
  const l = lugar(process.cwd())
  const fila = lerFila().length
  let g = {}
  try { g = JSON.parse(ler(path.join(CASA, 'gasto.json'))) || {} } catch { /* nada gasto */ }
  const gasto = g.dia === dia() ? Object.entries(g).filter(([k]) => NOMES[k]).map(([k, v]) => `${NOMES[k]} ${v.tokens} tokens em ${v.vezes}`).join(', ') : ''
  console.log(`Cofre: ${config().cofre || 'não escolhido'}\nNotas desta pasta: ${l?.caminho || '-'}\nConversas esperando para guardar: ${fila}\nGasto do Lembra hoje: ${gasto || 'nenhum'}\nÚltimas anotações:\n${(ler(path.join(CASA, 'registro.txt')) || 'nenhuma').trim().split('\n').slice(-5).join('\n')}`)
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
