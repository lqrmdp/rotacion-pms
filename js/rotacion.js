/* rotacion.js — lógica pura de la rotación: quién presenta y cuándo.

   El calendario avanza por cada viernes resuelto (presentado o feriado),
   nunca por la fecha de hoy. Si nadie abre la app el viernes que toca,
   ese viernes se queda ahí, pendiente y marcado como vencido — no
   desaparece ni se lo salta el sistema solo.

   Los feriados conocidos de antemano (`feriadosProgramados`, un array
   de fechas AAAA-MM-DD en el estado) son la única excepción: cuando la
   rotación llega a una de esas fechas, se salta sola, sin que nadie
   tenga que entrar ese día a marcarla. No generan un registro real en
   el historial — por eso no aparecen en "Historial", solo en el riel
   de próximos turnos, como cualquier otro feriado. */

import { isoDate } from "./fechas.js";

/** Índice del PM asignado a un turno, respetando los intercambios aceptados. */
export function asignadoIdx(s, turn){
  const ov = s.overrides[String(turn)];
  return ov !== undefined ? ov : turn % s.pms.length;
}

/** Recorre los viernes desde el ancla, uno por semana, para siempre:
    primero los del historial real (en orden), luego —si la fecha
    coincide— los feriados programados, y a partir de ahí turnos
    pendientes. Quien lo use decide cuándo parar. */
function* recorrerViernes(s){
  const hist = s.history || [];
  const feriados = new Set(s.feriadosProgramados || []);
  let fecha = new Date(s.anchor + "T12:00:00");
  let turno = 0;
  let histIdx = 0;

  while (true){
    const h = hist[histIdx];

    if (h){
      yield { tipo: h.type === "skip" ? "salto" : "hecho", fecha: new Date(fecha), idx: h.pmIndex, backedByHistory: true };
      if (h.type === "check") turno++;
      histIdx++;
    } else if (feriados.has(isoDate(fecha))){
      yield { tipo: "salto", fecha: new Date(fecha), idx: undefined, backedByHistory: false };
    } else {
      yield { tipo: "turno", turn: turno, idx: asignadoIdx(s, turno), fecha: new Date(fecha), backedByHistory: false };
      turno++;
    }

    fecha.setDate(fecha.getDate() + 7);
  }
}

/** El viernes calendario del turno activo: el primero que sigue
    pendiente, saltando tanto lo ya resuelto como los feriados
    programados que todavía no han llegado. No mira la fecha de hoy. */
export function fechaTurnoActivo(s){
  for (const r of recorrerViernes(s)){
    if (r.tipo === "turno") return r.fecha;
  }
}

/** ¿El turno activo ya debería haberse resuelto? Solo informa a la
    vista; no cambia ningún cálculo de la rotación. */
export function turnoVencido(s){
  const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
  return fechaTurnoActivo(s) < hoy;
}

/** Los próximos `n` viernes: unos pocos ya resueltos (de contexto,
    tachados) y el resto siempre hacia adelante — incluidos los
    feriados programados que caigan en la ventana. Sin este límite de
    contexto, en cuanto el historial supera `n` registros la ventana se
    llena entera de turnos pasados y los pendientes dejan de verse. */
export function proximosTurnos(s, n = 8, contexto = 2){
  const hist = s.history || [];
  const inicio = Math.max(0, hist.length - contexto);
  const out = [];
  let realIdx = 0;

  for (const r of recorrerViernes(s)){
    if (!r.backedByHistory || realIdx >= inicio) out.push(r);
    if (r.backedByHistory) realIdx++;
    if (out.length >= n) break;
  }
  return out;
}
