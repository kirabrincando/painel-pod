/** Título da aba e uma linha explicando para que ela serve. */
export function CabecalhoPagina({
  titulo,
  descricao,
}: {
  titulo: string;
  descricao?: string;
}) {
  return (
    <header className="mb-6 lg:mb-8">
      <h1 className="text-2xl font-semibold tracking-tight">{titulo}</h1>
      {descricao && (
        <p className="mt-1 text-sm text-texto-suave">{descricao}</p>
      )}
    </header>
  );
}
