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
