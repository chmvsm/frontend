import { Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { CommonModule } from '@angular/common';

interface HistoryEntry {
  expression: string;
  result: string;
  timestamp: Date;
}

interface CalculatorState {
  display: string;
  currentValue: number;
  previousValue: number;
  operation: string | null;
  shouldResetDisplay: boolean;
}

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, CommonModule],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  protected readonly display = signal('0');
  protected readonly history = signal<HistoryEntry[]>([]);
  protected readonly showHistory = signal(false);
  protected readonly canUndo = signal(false);
  protected readonly canRedo = signal(false);
  
  private currentValue = 0;
  private previousValue = 0;
  private operation: string | null = null;
  private shouldResetDisplay = false;
  
  // Undo/Redo stacks
  private undoStack: CalculatorState[] = [];
  private redoStack: CalculatorState[] = [];

  constructor() {
    this.saveState();
  }

  private saveState(): void {
    const state: CalculatorState = {
      display: this.display(),
      currentValue: this.currentValue,
      previousValue: this.previousValue,
      operation: this.operation,
      shouldResetDisplay: this.shouldResetDisplay
    };
    this.undoStack.push(state);
    this.canUndo.set(this.undoStack.length > 1);
    this.canRedo.set(false);
    this.redoStack = [];
  }

  private restoreState(state: CalculatorState): void {
    this.display.set(state.display);
    this.currentValue = state.currentValue;
    this.previousValue = state.previousValue;
    this.operation = state.operation;
    this.shouldResetDisplay = state.shouldResetDisplay;
  }

  undo(): void {
    if (this.undoStack.length <= 1) return;
    
    const currentState = this.undoStack.pop()!;
    this.redoStack.push(currentState);
    const previousState = this.undoStack[this.undoStack.length - 1];
    this.restoreState(previousState);
    
    this.canUndo.set(this.undoStack.length > 1);
    this.canRedo.set(this.redoStack.length > 0);
  }

  redo(): void {
    if (this.redoStack.length === 0) return;
    
    const nextState = this.redoStack.pop()!;
    this.undoStack.push(nextState);
    this.restoreState(nextState);
    
    this.canUndo.set(this.undoStack.length > 1);
    this.canRedo.set(this.redoStack.length > 0);
  }

  inputNumber(num: string): void {
    this.saveState();
    if (this.shouldResetDisplay) {
      this.display.set(num);
      this.shouldResetDisplay = false;
    } else {
      const current = this.display();
      this.display.set(current === '0' ? num : current + num);
    }
  }

  inputOperator(op: string): void {
    this.saveState();
    if (this.operation && !this.shouldResetDisplay) {
      this.calculate();
    }
    this.previousValue = parseFloat(this.display());
    this.operation = op;
    this.shouldResetDisplay = true;
  }

  calculate(): void {
    if (!this.operation) return;

    this.currentValue = parseFloat(this.display());
    const expression = `${this.previousValue} ${this.getOperatorSymbol(this.operation)} ${this.currentValue}`;
    let result = 0;

    switch (this.operation) {
      case '+':
        result = this.previousValue + this.currentValue;
        break;
      case '-':
        result = this.previousValue - this.currentValue;
        break;
      case '*':
        result = this.previousValue * this.currentValue;
        break;
      case '/':
        result = this.currentValue !== 0 ? this.previousValue / this.currentValue : 0;
        break;
    }

    const resultStr = this.formatResult(result);
    this.display.set(resultStr);
    
    // Add to history
    const historyEntry: HistoryEntry = {
      expression,
      result: resultStr,
      timestamp: new Date()
    };
    this.history.update(h => [historyEntry, ...h].slice(0, 50)); // Keep last 50 entries
    
    this.operation = null;
    this.shouldResetDisplay = true;
    this.saveState();
  }

  private getOperatorSymbol(op: string): string {
    switch (op) {
      case '+': return '+';
      case '-': return '−';
      case '*': return '×';
      case '/': return '÷';
      default: return op;
    }
  }

  private formatResult(num: number): string {
    if (!isFinite(num)) return 'Error';
    if (num % 1 === 0) return num.toString();
    return parseFloat(num.toPrecision(12)).toString();
  }

  clear(): void {
    this.saveState();
    this.display.set('0');
    this.currentValue = 0;
    this.previousValue = 0;
    this.operation = null;
    this.shouldResetDisplay = false;
  }

  inputDecimal(): void {
    this.saveState();
    if (this.shouldResetDisplay) {
      this.display.set('0.');
      this.shouldResetDisplay = false;
    } else if (!this.display().includes('.')) {
      this.display.set(this.display() + '.');
    }
  }

  toggleHistory(): void {
    this.showHistory.update(v => !v);
  }

  clearHistory(): void {
    this.history.set([]);
  }

  useHistoryEntry(entry: HistoryEntry): void {
    this.saveState();
    this.display.set(entry.result);
    this.shouldResetDisplay = true;
  }

  formatTime(date: Date): string {
    return new Intl.DateTimeFormat('en-US', {
      hour: '2-digit',
      minute: '2-digit'
    }).format(date);
  }
}
