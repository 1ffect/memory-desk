declare module 'node:fs' {
  export interface Dirent {
    name: string;
    isFile(): boolean;
  }
  export interface Stats {
    size: number;
  }
  export function existsSync(path: string): boolean;
  export function readdirSync(path: string, options: { withFileTypes: true }): Dirent[];
  export function mkdirSync(path: string, options?: { recursive?: boolean }): void;
  export function writeFileSync(path: string, data: Uint8Array): void;
  export function statSync(path: string): Stats;
}

declare module 'node:path' {
  export function resolve(...paths: string[]): string;
  export function join(...paths: string[]): string;
  export function extname(p: string): string;
  export function basename(p: string): string;
}

declare module 'node:child_process' {
  export interface ChildProcessWritable {
    write(chunk: Uint8Array): boolean;
    end(): void;
    once(event: 'drain' | 'error', listener: (...args: unknown[]) => void): void;
  }
  export interface ChildProcessReadable {
    on(event: 'data', listener: (chunk: Uint8Array) => void): void;
  }
  export interface ChildProcess {
    stdin: ChildProcessWritable | null;
    stderr: ChildProcessReadable | null;
    kill(signal?: string): boolean;
    once(event: 'close' | 'error', listener: (code: number | Error | null) => void): void;
  }
  export function spawn(
    command: string,
    args: string[],
    options?: { stdio?: Array<'pipe' | 'ignore'> },
  ): ChildProcess;
  export function spawnSync(
    command: string,
    args: string[],
  ): { status: number | null; error?: Error };
}

declare module 'node:os' {
  export function homedir(): string;
}

declare module 'node:buffer' {
  export class Buffer extends Uint8Array {
    static concat(list: Uint8Array[]): Buffer;
    toString(encoding?: 'utf8'): string;
  }
}
