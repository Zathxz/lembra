// node --test tests/outras.test.mjs    IAs de mentira, com os dados no formato oficial de cada uma. Não gasta cota nem toca nas suas pastas.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const win = process.platform === 'win32'

function mundo(resumo) {
  const t = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'lembra-')))
  for (const p of ['lar/.codex', 'lar/.gemini', 'lar/.cursor', 'cofre/.obsidian', 'bin', 'proj/loja/.git', 'proj/loja/sub', 'outro/loja']) fs.mkdirSync(path.join(t, p), { recursive: true })
  // Programa falso: anota o que recebeu e devolve o resumo pedido.
  fs.writeFileSync(path.join(t, 'bin/falso.mjs'), `import fs from 'node:fs'\nconst e=fs.readFileSync(0,'utf8');fs.appendFileSync(${JSON.stringify(path.join(t, 'recebido.txt'))},process.argv.slice(2).join(' ')+' FILHO='+process.env.LEMBRA_FILHO+'\\n'+e+'\\n=====\\n')\nif(fs.existsSync(${JSON.stringify(path.join(t, 'quebrado'))}))process.exit(1)\nconst r=fs.readFileSync(${JSON.stringify(path.join(t, 'resumo.json'))},'utf8')\nif(process.argv[3]==='features'){console.log('hooks stable true\\nshell_tool stable true');process.exit(0)}\nif(fs.existsSync(${JSON.stringify(path.join(t, 'antigo'))})&&process.argv.join(' ').includes('model_instructions_file'))process.exit(2)\nconsole.log(process.argv[2]==='gemini'?JSON.stringify({response:r,stats:{models:{f:{tokens:{total:50}}}}}):process.argv[2]==='codex'?JSON.stringify({type:'item.completed',item:{type:'agent_message',text:r}})+'\\n'+JSON.stringify({type:'turn.completed',usage:{input_tokens:100,output_tokens:5}}):r)\n`)
  for (const n of ['codex', 'gemini', 'cursor-agent']) {
    const f = path.join(t, 'bin', n + (win ? '.cmd' : ''))
    fs.writeFileSync(f, win ? `@node "%~dp0falso.mjs" ${n} %*\r\n` : `#!/bin/sh\nexec node "$(dirname "$0")/falso.mjs" ${n} "$@"\n`)
    fs.chmodSync(f, 0o755)
  }
  const lar = path.join(t, 'lar')
  const env = { ...process.env, HOME: lar, USERPROFILE: lar, APPDATA: path.join(t, 'appdata'), CODEX_HOME: '', LEMBRA_CASA: '', LEMBRA_SEM_FILHO: '1', LEMBRA_ESPERA_MS: '0', LEMBRA_FILHO: '', PATH: path.join(t, 'bin') + path.delimiter + path.dirname(process.execPath) + (win ? `${path.delimiter}${process.env.SystemRoot}\\System32` : `${path.delimiter}/usr/bin${path.delimiter}/bin`), Path: undefined }
  delete env.Path; delete env.CODEX_HOME; delete env.LEMBRA_CASA; delete env.LEMBRA_FILHO
  const m = {
    t, env, nota: (p = 'loja') => fs.readFileSync(path.join(t, 'cofre/Lembra', p, 'Memória.md'), 'utf8'),
    resumo: (r) => fs.writeFileSync(path.join(t, 'resumo.json'), JSON.stringify(r)),
    node: (a, entrada, mais = {}) => { const r = spawnSync(process.execPath, a, { env: { ...env, ...mais }, input: entrada === undefined ? '' : JSON.stringify(entrada), encoding: 'utf8', cwd: t }); assert.equal(r.status, 0, r.stderr + r.stdout); return r.stdout },
    instalar: (...a) => m.node([path.join(RAIZ, 'instalar.mjs'), ...a]),
    chamar: (ia, acao, d, mais) => JSON.parse(m.node([path.join(lar, '.lembra/programa/outras/lembra.mjs'), ia, acao], d, mais)),
    trabalhar: (mais) => m.node([path.join(lar, '.lembra/programa/outras/lembra.mjs'), 'trabalhar'], undefined, mais),
    config: (x) => { const p = path.join(lar, '.lembra/config.json'); fs.writeFileSync(p, JSON.stringify({ ...JSON.parse(fs.readFileSync(p, 'utf8')), ...x })) },
    fila: () => fs.readdirSync(path.join(lar, '.lembra/fila')).length,
  }
  m.resumo(resumo || {})
  return m
}
const instalado = (r) => { const m = mundo(r); m.instalar('--sim', '--cofre', path.join(m.t, 'cofre'), '--ias', 'codex,gemini,cursor'); m.config({ automaticas: true }); return m }
const onde = (m, p = 'proj/loja') => path.join(m.t, p)

const FORMATO = {
  codex: (m, o) => [['inicio', { session_id: 'cx1', cwd: o, hook_event_name: 'SessionStart', source: 'startup' }], ['pedido', { session_id: 'cx1', cwd: o, hook_event_name: 'UserPromptSubmit', prompt: 'Decidi usar verde.' }], ['resposta', { session_id: 'cx1', cwd: o, hook_event_name: 'Stop', last_assistant_message: 'Certo, verde.' }]],
  gemini: (m, o) => [['inicio', { session_id: 'gm1', cwd: o, hook_event_name: 'SessionStart', source: 'startup' }], ['pedido', { session_id: 'gm1', cwd: o, hook_event_name: 'BeforeAgent', prompt: 'Decidi usar verde.' }], ['resposta', { session_id: 'gm1', cwd: o, hook_event_name: 'AfterAgent', prompt: 'Decidi usar verde.', prompt_response: 'Certo, verde.' }]],
  cursor: (m, o) => [['inicio', { conversation_id: 'cu1', session_id: 'cu1', workspace_roots: [o], hook_event_name: 'sessionStart' }], ['pedido', { conversation_id: 'cu1', workspace_roots: [o], hook_event_name: 'beforeSubmitPrompt', prompt: 'Decidi usar verde.' }], ['resposta', { conversation_id: 'cu1', workspace_roots: [o], hook_event_name: 'afterAgentResponse', text: 'Certo, verde.' }]],
}

for (const ia of Object.keys(FORMATO)) test(`${ia}: guarda, e outra IA lembra`, () => {
  const m = instalado({ decisoes: [{ texto: 'A cor do site é verde.' }], sobre_voce: ['Prefere respostas curtas.'], onde_parou: 'Escolhendo cores.' })
  for (const [acao, d] of FORMATO[ia](m, onde(m, 'proj/loja/sub'))) m.chamar(ia, acao, d)
  assert.equal(m.fila(), 1)
  m.trabalhar()
  assert.equal(m.fila(), 0)
  assert.match(m.nota(), /- A cor do site é verde\. \(\d\d\/\d\d\/\d{4}\)/)
  const pedido = fs.readFileSync(path.join(m.t, 'recebido.txt'), 'utf8')
  assert.match(pedido, /PESSOA: Decidi usar verde\.[\s\S]*IA: Certo, verde\./)
  assert.match(pedido, /FILHO=1/)
  for (const outra of Object.keys(FORMATO)) {
    const r = m.chamar(outra, 'inicio', FORMATO[outra](m, onde(m))[0][1])
    const texto = outra === 'cursor' ? r.additional_context : r.hookSpecificOutput.additionalContext
    assert.match(texto, /verde/)
    assert.match(texto, /respostas curtas/)
    if (outra !== 'cursor') assert.equal(r.hookSpecificOutput.hookEventName, 'SessionStart')
  }
  const vizinho = m.chamar('codex', 'inicio', { session_id: 'z', cwd: onde(m, 'outro/loja'), hook_event_name: 'SessionStart' }).hookSpecificOutput.additionalContext
  assert.doesNotMatch(vizinho, /verde/) // outro projeto com o mesmo nome: só o jeito da pessoa
  assert.match(vizinho, /respostas curtas/)
})

test('se o resumo falha, nada se perde; e senha não vai para lugar nenhum', () => {
  const m = instalado({ decisoes: ['Usar azul no rodapé.'] })
  fs.writeFileSync(path.join(m.t, 'quebrado'), '')
  m.chamar('codex', 'pedido', { session_id: 'a', cwd: onde(m), prompt: 'Use azul. Minha senha é Lua#2026x' })
  m.chamar('codex', 'resposta', { session_id: 'a', cwd: onde(m), last_assistant_message: 'ok' })
  m.trabalhar()
  assert.equal(m.fila(), 1)
  fs.rmSync(path.join(m.t, 'quebrado'))
  m.trabalhar()
  assert.equal(m.fila(), 0)
  assert.match(m.nota(), /azul/)
  const tudo = fs.readdirSync(m.t, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => fs.readFileSync(path.join(f.parentPath ?? f.path, f.name), 'utf8')).join('\n')
  assert.doesNotMatch(tudo, /Lua#2026x/)
})

test('junta várias respostas num resumo só, e a próxima conversa já sabe antes dele', () => {
  const m = instalado({ decisoes: ['Usar azul.'] })
  const espera = { LEMBRA_ESPERA_MS: '600000' }
  const vezes = () => { try { return fs.readFileSync(path.join(m.t, 'recebido.txt'), 'utf8').split('TRECHO_NOVO>\n').length >> 1 } catch { return 0 } }
  for (let i = 0; i < 5; i++) {
    m.chamar('codex', 'pedido', { session_id: 'a', cwd: onde(m), prompt: `Pedido ${i}: a etiqueta é roxa` }, espera)
    m.chamar('codex', 'resposta', { session_id: 'a', cwd: onde(m), last_assistant_message: 'ok' }, espera)
    m.trabalhar(espera)
  }
  assert.equal(vezes(), 0)
  assert.match(m.chamar('gemini', 'inicio', { session_id: 'b', cwd: onde(m), hook_event_name: 'SessionStart' }, espera).hookSpecificOutput.additionalContext, /ainda não resumida[\s\S]*etiqueta é roxa/)
  m.chamar('codex', 'pedido', { session_id: 'a', cwd: onde(m), prompt: 'texto '.repeat(1500) }, espera)
  m.chamar('codex', 'pedido', { session_id: 'a', cwd: onde(m), prompt: 'texto '.repeat(1500) }, espera)
  m.chamar('codex', 'resposta', { session_id: 'a', cwd: onde(m), last_assistant_message: 'ok' }, espera)
  m.trabalhar(espera)
  assert.equal(vezes(), 1)
  assert.equal(m.fila(), 0)
  assert.match(m.node([path.join(m.t, 'lar/.lembra/programa/outras/lembra.mjs'), 'estado']), /Codex 105 tokens em 1/)
})

test('Codex antigo, que recusa o modo enxuto, ainda anota', () => {
  const m = instalado({ decisoes: ['Usar azul.'] })
  fs.writeFileSync(path.join(m.t, 'antigo'), '')
  m.chamar('codex', 'resposta', { session_id: 'a', cwd: onde(m), last_assistant_message: 'azul' })
  m.trabalhar()
  assert.match(m.nota(), /Usar azul/)
})

test('o resumo não guarda a si mesmo, e entrada ruim não quebra a IA', () => {
  const m = instalado()
  assert.deepEqual(m.chamar('codex', 'resposta', { session_id: 'a', last_assistant_message: 'x' }, { LEMBRA_FILHO: '1' }), {})
  assert.deepEqual(m.chamar('codex', 'resposta', 'lixo'), {})
  assert.equal(fs.existsSync(path.join(m.t, 'lar/.lembra/fila')), false)
})

test('conversa em pasta temporária não entra, a não ser que a pessoa ligue', () => {
  const m = instalado()
  m.config({ automaticas: false })
  assert.deepEqual(m.chamar('codex', 'resposta', { session_id: 'a', cwd: onde(m), last_assistant_message: 'x' }), {})
  assert.equal(fs.existsSync(path.join(m.t, 'lar/.lembra/fila')), false)
})

test('item antigo volta quando o assunto volta', () => {
  const m = instalado()
  const p = path.join(m.t, 'cofre/Lembra/loja/Memória.md')
  fs.mkdirSync(path.dirname(p), { recursive: true })
  const enche = Array.from({ length: 60 }, (_, i) => `- Assunto ${i} ${'palavra '.repeat(25)}`).join('\n')
  fs.writeFileSync(p, `# loja\n\n## Aprendizados\n\n- A impressora térmica só aceita papel de 58 mm.\n${enche}\n`)
  const inicio = m.chamar('codex', 'inicio', { session_id: 'a', cwd: onde(m), hook_event_name: 'SessionStart' }).hookSpecificOutput.additionalContext
  assert.doesNotMatch(inicio, /58 mm/)
  const r = m.chamar('codex', 'pedido', { session_id: 'a', cwd: onde(m), hook_event_name: 'UserPromptSubmit', prompt: 'qual papel vai na impressora?' })
  assert.match(r.hookSpecificOutput.additionalContext, /58 mm/)
  assert.deepEqual(m.chamar('codex', 'pedido', { session_id: 'a', cwd: onde(m), prompt: 'bom dia' }), {})
})

test('instalar preserva o que já existe, repetir não duplica, tirar devolve', () => {
  const m = mundo()
  const cx = path.join(m.t, 'lar/.codex/hooks.json')
  const gm = path.join(m.t, 'lar/.gemini/settings.json')
  const meu = { hooks: { Stop: [{ hooks: [{ type: 'command', command: 'meu.exe' }] }] } }
  fs.writeFileSync(cx, JSON.stringify(meu))
  fs.writeFileSync(gm, '{ // comentário\n "tema": 1 }')
  const a = ['--sim', '--cofre', path.join(m.t, 'cofre'), '--ias', 'codex,gemini,cursor']
  assert.match(m.instalar(...a), /Gemini CLI: .*Não mexi/)
  assert.match(m.instalar(...a), /Codex: já estava ligado/)
  const d = JSON.parse(fs.readFileSync(cx, 'utf8'))
  assert.equal(d.hooks.Stop.length, 2)
  assert.equal(d.hooks.Stop[0].hooks[0].command, 'meu.exe')
  assert.equal(fs.readFileSync(gm, 'utf8').includes('comentário'), true)
  m.instalar('--tirar')
  assert.deepEqual(JSON.parse(fs.readFileSync(cx, 'utf8')), meu)
})
