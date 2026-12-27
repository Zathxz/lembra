# Testes da versão 0.2.0

27/12/2026, Windows 11. Claude Code 2.1.358 (Haiku) e codex-cli 0.174.0-alpha.17 (gpt-5.6-luna). Cofres e textos inventados.

| O quê | Resultado |
|---|---|
| Codex de verdade guarda sozinho | passou: 3 itens certos, 1 deles em "Sobre você". Os gatilhos entraram só no comando de teste, sem a aceitação em `/hooks` |
| Claude lê o que o Codex guardou, e o contrário | passou nos dois sentidos, inclusive com decisão mudada |
| Gemini CLI e Cursor | só com programas de mentira, no formato dos guias oficiais. **Não testado nos programas de verdade** |
| Resumo falha ou a IA fecha no meio | passou: ficou na fila e entrou depois (programa de mentira) |
| Item antigo volta quando o assunto volta | passou (programa de mentira) |
| Instalador: preserva o que existe, não repete, desliga | passou numa pasta de usuário inventada |
| Limpeza no Claude, com o código novo | passou: limpou e continuou. Parou na pergunta de permissão do próprio Claude, como deve ser, e o teste foi encerrado ali |

Automáticos: `claude plugin test plugin`, 17 de 17; `node --test plugin/tests/outras.test.mjs`, 8 de 8.

**No GitHub, em máquinas limpas:** os dois passaram em Windows e Linux (Node 18 e 24). No Mac, veja a aba Actions. Também passou: instalar pelo endereço do GitHub numa configuração vazia do Claude, e guardar numa conversa comum depois de instalado.

**Não testado:** uso real no Mac e no Linux, Gemini e Cursor de verdade, aplicativo do Claude, VS Code, cofre em pasta sincronizada, conversa chegando de fato a 90%.

---

# Testes da versão 0.1.0

27/12/2026, Windows 11, Claude Code 2.1.352 e 2.1.358, modelo Haiku, cofres de teste.

| # | Combinado | Resultado |
|---|---|---|
| 1 | Instala do zero, com Obsidian original | passou em partes: instalou numa configuração vazia do Claude; numa corrida separada, achou sozinho o único cofre e gravou. Não testado em outro computador |
| 2 | Guarda uma decisão sem ninguém pedir | passou: 3 itens certos; conversa sem nada útil não gerou nota |
| 3 | Uma conversa nova lembra dela | passou: valor, cor, pendência e uma linha escrita à mão na nota; decisão trocada valeu a nova; outro projeto com o mesmo nome não viu nada |
| 4 | Limpa sozinho e continua sem se perder | passou no terminal: limpou, continuou, fez os 2 arquivos que faltavam e respeitou a proibição. O limite foi baixado numa cópia de teste; não foi esperado chegar a 90% de verdade. Não testado no aplicativo |
| 5 | Não grava senhas nas notas | passou: a senha dita na conversa não apareceu; 9 formatos conferidos |

Também: duas conversas gravando juntas, nada perdido; recados desligados e ligados. Automáticos: `claude plugin test plugin`, 17 de 17.

Não testado: Mac, Linux, extensão do VS Code, Codex, cofre em pasta sincronizada.
