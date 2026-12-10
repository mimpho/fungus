// =====================================================
// The stickers of a corner's description: small static illustrations that sit beside a title («Cómo llegar», «Con niños»…).
// Written in the text as `![](sticker:<id>)`, with a closed list of ids (a text cannot name anything else). The drawings are in
// `components/observatory/Stickers.jsx`; this file is the pure part: the ids, their names and the token.
// =====================================================

/** id → the name in each language (the picker's label and the picture's description). Order = the picker's order. */
export const STICKERS = {
  mapa: { es: 'Mapa', ca: 'Mapa', en: 'Map' },
  ruta: { es: 'Ruta', ca: 'Ruta', en: 'Route' },
  brujula: { es: 'Brújula', ca: 'Brúixola', en: 'Compass' },
  desnivel: { es: 'Desnivel', ca: 'Desnivell', en: 'Elevation' },
  montana: { es: 'Alta montaña', ca: 'Alta muntanya', en: 'High mountain' },
  primavera: { es: 'Primavera', ca: 'Primavera', en: 'Spring' },
  verano: { es: 'Verano', ca: 'Estiu', en: 'Summer' },
  otono: { es: 'Otoño', ca: 'Tardor', en: 'Autumn' },
  invierno: { es: 'Invierno', ca: 'Hivern', en: 'Winter' },
  ninos: { es: 'Apto para niños', ca: 'Apte per a nens', en: 'Child friendly' },
  setas: { es: 'Qué setas buscar', ca: 'Quins bolets buscar', en: 'Mushrooms to look for' },
  bus: { es: 'Transporte público', ca: 'Transport públic', en: 'Public transport' },
  parking: { es: 'Aparcamiento', ca: 'Aparcament', en: 'Parking' },
  agua: { es: 'Agua', ca: 'Aigua', en: 'Water' },
  mochila: { es: 'Qué llevar', ca: 'Què portar', en: 'What to bring' },
  comer: { es: 'Dónde comer', ca: 'On menjar', en: 'Where to eat' },
  permiso: { es: 'Permisos', ca: 'Permisos', en: 'Permits' },
  aviso: { es: 'Precaución', ca: 'Precaució', en: 'Caution' },
  semaforo: { es: 'Semáforo de riesgo', ca: 'Semàfor de risc', en: 'Risk light' },
}

export const STICKER_IDS = Object.keys(STICKERS)

const STICKER_SRC = /^sticker:([a-z]{2,12})$/

/** `sticker:ruta` → 'ruta'; an id that is not in the list, or anything else → null. */
export function parseStickerSrc(src) {
  const id = STICKER_SRC.exec(String(src ?? ''))?.[1]
  return id && STICKER_IDS.includes(id) ? id : null
}

/** `![](sticker:ruta)` */
export const stickerToken = id => `![](sticker:${id})`

export const stickerName = (id, lang = 'es') => STICKERS[id]?.[lang] ?? STICKERS[id]?.es ?? id
