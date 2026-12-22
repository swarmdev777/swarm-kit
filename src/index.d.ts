export type Status = 'waiting' | 'running' | 'done' | 'reused' | 'failed' | 'blocked' | 'cancelled'
export type Verb = 'point' | 'mark' | 'type' | 'check' | 'fan' | 'carry' | 'fail'

// Workflow and crew

export interface Context { id: string; actor: string; input: any; deps: Record<string, any>; signal: AbortSignal }
export interface Task {
  id: string
  /** Cursor name. In a crew it defaults to the task id. One actor works on one task at a time. */
  actor?: string
  needs?: string[]
  run(context: Context): any
}
export interface ShownTask extends Task {
  /** The `data-target` this cursor works on. */
  at?: string
  /** The `data-target` that receives the result. */
  to?: string
  verb?: Verb
  /** Text on the carried tag. Strings and numbers show themselves. */
  say?(value: any): string
}
export interface TaskEvent { id: string; actor: string; status: Status; ms: number }
/** What `onEvent` receives: a finished task brings its value, a failed one its error. */
export interface LiveEvent extends TaskEvent { value?: any; error?: unknown }
export interface Result {
  status: 'done' | 'failed' | 'cancelled'
  values: Record<string, any>
  errors: Record<string, unknown>
  states: Record<string, Status>
  events: TaskEvent[]
}
export interface CrewResult extends Result {
  /** Milliseconds each task took itself, without the time added by `pace`. */
  work: Record<string, number>
}
export interface Crew {
  run(inputs?: Record<string, any>, options?: { force?: boolean; signal?: AbortSignal }): Promise<CrewResult>
  stop(): void
  destroy(): void
  /** From 0, which adds no delay, to 1, which shows every task for at least 1.5 seconds. */
  pace: number
}
export function createCrew(root: Element | string, tasks: ShownTask[], options?: {
  pace?: number
  cast?: Record<string, string>
  concurrency?: number
  reuse?: boolean
  reducedMotion?: boolean
  onEvent?(event: LiveEvent): void
}): Crew
export interface Workflow {
  run(inputs?: Record<string, any>, options?: { force?: boolean; signal?: AbortSignal; onEvent?(event: LiveEvent): void }): Promise<Result>
  cancel(): void
}
export function createWorkflow(tasks: Task[], options?: { concurrency?: number; reuse?: boolean }): Workflow

// Stage and cursors

export interface Cue { actor: string; verb?: Verb; to?: string; from?: string; targets?: string[]; value?: string; detail?: string; ms?: number }
export interface Cursors {
  play(cue: Cue, signal?: AbortSignal): Promise<void>
  clear(): void
  /** True when nothing would be drawn: hidden tab, reduced motion or destroyed. */
  still(): boolean
  destroy(): void
}
export function createCursors(layer: HTMLElement, options?: { root?: Element; cast?: Record<string, string>; reducedMotion?: boolean }): Cursors
export interface Stage {
  readonly signal: AbortSignal
  readonly reducedMotion: boolean
  cue(step: Cue): Promise<boolean>
  sequence(steps: Array<Cue | Cue[]>): Promise<boolean>
  locate(step: Cue): Promise<boolean>
  event(actor: string, detail: string): void
  revise(): void
  destroy(): void
}
export function createStage(root: Element, layer: HTMLElement, options?: {
  cast?: Record<string, string>
  signal?: AbortSignal
  reducedMotion?: boolean
  visible?(): boolean
  onEvent?(event: Partial<Cue> & { actor: string }): void
}): Stage
export function validateSteps(root: ParentNode, steps: Array<Cue | Cue[]>): Array<{ step: number; actor: string; message: string }>

// Crawler

export interface Node { url: string; depth: number; parent: string | null }
export interface Page { links?: string[]; [key: string]: any }
export type CrawlEvent<P extends Page = Page> = Node & { ms: number } & (
  | { type: 'found' | 'skipped' | 'reading' }
  | { type: 'read'; page: P }
  | { type: 'failed'; error: unknown })
export interface CrawlResult<P extends Page = Page> {
  status: 'done' | 'limited' | 'cancelled'
  pages: Map<string, P & Node>
  failed: Map<string, unknown>
  links: Array<[string, string]>
  skipped: number
  waiting: number
}
export function createCrawler<P extends Page = Page>(options: {
  load(url: string, context: { depth: number; parent: string | null; signal?: AbortSignal }): P | Promise<P>
  strategy?: 'breadth' | 'depth'
  /** Pause between consecutive reads, in milliseconds. */
  delay?: number
  maxPages?: number
  maxDepth?: number
  follow?(url: string, node: Node): boolean
  onEvent?(event: CrawlEvent<P>): void
}): { run(starts: string | string[], options?: { signal?: AbortSignal }): Promise<CrawlResult<P>> }
export function canonical(address: string, base?: string): string | null
export type Block = [kind: string, text: string, links?: Array<[label: string, url: string]>]
export function parsePage(html: string, url: string): { title: string; blocks: Block[]; text: string; links: string[] }
export function parseRobots(text: string, agent?: string): { delay: number; allows(url: string): boolean }

// Memory

export interface Document { id: string | number; title?: string; text?: string; [key: string]: any }
export interface Hit { id: string | number; score: number; matched: string[]; excerpt: string; doc: Document }
export interface Memory {
  add(document: Document): void
  remove(id: string | number): boolean
  search(query: string, options?: { limit?: number; filter?(doc: Document): boolean }): Hit[]
  get(id: string | number): Document | undefined
  readonly size: number
  toJSON(): Document[]
}
export function createMemory(documents?: Document[]): Memory
// Screen and tape

export interface StreamEvent { key: string; t: number; value?: number; actor?: string; [key: string]: any }
export interface Stats {
  count: number; sum: number; mean: number; min: number; max: number; first: number; last: number
  actors: number; leader?: string; share: number
}
export interface Rule {
  id: string
  when(stats: Stats, context: { key: string; events: StreamEvent[]; t: number }): boolean
  cooldown?: number
  say?(stats: Stats): string
}
export interface Alert { rule: string; key: string; t: number; stats: Stats; note: string }
export function createScreen(options?: { window?: number; rules?: Rule[]; limit?: number }): {
  push(event: StreamEvent): Alert[]
  advance(now: number): Alert[]
  stats(key: string): Stats | null
  active(key: string): string[]
  keys(): string[]
  forget(key: string): boolean
}
export interface SavedTape { version: 1; events: Array<{ at: number; event: any }> }
export interface Tape { record(event: any): void; readonly length: number; toJSON(): SavedTape; clear(): void }
export function createTape(options?: { limit?: number; clock?(): number }): Tape
export function playTape(tape: Tape | SavedTape, onEvent: (event: any, at: number) => void | Promise<void>, options?: { speed?: number; longest?: number; signal?: AbortSignal }): Promise<boolean>

// Queue, bus and limits

export type Job<R> = Promise<R> & { id: string | number; cancel(): boolean }
export interface QueueEvent<T = any> { id: string | number; item: T; status: 'waiting' | 'running' | 'done' | 'failed' | 'cancelled'; waiting: number; running: number; value?: any; error?: unknown }
export interface Queue<T = any, R = any> {
  add(item: T, options?: { priority?: number; id?: string | number }): Job<R>
  pause(): void
  resume(): void
  /** Cancels what waits. Running jobs go on. */
  clear(): void
  idle(): Promise<void>
  readonly waiting: number
  readonly running: number
  readonly paused: boolean
}
export function createQueue<T = any, R = any>(options: {
  work(item: T, context: { id: string | number; signal: AbortSignal }): R | Promise<R>
  concurrency?: number
  onEvent?(event: QueueEvent<T>): void
}): Queue<T, R>
export interface Message<T = any> { readonly n: number; readonly topic: string; readonly data: T; readonly at: number }
export interface Bus {
  publish<T>(topic: string, data?: T): Message<T>
  subscribe(pattern: string, act: (message: Message) => void, options?: { replay?: number; signal?: AbortSignal }): () => void
  next(pattern: string, options?: { where?(message: Message): boolean; signal?: AbortSignal }): Promise<Message>
  history(pattern?: string): Message[]
  readonly listeners: number
}
export function createBus(options?: { history?: number }): Bus
export function retry<R>(act: (attempt: number) => R | Promise<R>, options?: {
  times?: number; delay?: number; factor?: number; jitter?: number; longest?: number
  when?(error: any, attempt: number): boolean
  signal?: AbortSignal
  onRetry?(event: { attempt: number; error: any; ms: number }): void
}): Promise<R>
export function timeout<R>(act: (signal: AbortSignal) => R | Promise<R>, ms: number, options?: { signal?: AbortSignal }): Promise<R>
export function rateLimit(options: { every: number; burst?: number; clock?(): number }): { take(signal?: AbortSignal): Promise<void>; readonly free: number }
export function pause(ms: number, signal?: AbortSignal): Promise<void>

// Plan and trace

export interface Step { id: string; tool: string; with?: Record<string, any>; needs?: string[]; actor?: string }
export interface Plan { steps: Step[] }
export type Tools = Record<string, Omit<ShownTask, 'id' | 'needs' | 'run'> & { requires?: string[]; run(args: any, context: { id: string; signal: AbortSignal; input: any }): any }>
export function checkPlan(plan: unknown, tools: Tools, options?: { most?: number }): string[]
export function compilePlan(plan: Plan, tools: Tools, options?: { most?: number }): ShownTask[]
export interface Span { id: string; actor: string; start: number; end: number; status: Status }
export function spans(events: TaskEvent[]): Span[]
export function criticalPath(tasks: Array<{ id: string; needs?: string[] }>, events: TaskEvent[]): Span[]
export function measure(events: TaskEvent[]): { elapsed: number; busy: number; peak: number; speedup: number }
export function toText(events: TaskEvent[], options?: { width?: number }): string
export function toMermaid(tasks: Array<{ id: string; needs?: string[] }>, states?: Record<string, Status>): string
