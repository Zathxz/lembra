import { describe, expect, test } from 'claude-code/testing'
import { aplicar, continuacaoServe, falasDe, lerJson, pedidoDeResumo, recente, nomeSeguro, notaNova, paraLembrar, pastaDaNota, semSegredo, trecho } from '../hooks/memoria.js'

const D = '27/12/2026'
const base = () => notaNova('Loja', 'C:/projetos/loja')

describe('notas', () => {
  test('guarda, não repete e substitui', () => {
    let r = aplicar(base(), { decisoes: [{ texto: 'O frete é grátis acima de R$ 100.' }], pendencias: ['Comprar o domínio.'], onde_parou: 'Montando a vitrine.' }, D)
    expect(r.feito.length).toBe(2)
    expect(r.nota).toContain('- O frete é grátis acima de R$ 100. (27/12/2026)')
    expect(r.nota).toContain('- [ ] Comprar o domínio. (27/12/2026)')
    expect(r.nota).toContain('Montando a vitrine. (27/12/2026)')
    expect(aplicar(r.nota, { decisoes: ['o frete é grátis acima de r$ 100'] }, D).mudou).toBe(false)
    r = aplicar(r.nota, { decisoes: [{ texto: 'O frete é grátis acima de R$ 150.', substitui: 'O frete é grátis acima de R$ 100.' }], concluidas: ['Comprar o domínio.'], onde_parou: 'Vitrine pronta.' }, D)
    expect(r.nota).toContain('~~O frete é grátis acima de R$ 100.~~')
    expect(r.nota).toContain('- [x] Comprar o domínio.')
    expect(r.nota.includes('Montando a vitrine')).toBe(false)
    const lembra = paraLembrar(r.nota, 'x')
    expect(lembra).toContain('R$ 150')
    expect(lembra.includes('R$ 100')).toBe(false)
    expect(lembra.includes('Comprar o domínio')).toBe(false)
  })
  test('não apaga o que a pessoa escreveu, mesmo sem os títulos e com CRLF', () => {
    const minha = '# Minha nota\r\n\r\nTexto meu.\r\n\r\n## Decisões\r\n- Coisa minha\r\n\r\n## Outra parte\r\nMais texto meu.\r\n'
    const { nota } = aplicar(minha, { decisoes: ['Usar azul.'], aprendizados: ['O botão fica no rodapé.'], onde_parou: 'No meio.' }, D)
    for (const l of ['# Minha nota', 'Texto meu.', '- Coisa minha', '## Outra parte', 'Mais texto meu.']) expect(nota).toContain(l)
    expect(nota.indexOf('Usar azul') < nota.indexOf('## Outra parte')).toBe(true)
    expect(/[^\r]\n/.test(nota)).toBe(false)
  })
  test('dono da nota, nota vazia e nota enorme', () => {
    expect(pastaDaNota(base())).toBe('C:/projetos/loja')
    expect(pastaDaNota('# sem cabeçalho')).toBe(null)
    expect(paraLembrar(base(), 'x')).toBe(null)
    let n = base()
    for (let i = 0; i < 40; i++) n = aplicar(n, { aprendizados: [`Item número ${i} ${'x'.repeat(400)}`] }, D).nota
    const t = paraLembrar(n, 'x')
    expect(t.length < 10500).toBe(true)
    expect(t).toContain('Item número 39')
    expect(t).toContain('Não couberam')
  })
  test('nome de pasta seguro', () => {
    expect(nomeSeguro('../a:b*c?')).toBe('a b c')
    expect(nomeSeguro('')).toBe('Geral')
  })
})

describe('segredos', () => {
  const um = ['sk', 'ant', 'api03', 'AbCdEf0123456789AbCdEf'].join('-')
  const dois = 'ghp' + '_' + 'a1B2'.repeat(9)
  for (const [nome, texto, valor] of [
    ['chave sk', `use ${um} aqui`, um], ['github', dois, dois], ['senha dita', 'minha senha é girassol42', 'girassol42'],
    ['senha do banco', 'a senha do banco: Lua#2026', 'Lua#2026'], ['env', 'API_KEY="abc123def"', 'abc123def'], ['password is', 'the password is hunter2', 'hunter2'],
    ['endereço', 'postgres://ana:segredinho@host/db', 'segredinho'], ['bearer', 'Authorization: Bearer abcdef123456789', 'abcdef123456789'],
    ['mistura longa', 'veio aB3dE5gH7jK9mN1pQ3sT5vX7zA9cE1gI no log', 'aB3dE5gH7jK9mN1pQ3sT5vX7zA9cE1gI'],
  ]) test(nome, () => { expect(semSegredo(texto).includes(valor)).toBe(false) })
  test('frase comum passa inteira', () => {
    for (const t of ['A senha é obrigatória no cadastro.', 'O commit é 3d2b8a4be33530baf1cfae01882167414232f227.', 'O token de sessão expira em 1 hora.', 'Veja https://exemplo.com/a:b'])
      expect(semSegredo(t)).toBe(t)
  })
  test('segredo não entra pela nota nem pelo trecho', () => {
    expect(aplicar(base(), { aprendizados: ['A senha do painel é Lua2026x'] }, D).nota.includes('Lua2026x')).toBe(false)
    expect(trecho([{ role: 'user', text: 'minha senha: Lua2026x' }]).includes('Lua2026x')).toBe(false)
  })
})

describe('gasto', () => {
  test('a nota da limpeza não volta para ser resumida', () => {
    expect(falasDe([{ role: 'user', text: 'The lembra plugin sent a message:\n[Lembra: continuação automática]\nx' }, { role: 'user', text: 'oi' }]).length).toBe(1)
  })
  test('o pedido de resumo tem teto, mesmo com nota e conversa enormes', () => {
    let n = base()
    for (let i = 0; i < 80; i++) n = aplicar(n, { aprendizados: [`Item ${i} ${'x'.repeat(300)}`] }, D).nota
    const conversa = Array.from({ length: 12 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', text: 'y '.repeat(9000) }))
    expect(pedidoDeResumo(n, '', trecho(conversa), '').length < 42000).toBe(true)
    expect(trecho([{ role: 'assistant', text: 'z'.repeat(9000) }]).length < 1600).toBe(true)
  })
  test('conversa que ainda não virou nota vai curta para a próxima', () => {
    const t = recente(falasDe([{ role: 'user', text: 'A fonte vai ser Verdana. '.repeat(200) }, { role: 'assistant', text: 'ok' }]))
    expect(t).toContain('Verdana')
    expect(t.length < 1200).toBe(true)
    expect(recente([])).toBe('')
  })
})

describe('continuação e resumo', () => {
  test('continuação incompleta não serve', () => {
    const boa = `## Pedido em aberto\nFazer a página de contato da loja, com telefone e mapa.\n\n## Já feito\nCabeçalho pronto em index.html, conferido no navegador.\n\n## Próximo passo\nColocar o mapa.\n\n## Cuidados\nNão publicar sem o sim da pessoa.`
    expect(continuacaoServe(boa)).toBe(true)
    expect(continuacaoServe(boa.replace('Colocar o mapa.\n', ''))).toBe(false)
    expect(continuacaoServe('ok')).toBe(false)
  })
  test('json com enfeite e json quebrado', () => {
    expect(lerJson('```json\n{"decisoes":[]}\n```').decisoes.length).toBe(0)
    expect(lerJson('nada')).toBe(null)
    expect(lerJson('{quebrado}')).toBe(null)
  })
})
