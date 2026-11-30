import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

const nextConfig: NextConfig = {
  images: {
    // Mantido '**' de proposito: restringir ao host do Supabase fecharia o
    // proxy de otimizacao aberto, mas arrisca quebrar imagens de blog/outras
    // fontes. Essa restricao (host especifico) fica como hardening a parte.
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
    ],
    // Ganho seguro para as fotos da vitrine (461 KB -> ~40 KB a 640px em avif):
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 2592000, // 30 dias (nomes de foto no Storage sao epoch, imutaveis)
    qualities: [75, 90], // Next 16 rejeita quality fora desta lista
    deviceSizes: [360, 414, 640, 750, 828, 1080, 1200, 1920],
    imageSizes: [32, 48, 56, 64, 96, 128, 220, 256, 384],
  },
  async headers() {
    return [
      {
        // /cursoidiomas: curso interno de idiomas (duas pessoas). Não é dado
        // sensível, mas a área não deve aparecer em busca nem ser listada em
        // lugar nenhum — noindex por header, e fora do robots.txt de propósito
        // (listar lá publicaria o caminho). Mesma lógica do /adm abaixo.
        source: '/cursoidiomas/:path*',
        headers: [
          { key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive, nosnippet' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
        ],
      },
      {
        // /tokens: cota diária de uso do Claude, dados só no localStorage de
        // quem abre. Nada sensível — só fica fora de busca, como o /cursoidiomas.
        source: '/tokens/:path*',
        headers: [
          { key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive, nosnippet' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
        ],
      },
      {
        // /orcamentos: gerador de orçamento em PDF; rascunho só no localStorage
        // de quem abre. Nada sensível — só fica fora de busca, como o /tokens.
        source: '/orcamentos/:path*',
        headers: [
          { key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive, nosnippet' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
        ],
      },
      {
        // /pedidos: compras da AliExpress do Felipe (status lido por coletor
        // local, estoque no localStorage). Pessoal — fora de busca e sem cache.
        source: '/pedidos/:path*',
        headers: [
          { key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive, nosnippet' },
          { key: 'Cache-Control', value: 'no-store, no-cache, must-revalidate, private' },
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
        ],
      },
      {
        // O /adm lê a base inteira de clientes. Estes headers são a camada que
        // não depende de nenhum código nosso rodar certo: valem inclusive numa
        // rota que esqueça o gate.
        //
        // X-Robots-Tag em vez de (só) robots.txt: o Disallow pede para não
        // RASTREAR, mas uma URL descoberta por link ainda pode ser indexada.
        // O header remove de fato — e, ao contrário do robots.txt, não publica
        // o caminho para quem lê o arquivo procurando o que vale atacar. É por
        // isso que /adm é a única rota privada do site fora do robots.txt.
        // Cobre também /adm/api/* — os route handlers do painel moram sob
        // /adm justamente para receber o cookie de sessão (path: '/adm').
        source: '/adm/:path*',
        headers: [
          { key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive, nosnippet, noimageindex' },
          // Nada do painel pode ficar em cache compartilhado nem no disco do
          // navegador: são dados pessoais de clientes reais.
          { key: 'Cache-Control', value: 'no-store, no-cache, must-revalidate, private' },
          // Sem Referer, o id do cliente aberto não vaza para nenhum destino
          // externo em que o Felipe clique a partir do painel (wa.me, por ex.).
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
        ],
      },
      {
        // /FI_FCG: dashboards do rebanho/financeiro de UM cliente real (a
        // planilha AppSheet "Produção - Benoni"), mesma sensibilidade do
        // /adm — mesmos headers, e fora do robots.txt pelo mesmo motivo
        // (Disallow publicaria o caminho; X-Robots-Tag remove sem publicar).
        source: '/FI_FCG/:path*',
        headers: [
          { key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive, nosnippet, noimageindex' },
          { key: 'Cache-Control', value: 'no-store, no-cache, must-revalidate, private' },
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
        ],
      },
      {
        // /bovinos: conferência das planilhas AppSheet de três clientes de
        // bovino (lê e, na fase 2, corrige) — mesma sensibilidade do /FI_FCG,
        // mesmos headers, e fora do robots.txt pelo mesmo motivo.
        source: '/bovinos/:path*',
        headers: [
          { key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive, nosnippet, noimageindex' },
          { key: 'Cache-Control', value: 'no-store, no-cache, must-revalidate, private' },
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
        ],
      },
      {
        // /sanri: produção de leite do Capril Sanri (planilha AppSheet "Producao - Sanri") — mesmos headers do /FI_FCG.
        source: '/sanri/:path*',
        headers: [
          { key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive, nosnippet, noimageindex' },
          { key: 'Cache-Control', value: 'no-store, no-cache, must-revalidate, private' },
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
        ],
      },
      {
        // /3irmaos: projeção de leite e fornecimento do Capril Rancho 3 Irmãos
        // (propriedade 262 do app) — produção e venda de um cliente real,
        // mesmos headers do /sanri.
        source: '/3irmaos/:path*',
        headers: [
          { key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive, nosnippet, noimageindex' },
          { key: 'Cache-Control', value: 'no-store, no-cache, must-revalidate, private' },
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
        ],
      },
      {
        // /olx: serviço de prospecção na OLX, com conta por cliente (funil com
        // anúncios e conversas de cada corretor). Fora de busca, sem cache e
        // sem Referer — o painel tem link para o chat da OLX de cada lead.
        source: '/olx/:path*',
        headers: [
          { key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive, nosnippet, noimageindex' },
          { key: 'Cache-Control', value: 'no-store, no-cache, must-revalidate, private' },
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
        ],
      },
    ];
  },
  async rewrites() {
    return [
      { source: '/apresentacao',    destination: '/docs-seabra/apresentacao.html' },
      { source: '/apresentacao-es', destination: '/docs-seabra/apresentacao-es.html' },
      { source: '/apresentacao-en', destination: '/docs-seabra/apresentacao-en.html' },
      { source: '/planos',          destination: '/docs-seabra/planos.html' },
      { source: '/planos-es',       destination: '/docs-seabra/planos-es.html' },
      { source: '/planos-en',       destination: '/docs-seabra/planos-en.html' },
    ];
  },
  async redirects() {
    return [
      { source: '/privacidade', destination: '/pt/privacidade', permanent: true },
      { source: '/termos',      destination: '/pt/termos',      permanent: true },
      // /criadores sem prefixo de locale dava 404 (o middleware next-intl só
      // casa '/' e '/(pt|es|en)/...'). 307 pro pt — o link no termo e as URLs
      // compartilhadas usam a forma sem prefixo.
      { source: '/criadores',        destination: '/pt/criadores',        permanent: false },
      { source: '/criadores/:path*', destination: '/pt/criadores/:path*', permanent: false },
    ];
  },
};

export default withNextIntl(nextConfig);
