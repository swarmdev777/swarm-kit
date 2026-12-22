// Drives an installed Chrome over its debugging port. No packages. The browser is
// headless, has its own empty profile, and is closed at the end.
import {spawn} from 'node:child_process'
import {createServer} from 'node:http'
import {mkdtemp, readFile, rm} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {extname, join, normalize} from 'node:path'
import {fileURLToPath} from 'node:url'

export const root = fileURLToPath(new URL('../../',import.meta.url))
const types = {'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.md':'text/markdown','.json':'application/json','.png':'image/png','.gif':'image/gif'}
export const sleep = ms => new Promise(r => setTimeout(r,ms))

export async function serve() {
  const server = createServer(async (request, response) => {
    let path = normalize(decodeURIComponent(new URL(request.url,'http://x').pathname))
    if (path.endsWith('/')) path += 'index.html'
    try {
      const file = await readFile(join(root,path))
      response.writeHead(200,{'content-type':types[extname(path)] ?? 'application/octet-stream'}).end(file)
    } catch { response.writeHead(404).end('Not found') }
  })
  await new Promise(done => server.listen(0,'127.0.0.1',done))
  return {url:`http://127.0.0.1:${server.address().port}/`,close:() => { server.closeAllConnections(); server.close() }}
}
function find() {
  const names = [process.env.CHROME,'/usr/bin/google-chrome','/usr/bin/google-chrome-stable','/usr/bin/chromium','/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe']
  const path = names.find(name => name && existsSync(name))
  if (!path) throw new Error('No Chrome found. Set CHROME to its path.')
  return path
}
export async function launch() {
  const profile = await mkdtemp(join(tmpdir(),'swarm-kit-'))
  const child = spawn(find(),['--headless=new','--remote-debugging-port=0','--user-data-dir='+profile,'--no-first-run',
    '--password-store=basic','--no-proxy-server','--enable-unsafe-swiftshader',...(process.env.CHROME_ARGS?.split(' ') ?? []),...(process.env.CI ? ['--no-sandbox'] : []),'about:blank'],{stdio:['ignore','ignore','pipe']})
  const endpoint = await new Promise((resolve,reject) => {
    let text = ''
    const timer = setTimeout(() => reject(new Error('Chrome did not start\n'+text)),20_000)
    child.stderr.on('data',data => { text += data; const at = text.match(/ws:\/\/\S+/)?.[0]; if (at) { clearTimeout(timer); resolve(at) } })
    child.on('exit',code => reject(new Error('Chrome ended with '+code+'\n'+text)))
  })
  return {
    open:() => page(new URL(endpoint).host),
    async close() {
      const gone = new Promise(done => child.once('exit',done))
      child.kill(); await gone
      await rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:100})
    }
  }
}
async function page(host) {
  const target = await (await fetch(`http://${host}/json/new?about:blank`,{method:'PUT'})).json()
  const socket = new WebSocket(target.webSocketDebuggerUrl), waiting = new Map(), errors = [], listeners = new Map()
  await new Promise((done,fail) => { socket.onopen = done; socket.onerror = fail })
  let count = 0
  socket.onmessage = ({data}) => {
    const {id,method,params,result,error} = JSON.parse(data)
    if (id) { const call = waiting.get(id); waiting.delete(id); if (error) call.reject(new Error(error.message)); else call.resolve(result); return }
    if (method === 'Runtime.exceptionThrown') errors.push(params.exceptionDetails.exception?.description ?? params.exceptionDetails.text)
    if (method === 'Log.entryAdded' && params.entry.level === 'error') errors.push(params.entry.text+' '+(params.entry.url ?? ''))
    listeners.get(method)?.(params)
  }
  const send = (method, params={}) => new Promise((resolve,reject) => { waiting.set(++count,{resolve,reject}); socket.send(JSON.stringify({id:count,method,params})) })
  for (const domain of ['Page','Runtime','Log']) await send(domain+'.enable')
  const evaluate = async expression => {
    const out = await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true})
    if (out.exceptionDetails) throw new Error(out.exceptionDetails.exception?.description ?? out.exceptionDetails.text)
    return out.result.value
  }
  const self = {
    send, evaluate, errors, on:(method,act) => listeners.set(method,act),
    async size(width, height, mobile=false) { await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile}) },
    async calm(on) { await send('Emulation.setEmulatedMedia',{features:on ? [{name:'prefers-reduced-motion',value:'reduce'}] : []}) },
    async go(url) {
      const loaded = new Promise(done => listeners.set('Page.loadEventFired',done))
      await send('Page.navigate',{url}); await loaded
    },
    async until(expression, seconds=15) {
      const end = performance.now()+seconds*1000
      while (performance.now() < end) { const value = await evaluate(expression); if (value) return value; await sleep(50) }
      throw new Error('Waited '+seconds+' s for '+expression)
    },
    async shot() { return Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64') },
    async close() { await send('Page.close').catch(() => {}); socket.close() }
  }
  return self
}
