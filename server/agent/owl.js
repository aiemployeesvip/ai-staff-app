// GUI-OWL FALLBACK: when an element can't be found or an action fails verification, screenshot the
// page and ask GUI-Owl (port 8081, answers on a 0-1000 grid) where the described thing is.
import { locate, visionAvailable } from '../vision.js';

export async function owlFind(page, description) {
  if (!(await visionAvailable())) return { point: null, reply: 'GUI-Owl is not running' };
  if (page.isClosed()) return { point: null, reply: 'the tab is closed' };
  try { return await locate(page, description); }
  catch (e) { return { point: null, reply: `GUI-Owl error: ${e.message.split('\n')[0].slice(0, 100)}` }; }
}
