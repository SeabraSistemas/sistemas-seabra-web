# Publicar a extensão na Chrome Web Store

Objetivo: o cliente instala com um clique ("Usar no Chrome"), sem zip e sem modo do desenvolvedor, e recebe as
versões novas sozinho. Visibilidade **não listada**: a extensão não aparece na busca da loja, só instala quem tem o
link (que vai no painel). Mesmo não listada, ela passa pela revisão da loja.

Tudo o que a loja pede já está pronto nesta pasta:

| O quê | Onde |
|---|---|
| Pacote para enviar | `reports/olx-loja/prospeccao-seabra-loja-<versão>.zip` (gerado por `scripts/olx-loja/empacotar-loja.sh`) |
| Ícone 128x128 | `imagens/icone-128.png` (também vai dentro do pacote) |
| Capturas 1280x800 | `imagens/print-1-resultados.png` … `print-4-extensao.png` |
| Bloco promocional pequeno 440x280 | `imagens/banner-pequeno-440x280.png` |
| Política de privacidade | https://www.sistemaseabra.com.br/olx/privacidade |

## Antes de enviar: a regra de spam da loja

A política da loja (seção "Spam and Abuse") diz que não aceita extensão que mande mensagem em nome do usuário **sem
dar a ele como confirmar o conteúdo e os destinatários**. O conteúdo é do cliente (ele escreve a mensagem).

Os destinatários (decidido com o produtor em 01/12/2026): o cliente começa no **Ensaio**, que só mapeia. O painel mostra
a lista de anúncios que receberiam a mensagem, sem enviar nada; o cliente confere e descarta o que não quiser. Só ao
clicar em **Enviar** (com um aviso que diz quantos anúncios vão receber) o robô começa, e daí em diante manda também
para os anúncios novos que passam nas regras que o próprio cliente definiu. O produtor preferiu esses dois modos a
aprovar anúncio por anúncio.

Risco que fica: os anúncios novos, achados depois de ligar o envio, recebem a mensagem sem confirmação um a um. Se a
loja recusar por isso, o ajuste é a opção **"Aprovar antes de enviar"**: os anúncios novos ficam em "Para aprovar" e o
cliente marca os que quer (ou "Aprovar todos").

## Passo a passo (feito pelo dono da conta)

1. **Criar a conta de desenvolvedor** em https://chrome.google.com/webstore/devconsole com a conta Google que vai
   ser a dona da extensão. Aceitar o contrato, pagar a taxa única de registro (US$ 5 desde 2020; o painel mostra o
   valor na hora) e confirmar o e-mail de contato.
   - O painel pergunta se a conta é de comerciante (trader). Como o serviço é vendido, a resposta é sim; a loja
     passa a mostrar os dados de contato da empresa na página da extensão.
2. **Itens → Novo item** → enviar o zip `prospeccao-seabra-loja-0.3.3.zip`.
3. **Página na loja (Store listing)**: os textos da seção abaixo.
4. **Privacidade (Privacy practices)**: os textos da seção abaixo.
5. **Distribuição**: Visibilidade **Não listado**; Regiões: **Brasil**; Gratuito.
6. **Enviar para revisão**. Quando aprovar, mandar o link da extensão para eu ligar o botão no painel.

## Página na loja

- **Nome** (vem do pacote): Prospecção Seabra para OLX
- **Resumo** (vem do pacote, até 132 caracteres): Acha anúncios na OLX como você configurou no painel, manda a sua primeira mensagem no ritmo de uma pessoa e avisa quem respondeu.
- **Categoria**: Produtividade → Ferramentas (ou a mais próxima que o painel oferecer)
- **Idioma**: Português (Brasil)
- **Página inicial**: https://www.sistemaseabra.com.br/olx
- **Suporte**: https://www.sistemaseabra.com.br/pt/contato

**Descrição detalhada** (colar como está):

```
A Prospecção Seabra procura na OLX os anúncios que você configurou e manda a primeira mensagem por você, no ritmo de uma pessoa. Quando o vendedor responde, ela avisa e a conversa segue com você.

Fiz para quem prospecta na OLX todo dia: corretores de consórcio e financiamento, lojistas e quem compra carros e imóveis.

Como funciona
• No painel (sistemaseabra.com.br/olx) você diz o que buscar: categoria, marca, modelo, cidade, preço, ano e quilometragem.
• Você escreve a mensagem, com variações, e escolhe os dias, o horário e o limite de mensagens por dia.
• A extensão trabalha neste Chrome, na conta da OLX que você já abriu. Ela abre uma janela própria, sem tomar a sua tela, com uma faixa avisando que é o robô e um botão Parar.
• Tudo começa no modo Ensaio, que não envia nada: o painel mostra a lista dos anúncios que receberiam a mensagem. Você confere, tira o que não quiser e só então clica em Enviar.
• O painel mostra cada anúncio encontrado, o que foi enviado e quem respondeu, com aviso no Chrome e, se você quiser, no Telegram.

O que ela não faz
• Não contorna bloqueio, verificação ou CAPTCHA da OLX: se a OLX pedir, ela para e avisa.
• Não lê o seu histórico, outros sites, a sua senha da OLX nem dados de pagamento.

Precisa de uma conta no painel da Sistema Seabra. Esta extensão não tem ligação com a OLX nem é aprovada por ela.

Privacidade: https://www.sistemaseabra.com.br/olx/privacidade
```

## Privacidade (Privacy practices)

**Finalidade única (Single purpose):**

```
Ajudar quem prospecta na OLX a encontrar os anúncios que configurou no painel da Sistema Seabra, mandar a primeira mensagem que ele mesmo escreveu, no ritmo de uma pessoa, e avisar quando o vendedor responde.
```

**Justificativa de cada permissão:**

| Permissão | Justificativa |
|---|---|
| alarms | Acordar a extensão a cada minuto para perguntar ao painel do usuário se há tarefa (buscar, enviar ou conferir o chat), só dentro do horário que ele escolheu. |
| scripting | Ler os cards dos anúncios nas páginas de busca da OLX, digitar a mensagem do usuário no chat da OLX e ler a conversa para saber se o vendedor respondeu. Só roda em páginas da OLX. |
| storage | Guardar o código de acesso ao painel (no lugar da senha), se o robô está ligado e o último status mostrado na janelinha da extensão. |
| notifications | Avisar o usuário quando um vendedor responde, quando a OLX pede verificação e quando a extensão precisa entrar de novo no painel. |
| Permissão de host `*.olx.com.br` | Abrir as buscas e o chat da OLX na conta que o próprio usuário já abriu no Chrome. A extensão não acessa nenhum outro site. |
| Permissão de host `sistemaseabra.com.br` | Falar com o painel do usuário: pegar a próxima tarefa e devolver o resultado. Na página do painel (sistemaseabra.com.br/olx) um script de conteúdo pede ao site o código de acesso da conta que o usuário já abriu ali, para a extensão entrar sem pedir a senha de novo. |

**Código remoto:** Não, não uso código remoto.

```
Todo o código vai no pacote. O painel só manda dados (qual busca abrir, que texto digitar), nunca código.
```

**Dados que a extensão coleta (marcar):**

- Informações de identificação pessoal: **sim** (o e-mail do painel, na hora de entrar).
- Informações de autenticação: **sim** (a senha do painel, uma vez, para entrar; depois só o código de acesso).
- Comunicações pessoais: **sim** (o texto do chat da OLX dos anúncios contatados, para saber se houve resposta).
- Conteúdo do site: **sim** (título, preço, cidade, data e link dos anúncios das buscas).
- Saúde, financeiras e de pagamento, localização, histórico da web e atividade do usuário: **não**.

**Certificações:** marcar as três (não vendo os dados a terceiros; não uso para nada fora da finalidade única; não
uso para crédito ou empréstimo).

**Política de privacidade:** https://www.sistemaseabra.com.br/olx/privacidade

## Depois da aprovação (eu)

1. Pôr o link da loja em `LOJA_EXTENSAO` (`src/lib/olx/extensao.ts`) e publicar o site: a aba Extensão passa a
   oferecer "Instalar pela Chrome Web Store", e o zip vira "Instalação manual".
2. Alinhar `VERSAO_ATUAL_EXTENSAO` com a versão da loja e gerar o zip manual de novo
   (`scripts/olx-extensao-empacotar.sh`). Enquanto a loja não aprova, o zip manual fica na 0.2.2 para não fazer
   quem já instalou baixar de novo.

## Versões novas pela loja

1. Editar `scripts/olx-extensao/` e subir `version` no `manifest.json`.
2. `sh scripts/olx-loja/empacotar-loja.sh` gera o zip.
3. Painel de desenvolvedor → o item → **Pacote** → **Enviar novo pacote** → **Enviar para revisão**. Depois de
   aprovada, o Chrome de cada cliente atualiza sozinho em algumas horas.

Instalada pela loja, a extensão sabe disso (o Chrome põe `update_url` no manifest): não oferece trocar o endereço
do painel, não avisa para baixar versão nova e não tenta se recarregar sozinha.
