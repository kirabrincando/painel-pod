import type { Metadata } from "next";
import { CabecalhoPagina } from "@/components/cabecalho-pagina";
import { EstadoVazio } from "@/components/estado-vazio";
import { exigirMembro } from "@/lib/auth/membro";

export const metadata: Metadata = { title: "Visão geral · Painel POD" };

export default async function VisaoGeralPage() {
  // A página lê dados do membro: confere de novo aqui (o layout não roda em
  // toda navegação). Substitui a antiga src/app/page.tsx, que fazia o mesmo.
  const membro = await exigirMembro();
  const primeiroNome = (membro.nome?.trim() || "").split(/\s+/)[0];

  return (
    <>
      <CabecalhoPagina
        titulo="Visão geral"
        descricao={
          primeiroNome
            ? `Olá, ${primeiroNome}. Aqui fica o resumo do mês.`
            : "Aqui fica o resumo do mês."
        }
      />
      <EstadoVazio
        titulo="Ainda não há números para mostrar"
        descricao="Faturamento, lucro e margem do mês aparecem aqui quando as vendas começarem a entrar no painel (em breve)."
      />
    </>
  );
}
