// painter.js away from the page. A message is [what to do, ...with what].
import { setUp } from './painter.js';

let painter;
onmessage = ({ data: [what, ...more] }) => {
  if (what === 'begin') painter = setUp(more[0], (w, h) => new OffscreenCanvas(w, h), more[1], (news) => postMessage(news));
  else painter[what](...more);
};
