import type { Metadata } from "next";
import { CabecalhoPagina } from "@/components/cabecalho-pagina";
import { FormConfiguracoes } from "@/components/configuracoes/form-configuracoes";
import { CLASSE_CARTAO } from "@/components/formulario";
import { exigirMembro } from "@/lib/auth/membro";
import {
  lerConfiguracoes,
  listarMembros,
} from "@/lib/configuracoes/configuracoes";

export const metadata: Metadata = { title: "Configurações · Painel POD" };

const MODOS: Record<string, string> = {
  nativo_fornecedor: "Pedidos criados pela Montink",
  painel: "Pedidos criados pelo painel",
};

export default async function ConfiguracoesPage() {
  const membro = await exigirMembro();
  // Falha de leitura lança e cai na tela de erro (com "Tentar de novo")
  const [configuracoes, membros] = await Promise.all([
    lerConfiguracoes(),
    listarMembros(),
  ]);
  const modo = configuracoes.modoProducaoMercadoLivre;

  return (
    <>
      <CabecalhoPagina
        titulo="Configurações"
        descricao="Imposto, custos fixos, taxas, metas e quem usa o painel."
      />

      <div className="flex flex-col gap-6">
        <FormConfiguracoes configuracoes={configuracoes} />

        <section aria-labelledby="ml-titulo" className={CLASSE_CARTAO}>
          <h2 id="ml-titulo" className="text-lg font-semibold">
            Produção dos pedidos do Mercado Livre
          </h2>
          <dl className="mt-3 flex flex-col gap-1">
            <dt className="text-sm font-medium text-texto-suave">Modo atual</dt>
            <dd className="text-base font-medium">
              {modo ? (MODOS[modo] ?? modo) : "—"}
            </dd>
          </dl>
          <p className="mt-3 text-sm text-texto-suave">
            A Montink cria os pedidos; o painel não cria, para não pagar a
            produção duas vezes. Por isso esta opção não pode ser mudada aqui.
          </p>
        </section>

        <section aria-labelledby="membros-titulo" className={CLASSE_CARTAO}>
          <h2 id="membros-titulo" className="text-lg font-semibold">
            Quem usa o painel
          </h2>
          <p className="mt-1 text-sm text-texto-suave">
            Para incluir ou tirar alguém, é preciso mexer direto no banco de
            dados.
          </p>
          {membros.length === 0 ? (
            <p className="mt-4 text-base text-texto-suave">
              Nenhum membro encontrado.
            </p>
          ) : (
            <ul className="mt-4 flex flex-col divide-y divide-borda border-y border-borda">
              {membros.map((m) => (
                <li
                  key={m.email}
                  className="flex flex-col gap-0.5 py-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4"
                >
                  <span className="text-base font-medium">
                    {m.nome}
                    {m.email === membro.email && (
                      <span className="font-normal text-texto-suave"> (você)</span>
                    )}
                  </span>
                  <span className="text-sm break-all text-texto-suave">
                    {m.email}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
