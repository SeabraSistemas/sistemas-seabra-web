"use client";

import { useEffect, useRef, useState } from "react";
import {
  Bug,
  Camera,
  ImagePlus,
  Lightbulb,
  Loader2,
  Mic,
  MicOff,
  Send,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  MAX_IMAGEM_RELATO,
  MAX_TEXTO_RELATO,
  type TipoRelato,
} from "@/lib/olx/relatos";

const CAB = { "Content-Type": "application/json", "x-olx": "1" };
const texto = "text-justify text-sm text-muted-foreground hyphens-auto";

/** O que muda na janela entre relatar um bug e sugerir uma melhoria. */
const POR_TIPO: Record<
  TipoRelato,
  {
    escolha: string;
    Icone: typeof Bug;
    intro: string;
    pergunta: string;
    exemplo: string;
    recebido: string;
  }
> = {
  bug: {
    escolha: "Relatar um bug",
    Icone: Bug,
    intro:
      "Conte o que aconteceu e, se puder, mande um print da tela: ajuda a achar o problema mais rápido. Eu já recebo junto em que aba você estava e como está o seu robô.",
    pergunta: "O que aconteceu?",
    exemplo: "Ex.: cliquei em Salvar e a busca sumiu.",
    recebido: "Recebi. Vou olhar e te dou retorno.",
  },
  melhoria: {
    escolha: "Sugerir uma melhoria",
    Icone: Lightbulb,
    intro:
      "Conte o que você gostaria que o robô ou o painel fizesse. Se ajudar, mande um print da parte que quer mudar.",
    pergunta: "O que você quer melhorar?",
    exemplo: "Ex.: queria escolher um horário diferente para cada busca.",
    recebido: "Recebi a sua ideia. Vou avaliar e te dou retorno.",
  },
};

/** Reduz o print para no máximo 1600 px de largura, em JPEG, até caber no limite. */
function reduzir(
  fonte: CanvasImageSource,
  largura: number,
  altura: number,
): string | null {
  for (const [max, qualidade] of [
    [1600, 0.8],
    [1280, 0.7],
    [1024, 0.6],
  ] as const) {
    const escala = Math.min(1, max / largura);
    const c = document.createElement("canvas");
    c.width = Math.round(largura * escala);
    c.height = Math.round(altura * escala);
    const g = c.getContext("2d");
    if (!g) return null;
    g.drawImage(fonte, 0, 0, c.width, c.height);
    const url = c.toDataURL("image/jpeg", qualidade);
    if (url.length <= MAX_IMAGEM_RELATO) return url;
  }
  return null;
}

function arquivoParaPrint(arquivo: File): Promise<string | null> {
  return new Promise((ok) => {
    const img = new Image();
    const url = URL.createObjectURL(arquivo);
    img.onload = () => {
      ok(reduzir(img, img.naturalWidth, img.naturalHeight));
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      ok(null);
      URL.revokeObjectURL(url);
    };
    img.src = url;
  });
}

const dorme = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Print da própria aba pelo recurso de compartilhar tela do navegador (o Chrome pergunta antes; nada é gravado,
 * só um quadro). A janela do relato some enquanto isso, para o print mostrar a tela de verdade.
 */
async function printDaTela(): Promise<string | null> {
  const opcoes = {
    video: { displaySurface: "browser" },
    audio: false,
    preferCurrentTab: true,
    selfBrowserSurface: "include",
    surfaceSwitching: "exclude",
  } as DisplayMediaStreamOptions;
  const stream = await navigator.mediaDevices.getDisplayMedia(opcoes);
  try {
    const video = document.createElement("video");
    video.muted = true;
    video.srcObject = stream;
    await video.play();
    await dorme(400); // deixa a barra "compartilhando esta guia" aparecer e a imagem assentar
    return reduzir(video, video.videoWidth, video.videoHeight);
  } finally {
    stream.getTracks().forEach((t) => t.stop());
  }
}

interface Reconhecedor {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  onresult:
    | ((e: {
        resultIndex: number;
        results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
      }) => void)
    | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
}
type ClasseReconhecedor = new () => Reconhecedor;
const classeDitado = (): ClasseReconhecedor | null => {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: ClasseReconhecedor;
    webkitSpeechRecognition?: ClasseReconhecedor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};

/** Botão "Bugs / melhorias" e a janela: tipo, print, texto (digitado ou ditado) e envio. */
export function RelatarProblema({
  aba,
  api,
}: {
  aba: string;
  api: (caminho: string) => string;
}) {
  const [aberto, setAberto] = useState(false);
  const [tipo, setTipo] = useState<TipoRelato>("bug");
  const [escondido, setEscondido] = useState(false);
  const [relato, setRelato] = useState("");
  const [parcial, setParcial] = useState("");
  const [imagem, setImagem] = useState<string | null>(null);
  const [ouvindo, setOuvindo] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [podeTela, setPodeTela] = useState(false);
  const [podeDitar, setPodeDitar] = useState(false);
  const rec = useRef<Reconhecedor | null>(null);
  const arquivo = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setPodeTela(
      typeof navigator !== "undefined" &&
        typeof navigator.mediaDevices?.getDisplayMedia === "function",
    );
    setPodeDitar(classeDitado() != null);
    return () => rec.current?.stop();
  }, []);

  function fechar() {
    rec.current?.stop();
    setAberto(false);
    setMsg(null);
  }

  async function tirarPrint() {
    setMsg(null);
    setEscondido(true);
    await dorme(250); // a janela do relato sai da tela antes do print
    try {
      const url = await printDaTela();
      if (url) setImagem(url);
      else
        setMsg({
          ok: false,
          t: "Não consegui montar o print. Tente escolher uma imagem.",
        });
    } catch (e) {
      const nome = e instanceof DOMException ? e.name : "";
      if (nome !== "NotAllowedError" && nome !== "AbortError")
        setMsg({
          ok: false,
          t: "O navegador não deixou tirar o print. Tente escolher uma imagem.",
        });
    } finally {
      setEscondido(false);
    }
  }

  async function usarArquivo(f: File | null | undefined) {
    if (!f || !f.type.startsWith("image/")) return;
    const url = await arquivoParaPrint(f);
    if (url) setImagem(url);
    else setMsg({ ok: false, t: "Não consegui ler essa imagem." });
  }

  function ditar() {
    if (ouvindo) {
      rec.current?.stop();
      return;
    }
    const Classe = classeDitado();
    if (!Classe) return;
    const r = new Classe();
    r.lang = "pt-BR";
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => {
      let final = "";
      let meio = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) final += t;
        else meio += t;
      }
      if (final.trim())
        setRelato((atual) =>
          `${atual.trimEnd()}${atual.trim() ? " " : ""}${final.trim()}`.slice(
            0,
            MAX_TEXTO_RELATO,
          ),
        );
      setParcial(meio);
    };
    r.onend = () => {
      setOuvindo(false);
      setParcial("");
    };
    r.onerror = (e) => {
      setOuvindo(false);
      if (e.error === "not-allowed" || e.error === "service-not-allowed")
        setMsg({
          ok: false,
          t: "O navegador não deixou usar o microfone. Libere no cadeado ao lado do endereço do site.",
        });
      else if (e.error !== "no-speech" && e.error !== "aborted")
        setMsg({ ok: false, t: "O ditado parou. Toque no microfone de novo." });
    };
    rec.current = r;
    setMsg(null);
    r.start();
    setOuvindo(true);
  }

  async function enviar() {
    rec.current?.stop();
    setEnviando(true);
    setMsg(null);
    try {
      const r = await fetch(api("relatos"), {
        method: "POST",
        headers: CAB,
        body: JSON.stringify({
          tipo,
          texto: relato,
          imagem,
          contexto: {
            aba,
            pagina: window.location.pathname,
            tela: `${window.innerWidth}×${window.innerHeight}`,
          },
        }),
      });
      const j = (await r.json().catch(() => ({}))) as { erro?: string };
      if (!r.ok)
        return setMsg({
          ok: false,
          t: j.erro ?? "Não consegui enviar. Tente de novo.",
        });
      setRelato("");
      setImagem(null);
      setMsg({ ok: true, t: POR_TIPO[tipo].recebido });
    } catch {
      setMsg({
        ok: false,
        t: "Não consegui enviar. Confira a internet e tente de novo.",
      });
    } finally {
      setEnviando(false);
    }
  }

  const t = POR_TIPO[tipo];

  return (
    <>
      <Button
        size="sm"
        variant="ghost"
        onClick={() => setAberto(true)}
        title="Achou algo errado ou tem uma ideia? Conte aqui, com print se quiser."
      >
        <Bug className="size-4" /> Bugs / melhorias
      </Button>
      {aberto && !escondido && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onMouseDown={(e) => e.target === e.currentTarget && fechar()}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Bugs e melhorias"
            className="max-h-[90vh] w-full max-w-xl space-y-4 overflow-y-auto rounded-lg border border-border bg-card p-5 text-left text-sm shadow-2xl"
            onPaste={(e) => {
              const f = [...e.clipboardData.files].find((x) =>
                x.type.startsWith("image/"),
              );
              if (f) {
                e.preventDefault();
                usarArquivo(f);
              }
            }}
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 font-medium">
                <t.Icone className="size-4" /> Bugs e melhorias
              </h2>
              <button
                type="button"
                aria-label="Fechar"
                className="text-muted-foreground hover:text-foreground"
                onClick={fechar}
              >
                <X className="size-5" />
              </button>
            </div>
            <div
              role="radiogroup"
              aria-label="O que você quer mandar"
              className="grid grid-cols-2 gap-1 rounded-md border border-border p-1"
            >
              {(["bug", "melhoria"] as const).map((k) => {
                const { escolha, Icone } = POR_TIPO[k];
                return (
                  <button
                    key={k}
                    type="button"
                    role="radio"
                    aria-checked={tipo === k}
                    onClick={() => {
                      setTipo(k);
                      setMsg(null);
                    }}
                    className={cn(
                      "flex items-center justify-center gap-2 rounded px-2 py-1.5 text-sm transition-colors",
                      tipo === k
                        ? "bg-foreground text-background"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    <Icone className="size-4" /> {escolha}
                  </button>
                );
              })}
            </div>
            <p className={texto}>{t.intro}</p>

            <div className="space-y-2">
              <span className="text-xs font-medium text-muted-foreground">
                Print da tela (opcional)
              </span>
              {imagem ? (
                <div className="space-y-2">
                  {/* eslint-disable-next-line @next/next/no-img-element -- data URL do próprio navegador */}
                  <img
                    src={imagem}
                    alt="Print que vai junto"
                    className="max-h-56 w-full rounded-md border border-border object-contain"
                  />
                  <button
                    type="button"
                    className="text-xs text-muted-foreground underline hover:text-foreground"
                    onClick={() => setImagem(null)}
                  >
                    Tirar o print
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {podeTela && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={tirarPrint}
                    >
                      <Camera className="size-4" /> Tirar print desta tela
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => arquivo.current?.click()}
                  >
                    <ImagePlus className="size-4" /> Escolher imagem
                  </Button>
                  <input
                    ref={arquivo}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => usarArquivo(e.target.files?.[0])}
                  />
                </div>
              )}
              {!imagem && (
                <p className="text-justify text-xs text-muted-foreground hyphens-auto">
                  {podeTela
                    ? "O Chrome pergunta se pode compartilhar esta guia: escolha Compartilhar. Ele tira só uma foto e para. "
                    : ""}
                  Também dá para colar uma imagem aqui (Cmd+V ou Ctrl+V).
                </p>
              )}
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  {t.pergunta}
                </span>
                {podeDitar && (
                  <Button
                    type="button"
                    size="sm"
                    variant={ouvindo ? "destructive" : "outline"}
                    onClick={ditar}
                  >
                    {ouvindo ? (
                      <MicOff className="size-4" />
                    ) : (
                      <Mic className="size-4" />
                    )}{" "}
                    {ouvindo ? "Parar o ditado" : "Ditar"}
                  </Button>
                )}
              </div>
              <textarea
                className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm"
                rows={5}
                maxLength={MAX_TEXTO_RELATO}
                value={relato}
                placeholder={t.exemplo}
                onChange={(e) => setRelato(e.target.value)}
              />
              {ouvindo && (
                <p
                  className={cn(
                    "text-xs",
                    parcial ? "text-foreground/70" : "text-muted-foreground",
                  )}
                >
                  {parcial || "Ouvindo… pode falar."}
                </p>
              )}
              {!podeDitar && (
                <p className="text-xs text-muted-foreground">
                  Para falar em vez de digitar, use o ditado do teclado do seu
                  aparelho.
                </p>
              )}
            </div>

            {msg && (
              <p
                className={cn(
                  "text-sm",
                  msg.ok ? "text-emerald-300" : "text-red-300",
                )}
              >
                {msg.t}
              </p>
            )}

            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={fechar}>
                {msg?.ok ? "Fechar" : "Cancelar"}
              </Button>
              <Button
                type="button"
                onClick={enviar}
                disabled={enviando || (!relato.trim() && !imagem)}
              >
                {enviando ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Send className="size-4" />
                )}{" "}
                Enviar
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
