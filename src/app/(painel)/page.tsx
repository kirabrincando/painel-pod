import type { Metadata } from "next";
import Link from "next/link";
import { CabecalhoPagina } from "@/components/cabecalho-pagina";
import { EstadoVazio } from "@/components/estado-vazio";
import { CLASSE_BOTAO_PRIMARIO, CLASSE_BOTAO_SECUNDARIO } from "@/components/formulario";
import { CartoesResumo } from "@/components/visao-geral/cartoes";
import { Diagnostico } from "@/components/visao-geral/diagnostico";
import { FRASE_PRESET, formatarPeriodo } from "@/components/visao-geral/formato";
import { GastosAnuncios } from "@/components/visao-geral/gastos-anuncios";
import { GraficoCanais } from "@/components/visao-geral/grafico-canais";
import { ResultadoPeriodo } from "@/components/visao-geral/resultado";
import { SeletorPeriodo } from "@/components/visao-geral/seletor-periodo";
import { exigirMembro } from "@/lib/auth/membro";
import { diasDoPeriodo, periodoAnterior } from "@/lib/lucro/datas";
import { resolverPeriodo } from "@/lib/painel/periodo";
import { carregarVisaoGeral } from "@/lib/painel/visao-geral";

export const metadata: Metadata = { title: "Visão geral · Painel POD" };

export default async function VisaoGeralPage({ searchParams }: PageProps<"/">) {
  // A página lê dados do membro: confere de novo aqui (o layout não roda em
  // toda navegação).
  const membro = await exigirMembro();
  const primeiroNome = (membro.nome?.trim() || "").split(/\s+/)[0];
  const { preset, periodo } = resolverPeriodo((await searchParams).periodo);

  // Falha de leitura lança e cai na tela de erro (com "Tentar de novo")
  const dados = await carregarVisaoGeral(periodo);

  const saudacao = primeiroNome ? `Olá, ${primeiroNome}. ` : "";

  if (!dados.temPedidos) {
    return (
      <>
        <CabecalhoPagina
          titulo="Visão geral"
          descricao={`${saudacao}Aqui fica o resumo de lucro e vendas.`}
        />
        <EstadoVazio
          titulo="Ainda não há vendas"
          descricao="Assim que os pedidos entrarem no painel, aparecem aqui o lucro, o faturamento e a margem. Comece importando o CSV da Shopee."
          acao={
            <div className="flex flex-col items-center gap-3 sm:flex-row">
              <Link href="/importar" className={CLASSE_BOTAO_PRIMARIO}>
                Importar CSV da Shopee
              </Link>
              {/* A integração com o Mercado Livre ainda não tem tela. */}
              <button
                type="button"
                disabled
                aria-describedby="ml-em-breve"
                className={CLASSE_BOTAO_SECUNDARIO}
              >
                Conectar Mercado Livre
                <span
                  id="ml-em-breve"
                  className="rounded-full border border-borda-campo px-2 py-0.5 text-xs font-medium text-texto-suave"
                >
                  em breve
                </span>
              </button>
            </div>
          }
        />
      </>
    );
  }

  const anterior = periodoAnterior(periodo);
  // O período anterior tem o mesmo número de dias, logo antes deste.
  const comparacao = `os ${diasDoPeriodo(periodo).length} dias anteriores`;

  return (
    <>
      <CabecalhoPagina
        titulo="Visão geral"
        descricao={`${saudacao}Como está o lucro ${FRASE_PRESET[preset]}.`}
      />

      <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <SeletorPeriodo atual={preset} caminho="/" />
        <p className="text-sm text-texto-suave">
          {formatarPeriodo(periodo)}
          <span className="hidden sm:inline">
            {" "}
            · comparado com {formatarPeriodo(anterior)}
          </span>
        </p>
      </div>

      <div className="flex flex-col gap-6">
        <CartoesResumo dados={dados} comparacao={comparacao} />

        <div className="grid gap-6 lg:grid-cols-5 lg:items-start">
          <div className="lg:col-span-2">
            <ResultadoPeriodo
              resultado={dados.resultadoMes}
              periodo={periodo}
              titulo="Resultado do período"
              pedidosSemCusto={dados.atual.pedidosCustoIncompleto}
            />
          </div>
          <div className="lg:col-span-3">
            <Diagnostico frases={dados.diagnostico} />
          </div>
        </div>

        <GraficoCanais serie={dados.serie} />

        <GastosAnuncios
          key={`${periodo.inicio}-${periodo.fim}`}
          gastos={dados.gastosAnuncios}
          periodo={periodo}
        />
      </div>
    </>
  );
}
