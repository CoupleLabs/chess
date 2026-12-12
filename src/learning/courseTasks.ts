import type { Board, Move, MoveResult, PieceColor, PieceType } from '../types';
import { setup, type Attempt } from './matePuzzles';

interface BaseTask { specialty?: Specialty; topic: string; prompt: string; why: string }
export interface ChoiceTask extends BaseTask { kind: 'choice'; options: string[]; answer: number }
export interface MoveTask extends BaseTask {
  hint?: string;
  kind: 'board'; board: Board; side: PieceColor; lastMove?: Move;
  accepts: (attempt: Attempt, result: MoveResult) => boolean;
}
export type Task = ChoiceTask | MoveTask;
type Point = [number, number];
export interface Chapter {
  id: string;
  title: string;
  goal: string;
  terrain: string;
  stations: number[];
  trail: Point[]; // Practice stations followed by the assessment castle.
}
export function baseChapter(title: string, terrain: string): Chapter {
  return { id: 'base', title, terrain, goal: '基础营地', stations: [0,1,2,3,4],
    trail: [[13,73],[26,44],[45,66],[53,30],[70,51],[85,24]] };
}
export function fieldChapter(id: string, title: string, goal: string, trail: Point[]): Chapter {
  return { id, title, goal, terrain: id, stations: [5,6,7], trail };
}
export type Specialty = '中局' | '残局';
export interface Stage {
  specialty?: Specialty;
  id: string;
  chapters: Chapter[];
  name: string; region: string; emblem: PieceType; goal: string; lesson: string;
  practice: (Task & { id: string })[]; exam: Record<string, Task>;
}

export function choice(topic: string, prompt: string, options: string[], answer: number, why: string): ChoiceTask {
  return { kind: 'choice', topic, prompt, options, answer, why };
}
export function coordinates(move: Attempt) {
  return [move.from, move.to].map(p => String.fromCharCode(97 + p.col) + (8 - p.row)).join('–');
}
export function boardTask(topic: string, prompt: string, pieces: Parameters<typeof setup>[0], side: PieceColor,
  move: string, why: string): MoveTask {
  return { kind: 'board', topic, prompt, board: setup(pieces), side, accepts: attempt => coordinates(attempt) === move, why };
}


export function stations(tasks: Record<string, Task>) {
  return Object.entries(tasks).map(([id, task]) => ({ ...task, id }));
}
