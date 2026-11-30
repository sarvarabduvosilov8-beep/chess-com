/** Stockfish 16 UCI worker. The engine is loaded in an isolated worker so search never blocks React. */
export function findBestMove(fen: string, skill: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const source = `importScripts('https://cdn.jsdelivr.net/npm/stockfish@16.0.0/stockfish.js');\n`;
    const blob = new Blob([source], { type: 'text/javascript' });
    const url = URL.createObjectURL(blob);
    const worker = new Worker(url);
    let settled = false;
    const finish = (move: string, error?: Error) => { if (settled) return; settled = true; worker.terminate(); URL.revokeObjectURL(url); error ? reject(error) : resolve(move); };
    const timeout = setTimeout(() => finish('', new Error('Stockfish javobi vaqtida kelmadi')), 20000);
    worker.onmessage = (event: MessageEvent<string>) => {
      const line = String(event.data || '');
      if (line === 'uciok') worker.postMessage('isready');
      if (line === 'readyok') {
        worker.postMessage(`setoption name Skill Level value ${Math.max(0, Math.min(20, skill))}`);
        worker.postMessage(`position fen ${fen}`);
        worker.postMessage('go depth 12');
      }
      if (line.startsWith('bestmove ')) { clearTimeout(timeout); const move = line.split(/\s+/)[1]; finish(move && move !== '(none)' ? move : '', move === '(none)' ? new Error('Yurish topilmadi') : undefined); }
    };
    worker.onerror = () => { clearTimeout(timeout); finish('', new Error('Stockfish yuklanmadi. Internet aloqasini tekshiring.')); };
    worker.postMessage('uci');
  });
}
