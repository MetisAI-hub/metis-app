// Playbook lessons: one per stage of the method. Each lesson teaches the idea,
// says why it works and how strong the evidence is, shows a weak and a strong
// version, breaks the move into steps, checks it with real situations, and
// ends in an Agon drill. Written in Metis' own words from the playbook research
// (project files: metis-research). No quotes from books.
import type { DrillId } from './drills';
import type { StageKey } from './playbook';

export type Check = {
  situation: string;
  options: { text: string; right?: boolean; why: string }[];
};

export type Lesson = {
  key: StageKey;
  minutes: number;
  /** Headline, one line per entry (Anton clips if lines are squeezed together). */
  title: string[];
  idea: string[];
  why: { text: string; evidence: 'Strong evidence' | 'Good evidence' | 'Mixed evidence' | 'Field experience' };
  weak: { line: string; problem: string };
  strong: { line: string; works: string };
  steps: { name: string; how: string }[];
  checks: Check[];
  /** One cue to carry into the round. */
  cue: string;
  drill: DrillId;
};

export const LESSONS: Lesson[] = [
  {
    key: 'prep',
    minutes: 4,
    title: ['Win it', 'before you dial.'],
    idea: [
      'Most calls are lost before they start. The rep dials with no goal, no next step in mind and no plan for the objection they hear every week.',
      'Preparing is not research for its own sake. It is three decisions: what you want from this call, the least you will accept, and how you will answer the hardest thing they could say.',
    ],
    why: {
      text: 'Planning for the worst in advance is one of the best-tested ideas in performance psychology. People who name the obstacle and plan their response follow through far more often than people who only set a goal. Negotiation research says the same about knowing your target and walk-away before you start.',
      evidence: 'Strong evidence',
    },
    weak: {
      line: '"Hi, just calling to touch base and see how things are going."',
      problem: 'No reason for the call, nothing about them, and no idea what a good outcome is.',
    },
    strong: {
      line: '"I saw you opened a second site last month. That is usually when rostering starts to break. Is that happening for you?"',
      works: 'One real trigger, about them, ending in a question. The rep knows exactly where the call is meant to go.',
    },
    steps: [
      { name: 'One trigger', how: 'Find one real thing that changed for them: a new site, a hire, a launch, a bad review. Lead with it.' },
      { name: 'Three numbers', how: 'Your goal for the call, your walk-away, and three things you can trade if they push.' },
      { name: 'The worst objection', how: 'Write down the hardest thing they could say, then your first sentence back. Say it out loud once.' },
      { name: 'The next step', how: 'Decide the exact next step you will ask for, with a day and a time.' },
    ],
    checks: [
      {
        situation: 'You have five minutes before a call. What is the best use of them?',
        options: [
          { text: 'Read their whole website', why: 'Feels useful, but you end up with facts and no plan.' },
          { text: 'Pick your goal, your ask and your answer to the worst objection', right: true, why: 'Three decisions beat ten facts. This is what changes the call.' },
          { text: 'Rehearse your company pitch', why: 'The pitch is about you. The call should start with them.' },
        ],
      },
      {
        situation: 'Which goal for a first call is best?',
        options: [
          { text: 'Build rapport', why: 'Too vague to know if you got it.' },
          { text: 'Close the deal today', why: 'Unrealistic for most first calls, so you push too hard.' },
          { text: 'Book a 30 minute demo with the ops manager this week', right: true, why: 'Specific, realistic, and you will know if you got it.' },
        ],
      },
    ],
    cue: 'Goal, ask, worst case.',
    drill: 'rehearse',
  },
  {
    key: 'open',
    minutes: 4,
    title: ['The first', 'ten seconds.'],
    idea: [
      'On a cold call the buyer decides almost straight away whether you are worth their time. They are judging two things: are you warm, and are you competent.',
      'The fix is honesty plus a reason. Say why you are calling, make it about them, and ask permission to keep going. It feels risky. It works better than any trick.',
    ],
    why: {
      text: 'Research on first impressions finds people judge warmth first and competence second. Call data from large sales platforms shows openers that give a clear reason for the call keep people on the line far longer than openers that ask whether it is a bad time.',
      evidence: 'Good evidence',
    },
    weak: {
      line: '"Hi, is this a bad time?"',
      problem: 'You hand them an easy no, and you still have not said why you are calling.',
    },
    strong: {
      line: '"I\'ll be upfront, this is a cold call. Can I take 30 seconds to say why, and you tell me if it\'s worth a chat?"',
      works: 'Honest, short, gives them control. Most people say yes to 30 seconds.',
    },
    steps: [
      { name: 'Name it', how: 'Say who you are and that it is a cold call. Honesty lowers their guard.' },
      { name: 'Give the reason', how: 'One sentence on why them, why now. Use your trigger.' },
      { name: 'Ask permission', how: 'Ask for a small amount of time and make no an acceptable answer.' },
      { name: 'Hand it over', how: 'End with a question about them, then stop talking.' },
    ],
    checks: [
      {
        situation: 'The buyer answers: "Yeah, who is this?" They sound busy.',
        options: [
          { text: '"How are you going today?"', why: 'Small talk on a cold call reads as a script. You lose the ten seconds.' },
          { text: '"It\'s Sam from Metro Solar. Honest answer, it\'s a cold call. Can I have 30 seconds on why I rang you, then you decide?"', right: true, why: 'Name, honesty, a small ask. They stay in control, so they stay on.' },
          { text: '"We\'re Australia\'s leading solar provider and we help businesses like yours..."', why: 'All about you, and they did not ask.' },
        ],
      },
      {
        situation: 'They say: "Fine, 30 seconds." What do you do with them?',
        options: [
          { text: 'Explain your three best features', why: 'They have no reason to care about features yet.' },
          { text: 'Name the trigger and ask if it is a problem for them', right: true, why: 'It is about them, and a question gets them talking.' },
          { text: 'Ask for a meeting straight away', why: 'Too fast. You have not earned it yet.' },
        ],
      },
    ],
    cue: 'Honest, reason, ask.',
    drill: 'open',
  },
  {
    key: 'diag',
    minutes: 5,
    title: ['Dig three', 'layers down.'],
    idea: [
      'The first problem a buyer tells you is almost never the real one. "Our software is slow" is the surface. Underneath is a cost: hours lost, a client lost, a manager under pressure.',
      'People buy a change, not a product. Your job is to find the gap between where they are and where they want to be, put a number on it, and let them say it in their own words.',
    ],
    why: {
      text: 'Studies of conversation find that people who ask more follow-up questions are liked more, because they seem to be listening. Sales call data points the same way: top reps ask more questions and spread them through the call instead of firing them off in a list.',
      evidence: 'Strong evidence',
    },
    weak: {
      line: '"Got it. So our platform actually fixes that. Let me show you."',
      problem: 'Pitching on the first problem. You never find out what it costs them, so price will look high.',
    },
    strong: {
      line: '"You said the rosters \'fall apart\' on weekends. What happens when they do?"',
      works: 'A follow-up that reuses their words. It shows you listened and takes you one layer deeper.',
    },
    steps: [
      { name: 'Now', how: 'How do they do it today? Get the facts.' },
      { name: 'Problem', how: 'What is not working? Follow up on their exact words.' },
      { name: 'Cost', how: 'What does it cost in time, money or stress? Get a number if you can.' },
      { name: 'Cause', how: 'Why does it keep happening? This is where your solution fits.' },
      { name: 'Future', how: 'What would good look like? Let them describe it.' },
    ],
    checks: [
      {
        situation: 'The buyer says: "Honestly, the quoting process is a bit of a mess."',
        options: [
          { text: '"Our quoting tool fixes exactly that."', why: 'You pitched on layer one. You do not know what "a mess" means to them.' },
          { text: '"A mess how? Walk me through the last quote that went wrong."', right: true, why: 'A follow-up on their words that asks for a real example. That is where the cost lives.' },
          { text: '"How many quotes do you do a month?"', why: 'A fair question, but it changes the subject away from what they just told you.' },
        ],
      },
      {
        situation: 'They tell you jobs get delayed. What is the best next question?',
        options: [
          { text: '"What does a delayed job cost you?"', right: true, why: 'Puts a number on the gap. Now price is compared to that cost, not to zero.' },
          { text: '"Would a faster system help?"', why: 'A leading question. They will say yes and it means nothing.' },
          { text: '"Who are you using at the moment?"', why: 'Useful later, but you are leaving the problem before it is costed.' },
        ],
      },
    ],
    cue: 'Their words, one layer deeper.',
    drill: 'diag',
  },
  {
    key: 'reframe',
    minutes: 4,
    title: ['Teach them', 'something.'],
    idea: [
      'Buyers can find product facts without you. What they cannot get online is a new way to see their own problem. The rep who teaches them something earns the right to be heard.',
      'A reframe says: most people think the problem is X, what we usually find is Y. It works best when it makes doing nothing look like the risky choice.',
    ],
    why: {
      text: 'Large surveys of B2B buyers find the sellers who win most often are the ones who bring new ideas and perspectives, not the ones with the best product pitch. Buyers also spend only a small share of their buying time with any seller, so that time has to be worth it.',
      evidence: 'Good evidence',
    },
    weak: {
      line: '"Yeah, totally agree, staffing is really hard at the moment."',
      problem: 'Agreeing feels friendly, but you added nothing. They have no reason to change.',
    },
    strong: {
      line: '"Most owners we talk to think it\'s a staffing problem. What we usually find is it\'s a scheduling problem. Does that match what you\'re seeing?"',
      works: 'A new angle, offered as a question. They get to own the conclusion.',
    },
    steps: [
      { name: 'What they believe', how: 'Say back the common view, fairly. Do not mock it.' },
      { name: 'What you see', how: 'Offer the pattern you see across many customers. Keep it to one idea.' },
      { name: 'Check it', how: 'Ask if it matches their experience. Let them argue with it.' },
      { name: 'Cost of waiting', how: 'Show what staying the same costs over the next year.' },
    ],
    checks: [
      {
        situation: 'The buyer says: "We\'re happy with our current supplier."',
        options: [
          { text: '"They\'re known for poor service, actually."', why: 'Attacking their choice makes them defend it.' },
          { text: '"Makes sense. Most teams we meet are happy too, until they check how much the late deliveries cost. Have you ever measured it?"', right: true, why: 'Respects their choice, then offers a new angle as a question.' },
          { text: '"No worries, can I send you some info?"', why: 'You gave up. The info will go in the bin.' },
        ],
      },
      {
        situation: 'What makes a reframe land?',
        options: [
          { text: 'Lots of features', why: 'Features are not a new way to see the problem.' },
          { text: 'One clear idea, offered as a question they can test', right: true, why: 'One idea is easy to hold. A question lets them own it.' },
          { text: 'Telling them they are wrong', why: 'People defend positions they are told are wrong.' },
        ],
      },
    ],
    cue: 'One idea, as a question.',
    drill: 'reframe',
  },
  {
    key: 'prove',
    minutes: 5,
    title: ['Earn', 'the belief.'],
    idea: [
      'Buyers believe three things: who you are, how it feels, and whether it adds up. A short story about a customer like them does all three better than a list of features.',
      'Objections are not attacks. They are the buyer telling you what they still need to believe. Never argue in your first sentence. Acknowledge, ask one question, then answer the real concern.',
    ],
    why: {
      text: 'Persuasion research has long found that proof from people similar to the buyer works far better than general claims. Being open about a weakness also tends to make the rest of what you say more believable. Call data shows top reps pause and ask a question after an objection, where weaker reps rush to rebut.',
      evidence: 'Good evidence',
    },
    weak: {
      line: '"No, it\'s actually not expensive at all when you look at the features."',
      problem: 'Arguing in your first sentence. They now defend the objection.',
    },
    strong: {
      line: '"That\'s fair. When you say expensive, is it the total, or that you\'re not sure it\'ll pay back?"',
      works: 'Acknowledge, then one question. Now you know what the objection really is.',
    },
    steps: [
      { name: 'Acknowledge', how: 'Start with "That\'s fair" or "Makes sense". Never "but".' },
      { name: 'Ask one question', how: 'Find the real concern under the words.' },
      { name: 'Answer that', how: 'Answer the real concern, not the words they used.' },
      { name: 'Prove it with a story', how: 'One customer like them: before, what changed, after. Thirty seconds.' },
    ],
    checks: [
      {
        situation: 'The buyer says: "I\'ve heard your support is slow."',
        options: [
          { text: '"That\'s not true, our support is great."', why: 'You argued in the first sentence. Now it is your word against theirs.' },
          { text: '"Fair question. Where did you hear that, and what would good support look like for you?"', right: true, why: 'Acknowledge, then find out what matters to them before you answer.' },
          { text: '"We can give you a discount to make up for it."', why: 'You confirmed the problem and paid for it.' },
        ],
      },
      {
        situation: 'Which proof works best for a small plumbing business?',
        options: [
          { text: '"We work with some of the biggest companies in the country."', why: 'Not like them. It can even suggest you are too big for them.' },
          { text: '"A three-van plumber in Geelong cut quoting time from two hours to twenty minutes."', right: true, why: 'Similar customer, real before and after. Easy to picture.' },
          { text: '"Our software has over 200 features."', why: 'A feature count is not proof of anything they care about.' },
        ],
      },
    ],
    cue: 'Acknowledge, ask, answer.',
    drill: 'ladder',
  },
  {
    key: 'agree',
    minutes: 5,
    title: ['Ask.', 'Then shut up.'],
    idea: [
      'Many deals are not lost to a competitor. They are lost to no decision. The buyer is scared of getting it wrong, so they wait.',
      'Pressure makes that worse. What works is making the decision feel safe: a clear recommendation, a smaller first step, and a dated next step both sides agree on. Then ask, and stay quiet.',
    ],
    why: {
      text: 'A large study of recorded sales calls found a big share of lost deals ended in no decision, driven by the buyer\'s fear of making a mistake. Negotiation research shows a precise first number with a reason sets the range of the talk, and that trading concessions holds value better than giving them away.',
      evidence: 'Good evidence',
    },
    weak: {
      line: '"So, um, what do you think? Maybe have a think and let me know?"',
      problem: 'No ask, no date. The deal drifts into "I\'ll think about it" and dies there.',
    },
    strong: {
      line: '"Based on what you\'ve told me, I\'d start with the two-van pilot. Shall we lock in the 1st so you\'re running before Christmas?"',
      works: 'A clear recommendation, a smaller first step, a date. Then silence.',
    },
    steps: [
      { name: 'Recommend', how: 'Tell them what you would do in their shoes. Buyers want a guide.' },
      { name: 'Shrink the risk', how: 'Offer a pilot, a staged start or a guarantee.' },
      { name: 'Ask with a date', how: 'Ask for a specific step on a specific day.' },
      { name: 'Stay quiet', how: 'After the ask, say nothing. Let them answer.' },
      { name: 'Trade, never give', how: 'If they push on price, ask for something back.' },
    ],
    checks: [
      {
        situation: 'The buyer says: "Can you do it 15% cheaper?"',
        options: [
          { text: '"Sure, I can do that."', why: 'An instant discount says your price was never real.' },
          { text: '"I could get there on a 12 month term paid upfront. Would that work?"', right: true, why: 'You traded. They get the number, you get something back.' },
          { text: '"No, sorry, the price is the price."', why: 'Firm, but you closed the conversation instead of trading.' },
        ],
      },
      {
        situation: 'They say: "Let me think about it." What do you do?',
        options: [
          { text: '"No problem, I\'ll follow up next week."', why: 'Vague. Most of these deals never come back.' },
          { text: '"Of course. What\'s the part you want to think over? If it\'s the risk, we could start smaller."', right: true, why: 'Finds the real worry and makes the step smaller.' },
          { text: '"This price is only good until Friday."', why: 'False urgency. It breaks trust, and Metis never teaches it.' },
        ],
      },
    ],
    cue: 'Recommend, ask, silence.',
    drill: 'stall',
  },
  {
    key: 'exam',
    minutes: 3,
    title: ['Review it', 'like a pro.'],
    idea: [
      'Practice only makes you better if you look back at what happened. Top performers in every field study their own tape.',
      'A good review is short and honest. What did I mean to do, what actually happened, and why? Keep one thing and change one thing. Judge the decisions, not just the result.',
    ],
    why: {
      text: 'Research on expert performance finds that focused practice with feedback on one weakness at a time is what separates experts from people with the same years of experience. Reviewing decisions separately from outcomes stops you learning the wrong lesson from good or bad luck.',
      evidence: 'Strong evidence',
    },
    weak: {
      line: '"I always choke on price. I\'m just not a closer."',
      problem: 'Permanent, personal and vague. It gives you nothing to practise.',
    },
    strong: {
      line: '"I discounted before asking what expensive meant. Tomorrow: acknowledge, one question, then answer."',
      works: 'Specific, fixable, and it sets tomorrow\'s drill.',
    },
    steps: [
      { name: 'Intended', how: 'What was I trying to do at that moment?' },
      { name: 'Happened', how: 'What actually happened? Use the transcript, not your memory.' },
      { name: 'Why', how: 'What decision led there? Was it a bad call or bad luck?' },
      { name: 'Keep and change', how: 'One thing to keep. One thing to change next round.' },
    ],
    checks: [
      {
        situation: 'You lost a round on price. Which review is most useful?',
        options: [
          { text: '"I\'m bad at price."', why: 'Too broad, and it sounds permanent.' },
          { text: '"I gave a discount before I found out what they meant by expensive."', right: true, why: 'Specific and fixable. You know exactly what to drill.' },
          { text: '"The buyer was just difficult."', why: 'Blaming the buyer means nothing changes next time.' },
        ],
      },
      {
        situation: 'You followed your plan well but still lost. What now?',
        options: [
          { text: 'Change everything', why: 'A good process with a bad result is often just luck.' },
          { text: 'Keep the process, change one thing, and go again', right: true, why: 'Judge the decisions, not only the outcome.' },
          { text: 'Skip the review, it went fine', why: 'Even good rounds have one thing to sharpen.' },
        ],
      },
    ],
    cue: 'Keep one, change one.',
    drill: 'rehearse',
  },
];

export const lessonByKey = (k: string) => LESSONS.find((l) => l.key === k);
