// Worker TEMPORAL: .github/workflows/platos.yml lo publica, genera las fotos y lo borra al final.
// Solo responde a quien traiga la clave K (aleatoria por cada corrida).
export default {
  async fetch(req, env) {
    if (req.method !== 'POST' || req.headers.get('x-k') !== env.K) return new Response('no', { status: 403 });
    const { prompt, seed, model } = await req.json();
    try {
      // FLUX.2 recibe multipart aunque solo lleve el texto
      const f = new FormData();
      f.append('prompt', prompt); f.append('width', '1024'); f.append('height', '768'); f.append('seed', String(seed));
      const fr = new Response(f);
      const r = await env.AI.run(model, { multipart: { body: fr.body, contentType: fr.headers.get('content-type') } });
      return Response.json({ image: r.image });
    } catch (e) { return Response.json({ error: String(e) }, { status: 502 }); }
  },
};
