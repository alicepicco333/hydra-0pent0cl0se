// Checks server.mjs port handling and the browser command, without opening a browser.
//   node test/server-ports.mjs
import { spawn } from 'node:child_process'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const env = { ...process.env, FUNGAL_OPEN_DRY: '1' }

function run (args, waitFor) {
  return new Promise(resolve => {
    const child = spawn(process.execPath, ['server.mjs', ...args], { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] })
    let out = ''
    const done = () => resolve({ child, out })
    child.stdout.on('data', d => { out += d; if (waitFor.test(out)) done() })
    child.stderr.on('data', d => { out += d })
    child.on('exit', code => { out += `\n[exit ${code}]`; done() })
  })
}

const a = await run(['--open'], /close this window/)
console.log('--- first server\n' + a.out.trim())
const b = await run(['--open'], /exit|close this window/)
await new Promise(r => setTimeout(r, 300))
console.log('--- second launch while the first runs\n' + b.out.trim())
a.child.kill(); b.child.kill()

// a foreign server on 5290: the next free port is used
const foreign = http.createServer((q, s) => s.end('other')).listen(5290, '127.0.0.1')
await new Promise(r => foreign.on('listening', r))
const c = await run([], /close this window/)
console.log('--- 5290 taken by another program\n' + c.out.trim())
c.child.kill(); foreign.close()
