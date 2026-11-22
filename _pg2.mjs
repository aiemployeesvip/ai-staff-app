import { connect } from './server/agent/browser.js';
import { APPS } from './server/messages.js';
const b = await connect();
const pages = b.contexts().flatMap(c => c.pages());
for (const p of pages) {
  const viaUrl = p.url();
  const viaLoc = await p.evaluate(() => location.href).catch(e => 'ERR:'+e.message);
  console.log('url():', JSON.stringify(viaUrl), '| location.href:', viaLoc.slice(0,60));
  if (viaLoc.includes('instagram.com/direct')) {
    const txt = await p.evaluate(() => document.body.innerText.slice(0,2500)).catch(()=> '');
    console.log('   >> IG tab. logged OUT?', APPS.igdm.out.test(txt), '| bodyLen', txt.length);
    const convos = await APPS.igdm.read(p);
    console.log('   >> reader:', JSON.stringify(convos));
  }
}
await b.close();
