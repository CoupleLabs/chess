import type { MoveTask } from '../../src/learning/curriculum';
import { practiceGuidance } from '../../src/learning/practiceHints';
import type { Assistance } from '../../src/learning/practiceJournal';
import type { Action, CanvasUI } from './canvas';

// One attempt can span many canvas frames. Find a legal demonstration only
// when a clue is needed, and keep it consistent through all three steps.
export class PracticeGuide {
  private step = 0;
  private solution?: ReturnType<typeof practiceGuidance>;
  assistance: Assistance = 'none';

  reset() {
    this.step = 0;
    this.solution = undefined;
    this.assistance = 'none';
  }
  get text() {
    return this.solution?.hints[this.step - 1];
  }
  get highlight() {
    if (this.step === 2 && this.solution) return { from: this.solution.from };
    if (this.step === 3) return this.solution;
  }
  missed(task: MoveTask) {
    // A first mistake reveals the observation without a request for help.
    this.solution ??= practiceGuidance(task);
    if (this.solution && !this.step) this.step = 1;
  }
  button(ui: CanvasUI, key: string, task: MoveTask): [string, Action] {
    const label = ['查看提示', '提示棋子', '看小马示范', '再看示范'][this.step];
    return [label, () => {
      this.solution ??= practiceGuidance(task);
      if (!this.solution) {
        ui.notice = '再检查一下题目目标，试试别的走法。';
        return;
      }
      this.step = Math.min(3, this.step + 1);
      this.assistance = this.step === 3 ? 'demo' : 'hint';
      if (this.step === 3) ui.demonstrate(key, this.solution);
      ui.notice = '';
    }];
  }
}
