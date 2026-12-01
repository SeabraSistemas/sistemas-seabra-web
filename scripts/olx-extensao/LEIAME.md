# Extensão do Chrome — Prospecção OLX

Roda no Chrome do cliente (já logado na OLX) e é comandada pelo site, em `https://www.sistemaseabra.com.br/olx`.
A cada minuto pergunta ao site o que fazer; o site decide pelo ritmo de cada cliente (janela de horário, teto por
dia e por hora, intervalo sorteado):

| Tarefa | O que a extensão faz |
|---|---|
| buscar | abre a busca numa janela própria (aberta sem tomar o foco), desce a página devagar e devolve o texto dos cards; o site filtra e monta a fila. Para no título "Expandimos a região da sua busca" (dali em diante a OLX completa com outras cidades) e pula as próximas páginas daquele lugar |
| enviar | abre `chat.olx.com.br/?list-id=<anúncio>`, digita a mensagem tecla a tecla e aperta enviar (no **ensaio**, só digita e destaca o botão) |
| monitorar | abre o chat de cada anúncio enviado e devolve o texto; o site reconhece a resposta e a extensão avisa o cliente |

Não esconde nada: uma janela de verdade por tarefa (aberta sem tomar o foco de quem usa o computador e fechada no fim), faixa azul "supervisionado" e botão **Parar**. Se a OLX bloquear ou pedir
CAPTCHA/verificação, a extensão avisa e o site pausa por 6 horas. Não existe tentativa de contornar.

## Instalar (cliente)

1. Baixar o `.zip` na aba **Extensão** do painel e descompactar numa pasta que não vá ser apagada.
2. Chrome → `chrome://extensions` → **Modo do desenvolvedor** → **Carregar sem compactação** → a pasta.
3. Abrir (ou recarregar) o painel `sistemaseabra.com.br/olx` nesse Chrome: a ponte (`ponte.js`) pede ao site o código da conta logada e a extensão entra sozinha. Alternativa: ícone da extensão → e-mail e senha do painel → **Entrar**. O código fica só na extensão.
4. Estar logado na OLX nesse Chrome.

Entrar em outro Chrome troca o código e desliga o anterior (um robô por conta).

**Celular Android (0.3.2+):** Vivaldi 8.2 ou mais novo, com "Versão para computador" ligada, `vivaldi://extensions` →
Modo do desenvolvedor → Carregar sem compactação → a pasta. Lá não há janela separada: cada tarefa abre numa aba em
primeiro plano (aba de fundo fica congelada no Android) e fecha no fim; a notificação, se não existir, é pulada.

## Publicar versão nova (eu)

1. Editar os arquivos e subir `version` no `manifest.json`.
2. Subir `VERSAO_ATUAL_EXTENSAO` (e, se a mudança for obrigatória, `VERSAO_MINIMA_EXTENSAO`) em `src/lib/olx/extensao.ts`.
3. `scripts/olx-extensao-empacotar.sh` gera `public/olx/prospeccao-olx-<versão>.zip`, que o painel oferece.

A extensão avisa o cliente (notificação do Chrome) quando a versão dele fica para trás. Quem carregou a pasta
direto do projeto (eu, no Mac) recebe a versão nova sozinho: ela compara o manifest em disco e se recarrega.

Para testar contra o `npm run dev`, crie `local.js` (fora do git) com `self.OLX_URL_LOCAL = 'http://localhost:3100';`
ou troque o endereço em **Avançado** no popup.

## Limites conhecidos

- A leitura de resposta foi calibrada com uma conversa de texto (30/11/2026). Resposta só com foto ou áudio pode
  não ser reconhecida; o cliente pode marcar à mão no painel.
- O Chrome precisa ficar aberto e o computador ligado (pode ficar minimizado).
