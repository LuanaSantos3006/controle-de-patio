const GOOGLE_SHEETS_HOST = "docs.google.com";

export default async function handler(request, response) {
  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    return response.status(405).json({ error: "Método não permitido." });
  }

  const id = String(request.query.id || "").trim();
  const publishedId = String(request.query.publishedId || "").trim();
  const gid = String(request.query.gid || "0").replace(/[^0-9]/g, "") || "0";
  const range = String(request.query.range || "").trim();
  const tq = String(request.query.tq || "").trim();
  const validId = /^[a-zA-Z0-9-_]+$/;

  if ((!id && !publishedId) || (id && publishedId)) {
    return response.status(400).json({ error: "Identificação da planilha inválida." });
  }
  if ((id && !validId.test(id)) || (publishedId && !validId.test(publishedId))) {
    return response.status(400).json({ error: "Identificação da planilha inválida." });
  }

  const target = publishedId
    ? new URL(`https://${GOOGLE_SHEETS_HOST}/spreadsheets/d/e/${publishedId}/pub`)
    : new URL(`https://${GOOGLE_SHEETS_HOST}/spreadsheets/d/${id}/gviz/tq`);

  if (publishedId) target.searchParams.set("output", "csv");
  else target.searchParams.set("tqx", "out:csv");
  target.searchParams.set("gid", gid);
  if (range) target.searchParams.set("range", range);
  if (tq && !publishedId) target.searchParams.set("tq", tq);

  try {
    const sheetResponse = await fetch(target, {
      headers: { "User-Agent": "Controle-de-Patio/1.0" },
      redirect: "follow",
    });
    const body = await sheetResponse.text();
    const contentType = sheetResponse.headers.get("content-type") || "";

    if (!sheetResponse.ok) {
      return response.status(sheetResponse.status).json({
        error: "O Google não autorizou a leitura da planilha.",
      });
    }
    if (contentType.includes("text/html") || /^\s*<!doctype html/i.test(body)) {
      return response.status(403).json({
        error: "Compartilhe a planilha como 'Qualquer pessoa com o link — Leitor'.",
      });
    }

    response.setHeader("Content-Type", "text/csv; charset=utf-8");
    response.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=120");
    return response.status(200).send(body);
  } catch (error) {
    console.error("Falha ao consultar Google Sheets:", error);
    return response.status(502).json({
      error: "Não foi possível consultar o Google Planilhas.",
    });
  }
}
