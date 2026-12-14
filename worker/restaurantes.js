// Menús OFICIALES de restaurantes (valores publicados por cada negocio). El escáner y la estimación por texto
// los usan en vez de estimar cuando reconocen el lugar (logo en la foto o nombre escrito por el usuario).
// Valores por unidad tal como se vende. g = peso aproximado de la porción (solo para repartir por 100 g en la app).
// f (grasa) que el menú no publica se calcula: (kcal − 4·P − 4·C) / 9.
// ponytail: lista en el código; pasar a D1 cuando haya cientos de restaurantes (hoy cabe entera en el prompt, con caché).
export const RESTAURANTES = [
  {
    marca: 'OLO Protein House', alias: ['olo', 'olo house', 'olo protein house', 'olobowls', 'olo bowls'], ciudad: 'Medellín, Colombia',
    ig: '@olobowls', fuente: 'menú oficial publicado por OLO House en Instagram', logo: 'vaso con el logo circular «OLO»',
    platos: [
      { id: 'olo-batido-sencillo', n: 'Batido de proteína sencillo', desc: 'proteína isolate, agua, salsa', g: 400, kcal: 149, p: 29, c: 7, f: 0.6, az: 1 }, // 149 kcal: publicación oficial de @olobowls del 20-ene-2026,
      { id: 'olo-batido-especial', n: 'Batido de proteína especial', desc: 'proteína isolate, agua, salsa, crocante, chantilly', g: 420, kcal: 214, p: 31, c: 13, f: 4.2, az: 1 },
      { id: 'olo-batido-super', n: 'Batido de proteína super especial', desc: 'proteína isolate, agua, borde de crema de maní, crocante, salsa, chantilly, brownie o galleta de proteína', g: 450, kcal: 270, p: 34.7, c: 17, f: 7, az: 1 },
      { id: 'olo-batido-premium', n: 'Batido de proteína premium', desc: 'proteína isolate 40 g, leche de almendras; sabores Milo, Oreo, alfajor; contiene azúcar', g: 450, kcal: 320, p: 36, c: 33, f: 4.9 },
    ],
  },
];
