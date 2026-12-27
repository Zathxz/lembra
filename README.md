# Lembra

Memória das suas IAs no seu Obsidian. Instale e converse normalmente: o que você decide, aprende e deixa para depois vira nota no seu cofre. A próxima conversa já começa sabendo, mesmo em outra IA.

*Shared memory for Claude Code, Codex, Gemini CLI and Cursor in your own Obsidian vault: it saves decisions, learnings and to-dos after each answer and recalls them in new conversations. In Claude Code it also clears and continues the conversation by itself when it fills up. Interface in Portuguese.*

## Instalar

O Obsidian fica como é, sem nenhum plugin.

**Só no Claude Code** (2.1.293 ou mais novo), sem instalar mais nada. Escreva na conversa:

```
/plugin marketplace add verobezileonardo-stack/lembra
/plugin install lembra@lembra
```

**No Claude, Codex, Gemini CLI e Cursor**, com o [Node](https://nodejs.org) 18 ou mais novo. No terminal:

```
git clone https://github.com/verobezileonardo-stack/lembra
cd lembra
node plugin/instalar.mjs
```

Ele acha as IAs e o cofre, mostra o plano e pergunta antes. Tem mais de um cofre? No Claude, escreva `/lembra pasta CAMINHO`.

Para desligar tudo: `node plugin/instalar.mjs --tirar`. As notas ficam.

## O que faz em cada IA

| | Guarda e lembra | Limpa e continua sozinho |
|---|---|---|
| Claude Code | sim | sim |
| Codex | sim, depois de aceitar em `/hooks` | não: ele mesmo resume quando enche, e a memória volta a entrar |
| Gemini CLI | sim | não |
| Cursor | sim, com o `cursor-agent` instalado | não |
| Sites (ChatGPT, Gemini no navegador) | não | não |

O que já foi testado de verdade está em [TESTES.md](https://github.com/verobezileonardo-stack/lembra/blob/main/TESTES.md).

## O que ele faz

- **Guarda:** depois de cada resposta, lê só a parte nova da conversa e anota o que vale lembrar.
- **Lembra:** cada conversa nova começa com a memória daquele projeto. Um projeto não vê a memória do outro.
- **Conhece você:** o que você disser que vale sempre fica em `Sobre você.md` e entra em todos os projetos.
- **Acha o antigo:** quando a memória cresce, os itens velhos saem do começo e voltam quando o assunto aparece.
- **Não perde:** se a IA fechar no meio, a conversa espera e é guardada depois.
- **Recados entre IAs:** opcional e desligado, só no Claude. Ligado, ele lê recados deixados em `Lembra/Recados`.

## Onde fica

```
Seu cofre/Lembra/
  Sobre você.md      seu jeito, vale para tudo
  Nome do projeto/
    Memória.md       a nota principal: edite à vontade
    Conversas/       o que cada conversa acrescentou, e em qual IA
    Continuações/    o que foi salvo antes de cada limpeza
  Recados/           só se você ligar
```

## Comandos no Claude

| Comando | O que faz |
|---|---|
| `/lembra` | mostra onde está guardando e quanto a conversa encheu |
| `/lembra agora` | guarda agora |
| `/lembra limpar` | salva, limpa e continua agora |
| `/lembra pasta CAMINHO` | escolhe o cofre |
| `/lembra recado TEXTO` | deixa um recado para outra IA |

Opções em `/config`: pasta, limpeza automática, porcentagem, recados e o modelo que resume.

## Bom saber

- O resumo é feito pela mesma IA da conversa, com a sua conta, e gasta um pouco da cota. Nada vai para outra empresa. No Codex, dá para escolher um modelo mais barato em `~/.lembra/config.json`: `"modelo_codex": "NOME"`.
- Senhas e chaves com formato conhecido são trocadas por `[segredo removido]`. Nenhum filtro pega tudo: não escreva senhas na conversa.
- Só guarda o que for conversado depois de instalado.
- Conversas de robôs (`claude -p`) e em pastas temporárias não entram. Para incluir, ligue "Guardar conversas de robôs".
- A limpeza automática espera agentes e comandos em segundo plano terminarem, até 94%.
- Fora do Claude, o que espera para ser guardado fica em `~/.lembra`. Para ver: `node ~/.lembra/programa/outras/lembra.mjs estado`.

Ideias estudadas para a versão 0.2: [ai-memory](https://github.com/akitaonrails/ai-memory) (MIT) e [agentcairn](https://github.com/ccf/agentcairn) (Apache-2.0). Nenhum código foi copiado.

Quer melhorar? Veja [CONTRIBUTING.md](https://github.com/verobezileonardo-stack/lembra/blob/main/CONTRIBUTING.md). Licença MIT.
