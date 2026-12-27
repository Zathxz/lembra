# Quer ajudar?

Pode mexer à vontade. Português ou inglês, tanto faz. *English issues and pull requests are welcome.*

## Como mandar uma melhoria

1. Faça um fork e crie um ramo.
2. Mude uma coisa por vez e escreva um teste que falharia sem ela.
3. Rode os testes:
   ```
   node --test plugin/tests/outras.test.mjs
   claude plugin validate plugin --strict
   claude plugin test plugin
   ```
4. Abra o pull request dizendo o que muda para quem usa, e em qual sistema e IA você testou de verdade.

## Onde fica cada coisa

| Arquivo | O que é |
|---|---|
| `plugin/hooks/memoria.js` | só texto: monta e muda as notas, tira segredos, escreve o pedido de resumo. Vale para todas as IAs |
| `plugin/hooks/register.js` | Claude Code, inclusive a limpeza |
| `plugin/outras/lembra.mjs` | Codex, Gemini CLI e Cursor |
| `plugin/instalar.mjs` | instala e desinstala nas outras IAs |

## O que não muda

- **Simples:** sem banco de dados, sem servidor ligado e sem dependências.
- **A nota é da pessoa:** nunca apagar o que ela escreveu.
- **Um projeto não vê o outro.**
- **Privado:** nada vai para outra empresa além da IA que ela já está usando. Sem telemetria.
- **Falha nossa não atrapalha a conversa.**

## Onde mais precisamos de ajuda

- Testar em Gemini CLI e Cursor de verdade.
- Usar no Mac e no Linux no dia a dia.
- Outras IAs que aceitem ganchos (hooks).
- Traduzir a interface.

## Falha de segurança

Não abra uma issue pública. Use **Security > Report a vulnerability** na página do projeto. Nunca cole senhas, conversas ou notas suas em issues.
