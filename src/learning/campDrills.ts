import { coordinates, type MoveTask, type Stage, type Task } from './courseTasks';
import { mateCatalog, type CatalogPuzzle } from './catalog/mateCatalog';
import { tryMove, type Attempt } from './matePuzzles';
import { square } from './openings';
import type { Move, MoveResult } from '../types';

export type CampBoard = MoveTask & { lastMove?: Move };
export interface CampLine extends Omit<MoveTask, 'kind'> {
  kind: 'line';
  reply: Attempt;
  followUp: string;
  finishes: MoveTask['accepts'];
}
export interface CampMate {
  kind: 'mate';
  puzzle: CatalogPuzzle;
  topic: string;
  prompt: string;
  why: string;
}
export type CampDrill = Extract<Task, { kind: 'choice' }> | CampBoard | CampLine | CampMate;

export function practice(stage: Stage, id: string) {
  const task = stage.practice.find((task) => task.id === id);
  if (!task) throw new Error('Unknown practice station ' + stage.id + '/' + id);
  return task;
}

export function line(first: Task, reply: string, followUp: string, finish: string): CampLine {
  if (first.kind !== 'board') throw new Error('Expected a board task for ' + first.topic);
  const [from, to] = reply.split('–').map(square);
  return {
    ...first, kind: 'line', reply: { from, to }, followUp,
    finishes: (move, result) => finish === 'mate' ? result.isCheckmate : coordinates(move) === finish,
  };
}

export function campReply(line: CampLine, first: MoveResult) {
  return tryMove(
    { board: first.newBoard, side: line.side === 'white' ? 'black' : 'white' },
    line.reply, first.move,
  );
}

export function campMate(id: string, topic: string, why: string): CampMate {
  const puzzle = mateCatalog.find((entry) => entry.id === id);
  if (!puzzle) throw new Error('Unknown mating puzzle ' + id);
  const side = puzzle.side === 'white' ? '白方' : '黑方';
  return { kind: 'mate', puzzle, topic, prompt: side + '走，找到 ' + puzzle.depth + ' 步内的强制将死。', why };
}
