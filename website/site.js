{
 const $=id=>document.getElementById(id);
 const set=(id,h)=>{const e=$(id);if(e)e.innerHTML=h};

 const STAGES=[
  ['Prepare','Walk in knowing your goal, your walk-away and the worst objection.'],
  ['Open','Trust and permission to ask questions in the first two minutes.'],
  ['Diagnose','A clear, costed gap between today and the future they want.'],
  ['Reframe','Teach them something about their problem they didn\'t know.'],
  ['Prove','Belief, earned with character, feeling and reasoning.'],
  ['Agree','A clear, dated commitment both sides feel good about.'],
  ['Examine','An honest review that turns your weak spot into the next drill.']
 ];
 set('track',STAGES.map((s,i)=>`<div><span class="mono">Stage ${i+1}</span><b>${s[0]}</b><span>${s[1]}</span></div>`).join(''));

 const DRILLS=[
  ['The first ten seconds','Cold open. Context and a reason, no "bad time?".'],
  ['Discovery depth','The real problem is three layers down. Dig.'],
  ['Happy where they are','"We already have someone." Teach them something.'],
  ['The objection ladder','Objection after objection. Acknowledge, ask, then answer.'],
  ['Price and negotiation','"What\'s your best price?" Anchor. Trade. Never give.'],
  ['Who else decides','Warm, keen, and not the decision maker.'],
  ['Beat "do nothing"','"Let me think about it." The most common ending in sales.'],
  ['The care call','A buyer who should be protected, not closed.'],
  ['Rehearse tomorrow\'s call','Use your notes on the real buyer.'],
  ['Full call','The whole fight, open to a booked next step.']
 ];
 set('drillList',DRILLS.map(d=>`<div><b>${d[0]}</b><span>${d[1]}</span></div>`).join(''));

 const PRIN=[
  ['The buyer buys a change, not a product.','Gap Selling, The Challenger Sale'],
  ['Diagnose before you prescribe.','Gap Selling, MEDDICC'],
  ['Hold frame calmly. Whoever needs the deal least controls the room.','Pitch Anything, the Stoics'],
  ['Never argue in your first sentence.','Blount, Voss, Hormozi'],
  ['Control the controllable.','The Inner Game of Tennis, Epictetus'],
  ['Practise out loud every day.','Ericsson']
 ];
 set('prin',PRIN.map(p=>`<li><q>${p[0]}</q><span>Drawn from ${p[1]}</span></li>`).join(''));

 const BOARD=[['1','Rep 0417','41'],['2','Rep 2207','38'],['3','Rep 1150','35'],['4','You','33'],['5','Rep 0932','29'],['6','Rep 3318','27']];
 set('board',BOARD.map(r=>`<li${r[1]==='You'?' class="you"':''}><b>${r[0]}</b><span>${r[1]}</span><span class="mono">${r[2]}</span></li>`).join(''));

 const NEVER=[
  'Invent facts you haven\'t supplied: prices, stock, deadlines, results or rival claims.',
  'Push false urgency, false scarcity, or keep going after a clear no.',
  'Work on a buyer\'s vulnerability. It switches to care mode instead.',
  'Talk a buyer out of reading the contract, taking advice or a cooling-off right.',
  'Claim to read a buyer\'s emotions, stress or honesty.',
  'Teach debunked tricks: "7% is words", eye-movement tells, power posing.',
  'Hide that AI is involved.'
 ];
 set('neverList',NEVER.map(n=>`<li>${n}</li>`).join(''));

 const FAQ=[
  ['Who is Metis for?','Anyone paid to persuade: real estate, cars, software, solar, recruitment, insurance, retail, door to door. Sales is sales. Metis asks what you sell and who you sell to, and builds every buyer around that.'],
  ['Is the buyer scripted?','No. The AI buyer has a hidden card: a target price, a walk-away, an alternative and a deadline. They reveal pieces only when you earn it with a good question, the way real buyers do.'],
  ['How long is a round?','As long as a real conversation. There is no countdown. The buyer ends the round with a deal, a next step, a firm no or a stall.'],
  ['Does it replace my manager or coach?','It gives you the reps your manager doesn\'t have time for. Practise every day, then take the verdicts to your one-on-ones.'],
  ['How much does it cost?','A$15 a week in Australia, billed weekly through the App Store or Google Play. One plan with everything in it. No tiers and no free trial. Cancel any time.'],
  ['Where is it available?','Metis launches on iPhone and Android, starting in Australia, then the US, the UK and Europe.']
 ];
 set('faqList',FAQ.map((f,i)=>`<details id="q${i}"${i===0?' open':''}><summary>${f[0]}</summary><p>${f[1]}</p></details>`).join(''));

 // verdict meter: 64 of 100 in 20 cells
 set('meter',Array.from({length:20},(_,i)=>`<s class="${i<13?'on':''}${i===12?' hot':''}"></s>`).join(''));

 // big dial behind the phone
 const dial=$('dial');
 if(dial){
 const cx=200,cy=200,R=190,r1=168,r2=150;;
 let h='';
 const n=41;
 for(let i=0;i<n;i++){
  const a=(-200+i*(220/(n-1)))*Math.PI/180,big=i%5===0,hot=i>=n-9;
  const ri=big?r2:r1;
  h+=`<line x1="${(cx+R*Math.cos(a)).toFixed(1)}" y1="${(cy+R*Math.sin(a)).toFixed(1)}" x2="${(cx+ri*Math.cos(a)).toFixed(1)}" y2="${(cy+ri*Math.sin(a)).toFixed(1)}" stroke="${hot?'#FF6A00':'#3a3833'}" stroke-width="${big?5:3}"/>`;
 }
 h+=`<g id="ndl"><line x1="${cx}" y1="${cy}" x2="${cx}" y2="${cy-178}" stroke="#FF6A00" stroke-width="6" stroke-linecap="square"/></g>`;
 dial.innerHTML=h;
 requestAnimationFrame(()=>requestAnimationFrame(()=>document.body.classList.add('go')));
 }

 // round clock counts up, like the app
 let t=401;
 if($('clk')&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  setInterval(()=>{t++;$('clk').textContent=String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0')},1000);
 }

 // menus: close open drop-downs on outside click or Escape
 const menus=[...document.querySelectorAll('details.menu')];
 document.addEventListener('click',e=>menus.forEach(m=>{if(m.open&&!m.contains(e.target))m.open=false}));
 document.addEventListener('keydown',e=>{if(e.key==='Escape')menus.forEach(m=>m.open=false)});
}
