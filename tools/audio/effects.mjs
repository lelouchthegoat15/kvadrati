// Edits to the Sound takes. All timings are milliseconds into the original WAVs.
// Keep each impact intact when adjusting gaps. No new tones or samples are made.
export const choices = new Set(['step-2','step-3','tick','phone','build','win','bid','notice','pay','chat','join']);

export function editEffect(name, current, load, rate) {
  const pos = ms => Math.round(ms * rate / 1000);
  const fadeIn = pos(.8), fadeOut = pos(6);
  const cut = (source, from, to, gain=1) => {
    const data = source.slice(pos(from),pos(to));
    const pk = data.reduce((m,v)=>Math.max(m, Math.abs(v)),0);
    if (!pk) throw Error('Empty source for '+name);
    for(let i=0;i<data.length;i++)
      data[i] *= gain / pk * Math.min(1,i/fadeIn,(data.length-1-i)/fadeOut);
    return data;
  };
  function mix(...sections) {
    const out = new Float32Array(Math.max(...sections.map(([ms,data])=>pos(ms)+data.length)));
    for (const [ms,data] of sections) {
      const start=pos(ms);
      for (let i=0;i<data.length;i++) out[start+i]+=data[i];
    }
    return out;
  }

  // The original short rolls were rushed. Separate the final bounces and
  // interleave natural impacts from the second die as it settles.
  if (name.startsWith('dice-')) {
    const takes = [1,2,3].map(i=>load('dice-'+i));
    const hits = [
      [[70,180],[185,278],[290,382],[427,500]],
      [[130,215],[227,308],[325,403],[449,508]],
      [[149,228],[239,300],[306,381],[387,466],[470,555],[567,629],[634,684],[689,774]],
    ];
    const patterns = [
      [[0,0,0],[36,2,1],[111,0,1],[164,1,0],[261,2,2],[335,0,2],[445,1,2],[572,2,4],[717,0,3],[839,2,6],[978,2,7]],
      [[0,1,0],[49,0,1],[94,2,0],[175,1,1],[274,0,2],[356,1,2],[491,2,5],[641,0,3],[814,2,7],[957,1,3]],
      [[0,2,0],[63,1,0],[114,2,1],[197,2,2],[288,0,1],[393,2,3],[509,1,3],[654,2,4],[806,2,5],[976,2,7]],
    ];
    const order = patterns[Number(name.at(-1))-1];
    return mix(...order.map(([ms,take,index],i) => {
      const [from,to] = hits[take][index];
      return [ms,cut(takes[take],from,to,(1-.92*i/order.length)**1.4)];
    }));
  }
  switch(name) {
    // Share the maple contact across the three distinct recordings so a run
    // of steps sounds like one pawn walking on the same surface.
    case 'step-2': case 'step-3': {
      const step = name === 'step-2' ? cut(current,22,124,.58) : cut(current,31,134,.43);
      return mix([0,cut(load('step-1'),21,125)], [name === 'step-2' ? 2 : 4,step]);
    }
    case 'switch':
      return mix([0,cut(load('click-2'),21,89,.37)],[55,cut(current,120,217)]);
    case 'auction':
      return mix([0,cut(current,170,312,.89)],[259,cut(current,319,568)]);
    case 'decline':
      return mix([0,cut(current,89,208)],[164,cut(current,230,370,.86)]);
    case 'phone':
      return mix([0,cut(current,152,379)],[310,cut(current,383,895,.8)]);
    case 'build':
      return mix([0,cut(current,40,239,.48)],[199,cut(current,270,416)],[342,cut(current,530,696,.86)]);
    case 'join':
      return mix([0,cut(current,47,320,.62)],[258,cut(load('join'),37,186)]);
    case 'notice':
      return mix([0,cut(current,238,829,.78)],[561,cut(load('notice'),211,365)]);
    case 'chat':
      return mix([0,cut(current,99,189,.88)],[194,cut(current,302,440)]);
    case 'cash-1': case 'cash-2': case 'cash-3': {
      const start = {'cash-1':36,'cash-2':85,'cash-3':131}[name];
      return mix([0,cut(current,start,start+560,.72)],[0,cut(load('cash-1.2'),28,631,.82)]);
    }
    case 'pay':
      return mix([0,cut(current,28,532)],[343,cut(load('pay'),70,225,.35)]);
    default: return current;
  }
}
