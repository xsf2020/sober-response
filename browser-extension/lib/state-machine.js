/**
 * Sober Copilot — Deterministic State Machine
 *
 * Manages long technical workflows as a finite state machine (FSM).
 * Records every state transition, variable mutation, and checkpoint
 * to ensure full reproducibility and traceability.
 *
 * States:
 *   idle → active → waiting_checkpoint → active → ... → completed
 *                ↘ error → active
 *
 * Principles:
 *   - Every transition is logged with timestamp, trigger, and diff.
 *   - Variables are versioned — every mutation is recorded.
 *   - Checkpoints are blocking — no advance until verified.
 *   - Full state can be exported & replayed.
 */

class SoberStateMachine {
  constructor() {
    /** All valid states */
    this.STATES = new Set([
      'idle',
      'active',
      'waiting_checkpoint',
      'error',
      'completed'
    ]);

    /** State transition graph */
    this.transitions = [
      { from: 'idle',               to: 'active',             trigger: 'user_query' },
      { from: 'active',             to: 'waiting_checkpoint', trigger: 'checkpoint_issued' },
      { from: 'waiting_checkpoint', to: 'active',             trigger: 'checkpoint_passed' },
      { from: 'waiting_checkpoint', to: 'error',              trigger: 'checkpoint_failed' },
      { from: 'active',             to: 'error',              trigger: 'exception' },
      { from: 'error',              to: 'active',             trigger: 'error_resolved' },
      { from: 'active',             to: 'completed',          trigger: 'task_complete' },
      { from: 'completed',          to: 'active',             trigger: 'next_task' },
      { from: 'idle',               to: 'error',              trigger: 'init_error' }
    ];

    /** Current state */
    this.currentState = 'idle';

    /** Variable store with versioning */
    this.variables = {};

    /** Checkpoint queue */
    this.activeCheckpoint = null;

    /** Full transition history */
    this.history = [];

    /** Step counter */
    this.stepCounter = 0;

    /** Change listeners */
    this.listeners = [];
  }

  /**
   * Transition to a new state. Validates legality, records history,
   * and notifies listeners.
   *
   * @param {string} toState - Target state
   * @param {object} [data={}] - Associated data (error info, checkpoint, etc.)
   * @returns {boolean} Whether the transition was valid and executed
   */
  transition(toState, data = {}) {
    if (!this.STATES.has(toState)) {
      console.error(`[StateMachine] Invalid target state: "${toState}"`);
      return false;
    }

    const validTransition = this.transitions.find(
      t => t.from === this.currentState && t.to === toState
    );

    if (!validTransition) {
      console.error(
        `[StateMachine] Illegal transition: "${this.currentState}" → "${toState}". ` +
        `Allowed from "${this.currentState}": ` +
        this.transitions.filter(t => t.from === this.currentState).map(t => t.to).join(', ')
      );
      return false;
    }

    const record = {
      from: this.currentState,
      to: toState,
      trigger: data.trigger || validTransition.trigger,
      timestamp: Date.now(),
      data: { ...data },
      step: ++this.stepCounter
    };

    this.history.push(record);
    const oldState = this.currentState;
    this.currentState = toState;

    // Notify listeners
    this.listeners.forEach(fn => {
      try { fn(oldState, toState, data); } catch (e) { /* ignore listener errors */ }
    });

    console.log(
      `[StateMachine] ${oldState} → ${toState}  [${record.trigger}]  step=${record.step}`
    );

    return true;
  }

  /**
   * Register a state change listener.
   * @param {function} fn - (oldState, newState, data) => void
   */
  onStateChange(fn) {
    this.listeners.push(fn);
  }

  /**
   * Set a variable with versioning.
   * @param {string} key
   * @param {*} value
   * @param {string} [source] - What caused this mutation
   */
  setVariable(key, value, source = 'manual') {
    const mutation = {
      key,
      oldValue: this.variables[key]?.value ?? undefined,
      newValue: value,
      source,
      timestamp: Date.now(),
      version: (this.variables[key]?.version ?? 0) + 1
    };

    this.variables[key] = {
      value,
      version: mutation.version,
      history: [
        ...(this.variables[key]?.history ?? []),
        mutation
      ]
    };

    console.log(
      `[StateMachine] Var set: ${key} = ${JSON.stringify(value)} ` +
      `(v${mutation.version}, was: ${JSON.stringify(mutation.oldValue)})`
    );
  }

  /**
   * Get the current value of a variable.
   * @param {string} key
   * @returns {*|undefined}
   */
  getVariable(key) {
    return this.variables[key]?.value;
  }

  /**
   * Issue a blocking checkpoint. The state machine will not advance
   * until handleCheckpointResponse() is called.
   *
   * @param {string} description - What the user must verify
   * @param {*} [expected] - Expected value or range
   */
  setCheckpoint(description, expected = undefined) {
    this.activeCheckpoint = {
      description,
      expected,
      issuedAt: Date.now(),
      verified: false
    };
    this.transition('waiting_checkpoint', {
      trigger: 'checkpoint_issued',
      checkpoint: description
    });
  }

  /**
   * Handle user's checkpoint response.
   *
   * @param {object} response - { passed: boolean, actualValue: *, note: string }
   * @returns {boolean} Whether the checkpoint was resolved
   */
  handleCheckpointResponse(response) {
    if (!this.activeCheckpoint) {
      console.warn('[StateMachine] No active checkpoint to resolve.');
      return false;
    }

    this.activeCheckpoint.verified = response.passed;
    this.activeCheckpoint.actualValue = response.actualValue;
    this.activeCheckpoint.note = response.note;
    this.activeCheckpoint.resolvedAt = Date.now();

    this.setVariable(
      `checkpoint_${this.stepCounter}`,
      { ...this.activeCheckpoint },
      'checkpoint_response'
    );

    if (response.passed) {
      this.transition('active', {
        trigger: 'checkpoint_passed',
        checkpoint: this.activeCheckpoint
      });
    } else {
      this.transition('error', {
        trigger: 'checkpoint_failed',
        checkpoint: this.activeCheckpoint
      });
    }

    this.activeCheckpoint = null;
    return response.passed;
  }

  /**
   * Handle an AI response, potentially triggering state transitions.
   * @param {object} response - Parsed AI response object
   */
  handleAIResponse(response) {
    if (this.currentState === 'idle') {
      this.transition('active', { trigger: 'user_query' });
    }

    if (response.checkpoint) {
      this.setCheckpoint(response.checkpoint);
    }

    if (response.error) {
      this.transition('error', { trigger: 'exception', error: response.error });
    }

    if (response.logicalProgression && this.currentState === 'active') {
      // Check if we should mark as completed
      if (response.taskComplete) {
        this.transition('completed', { trigger: 'task_complete' });
      }
    }
  }

  /**
   * Export the full state machine snapshot for reproducibility.
   * @returns {object}
   */
  exportState() {
    return {
      currentState: this.currentState,
      variables: { ...this.variables },
      activeCheckpoint: this.activeCheckpoint ? { ...this.activeCheckpoint } : null,
      history: [...this.history],
      stepCounter: this.stepCounter,
      transitions: [...this.transitions],
      exportedAt: Date.now()
    };
  }

  /**
   * Import a previously exported state (for session restore).
   * @param {object} snapshot
   */
  importState(snapshot) {
    this.currentState = snapshot.currentState;
    this.variables = snapshot.variables;
    this.activeCheckpoint = snapshot.activeCheckpoint;
    this.history = snapshot.history;
    this.stepCounter = snapshot.stepCounter;
    console.log(`[StateMachine] State restored: ${this.currentState}, ${this.stepCounter} steps`);
  }

  /**
   * Replay history from a given step.
   * Returns a diff log of variable mutations.
   * @param {number} [fromStep=0]
   * @returns {Array}
   */
  replay(fromStep = 0) {
    return this.history
      .filter(h => h.step >= fromStep)
      .map(h => ({
        step: h.step,
        transition: `${h.from} → ${h.to}`,
        trigger: h.trigger,
        data: h.data
      }));
  }

  /**
   * Reset the state machine to initial state.
   */
  reset() {
    this.currentState = 'idle';
    this.variables = {};
    this.activeCheckpoint = null;
    this.history = [];
    this.stepCounter = 0;
    console.log('[StateMachine] Reset to idle.');
  }
}

// Expose globally for popup.js and content.js
if (typeof window !== 'undefined') {
  window.SoberStateMachine = SoberStateMachine;
}
if (typeof globalThis !== 'undefined') {
  globalThis.SoberStateMachine = SoberStateMachine;
}
