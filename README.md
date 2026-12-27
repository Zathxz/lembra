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

- **Guarda:** junta várias respostas e anota de uma vez o que vale lembrar.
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

## Quanto gasta

O Lembra só usa a IA para anotar, e faz isso por lote: quando juntou bastante conversa ou quando ela fica 20 minutos parada. Até lá, a conversa seguinte já recebe um resumo cru do que foi dito, sem gasto.

Medido numa conversa de teste com 14 perguntas, versão 0.2.0 contra 0.2.1:

| | Antes | Agora |
|---|---|---|
| Claude (Haiku) | 61 mil tokens em 14 anotações | cerca de 16 mil em 3 |
| Codex | cerca de 310 mil (estimado) | 16,6 mil em 3 |

Os 11 pontos importantes da conversa continuaram nas notas. Cada conversa nova também carrega a memória do projeto, até uns 3 mil tokens. Seu gasto do dia aparece em `/lembra`; nas outras IAs, em `node ~/.lembra/programa/outras/lembra.mjs estado`.

## Bom saber

- O resumo é feito pela mesma IA da conversa, com a sua conta. Nada vai para outra empresa. No Codex, dá para escolher um modelo mais barato em `~/.lembra/config.json`: `"modelo_codex": "NOME"`.
- Senhas e chaves com formato conhecido são trocadas por `[segredo removido]`. Nenhum filtro pega tudo: não escreva senhas na conversa.
- Só guarda o que for conversado depois de instalado.
- Conversas de robôs (`claude -p`) e em pastas temporárias não entram. Para incluir, ligue "Guardar conversas de robôs".
- A limpeza automática espera agentes e comandos em segundo plano terminarem, até 94%.
- O que espera para virar nota fica em `~/.lembra`, no seu computador, já sem as senhas reconhecidas. Para ver: `node ~/.lembra/programa/outras/lembra.mjs estado`.

Ideias estudadas para a versão 0.2: [ai-memory](https://github.com/akitaonrails/ai-memory) (MIT) e [agentcairn](https://github.com/ccf/agentcairn) (Apache-2.0). Nenhum código foi copiado.

Quer melhorar? Veja [CONTRIBUTING.md](https://github.com/verobezileonardo-stack/lembra/blob/main/CONTRIBUTING.md). Licença MIT.
