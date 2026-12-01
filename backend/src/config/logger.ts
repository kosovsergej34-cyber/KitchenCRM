type LogLevel = 'info' | 'warn' | 'error' | 'debug';

const colors: Record<LogLevel, string> = {
  info: '\x1b[36m',
  warn: '\x1b[33m',
  error: '\x1b[31m',
  debug: '\x1b[37m',
};
const reset = '\x1b[0m';

function log(level: LogLevel, message: string, meta?: unknown) {
  const ts = new Date().toISOString();
  const prefix = `${colors[level]}[${ts}] [${level.toUpperCase()}]${reset}`;
  if (meta !== undefined) {
    console.log(prefix, message, typeof meta === 'object' ? JSON.stringify(meta) : meta);
  } else {
    console.log(prefix, message);
  }
}

export const logger = {
  info: (m: string, meta?: unknown) => log('info', m, meta),
  warn: (m: string, meta?: unknown) => log('warn', m, meta),
  error: (m: string, meta?: unknown) => log('error', m, meta),
  debug: (m: string, meta?: unknown) => log('debug', m, meta),
};
