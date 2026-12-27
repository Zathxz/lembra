# Lembra

Memória do Claude no seu Obsidian. Instale e converse normalmente: o que você decide, aprende e deixa para depois vira nota no seu cofre, e a próxima conversa já começa sabendo.

*Memory for Claude Code in your own Obsidian vault: it saves decisions, learnings and to-dos after each answer, recalls them in new conversations, and clears and continues the conversation by itself when it fills up. Interface in Portuguese.*

## Instalar

Precisa do Claude Code 2.1.293 ou mais novo e do Obsidian comum, sem nenhum plugin.

1. No Claude Code: `/plugin marketplace add <pasta ou endereço deste projeto>`
2. Depois: `/plugin install lembra@lembra`
3. Abra uma conversa nova. Se você só tem um cofre no Obsidian, já está pronto. Se tem mais de um, escreva `/lembra pasta CAMINHO-DO-COFRE`.

## O que ele faz

- **Guarda:** depois de cada resposta, lê só a parte nova da conversa e anota o que vale lembrar.
- **Lembra:** cada conversa nova começa com a memória daquele projeto. Um projeto não vê a memória do outro.
- **Limpa aos 90%:** salva, limpa e continua na mesma conversa, só com o que você já tinha pedido.
- **Recados entre IAs:** opcional e desligado. Ligado, o Claude lê recados deixados em `Lembra/Recados`.

## Onde fica

```
Seu cofre/Lembra/
  Nome do projeto/
    Memória.md       a nota principal: edite à vontade
    Conversas/       o que cada conversa acrescentou
    Continuações/    o que foi salvo antes de cada limpeza
  Recados/           só se você ligar
```

## Comandos

| Comando | O que faz |
|---|---|
| `/lembra` | mostra onde está guardando e quanto a conversa encheu |
| `/lembra agora` | guarda agora |
| `/lembra limpar` | salva, limpa e continua agora |
| `/lembra pasta CAMINHO` | escolhe o cofre |
| `/lembra recado TEXTO` | deixa um recado para outra IA |

Opções em `/config`: pasta, limpeza automática, porcentagem, recados e o modelo que resume.

## Bom saber

- O resumo usa a sua conta do Claude e gasta um pouco da cota (modelo Haiku, por padrão). Nada vai para outro lugar.
- Senhas e chaves com formato conhecido são trocadas por `[segredo removido]`. Nenhum filtro pega tudo: não escreva senhas na conversa.
- Só guarda o que for conversado depois de instalado.
- A limpeza automática espera agentes e comandos em segundo plano terminarem, até 94%.
- Para desligar: `/plugin disable lembra@lembra`. As notas continuam suas.

Licença MIT.
