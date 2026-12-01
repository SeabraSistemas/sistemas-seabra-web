import type { Metadata } from 'next';
import Link from 'next/link';

/**
 * Política de privacidade da extensão "Prospecção Seabra para OLX" e do painel /olx. A Chrome Web Store exige o
 * link no cadastro da extensão; o que está aqui precisa bater com o que foi declarado na aba Privacidade da loja
 * (scripts/olx-loja/LOJA.md).
 */
export const metadata: Metadata = {
  title: 'Privacidade · Prospecção Seabra para OLX',
  robots: { index: true, follow: true },
};

const p = 'text-justify hyphens-auto leading-relaxed text-foreground/85';
const h2 = 'font-display text-2xl pt-4';

function Lista({ itens }: { itens: React.ReactNode[] }) {
  return (
    <ul className="list-disc space-y-2 pl-5">
      {itens.map((x, i) => (
        <li key={i} className={p}>
          {x}
        </li>
      ))}
    </ul>
  );
}

export default function PrivacidadeOlx() {
  return (
    <main lang="pt-BR" className="mx-auto max-w-2xl space-y-4 px-5 py-12">
      <div className="space-y-2">
        <p className="text-xs uppercase tracking-widest text-muted-foreground">Sistema Seabra</p>
        <h1 className="font-display text-4xl">Privacidade da Prospecção Seabra para OLX</h1>
        <p className="text-sm text-muted-foreground">Atualizada em 1º de dezembro de 2026</p>
      </div>

      <p className={p}>
        A Prospecção Seabra é um serviço meu: uma extensão do Chrome comandada pelo painel em sistemaseabra.com.br/olx. Ela procura anúncios na OLX do jeito que o cliente configurou, manda a primeira
        mensagem que o próprio cliente escreveu, no ritmo de uma pessoa, e avisa quando o vendedor responde. Aqui eu explico o que a extensão lê, o que chega até mim e o que eu faço com isso.
      </p>
      <p className={p}>A extensão não tem ligação com a OLX nem é aprovada por ela. Ela trabalha dentro da conta da OLX que o próprio cliente já abriu no Chrome dele.</p>

      <h2 className={h2}>O que a extensão lê e manda para o meu site</h2>
      <Lista
        itens={[
          <>
            <strong>E-mail e senha do painel</strong>, só se o cliente entrar pelo ícone da extensão. A senha vai uma vez, por conexão segura, e não fica guardada na extensão. O site devolve um código de
            acesso, que fica só no Chrome do cliente e pode ser desligado a qualquer momento (botão Desconectar).
          </>,
          <>
            <strong>A sessão do painel</strong>, quando o cliente abre sistemaseabra.com.br/olx no Chrome em que a extensão ainda não entrou em conta nenhuma: a extensão pede ao meu site o código de
            acesso da conta que está aberta ali, sem pedir a senha de novo. É a única página fora da OLX em que a extensão roda.
          </>,
          <>
            <strong>Os anúncios das buscas que o cliente configurou:</strong> título, preço, cidade, data, link e se o anunciante é profissional. A extensão só abre páginas da OLX, e só as dessas buscas.
          </>,
          <>
            <strong>A conversa do chat da OLX dos anúncios para os quais o robô mandou mensagem</strong>, para saber se o vendedor respondeu. Nenhuma outra conversa é aberta.
          </>,
          <>
            <strong>O estado do robô:</strong> versão da extensão, hora da última atividade, se a OLX está com a conta aberta naquele Chrome e o último erro.
          </>,
        ]}
      />

      <h2 className={h2}>O que a extensão não faz</h2>
      <Lista
        itens={[
          'Não lê o histórico de navegação nem abre sites fora da OLX e do meu painel.',
          'Não lê nem guarda a senha da OLX, cookies ou dados de pagamento.',
          'Não manda mensagem que o cliente não escreveu: o texto, as buscas, o horário e o limite por dia saem do painel dele.',
          'Não contorna bloqueio, verificação ou CAPTCHA da OLX. Se a OLX pedir verificação, o robô para e avisa.',
          'Não mostra anúncios nem coloca rastreadores.',
        ]}
      />

      <h2 className={h2}>Para que eu uso esses dados</h2>
      <p className={p}>
        Uso só para fazer o serviço funcionar para o próprio cliente: montar a lista de anúncios, mandar a mensagem dele, mostrar os resultados no painel e avisar quando alguém responde. Não vendo, não alugo e não
        uso esses dados para propaganda, análise de crédito ou qualquer outra finalidade.
      </p>
      <p className={p}>O uso dos dados recebidos pela extensão segue a Política de Dados de Usuário da Chrome Web Store, incluindo os requisitos de Uso Limitado (Limited Use).</p>

      <h2 className={h2}>Com quem os dados ficam</h2>
      <Lista
        itens={[
          'Vercel, que hospeda o site e o painel.',
          'Supabase, onde fica o banco de dados do painel.',
          'Telegram, só se o cliente ligar os avisos por lá: o aviso leva o título, o preço e a cidade do anúncio que teve resposta.',
        ]}
      />
      <p className={p}>Fora isso, ninguém recebe os dados, a não ser por ordem judicial.</p>

      <h2 className={h2}>Quanto tempo eu guardo e como apagar</h2>
      <p className={p}>
        Guardo enquanto a conta do cliente estiver ativa. Para encerrar a conta e apagar tudo o que está ligado a ela, basta me pedir pela{' '}
        <Link href="/pt/contato" className="underline underline-offset-2">
          página de contato
        </Link>
        . Desinstalar a extensão apaga na hora o código de acesso guardado no Chrome.
      </p>

      <h2 className={h2}>Segurança</h2>
      <p className={p}>Tudo trafega por conexão segura (HTTPS). A senha do painel é guardada só em forma embaralhada (hash), e só eu, como administrador, acesso o banco.</p>

      <h2 className={h2}>Dúvidas</h2>
      <p className={p}>
        Qualquer dúvida sobre os seus dados, fale comigo pela{' '}
        <Link href="/pt/contato" className="underline underline-offset-2">
          página de contato
        </Link>{' '}
        do Sistema Seabra.
      </p>

      <section lang="en" className="mt-10 space-y-3 border-t border-border pt-6 text-sm">
        <h2 className="font-display text-xl">Summary in English</h2>
        <p className={p}>
          Prospecção Seabra for OLX is a Chrome extension controlled by the dashboard at sistemaseabra.com.br/olx. It is not affiliated with or endorsed by OLX. It only opens OLX pages for the searches the user set
          up, sends the user&apos;s own first message at a human pace, and reads the OLX chat of those listings to tell the user when the seller replied. It sends to my server: the dashboard e-mail and password once
          at sign-in (the password is not stored in the extension; on the dashboard page at sistemaseabra.com.br/olx it can instead ask my server for the access code of the account already open there), the listings found (title, price, city, date, link), the chat text of contacted listings, and the robot status. It does not read browsing
          history, other websites, the OLX password, cookies or payment data. Data is used only to provide this service to the user, is never sold or used for advertising, and is shared only with Vercel
          (hosting), Supabase (database) and Telegram (only if the user enables alerts; the alert carries the listing title, price and city). The use of information received by the extension adheres to the
          Chrome Web Store User Data Policy, including the Limited Use requirements. Users can ask for account and data deletion through the contact page.
        </p>
      </section>
    </main>
  );
}
