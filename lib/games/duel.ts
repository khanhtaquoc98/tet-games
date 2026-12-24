'use client';

import { sound } from '../engine/audio.js';
import { other, type Side } from '../engine/search';
import { groupBy } from '../engine/tour';
import { state } from '../store';
import type { MatchResult, Player } from '../types';
import { Board, type BoardData } from './board';

export interface Duelist extends Player { side: Side }

interface DuelData<S> extends BoardData<Duelist> {
  board: S;
  turn: Side;
  moves: number;
  /** `wait`: stones are still going round the board. */
  phase: 'idle' | 'move' | 'wait';
  /** Who asked for a draw. */
  offer: string | null;
  note: string;
}

export interface DuelRules<S, M> {
  sides: [string, string];
  canDraw: boolean;
  create(mode: string): S;
  /** The new board, or null when the move is not allowed. */
  play(board: S, side: Side, move: M): S | null;
  over(board: S): { winner: Side | null; how: string } | null;
  think(board: S, side: Side): M;
  /** How long every screen needs to show the move that led here. */
  pause?(board: S): number;
}

/** Two players, one board, turn by turn. */
export function createDuel<S extends object, M>(rules: DuelRules<S, M>) {
  type Data = DuelData<S>;
  const fresh = () => rules.create(state.room?.mode ?? '');

  const table: Board<Duelist, Data> = new Board<Duelist, Data>({
    create: () => ({ status: 'waiting', players: [], endsAt: 0, results: null, board: rules.create(''), turn: 0, moves: 0, phase: 'idle', offer: null, note: '' }),
    seat(player, data) {
      return { ...player, side: data.players.some(p => p.side === 0) ? 1 : 0 };
    },
    isOpen: data => data.status !== 'playing',
    act(player, action) {
      const { data } = table;
      if (action.t === 'start') {
        if (state.room?.hostId === player.id) start();
        return;
      }
      if (data.status !== 'playing') return;
      if (action.t === 'move') {
        // `n` drops a tap that was meant for an earlier position
        if (data.phase === 'move' && data.turn === player.side && action.n === data.moves) move(player.side, action.move as M);
      } else if (action.t === 'resign') {
        finish(other(player.side), `${player.name} đầu hàng`);
        table.push();
      } else if (rules.canDraw && action.t === 'offer' && !data.offer) {
        if (data.players.some(p => p.isBot)) data.note = 'Bot không chịu hòa, đánh tiếp đi';
        else data.offer = player.id;
        table.push();
      } else if (data.offer && data.offer !== player.id && (action.t === 'accept' || action.t === 'decline')) {
        data.offer = null;
        if (action.t === 'accept') finish(null, 'Hai bên đồng ý hòa');
        else data.note = `${player.name} không chịu hòa`;
        table.push();
      }
    },
    left(player) {
      if (table.data.status === 'playing') finish(other(player.side), `${player.name} đã rời bàn`);
    },
    resume() {
      if (table.data.status === 'playing') settle();
    },
    tour: {
      start,
      outcome: () => ({ places: groupBy((table.data.results ?? []).map(r => ({ id: r.id!, won: +(r.rankName === 'Thắng') })), r => r.won) })
    },
    changed(before, after) {
      if (!before || after.status !== 'playing' || after.moves === before.moves) return;
      if (after.moves) sound.playClick();
    }
  });

  function start() {
    const { data } = table;
    if (data.status === 'playing' || data.players.length < 2) return;
    // Whoever went second goes first this time
    if (data.results) data.players.forEach(p => { p.side = other(p.side); });
    Object.assign(data, { status: 'playing', results: null, board: fresh(), moves: 0, turn: 0, offer: null, note: '' });
    settle();
    table.push();
  }

  /** The turn begins, unless the match has just ended. */
  function settle() {
    const { data } = table;
    table.clearTimers();
    const end = rules.over(data.board);
    if (end) return finish(end.winner, end.how);
    data.phase = 'move';
    const player = data.players.find(p => p.side === data.turn)!;
    if (player.isBot) table.later(500 + Math.random() * 500, () => move(player.side, rules.think(data.board, player.side)));
    else table.deadline(state.room?.turnTime ?? 0, () => {
      finish(other(player.side), `${player.name} hết giờ`);
      table.push();
    }, 800);
  }

  function move(side: Side, what: M) {
    const { data } = table;
    if (data.status !== 'playing' || data.phase !== 'move' || data.turn !== side) return;
    const next = rules.play(data.board, side, what);
    if (!next) return;
    table.clearTimers();
    Object.assign(data, { board: next, turn: other(side), moves: data.moves + 1, offer: null, note: '' });
    const pause = rules.pause?.(next) ?? 0;
    if (pause) {
      data.phase = 'wait';
      table.later(pause, () => { settle(); table.push(); });
    } else settle();
    table.push();
  }

  function finish(winner: Side | null, how: string) {
    const { data } = table;
    const bet = state.room!.bet;
    table.clearTimers();
    const line = (p: Duelist, rankName: string, delta: number): MatchResult => {
      p.roomScore += delta;
      return { id: p.id, name: p.name, rankName, metricText: how, deltaCoins: delta, totalRoomScore: p.roomScore, details: [] };
    };
    // Someone who left cannot pay
    const both = data.players.length > 1;
    data.results = [...data.players].sort((a, b) => +(b.side === winner) - +(a.side === winner))
      .map(p => winner === null ? line(p, 'Hòa', 0) : p.side === winner ? line(p, 'Thắng', both ? bet : 0) : line(p, 'Thua', -bet));
    Object.assign(data, { status: 'finished', phase: 'idle', offer: null, note: how });
  }

  return {
    table, rules,
    myTurn: () => {
      const me = table.me();
      return !!me && table.data.status === 'playing' && table.data.phase === 'move' && table.data.turn === me.side;
    },
    play: (what: M) => table.act({ t: 'move', n: table.data.moves, move: what })
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Duel = ReturnType<typeof createDuel<any, any>>;
