/* story.js: all content + settings (engine = app.js).
   THREADS  'group' + one DM per member.  SCENE  sc(id, 'YYYY-MM-DD', steps, 'HH:MM'?)  unlocks on the phone's local date/time.
   STEPS    say(who,text) | stick(who,stickerId) | voice(who,voiceId) | ask(options) | label | go | END
   TEXT     string or P(morning,afternoon,evening,night); {name} becomes config.userName.
   TESTING  add ?date=2026-12-25&hour=10 to the page URL to preview any day.
   AUDIO    drop your clips in an /audio folder using the file names in `voices` below (or edit audioSrc). Missing files just show the transcript. */
(function () {
  const P = (morning, afternoon, evening, night) => ({ morning, afternoon, evening, night });
  const L = (who, text) => ({ who, text });
  const M = (who, ...t) => t.map((x) => L(who, x));
  const seq = (...p) => [].concat(...p);
  const say = (who, text, extra) => Object.assign({ type: 'say', who, text }, extra);
  const stick = (who, id, extra) => Object.assign({ type: 'say', who, sticker: id }, extra);
  const voice = (who, id, extra) => Object.assign({ type: 'say', who, voice: id }, extra);
  const T = (who, ...t) => t.map((x) => say(who, x));
  const W = (when, step) => Object.assign(step, { when });          // only if she earlier picked tag 'quiz:key'
  const U = (unless, step) => Object.assign(step, { unless });      // only if she did NOT pick it
  const poll = (who, id, extra) => Object.assign({ type: 'say', who, poll: id }, extra);       // poll card (defs in `polls`)
  const card = (who, id, extra) => Object.assign({ type: 'say', who, card: id }, extra);       // 'countdown' or 'recap' card
  const qopt = (l, s, tag) => ({ label: l, say: s, tag });                                      // quiz answer: tag = 'quizId:resultMember'
  const verdict = (quiz) => ({ type: 'verdict', quiz });
  const label = (id) => ({ type: 'label', id });
  const A = (since, step) => Object.assign(step, { since });          // only on/after this date
  const B = (before, step) => Object.assign(step, { before });        // only before this date
  const song = (who, id, extra) => Object.assign({ type: 'say', who, song: id }, extra);       // a song card that opens an animated scene
  const clue = (who, text, id) => ({ type: 'say', who, text, clue: id });                         // a clue in the secret "Operation Mae" arc
  let _q = 0;                                                                                       // quick question: prompt + tap options, each with a reply from the same member
  const Qs = (who, prompt, opts) => {
    const k = 'q' + (++_q), out = [say(who, prompt)];
    out.push({ type: 'choices', options: opts.map((o, i) => ({ label: o[0], say: o[1], goto: k + i, tag: o[3] })) });
    opts.forEach((o, i) => out.push({ type: 'label', id: k + i }, ...o[2].map((x) => say(who, x)), { type: 'goto', to: k + 'z' }));
    out.push({ type: 'label', id: k + 'z' }); return out;
  };
  const go = (to) => ({ type: 'goto', to });
  const opt = (l, s, to, tag) => ({ label: l, say: s, goto: to, tag });
  const ask = (...options) => ({ type: 'choices', options });
  const END = { type: 'end' };
  const sc = (id, unlock, steps, at, until) => ({ id, unlock, at, until, steps });
  const MO = (id, unlock, who, art, text, comments, at) => ({ id, unlock, at, who, art, text, comments: comments || [] });
  const FB = (who, ...lines) => lines.map((t) => [L(who, t)]);

  const VO = {};   // 7 "Merry Christmas" + 7 "Happy New Year" clips + Suga's note
  const NAMES = { jimin: 'jimin', jungkook: 'jungkook' };   // only these two have voice clips; everyone else wishes by text
  for (const k in NAMES) {
    VO[k + '_xmas'] = { audioSrc: 'audio/' + k + '_merry_christmas.mp3', duration: 3, transcript: 'Merry Christmas!' };
    VO[k + '_ny'] = { audioSrc: 'audio/' + k + '_happy_new_year.mp3', duration: 3, transcript: 'Happy New Year!' };
  }
  window.STORY = {
    version: '13.0.0',
    clueTotal: 7,
    config: { userName: 'Mae', senderName: 'Levi/Park' },
    groupName: 'BTS Christmas Chat',
    groupEmoji: '🎄',

    members: {
      rm:       { name: 'RM',       color: '#a78bfa', avatar: { emoji: '🐨' }, aliases: ['rm', 'namjoon', 'joon'],
        status: P('lost: keys (again)', 'lost: keys (again)', 'watching the sunset, thinking', 'awake, thinking'), bio: 'Calm check-ins. Loses things. Writes poetic notes he also loses.',
        mention: [M('rm', "i'm here. i dropped my phone in a snowbank. it's fine. it's a small snowbank."), M('rm', 'have you eaten, and have you rested? those are two different questions.')] },
      jin:      { name: 'Jin',      color: '#fb7185', avatar: { emoji: '🐟' }, aliases: ['jin', 'seokjin', 'jinnie'],
        status: 'cooking. do not disturb. unless food', bio: 'Worldwide handsome. Dad jokes in multiple bubbles.',
        mention: [M('jin', 'worldwide handsome has entered the chat', 'did someone say my name?', 'it was probably a compliment'), M('jin', 'sit sit sit', 'have you eaten', 'come eat')] },
      suga:     { name: 'Suga',     color: '#cbd5e1', avatar: { emoji: '🐱' }, aliases: ['suga', 'yoongi'],
        status: P('napping', 'napping', 'napping', 'awake. unfortunately'), bio: 'short sentences. secretly caring.',
        mention: [M('suga', 'i was asleep. hi.', 'have you eaten'), M('suga', "i'm here. don't stay up too late")] },
      jhope:    { name: 'J-Hope',   color: '#fb923c', avatar: { emoji: '🐿️' }, aliases: ['j-hope', 'jhope', 'hobi', 'hoseok'],
        status: 'sunshine delivery ahaha', bio: 'Hype-man. Asks how you are, and means it.',
        mention: [M('jhope', 'HI!! ahaha you called the sunshine!!', 'how are you actually feeling today??'), M('jhope', "ㅋㅋㅋ i'm here!! tell me one good thing from today, even a tiny one")] },
      jimin:    { name: 'Jimin',    color: '#facc15', avatar: { emoji: '🐥' }, aliases: ['jimin', 'chim', 'jiminie'],
        status: 'thinking about cookies', bio: 'Notices the small things. Teases Jin and Jungkook.',
        mention: [M('jimin', 'hi, you. i was hoping you would say something 🥹', 'how was your day? the small parts too'), M('jimin', "i noticed you went quiet for a bit", 'everything okay?')] },
      v:        { name: 'V',        color: '#34d399', avatar: { emoji: '🐻' }, aliases: ['v', 'taehyung', 'tae'],
        status: 'staring at a street lamp', bio: 'Jazz, snow, and random questions at 3am.',
        mention: [M('v', 'hi. random question: if snow had a flavor, what would it be?'), M('v', 'i was looking at a street lamp for 10 minutes. it felt important', 'anyway, hi')] },
      levi:     { name: 'Levi/Park', color: '#f472b6', hidden: true, avatar: { emoji: '💌' }, status: 'sent you something', bio: 'Your friend. This whole thing was made for you.' },
      jungkook: { name: 'Jungkook', color: '#38bdf8', avatar: { emoji: '🐰' }, aliases: ['jungkook', 'jk', 'kook', 'kookie'],
        status: 'snack break (again)', bio: 'Competitive. Food-obsessed. Rapid-fire texter.',
        mention: [M('jungkook', 'ME?? i am here', 'what did i miss', 'is there food'), M('jungkook', 'okay i challenge you to anything', 'cards? arm wrestle? who finishes the cookies first?')] }
    },

    threads: {
      /* ================= GROUP ================= */
      group: { type: 'group', pinned: true, subtitle: 'RM, Jin, Suga, J-Hope, Jimin, V, Jungkook', scenes: [
        /* ===== DAY 1 · Dec 20 · Welcome ===== */
        sc('d1', '2026-12-20', [
          say('jin', 'good morning 🌞', { only: ['morning'], pause: 500 }), say('jhope', 'AFTERNOON!! ahaha', { only: ['afternoon'], pause: 500 }),
          say('v', 'evening. the sky just did the blue-orange thing', { only: ['evening'], pause: 500 }), say('suga', '...it is late. why is everyone up', { only: ['night'], pause: 500 }),
          say('jungkook', 'WAIT. {name} is online'), say('jin', 'act normal. everyone act normal'), say('jimin', 'you are holding a ladle, hyung'), say('jin', 'it is a decorative ladle'),
          say('rm', 'hi {name}. before the chaos starts: how are you actually doing today?'),
          ask(opt('✨ Great', "I'm doing great ✨", 'a', 'mood:great'), opt('🧸 Cozy', 'Cozy, actually 🧸', 'b', 'mood:cozy'), opt('😴 Tired', 'Honestly, tired 😴', 'c', 'mood:tired'), opt('😵 Stressed', 'A bit stressed 😵', 'd', 'mood:stress')),
          label('a'), say('jhope', 'AHAHA YES!! keep that energy'), say('jimin', 'that makes me so happy to hear'), go('meet'),
          label('b'), say('v', 'cozy is the best weather inside a person'), say('suga', 'good. stay there'), go('meet'),
          label('c'), say('suga', 'then sleep is part of the plan. eat something first'), say('rm', "rest isn't laziness. i'd like that on record"), go('meet'),
          label('d'), say('jhope', 'hey, hey. we are here. breathe with me for a second'), say('suga', 'drink some water. i mean it'), say('jungkook', 'we are on your team. whatever it is'), go('meet'),
          label('meet'),
          say('jhope', 'okay!! official welcome ceremony. ahaha'), say('jungkook', "rule one: nobody steals {name}'s snacks"), say('jin', 'that rule is for you, jungkook'),
          say('rm', 'rule two: nobody mention the thing'), say('jhope', 'what thing'), say('jimin', 'what thing'), say('v', 'the moon thing?'), say('rm', '...never mind'),
          say('v', 'i made a winter playlist. it is mostly my songs. that is curation, not bragging'), say('v', 'which should go first, {name}?'),
          ask(opt('🐻 Winter Bear', 'Winter Bear first 🐻', 'p1', 'song:bear'), opt('🌨️ Snow Flower', 'Snow Flower first 🌨️', 'p2', 'song:snow'), opt('💝 Christmas Love', 'Christmas Love first 💝', 'p3', 'song:love'),
            opt('🎄 Christmas Tree', 'Christmas Tree first 🎄', 'p4', 'song:tree'), opt('🌅 Winter Ahead', 'Winter Ahead first 🌅', 'p5', 'song:ahead')),
          label('p1'), say('v', 'winter bear. a bear in a scarf. gentle choice'), say('jimin', 'so soft. i love it'), go('seat'),
          label('p2'), say('jhope', 'snow flower!! so cinematic ahaha'), say('v', 'it sounds like snow falling slowly in a dream'), go('seat'),
          label('p3'), say('jimin', 'a classic. i am already humming'), say('jungkook', 'i know every part of it'), go('seat'),
          label('p4'), say('v', 'christmas tree. the quiet one'), say('rm', 'like turning off the lights and sitting by the tree'), go('seat'),
          label('p5'), say('rm', 'winter ahead. such a calm title'), say('suga', "it's warm. play it loud"), go('seat'),
          label('seat'),
          say('jhope', 'dinner is on the 25th!! seating chart time'), say('jin', 'i decide the seating chart. i am the chef'), say('jimin', 'let {name} decide 🥹'), say('jungkook', 'who do you want to sit next to?'),
          ask(opt('🐥 Jimin', 'Next to Jimin 🥹', 's1', 'seat:jimin'), opt('🐰 Jungkook', 'Next to Jungkook!', 's2', 'seat:jungkook'), opt('🐹 Jin', 'Next to Jin. Closest to the food 🍲', 's3', 'seat:jin'), opt('🐱 Suga', 'Next to Suga. Nap buddy 😴', 's4', 'seat:suga')),
          label('s1'), say('jimin', '...okay 🥹 i will save you the warm seat'), say('jungkook', 'WAIT i can also be dinner company'), say('jin', 'she has chosen. the committee is closed'), go('fin'),
          label('s2'), say('jungkook', 'YES. i will bring snacks. all of them'), say('jimin', 'i was going to bring cookies... fine 🥹'), say('suga', 'jungkook will eat the cookies anyway'), go('fin'),
          label('s3'), say('jin', 'CORRECT. a person of culture and priorities'), say('jungkook', 'that is a betrayal'), say('jin', 'that is a seating chart'), go('fin'),
          label('s4'), say('suga', '...finally. someone gets it'), say('jhope', 'SUGA YOU CAN NOT WIN SEATING WITH NAPS'), say('suga', 'i just did'), go('fin'),
          label('fin'),
          say('jin', 'welcome to the group, {name}. we are glad you are here'), say('rm', 'and if you ever need a break from us, that is okay too'), stick('jhope', 'love'), END ]),

        sc('poll1', '2026-12-21', [
          say('jin', 'VOTE TIME. the tree debate must end today'), say('suga', 'there is no debate. it is fake'), say('jin', 'SUGA'), poll('jin', 'tree'), END ], '15:00'),

        /* ===== DAY 3 · Dec 22 · Cookie day ===== */
        sc('d3', '2026-12-22', [
          say('jimin', 'it is cookie day 🥹'),
          ask(opt('🍪 Yes!!', 'Yes!! 🍪', 'y1'), opt('🤔 What time?', 'What time? 🤔', 'y2')),
          label('y1'), say('jimin', 'YES 🥹'), go('y3'), label('y2'), say('jimin', 'now. always now'), say('jin', 'in an hour. i need to prepare'), go('y3'),
          label('y3'), say('jin', 'i will run the kitchen. nobody touches anything'),
          say('jungkook', 'can i touch the dough'), say('jin', 'no'), say('jungkook', 'can i touch it a little'), say('jin', 'NO'), stick('jungkook', 'snack'),
          say('jhope', '{name}!! favorite cookie? we are voting'),
          ask(opt('🍫 Chocolate chip', 'Chocolate chip 🍫', 'a', 'cookie:choc'), opt('🧈 Butter cookies', 'Butter cookies 🧈', 'b', 'cookie:butter'), opt('🫚 Gingerbread', 'Gingerbread 🫚', 'c', 'cookie:ginger'), opt('🍪 Whatever is warm', 'Whatever is warm 🍪', 'd', 'cookie:warm')),
          label('a'), say('jungkook', 'YES. classic. respect'), say('jimin', 'warm and a little melty. perfect'), go('bake'),
          label('b'), say('jin', 'a quiet cookie. a refined person'), say('suga', 'good taste'), go('bake'),
          label('c'), say('v', 'gingerbread houses. tiny winter apartments'), say('jungkook', 'i will eat the walls'), go('bake'),
          label('d'), say('jhope', 'WARM!! ahaha we agree'), say('rm', 'a wise answer'), go('bake'),
          label('bake'),
          say('rm', 'i will carry the tray'), say('suga', '...do not'), say('rm', 'i dropped the tray'), say('jin', 'RM.'), stick('jhope', 'lol'), say('jin', 'it is fine. it is rustic'),
          say('jimin', 'the first cookie is out of the oven 🥹', { pause: 800 }), say('jimin', '{name}, who gets the first cookie? you decide'),
          ask(opt('🐥 Jimin', 'Jimin 🥹', 'f1', 'first:jimin'), opt('🐰 Jungkook', 'Jungkook', 'f2', 'first:jungkook'), opt('🐹 Jin', 'Jin, the chef', 'f3', 'first:jin'), opt('🐱 Suga', 'Suga', 'f4', 'first:suga'), opt('🙋 Me', 'Me. Obviously.', 'f5', 'first:self')),
          label('f1'), say('jimin', '...i will remember this forever 🥹'), say('jungkook', 'he is going to cry over a cookie'), say('jimin', 'i am not'), go('end'),
          label('f2'), say('jungkook', 'I WON'), say('jin', 'nobody won. it is a cookie'), say('jungkook', 'I WON'), go('end'),
          label('f3'), say('jin', 'the chef gets the first bite. the system works'), say('suga', 'he has been saying that since forever'), go('end'),
          label('f4'), say('suga', '...for me. really.'), say('suga', 'okay. thank you'), say('jhope', 'HE SAID THANK YOU. SOMEONE WRITE THIS DOWN'), go('end'),
          label('f5'), say('rm', 'a leader. correct'), say('jin', 'she took it. i respect that'), go('end'),
          label('end'), say('jin', 'okay. cookies are done. group photo after dinner'), say('v', 'i will take it. with my eyes'), END ]),

        /* ===== DAY 5 · Dec 24 · Christmas Eve ===== */
        sc('d5', '2026-12-24', [
          say('jin', 'MERRY CHRISTMAS EVE, {name}!! 🎄'),
          ...T('jhope', 'the tree is up!! ahaha, kind of', 'the reindeer is on top. do not ask'),
          say('jin', 'it chose the spot itself'), say('suga', 'it is leaning'), say('jungkook', 'the reindeer or the tree'), say('suga', 'yes'),
          say('rm', 'a quiet question for tonight, {name}: how do you usually spend Christmas Eve?'),
          ask(opt('🛋️ Quiet at home', 'Quiet at home 🛋️', 'a', 'eve:quiet'), opt('👨‍👩‍👧 With family', 'With family 👨‍👩‍👧', 'b', 'eve:family'), opt('💼 Working', 'Working, honestly 💼', 'c', 'eve:work'), opt('😴 Sleeping', 'Sleeping through it 😴', 'd', 'eve:sleep')),
          label('a'), say('rm', 'quiet is a good way to hold a night'), say('v', 'lamp light, a blanket, a slow song'), go('orn'),
          label('b'), say('jin', 'family dinner. the greatest meal of all'), say('jimin', 'i hope they spoil you 🥹'), go('orn'),
          label('c'), say('jhope', 'ahaha you are still shining at work!!'), say('suga', 'take a break. eat real food'), say('jungkook', 'we are sending snacks in spirit'), go('orn'),
          label('d'), say('suga', 'finally. a respectable tradition'), say('jimin', 'sleep is a gift too'), go('orn'),
          label('orn'),
          say('jimin', 'okay. one tradition we always do: we hang an ornament for someone special'), say('jimin', 'this year it is for you 🥹'), say('v', 'choose what we hang'),
          ask(opt('⭐ A star', 'A star ⭐', 'o1', 'orn:star'), opt('❄️ A snowflake', 'A snowflake ❄️', 'o2', 'orn:snow'), opt('🍪 A tiny cookie', 'A tiny cookie 🍪', 'o3', 'orn:cookie'), opt('🌙 A moon', 'A moon 🌙', 'o4', 'orn:moon')),
          label('o1'), say('jin', 'the star. the most important ornament. (not the star on top. that one is mine)'), say('jhope', 'it is shining already. look at it ahaha'), go('lights'),
          label('o2'), say('v', 'a snowflake. no two are the same. like you'), say('jimin', '🥹'), go('lights'),
          label('o3'), say('jungkook', 'A COOKIE. i will guard it'), say('jin', 'you will eat it'), say('jungkook', 'i will guard it from a distance'), go('lights'),
          label('o4'), say('v', 'a moon. i love that. it is on my side'), say('rm', 'a good one. quiet and steady'), go('lights'),
          label('lights'),
          say('v', 'last question. lights on, or lights off?'),
          ask(opt('💡 Lights on', 'Lights on 💡', 'l1', 'lights:on'), opt('🕯️ Lights off', 'Lights off, just the tree 🕯️', 'l2', 'lights:off')),
          label('l1'), say('jhope', 'SPARKLE!! ahaha'), say('jungkook', 'more lights. i said it first'), go('fin'),
          label('l2'), say('v', 'candle quiet. the best kind'), say('rm', 'the room becomes a story'), go('fin'),
          label('fin'),
          say('jin', 'okay. everyone to bed early. tomorrow is big'), say('suga', 'tomorrow we have something for you. do not ask'), say('jungkook', 'SUGA. you said we would not say'), stick('suga', 'dad'),
          say('rm', 'sleep well, {name}. i hope your night is warm'), END ], '17:00'),

        /* ===== DAY 6 · Dec 25 · Merry Christmas ===== */
        sc('d6', '2026-12-25', [
          say('jin', 'MERRY CHRISTMAS!!', { pause: 400 }), say('jin', 'worldwide handsome says it first'),
          say('jhope', 'ahaha my turn!! may your whole year be full of laughing'), say('jungkook', 'MERRY CHRISTMAS!! where are the cookies'), voice('jungkook', 'jungkook_xmas'),
          say('jimin', 'Merry Christmas, {name} 🥹'), voice('jimin', 'jimin_xmas'),
          say('v', 'merry christmas. look at the lights tonight'), say('suga', 'merry christmas. eat properly'), say('rm', 'merry christmas, {name}. thank you for being here'), W('orn:star', say('jhope', 'look!! your star is on the tree. right in the middle ahaha')), W('orn:snow', say('v', 'your snowflake is by the window. it caught the light')),
          W('orn:cookie', say('jungkook', 'your cookie ornament is still on the tree. i did not eat it. i looked at it a lot')), W('orn:moon', say('v', 'your moon is hanging low. it is the first thing i see')),
          say('jin', 'dinner time. i cooked for 9 hours'),
          W('food:rice', say('jin', 'there is a pot of rice dishes with your name on it')), W('food:noodle', say('jin', 'i made noodles. slurping is required')),
          W('food:sweet', say('jin', 'dessert table. it is longer than the main table')), W('food:spicy', say('jin', 'something spicy. jungkook cried. it was worth it')),
          W('seat:jimin', say('jimin', 'your seat is next to mine. it is the warm one 🥹')), W('seat:jungkook', say('jungkook', 'your seat is next to mine. i guarded it. with my body')),
          W('seat:jin', say('jin', 'your seat is next to mine. closest to the food. as requested')), W('seat:suga', say('suga', 'your seat is next to mine. i brought a blanket')),
          say('jhope', 'okay!! gift time!! choose one box ahaha'),
          ask(opt('🎁 The red box', 'The red box 🎁', 'g1', 'gift:red'), opt('✨ The gold box', 'The gold box ✨', 'g2', 'gift:gold'), opt('💙 The blue box', 'The blue box 💙', 'g3', 'gift:blue')),
          label('g1'), say('jimin', 'that one is from me 🥹'), say('jimin', 'it is a scarf. a soft one. and a tiny note that says you are doing great'), say('jungkook', 'he cried while writing the note'), say('jimin', 'i did not'), go('gend'),
          label('g2'), say('jungkook', 'that one is mine!!'), say('jungkook', 'it is a coupon for one snack contest win'), say('jungkook', 'use it whenever. i will lose on purpose. a little'), go('gend'),
          label('g3'), say('v', 'that one is mine'), say('v', 'it is a photo of a street lamp. i took it for you'), say('v', 'it looks like it is thinking. i hope you can see it'), go('gend'),
          label('gend'),
          say('rm', 'i also have a gift. it is somewhere safe'), say('suga', 'where'), say('rm', '...safe'), say('jhope', 'AHAHA'),
          say('jhope', 'okay. group message time', { pause: 900 }),
          say('jhope', 'we hope you are happy. the quiet kind, not the performed kind', { pause: 800 }),
          say('jimin', 'we hope you rest. you carry a lot and you do not always say it', { pause: 800 }),
          W('mood:tired', say('suga', 'you said you were tired. so: sleep a lot this week. that is the gift', { pause: 800 })),
          say('v', 'we hope the new year has a lot of soft light in it', { pause: 800 }),
          say('jungkook', 'and good food. and people who make you laugh. and wins', { pause: 800 }),
          say('suga', "eat properly. don't stay up too late. that's the whole wish", { pause: 800 }),
          say('jimin', 'wait. one more thing 🥹', { pause: 900 }), say('jungkook', 'jimin-hyung and i made a little group chat for you and us'),
          say('jimin', 'check your chats. it is called Mistletoe 🥹'),
          say('rm', 'go whenever you want. we will be here', { pause: 800 }), stick('jin', 'santa'), END ]),

        sc('between', '2026-12-27', [
          say('jungkook', 'what day is it. i do not know'), say('jin', 'leftovers day'), say('suga', 'the week between christmas and new year is a lie'), say('v', 'it is a hallway between two rooms'),
          say('jhope', 'okay vote!! what are we calling today?'),
          ask(opt('🎄 Still Christmas', 'Still Christmas 🎄', 'a'), opt('🍱 Leftovers Day', 'Leftovers Day 🍱', 'b'), opt('🛋️ Hallway Day', 'Hallway Day 🛋️', 'c')),
          label('a'), say('jin', 'STILL CHRISTMAS. the tree stays up'), say('suga', 'it is leaning'), go('z'),
          label('b'), say('jin', 'LEFTOVERS DAY. i accept'), say('jungkook', 'i accept. i accept. i accept'), go('z'),
          label('c'), say('v', 'hallway day. we walk slowly'), say('rm', 'and we do not run'), go('z'),
          label('z'), stick('rm', 'blanket'), END ], '12:00'),

        sc('poll2', '2026-12-28', [
          say('jimin', 'movie night!! i made a poll 🥹'), poll('jimin', 'movie'), END ], '19:00'),

        /* ===== DAY 10 · Dec 29 · Snack energy quiz ===== */
        sc('d10', '2026-12-29', [
          say('jimin', 'quiz time!! "which member\'s snack energy are you?" 🥹'), say('jungkook', 'this is very scientific'),
          say('jungkook', 'question one: midnight snack?'),
          ask(qopt('🍜 Ramen', 'Ramen 🍜', 'snack:jungkook'), qopt('🍞 Toast', 'Toast 🍞', 'snack:jimin'), qopt('🍲 Leftover soup', 'Leftover soup 🍲', 'snack:jin'), qopt('😴 Nothing. Nap.', 'Nothing. Nap. 😴', 'snack:suga')),
          say('v', 'question two: pick a vibe'),
          ask(qopt('🎉 Loud party', 'Loud party 🎉', 'snack:jungkook'), qopt('🛋️ Quiet couch', 'Quiet couch 🛋️', 'snack:suga'), qopt('🍳 Hosting dinner', 'Hosting dinner 🍳', 'snack:jin'), qopt('🤗 Cozy with friends', 'Cozy with friends 🤗', 'snack:jimin')),
          say('jhope', 'last one!! how do you share snacks?'),
          ask(qopt('🥇 Split exactly', 'I split them exactly 🥇', 'snack:jin'), qopt('🎁 Give the best away', 'I give the best one away 🎁', 'snack:jimin'), qopt('🙈 What snacks?', 'What snacks? 🙈', 'snack:jungkook'), qopt('🤫 Hide them', 'I hide them 🤫', 'snack:suga')),
          say('rm', 'calculating...', { pause: 1200 }), verdict('snack'),
          U('gift:gold', go('after')),
          say('jungkook', 'wait. {name}. you opened my gold box. you have my coupon'), say('jungkook', 'one snack contest win. do you want to use it now?'),
          ask(opt('🎟️ Use it now', 'Use it now 🎟️', 'c1'), opt('💎 Save it', 'Save it for later 💎', 'c2')),
          label('c1'), say('jungkook', 'OKAY. you win. i lose. i am so proud and so sad'), say('jin', 'he practiced losing all week'), go('after'),
          label('c2'), say('jungkook', 'a collector. smart'), say('jungkook', 'the coupon never expires. (it expires in 2030)'), go('after'),
          label('after'), say('suga', 'i learned something today. i am nap-adjacent'), say('jin', 'the quiz is final'), END ]),

        /* ===== DAY 12 · Dec 31 · The last night ===== */
        sc('d12', '2026-12-31', [
          say('rm', 'this year was loud. a good loud, mostly'), say('jin', 'i am cooking a farewell meal for the year'),
          say('jhope', 'okay!! year-in-one-word time. i go first: GROWTH. ahaha'), say('suga', 'sleep'), say('jungkook', 'snacks'), say('jimin', 'warmth 🥹'), say('v', 'moon'), say('rm', '...keys'), say('jhope', 'RM-HYUNG'),
          say('jin', 'and mine: dinner. {name}, what is your word for this year?'),
          ask(opt('🌱 Growth', 'Growth 🌱', 'a', 'word:growth'), opt('🌙 Rest', 'Rest 🌙', 'b', 'word:rest'), opt('✨ Joy', 'Joy ✨', 'c', 'word:joy'), opt('🦁 Courage', 'Courage 🦁', 'd', 'word:courage')),
          label('a'), say('jhope', 'GROWTH!! we are twins ahaha'), say('rm', 'growth. quiet, stubborn, beautiful'), go('good'),
          label('b'), say('suga', 'rest. correct. we will celebrate this'), say('jimin', 'i hope the next year has more of it'), go('good'),
          label('c'), say('jungkook', 'joy!! i will deliver it. in snack form'), say('v', 'joy is a small lamp. keep it lit'), go('good'),
          label('d'), say('jhope', "COURAGE. that is a killin' it girl word"), say('rm', 'courage is the thing that never feels like courage'), go('good'),
          label('good'),
          say('jhope', 'one good thing from this year. pick one!!'),
          ask(opt('💜 A person', 'A person 💜', 'g1', 'good:person'), opt('🏆 A win', 'A win 🏆', 'g2', 'good:win'), opt('😌 A rest', 'A rest 😌', 'g3', 'good:rest'), opt('✨ A surprise', 'A surprise ✨', 'g4', 'good:surprise')),
          label('g1'), say('jimin', 'people are the best part. i am glad you have them 🥹'), go('mid'),
          label('g2'), say('jungkook', 'WINS!! i love wins. i will cheer for every single one'), go('mid'),
          label('g3'), say('suga', 'good. rest is underrated'), say('rm', 'a year with a little rest in it is a good year'), go('mid'),
          label('g4'), say('v', 'surprises are like snow. you wake up and everything changed'), go('mid'),
          label('mid'),
          say('rm', 'one more thing, {name}. we want you to hear this from each of us'),
          say('rm', 'in our 2020 un speech we said: "BTS will be there with you."'), say('rm', 'we meant it then. we mean it now', { pause: 700 }),
          say('jimin', 'i told everyone that when everything fell apart and i felt hopeless, my friends took my hand. i want to take yours', { pause: 700 }),
          say('suga', 'i said that even a small room can hold a world that reaches far. your world is bigger than this year', { pause: 700 }),
          say('v', 'i said that if i give up, then i am not the star of my own life. you are the star of yours', { pause: 700 }),
          say('jhope', 'i said all i did was trust myself, do my best and love what i do. i believe you can too', { pause: 700 }),
          say('jin', 'i said that cherishing yourself, encouraging yourself and keeping yourself happy is the most important thing', { pause: 700 }),
          say('jungkook', 'i said that if our voices can give strength to people, we will keep doing that. so this is us doing it', { pause: 700 }),
          say('rm', 'you deserve a lot, {name}. you deserve rest, and joy, and people who stay', { pause: 900 }),
          say('jhope', 'we are your friends. all seven of us. you are never alone. not tonight, not ever', { pause: 900 }),
          ask(opt('💜 I feel loved', 'I feel loved 💜', 'n1'), opt('🥹 I might cry', 'I might cry 🥹', 'n2'), opt('💪 I feel stronger', 'I feel stronger 💪', 'n3'), opt('🙏 Thank you', 'Thank you, all of you 🙏', 'n4')),
          label('n1'), say('jimin', 'we love you too 🥹'), say('jungkook', 'a lot. a LOT'), go('nz'),
          label('n2'), say('jimin', 'that is allowed. we brought tissues 🥹'), say('jin', 'and soup'), go('nz'),
          label('n3'), say('jhope', "THAT is a killin' it girl answer. ahaha"), say('rm', 'strength that is quiet is still strength'), go('nz'),
          label('n4'), say('v', 'you never have to thank us. but you are welcome. always'), say('suga', '...yeah. always'), go('nz'),
          label('nz'),
          A('2027-01-01', go('mz')),
          say('jin', 'see you at midnight, okay?'),
          ask(opt('🌙 I will be there', 'I will be there 🌙', 'm1'), opt('😴 I might fall asleep', 'I might fall asleep 😴', 'm2')),
          label('m1'), say('jin', 'good. i will keep the food warm'), go('mz'), label('m2'), say('suga', 'then sleep. we will say it twice tomorrow'), go('mz'),
          label('mz'), B('2027-01-01', card('jin', 'countdown')), END ]),


        sc('countdown', '2026-12-31', [
          say('jhope', 'COUNTDOWN!! ahaha ㅋㅋㅋ'),
          say('jungkook', '10', { pause: 900 }), say('jimin', '9', { pause: 900 }), say('v', '8', { pause: 900 }), say('suga', '7', { pause: 900 }),
          say('rm', '6', { pause: 900 }), say('jin', '5', { pause: 900 }), say('jhope', '4', { pause: 900 }), say('jungkook', '3', { pause: 900 }),
          say('jimin', '2', { pause: 900 }), say('v', '1', { pause: 900 }),
          say('jin', 'HAPPY NEW YEAR, {name}!! 🎉', { pause: 900 }), say('jhope', 'AHAHA HAPPY NEW YEAR!!'), stick('jungkook', 'tree'), END ], '23:55', '2027-01-01'),

        /* ===== DAY 13 · Jan 1 · A new year ===== */
        sc('d13', '2027-01-01', [
          say('jhope', 'HAPPY NEW YEAR!! ahaha', { pause: 400 }), say('jin', 'happy new year, {name}. i have already made the first meal of the year'), say('jimin', 'i hope this year is gentle with you 🥹'), voice('jimin', 'jimin_ny'),
          say('jungkook', 'NEW YEAR NEW SNACKS'), voice('jungkook', 'jungkook_ny'),
          say('v', 'happy new year. the first snow of the year is always a little shy'), say('suga', 'happy new year. sleep more'), say('rm', 'one more year with you in it, {name}. that is a good thing'), W('word:growth', say('jhope', 'your word was growth. i hope you feel yourself growing')), W('word:rest', say('suga', 'your word was rest. do that this year. i will remind you')),
          W('word:joy', say('jungkook', 'your word was joy. i will help. with snacks')), W('word:courage', say('rm', 'your word was courage. you already have it')),
          say('rm', 'before the notes. a confession', { pause: 900 }), say('jhope', 'THE THING. ahaha'),
          say('rm', 'the thing had a name: operation mae'), say('jin', 'a person who cares about you very much asked us to spend these days with you'),
          say('suga', 'we said yes. we do not say yes often'), say('jimin', 'they asked for jokes, cookies, and a lot of kindness 🥹'),
          say('v', 'and a moon. i added the moon'), say('jungkook', 'and snacks. that was me'),
          say('jhope', 'okay. personal notes. one each'),
          ask(opt('💜 Ready', 'Ready 💜', 'r1'), opt('🥹 I might cry', 'I might cry 🥹', 'r2')),
          label('r1'), say('jhope', 'ahaha okay!!'), go('rz'), label('r2'), say('jimin', 'that is allowed. we brought tissues 🥹'), go('rz'), label('rz'),
          say('jin', 'mine is short: eat well. i will keep cooking for you. always', { pause: 800 }),
          say('jimin', 'this year i hope you notice every small good thing. you are one of them 🥹', { pause: 800 }), W('first:jimin', say('jimin', 'also. i still remember the first cookie')),
          say('jungkook', 'you are the best snack contest opponent. i will lose again next year. on purpose. a little', { pause: 800 }), W('seat:jungkook', say('jungkook', 'and thank you for sitting next to me')),
          say('suga', 'i do not do notes. fine. you are good. keep going. sleep', { pause: 800 }), W('mood:tired', say('suga', 'you were tired. rest is part of the plan. still')),
          say('v', 'i hope you find a lamp that makes you feel at home. then you can look at it with me', { pause: 800 }), W('orn:moon', say('v', 'the moon ornament stays on the tree. for you')),
          say('jhope', "and mine: killin' it girl. all year. i will say it every day ahaha", { pause: 800 }),
          say('rm', 'and the last one is mine: whatever this year was, you came through it. i hope next year you are kinder to yourself than you have to be', { pause: 1000 }),
          card('rm', 'recap'),
          say('jin', 'also. somebody sent you something. we are not allowed to say who'), say('jimin', 'check your chats 🥹'), END ])
      ] },

      /* ================= The little group: Jimin, Jungkook and Mae ================= */
      duo: { type: 'group', title: 'Mistletoe 🎄', emoji: '🍃', color: '#34d399', subtitle: 'Jimin, Jungkook', members: ['jimin', 'jungkook'], secret: true, scenes: [
        sc('hello', '2026-12-24', [
          say('jungkook', 'shh. is she here? i made a group chat'), say('jimin', 'jungkook-ah. you added her already'), say('jungkook', 'i know. surprise'),
          say('jimin', 'hi {name} 🥹 this is a tiny group. just the three of us'), say('jungkook', 'the other hyungs do not know about it. (they know. but it is a secret)'),
          ask(opt('😎 Cool, I am in', 'Cool, I am in 😎', 'a'), opt('🤔 What is this for?', 'What is this for? 🤔', 'b')),
          label('a'), say('jimin', 'YES 🥹'), say('jungkook', 'we have a plan for tomorrow'), go('z'),
          label('b'), say('jimin', 'a surprise for tomorrow 🥹'), say('jungkook', 'do not tell the hyungs'), go('z'),
          label('z'), say('jungkook', 'quick question. who is more excited for christmas?'),
          ask(opt('🐥 Jimin', 'Jimin 🥹', 'e1'), opt('🐰 Jungkook', 'Jungkook!', 'e2'), opt('🤝 Both', 'Both of you equally', 'e3')),
          label('e1'), say('jimin', 'THANK YOU 🥹'), say('jungkook', 'she is being polite'), go('e'),
          label('e2'), say('jungkook', 'I WIN'), say('jimin', 'she is being polite'), go('e'),
          label('e3'), say('jimin', 'diplomatic. i like it'), say('jungkook', 'a fair judge'), go('e'),
          label('e'), say('jimin', 'sleep well. tomorrow is a big day'), say('jungkook', 'we will make the surprise at noon'), END ], '22:30'),
        sc('xmas', '2026-12-25', [
          say('jimin', 'merry christmas, {name} 🥹'), say('jungkook', 'MERRY CHRISTMAS'), say('jimin', 'okay. the surprise'), say('jungkook', 'one song. the two of us. for you'),
          ask(opt('🎧 I am ready', 'I am ready 🎧', 'a'), opt('🔊 Wait, volume up', 'Wait, volume up 🔊', 'b')),
          label('a'), say('jungkook', 'headphones on. look at the globe'), go('z'),
          label('b'), say('jimin', 'okay okay. take your time'), say('jungkook', 'we will wait. (not patiently)'), go('z'),
          label('z'), song('jimin', 'mistletoe'), say('jimin', '...did you like it?', { pause: 1200 }),
          ask(opt('💜 I loved it', 'I loved it 💜', 'l1'), opt('🥹 I cried', 'I cried a little 🥹', 'l2'), opt('🔁 Again!', 'Again! 🔁', 'l3')),
          label('l1'), say('jimin', 'we are so happy 🥹'), say('jungkook', 'we practiced the face we make when you say that'), go('y'),
          label('l2'), say('jimin', 'oh no. we brought tissues. again'), say('jungkook', 'it counts as a win'), go('y'),
          label('l3'), say('jungkook', 'the replay button lives in Moments. it never gets tired'), say('jimin', 'go ahead. we will wait'), go('y'),
          label('y'), say('jimin', 'one more thing. we each made one for you alone. check our own chats later today'), say('jungkook', 'mine has a fireplace. do not spoil it'), END ], '12:00'),
        sc('ny', '2027-01-01', [
          say('jungkook', 'HAPPY NEW YEAR {name}!!'), say('jimin', 'happy new year 🥹 thank you for letting us be part of your Christmas'),
          ask(opt('💜 Thank you both', 'Thank you both 💜', 'a'), opt('🎁 Best gift ever', 'Best gift ever 🎁', 'b')),
          label('a'), say('jimin', 'always 🥹'), say('jungkook', 'we are on your team. all year'), go('z'),
          label('b'), say('jungkook', 'we will take that to the grave. or the fridge'), say('jimin', 'hyung 😂'), go('z'),
          label('z'), END ])
      ] },

      /* ================= DMs: one arc per member ================= */
      rm: { type: 'dm', with: 'rm', scenes: [   // "Lost & Found"
        sc('lost', '2026-12-21', [
          ...T('rm', '{name}. i have a favor', 'i hid a present somewhere safe', 'i can not find it', 'where would you hide it?'),
          ask(opt('🎄 Under the tree', 'Under the tree', 'a'), opt('🧊 In the fridge', 'In the fridge', 'b'), opt('🧥 Check your pockets', 'Check your pockets', 'c')),
          label('a'), ...T('rm', 'too obvious. which is why i did not think of it'), go('z'),
          label('b'), ...T('rm', 'i checked. there was a leftover dumpling. unrelated'), go('z'),
          label('c'), ...T('rm', '...found a receipt from 2019. not the present. but nice'), go('z'),
          label('z'), say('rm', 'thank you. i will report back'), END ]),
        sc('hello', '2026-12-21', [
          ...T('rm', 'hi {name}. rm here. (the real one. i checked.)'),
          ...Qs('rm', 'small check-in: have you eaten, and have you rested?', [
            ['🍚 Both', 'Both, actually 🍚😴', ['good. a rare victory. i am proud']], ['🍚 Ate, not rested', 'Ate, but I did not rest', ['rest is the harder one. try five minutes. just five']],
            ['😴 Rested, not eaten', 'Rested, but I did not eat', ['then eat. jin will find out if you do not']], ['🙈 Neither', 'Neither 🙈', ['okay. we start with water. i will wait']]]),
          clue('rm', 'one more thing. there is a plan. a secret one. it has a name: operation mae', 'c1'),
          say('rm', 'i can not say more. i lose things. the plan is safer with the others'), END ], '20:00'),
        sc('found', '2026-12-26', [
          ...T('rm', 'found it. it was in the bag i checked first', 'as expected'),
          ...Qs('rm', 'do you want to open it now?', [
            ['🎁 Yes', 'Yes 🎁', ['a small notebook', 'inside: a pressed flower, and a note', 'it says: for the days you forget how much you are doing', 'i wrote it in october. lost it in november. found it today']],
            ['⏳ Later', 'Later ⏳', ['okay. i will hold it', '(i will lose it again. so open it soon)']]]), END ]),
        sc('note', '2026-12-31', [
          ...T('rm', 'a note about the year', 'a year is a lot of small days stacked up'),
          ...Qs('rm', "what would you tell next year's you?", [
            ['💜 Be kinder', 'Be kinder to yourself 💜', ['yes. that is the whole thing']], ['🌙 Rest more', 'Rest more 🌙', ['yes. rest is part of progress']],
            ['✨ Say yes to joy', 'Say yes to joy ✨', ['yes. joy deserves a seat at the table']], ['🌱 Keep going', 'Keep going 🌱', ['yes. one day at a time']]]),
          ...T('rm', 'i will probably lose this note. so i am sending it now'), END ], '21:00')
      ] },
      jin: { type: 'dm', with: 'jin', scenes: [   // "Kitchen Diaries"
        /* ===== DAY 2 · Dec 21 · Kitchen Diaries ===== */
        sc('d2', '2026-12-21', [
          ...T('jin', '{name}!!', 'worldwide handsome, personally delivering a message', 'serious question', 'what is your favorite food', 'this is for the menu. there is a menu'),
          ask(opt('🍚 Rice dishes', 'Anything with rice 🍚', 'a', 'food:rice'), opt('🍜 Noodles', 'Noodles 🍜', 'b', 'food:noodle'), opt('🍰 Sweets', 'Sweets, always 🍰', 'c', 'food:sweet'), opt('🌶️ Spicy', 'Spicy everything 🌶️', 'd', 'food:spicy')),
          label('a'), ...T('jin', 'a person of culture', 'i will make a pot big enough for everyone'), go('joke'),
          label('b'), ...T('jin', 'slurping is a sign of respect', 'i will boil the noodles with LOVE'), go('joke'),
          label('c'), ...T('jin', 'dessert first. always', 'the menu agrees'), go('joke'),
          label('d'), ...T('jin', 'jungkook will love you', 'i will add one pepper. one. for the vibes'), go('joke'),
          label('joke'),
          say('jin', 'okay. i have a joke. do you want it'),
          ask(opt('😂 Yes, hit me', 'Yes. Hit me 😂', 'j1'), opt('😑 Please no', 'Please no 😑', 'j2')),
          label('j1'), ...T('jin', 'what do you call a snowman with a six pack', 'an abdominal snowman', '...', '...say something'),
          ask(opt('😂 Hahaha', 'Hahaha 😂', 'j1a', 'jin:fan'), opt('😩 That was awful', 'That was awful 😩', 'j1b')),
          label('j1a'), ...T('jin', 'I HAVE A FAN', 'i am the funniest member', 'suga told me to stop. suga is wrong'), go('home'),
          label('j1b'), ...T('jin', 'awful is a form of respect', 'i will take it'), go('home'),
          label('j2'), ...T('jin', 'a brave answer', 'i will hold it in', 'it is very hard. i have it in my throat'), go('home'),
          label('home'),
          say('jin', 'last question. what food tastes like home to you?'),
          ask(opt('🍲 Warm soup', 'Warm soup 🍲', 'h1'), opt('🍚 Rice and side dishes', 'Rice and side dishes 🍚', 'h2'), opt('🍰 Something sweet', 'Something sweet 🍰', 'h3'), opt('🤷 It depends', 'It depends on the day 🤷', 'h4')),
          label('h1'), ...T('jin', 'soup is a hug in a bowl', 'i will make the best one of your life'), go('fin'),
          label('h2'), ...T('jin', 'simple and perfect. the foundation of everything'), go('fin'),
          label('h3'), ...T('jin', 'sweet is a small celebration', 'i approve of celebrating small things'), go('fin'),
          label('h4'), ...T('jin', 'that is the most honest answer', 'home changes with the day. i like that'), go('fin'),
          label('fin'), ...T('jin', 'noted', 'i am saving it for the 25th', 'do not tell the others', 'it is a secret menu'),
          clue('jin', 'the secret menu has one dish that only appears for one person. i am not saying who', 'c2'), stick('jin', 'love'), END ]),

        /* ===== DAY 11 · Dec 30 · Leftovers ===== */
        sc('d11', '2026-12-30', [
          ...T('jin', '{name}', 'leftovers still exist', 'i am packing a virtual box for you'),
          W('food:rice', say('jin', 'rice and side dishes are in the box. neatly')), W('food:noodle', say('jin', 'noodles are in the box. they are still slurp-ready')),
          W('food:sweet', say('jin', 'dessert is in the box. the biggest compartment')), W('food:spicy', say('jin', 'something spicy is in the box. jungkook has already tried to steal it')),
          say('jin', 'pick one more thing for the box'),
          ask(opt('🥟 Dumplings', 'Dumplings 🥟', 'a'), opt('🍰 Cake', 'Cake 🍰', 'b'), opt('🍲 Soup', 'Soup 🍲', 'c'), opt('🍚 Rice', 'Rice 🍚', 'd')),
          label('a'), ...T('jin', 'dumplings. the ones jungkook did not touch', '(he touched four)'), go('joke'),
          label('b'), ...T('jin', 'cake. a slice the size of a small book'), go('joke'),
          label('c'), ...T('jin', 'soup. i added extra love and a little salt'), go('joke'),
          label('d'), ...T('jin', 'rice. warm. fluffy. unbothered'), go('joke'),
          label('joke'),
          W('jin:fan', say('jin', 'you are my fan. i saved a joke just for you')), U('jin:fan', say('jin', 'i saved one joke. just in case')),
          ...T('jin', 'why did the cookie go to the doctor?', 'it felt crummy'),
          ask(opt('😂 Haha', 'Haha 😂', 'j1'), opt('🙄 Jin.', 'Jin. 🙄', 'j2')),
          label('j1'), ...T('jin', 'i am a gift to humanity'), go('serious'),
          label('j2'), ...T('jin', 'that is a yes. i can tell'), go('serious'),
          label('serious'),
          ...T('jin', 'okay. a real thing', 'you do not have to cook a feast to deserve one', 'you can just show up. i will feed you', 'that is the whole idea of me'),
          say('jin', 'one last thing. look at the sky tomorrow night, okay?'),
          ask(opt('✨ I will', 'I will ✨', 's1'), opt('😴 I will be asleep', 'I will be asleep 😴', 's2')),
          label('s1'), ...T('jin', 'good. we will all look at the same sky'), go('fin'),
          label('s2'), ...T('jin', 'then sleep well. the sky will wait'), go('fin'),
          label('fin'), stick('jin', 'love'), END ]),
        sc('dinner', '2026-12-25', [
          ...T('jin', 'dinner update', 'i cooked for 9 hours', 'it took 40 minutes to eat', 'worth it'),
          ...Qs('jin', 'what do you call a snowman at a feast?', [
            ['🏳️ I give up', 'I give up 🏳️', ['a frosty-feaster', 'ahaha i will be here all winter']], ['❄️ Frosty?', 'Frosty? ❄️', ['close. a frosty-feaster', 'ahaha i will be here all winter']]]), END ], '19:00'),
        sc('newyear', '2027-01-01', [
          ...T('jin', 'HAPPY NEW YEAR {name}!!', 'i have been cooking since midnight'),
          ...Qs('jin', 'what should the first meal of the year be?', [
            ['🍲 Tteokguk', 'Tteokguk 🍲', ['tteokguk. a bowl of luck', 'it makes you a year older and a year wiser', 'i am making it extra warm']],
            ['🥟 Dumplings', 'Dumplings 🥟', ['dumplings. tiny envelopes of good fortune', 'jungkook will eat the lucky one. i have already accepted this']],
            ['🍰 Something sweet', 'Something sweet 🍰', ['sweet first. a bold start to a year. i respect it']]]),
          ...T('jin', 'a real thing, because it is a new year', 'you are doing better than you think', 'you can come to my kitchen any time. in any year', 'the door is open. the soup is on'),
          stick('jin', 'love'), END ])
      ] },
      suga: { type: 'dm', with: 'suga', scenes: [   // "Quiet Check-ins",
        sc('hello', '2026-12-21', [
          ...T('suga', 'hey {name}'),
          ...Qs('suga', 'have you eaten', [['🍚 Yes', 'Yes 🍚', ['good', 'keep doing that']], ['🙈 Not yet', 'Not yet 🙈', ['go. now', 'i will wait. (i will nap. but i will wait)']], ['☕ Just coffee', 'Just coffee ☕', ['coffee is not food', 'i say this with love']]]),
          ...T('suga', "don't stay up too late", 'that is all'), END ], '23:00'),
        sc('confess', '2026-12-22', [
          ...T('suga', 'i have to ask you something', 'and answer honestly'),
          ...Qs('suga', 'do i seem scary?', [['😅 A little', 'A little 😅', ['fair', 'i am working on it. slowly. with naps']], ['💜 Not at all', 'Not at all 💜', ['...good', 'do not tell the others. i like that answer']], ['☕ Before coffee', 'Only before coffee ☕', ['accurate', 'i accept this review']]]),
          stick('suga', 'scarf'), END ]),
        sc('late', '2026-12-27', [
          ...T('suga', "can't sleep. neither can i", "don't tell the others"),
          ...Qs('suga', 'what keeps you awake?', [
            ['🌀 My thoughts', 'My thoughts 🌀', ['same', 'they are loud at night. write one down. then it is not your job anymore']], ['🎧 Music', 'Music 🎧', ['a good reason', 'lower the volume a little. i mean it']],
            ['📱 My phone', 'My phone 📱', ['put it down. after this message', '...okay after the next one']], ['🤷 Just awake', 'Nothing. Just awake 🤷', ['that happens', 'we can be awake quietly']]]),
          clue('suga', 'a small secret: we wrote something. it took 14 drafts. i will not say who ruined 9', 'c5'), END ], '22:00'),
        sc('note', '2026-12-31', [
          say('suga', '...i wrote something for you'), say('suga', 'do not make it a thing'), say('suga', 'here', { pause: 900 }),
          ...T('suga', 'you worked hard this year. i can tell', 'you do not have to be loud to matter', 'you do not have to be okay every day', 'rest. eat something warm. then keep going. slowly', 'you are not alone in this. i mean it', 'that is all. goodnight'),
          ask(opt('🤐 I will not', 'I will not make it a thing 🤐', 'a'), opt('😏 Too late', 'Too late. I am making it a thing 😏', 'b')),
          label('a'), say('suga', 'good'), go('z'), label('b'), ...T('suga', '...of course you are', 'fine'), go('z'), label('z'), END ], '22:30')
      ] },
      jhope: { type: 'dm', with: 'jhope', scenes: [   // "Killin' It Girl"
        /* ===== DAY 4 · Dec 23 · A check-in ===== */
        sc('d4', '2026-12-23', [
          ...T('jhope', '{name}!! ahaha', 'it is j-hope, your sunshine delivery ☀️'),
          W('mood:stress', say('jhope', 'i heard you were a bit stressed the other day. how is it now?')), W('mood:tired', say('jhope', 'you said you were tired. did you rest at all?')),
          say('jhope', 'quick check-in. how is your heart today?'),
          ask(opt('☀️ Bright', 'Bright ☀️', 'a', 'heart:bright'), opt('🌤️ Okay', 'Okay 🌤️', 'b', 'heart:ok'), opt('☁️ Heavy', 'A little heavy ☁️', 'c', 'heart:heavy')),
          label('a'), ...T('jhope', 'AHAHA YES!! keep it!!', 'bring that energy to the group chat'), go('proud'),
          label('b'), ...T('jhope', 'okay is good!! okay is honest', 'we can build from okay'), go('proud'),
          label('c'), ...T('jhope', 'hey. thank you for telling me', 'heavy days pass. i will stay right here'), go('proud'),
          label('proud'),
          ...T('jhope', 'next. tell me one thing you are proud of this year', 'tiny counts. huge counts. all of it counts'),
          ask(opt('🏆 I finished something', 'I finished something I worked hard on 🏆', 'p1'), opt('🌱 I kept going', 'I kept going when it was hard 🌱', 'p2'), opt('💜 I took care of someone', 'I took care of someone I love 💜', 'p3'), opt('🤐 Can not think of one', "I can't think of one right now 🤐", 'p4')),
          label('p1'), ...T('jhope', 'WAIT. that is HUGE', 'i want the whole story one day. i am saving a seat'), go('hype'),
          label('p2'), ...T('jhope', 'keeping going is a massive win. it does not look like one', 'but it is the biggest one'), go('hype'),
          label('p3'), ...T('jhope', 'that is such a beautiful answer', 'you are the kind of person who makes a room warmer'), go('hype'),
          label('p4'), ...T('jhope', 'that is okay!! really', 'i will pick one for you: you are still here, and you are kind', 'that counts. i am writing it down'), go('hype'),
          label('hype'),
          say('jhope', 'hype session. choose your theme'),
          ask(opt("🔥 Killin' it", "Killin' it 🔥", 'h1'), opt('🌈 Soft and slow', 'Soft and slow 🌈', 'h2'), opt('🎧 Something loud', 'Something loud 🎧', 'h3')),
          label('h1'), ...T('jhope', "YES. a killin' it girl", 'i say that with my whole chest ahaha'), go('fin'),
          label('h2'), ...T('jhope', 'soft and slow is also power ahaha', 'quiet fire is the best fire'), go('fin'),
          label('h3'), ...T('jhope', 'LOUD!! volume up!! ahaha', 'i am already dancing'), go('fin'),
          label('fin'), ...T('jhope', 'thank you for answering honestly', 'that was the best part of my day'),
          clue('jhope', 'also. there is a song involved in the plan. and a lot of clapping', 'c4'), stick('jhope', 'love'), END ]),
        sc('gemini', '2026-12-26', [
          ...T('jhope', 'okay random ahaha', 'whenever someone says gemini i think of sweet dreams', 'two sides, both amazing'),
          ...Qs('jhope', 'which side is out today?', [['☀️ The sunny one', 'The sunny one ☀️', ['AHAHA yes!! the sunshine side', 'i will match your energy']], ['🌙 The quiet one', 'The quiet one 🌙', ['the quiet side is allowed!!', 'i will lower my volume. a little']], ['🌓 Both are fighting', 'Both are fighting 🌓', ['ahaha that is the best answer', 'i will referee']]]),
          ...Qs('jhope', 'and you know what you are?', [["🔥 Killin' it", "A killin' it girl 🔥", ['THAT is the answer!! say it louder', 'that is not a compliment. that is a fact']], ['😅 Tired', 'Tired 😅', ["a killin' it girl who is tired. the hardest version", 'rest first. then kill it']], ['🤔 Not sure', "I'm not sure 🤔", ["then i will say it for you: killin' it", 'i will say it every day until you believe me']]]),
          stick('jhope', 'love'), END ]),
        sc('newyear', '2027-01-01', [
          ...T('jhope', 'NEW YEAR!! ahaha'),
          ...Qs('jhope', 'tiny goal for the year. what is it?', [['🌙 Rest more', 'Rest more 🌙', ['YES. rest is a goal. i will cheer for it']], ['🌱 Try something new', 'Try something new 🌱', ['ahaha YES. i will clap for the first attempt']], ['🦁 Be braver', 'Be braver 🦁', ['you already are. we will just practice']], ['🍃 Keep it simple', 'Keep it simple 🍃', ['simple is powerful. i love that']]]),
          ...T('jhope', 'do not forget: you are amazing'), END ])
      ] },
      jimin: { type: 'dm', with: 'jimin', scenes: [   // "The Small Things"
        /* ===== DAY 9 · Dec 28 · The small things ===== */
        sc('d9', '2026-12-28', [
          ...T('jimin', 'hi {name} 🥹', 'i have been thinking about cookie day, and Christmas, and you being here'),
          W('first:jimin', say('jimin', 'you gave me the first cookie. i am still not over it')), W('gift:red', say('jimin', 'i hope the scarf is warm. i chose the softest one')),
          say('jimin', 'tonight i just want to ask you small things. is that okay?'),
          ask(opt('💜 Of course', 'Of course 💜', 'a'), opt('😴 Be gentle', 'Be gentle, I am sleepy 😴', 'b')),
          label('a'), say('jimin', 'thank you 🥹'), go('q1'),
          label('b'), ...T('jimin', 'i will be very gentle', 'a blanket kind of question'), go('q1'),
          label('q1'),
          say('jimin', 'what does your perfect cozy night look like?'),
          ask(opt('🎬 Blanket + movie', 'Blanket and a movie 🎬', 'c1', 'cozy:movie'), opt('☕ Cocoa + music', 'Cocoa and soft music ☕', 'c2', 'cozy:cocoa'), opt('❄️ Snow walk', 'A slow snow walk ❄️', 'c3', 'cozy:snow')),
          label('c1'), ...T('jimin', 'lamp on, socks on', 'i can picture it perfectly'), go('q2'),
          label('c2'), ...T('jimin', 'with marshmallows. obviously', 'i will make it. in my head'), go('q2'),
          label('c3'), ...T('jimin', 'the kind of snow that makes everything quiet', 'i love that'), go('q2'),
          label('q2'),
          say('jimin', 'what is a small thing you noticed today?'),
          ask(opt('🌅 The sky', 'The sky 🌅', 'n1'), opt('🔊 A sound', 'A sound 🔊', 'n2'), opt('🤝 Someone being kind', 'Someone being kind 🤝', 'n3'), opt('🙈 I forgot to notice', 'I forgot to notice 🙈', 'n4')),
          label('n1'), ...T('jimin', 'the sky does so much work and nobody thanks it'), go('q3'),
          label('n2'), ...T('jimin', 'sounds are underrated. a kettle. rain. a laugh'), go('q3'),
          label('n3'), ...T('jimin', 'kindness is the best thing to notice', 'i hope you noticed it back'), go('q3'),
          label('n4'), ...T('jimin', 'that is okay. you noticed just now. that counts'), go('q3'),
          label('q3'),
          say('jimin', 'last one. what are you thankful for this year?'),
          ask(opt('🫂 My people', 'My people 🫂', 't1', 'thank:people'), opt('🌙 Rest', 'Rest 🌙', 't2', 'thank:rest'), opt('🪞 Myself', 'Myself 🪞', 't3', 'thank:self'), opt('✨ Small joys', 'Small joys ✨', 't4', 'thank:joys')),
          label('t1'), ...T('jimin', 'your people are lucky', 'i hope you tell them. (you do. i noticed)'), go('fin'),
          label('t2'), ...T('jimin', 'rest. yes. you deserve more of it'), go('fin'),
          label('t3'), ...T('jimin', 'yourself. that is the best answer', 'i am proud of you'), go('fin'),
          label('t4'), ...T('jimin', 'small joys. you and i would be good at collecting them'), go('fin'),
          label('fin'), ...T('jimin', 'thank you for letting me ask 🥹', 'i will keep your answers somewhere safe', '(not like rm. actually safe)'), stick('jimin', 'love'), END ], '19:00'),

        sc('ny', '2027-01-01', [...T('jimin', 'happy new year, {name} 🥹', 'i hope this year is gentle with you', 'and i hope you keep saying thank you to everyone', 'i am really glad you are here'), END ]),
        sc('hello', '2026-12-20', [
          ...T('jimin', 'hi {name} 🥹', 'i heard you were joining us and i got really happy'),
          W('seat:jimin', say('jimin', 'you picked me for dinner. i have not stopped smiling')), U('seat:jimin', say('jimin', 'whoever you sat next to, i hope you saved me a cookie')),
          ...Qs('jimin', 'how was your day? the small parts too', [
            ['☀️ Good', 'Good ☀️', ['i love hearing that']], ['🥱 Long', 'Long 🥱', ['long days are tiring in a quiet way', 'sit down. take a breath']],
            ['🌗 Mixed', 'A bit of both 🌗', ['most days are a bit of both', 'i hope the good part was louder']], ['☁️ Rough', 'Rough ☁️', ["i'm sorry. you don't have to explain", "i'm here if you want to"]]]), END ], '21:00'),
        sc('night22', '2026-12-22', [
          W('first:jimin', say('jimin', 'you gave me the first cookie 🥹')), U('first:jimin', say('jimin', 'i saved you the second cookie. the first one was a bit burnt')),
          ...T('jimin', 'i keep thinking about cookie day', 'it was loud and warm. i liked it'),
          clue('jimin', 'a hint: the plan has something to do with lavender. that is all i can say', 'c3'),
          ...Qs('jimin', 'can you keep a secret?', [['🤐 Always', 'Always 🤐', ['i believe you 🥹']], ['😏 Depends', 'Depends 😏', ['ahaha that is the honest answer']]]),
          say('jimin', 'okay. goodnight 🥹'), END ], '22:00'),
        sc('notice', '2026-12-24', [
          ...Qs('jimin', 'can i say something small?', [
            ['💜 Of course', 'Of course 💜', ['i noticed you say thank you to everyone in the chat', 'even for tiny things. i think that is really lovely']],
            ['🎁 Surprise me', 'Surprise me 🎁', ['i noticed you say thank you to everyone in the chat', 'even for tiny things. i think that is really lovely']]]),
          say('jimin', 'okay. that was it. goodnight 🥹'), END ], '21:00'),
        sc('song', '2026-12-25', [
          say('jimin', '{name}. this one is just mine 🥹'), say('jimin', 'i decorated it with someone small and yellow'),
          ask(opt('🐥 Is it the chick?', 'Is it the chick? 🐥', 'a'), opt('🎧 Play it', 'Play it 🎧', 'b')),
          label('a'), say('jimin', 'maybe 🥹'), say('jimin', 'you will see'), go('z'),
          label('b'), say('jimin', 'okay 🥹 i am nervous'), go('z'),
          label('z'), song('jimin', 'christmas_love'), say('jimin', 'tell me honestly 🥹', { pause: 1200 }),
          ask(opt('🐥 The chick was so cute', 'The chick was so cute 🐥', 'r1'), opt('☺️ It made me smile', 'It made me smile ☺️', 'r2'), opt('🔁 Again', 'Again 🔁', 'r3')),
          label('r1'), say('jimin', 'he worked very hard. he asked for a hat'), go('f'),
          label('r2'), say('jimin', 'that is all i wanted 🥹'), go('f'),
          label('r3'), say('jimin', 'it is saved in Moments. any time'), go('f'),
          label('f'), stick('jimin', 'love'), END ], '20:00')
      ] },
      v: { type: 'dm', with: 'v', scenes: [   // "Winter Night Questions"
        /* ===== DAY 8 · Dec 27 · Winter night ===== */
        sc('d8', '2026-12-27', [
          ...T('v', 'hi {name}', 'are you awake?'),
          ask(opt('👀 Yes', 'Yes 👀', 'a'), opt('😴 Almost', 'Almost 😴', 'b'), opt('☀️ Still daytime', 'It is still daytime here ☀️', 'c')),
          label('a'), ...T('v', 'i knew it', 'the night is better with two people awake'), go('small'),
          label('b'), ...T('v', 'almost is the best stage of the night'), go('small'),
          label('c'), ...T('v', 'then you are in the future', 'i will believe you'), go('small'),
          label('small'),
          say('v', 'what is something small that made you happy today?'),
          ask(opt('☕ A warm drink', 'A warm drink ☕', 's1'), opt('💬 A message', 'A message from someone 💬', 's2'), opt('🌤️ The weather', 'The weather 🌤️', 's3'), opt('🤔 Nothing yet', 'Nothing yet. I am looking 🤔', 's4')),
          label('s1'), ...T('v', 'a warm drink. a tiny sun you can hold'), go('dio'),
          label('s2'), ...T('v', 'a message. a small light in your pocket'), go('dio'),
          label('s3'), ...T('v', 'the weather. the sky has moods too'), go('dio'),
          label('s4'), ...T('v', 'looking is a good habit', 'i look at lamps'), go('dio'),
          label('dio'),
          ...T('v', 'do you listen to dionysus when you need to feel loud?', 'i do'),
          ask(opt('🔊 Yes, I get loud', 'Yes, I get loud 🔊', 'd1'), opt('🤫 I keep it quiet', 'I keep it quiet 🤫', 'd2'), opt('🌗 Both', 'Both 🌗', 'd3')),
          label('d1'), ...T('v', 'loud is a good place to put feelings'), go('moon'),
          label('d2'), ...T('v', 'quiet is brave too'), go('moon'),
          label('d3'), ...T('v', 'both. me too', 'loud inside, quiet outside'), go('moon'),
          label('moon'),
          say('v', 'one small mission: look at the moon tonight'),
          ask(opt('🌙 I will', 'I will 🌙', 'm1'), opt('☁️ Too cloudy', 'Too cloudy ☁️', 'm2')),
          label('m1'), ...T('v', 'good. i will look too', 'we will be looking at the same thing'), go('fin'),
          label('m2'), ...T('v', 'then imagine it', 'it counts. i do that a lot'), go('fin'),
          say('v', 'also. the moon thing from the first day. i asked the moon to look after you this week. it said yes'),
          label('fin'), say('v', 'goodnight, {name}. (or good morning. or good afternoon.)'), stick('v', 'scarf'), END ], '18:00'),

        sc('color', '2026-12-31', [
          say('v', 'if this year were a color, what color would it be?'),
          ask(opt('💙 Blue', 'Blue 💙', 'a'), opt('💛 Gold', 'Gold 💛', 'b'), opt('💜 Purple', 'Purple 💜', 'c'), opt('🤍 White', 'White 🤍', 'd')),
          label('a'), ...T('v', 'blue. calm with a little sadness in it', 'i like it'), go('z'),
          label('b'), ...T('v', 'gold. a warm lamp kind of year'), go('z'),
          label('c'), ...T('v', 'purple. i purple you'), go('z'),
          label('d'), ...T('v', 'white. like snow. a fresh page'), go('z'),
          label('z'), ...T('v', 'mine is indigo', 'i do not know why. it just is', 'happy almost new year'), END ], '23:00'),
        sc('hello', '2026-12-21', [
          ...T('v', 'hi {name}'),
          ...Qs('v', 'random question: if snow had a flavor, what would it be?', [['🍦 Vanilla', 'Vanilla 🍦', ['vanilla. soft and a little shy. yes']], ['🌿 Mint', 'Mint 🌿', ['mint. cold on the tongue, warm in the heart']], ['🤫 Silence', 'Silence 🤫', ['that is the best flavor. i had it once']], ['☕ Hot cocoa', 'Hot cocoa ☕', ['that is cheating. i love it']]]), END ], '22:00'),
        sc('game', '2026-12-22', [
          ...T('v', 'game. i send emojis. you guess the song'),
          ...Qs('v', '❄️🐻', [['🐻 Winter Bear', 'Winter Bear 🐻', ['yes. you know my songs', 'i am emotional']], ['🌨️ Snow Flower', 'Snow Flower 🌨️', ['close. snow, but i am a bear in this one']], ['🎄 Christmas Tree', 'Christmas Tree 🎄', ['no. but also yes. the tree is nearby']]]),
          ...Qs('v', '🌅❄️➡️', [['🌅 Winter Ahead', 'Winter Ahead 🌅', ['correct. you are good at this']], ['🌨️ Snow Flower', 'Snow Flower 🌨️', ['the sun is going the other way. try again later']], ['🎄 Christmas Tree', 'Christmas Tree 🎄', ['the tree is not that sunny. but good guess']]]),
          clue('v', 'okay. a real clue. the plan was asked for a long time ago. and kept secret from you', 'c6'), END ], '23:30')
      ] },
      levi: { type: 'dm', with: 'levi', secret: true, pinned: true, scenes: [   // from the person who made this
        sc('xmas', '2026-12-25', [
          ...T('levi', 'Merry Christmas, Mae ji 🎄', 'I am your Christmas gift, haha', 'make sure to love yourself and be happy', 'and my gift for you is this: always a dear friend that you can count on', 'every day. every year', "I'll be there for you", "now let's celebrate it!!!"),
          stick('levi', 'santa'), END ], '09:00'),
        sc('ny', '2027-01-01', [
          ...T('levi', 'Happy New Year, Mae ji 🎉'), say('levi', 'i made you something. open it when you are ready'),
          { type: 'say', who: 'levi', letter: true }, END ], '00:00')
      ] },
      jungkook: { type: 'dm', with: 'jungkook', scenes: [   // "Snack Challenge"
        /* ===== DAY 7 · Dec 26 · Snack contest + Closer to You ===== */
        sc('d7', '2026-12-26', [
          ...T('jungkook', '{name}!!!', 'it is the day after christmas and i am still full', 'but i am also hungry', 'this is the paradox'),
          W('seat:jungkook', say('jungkook', 'also: you sat next to me. best day of my life. (second best, after the cookie)')),
          W('first:jungkook', say('jungkook', 'and you gave me the first cookie. i have not recovered')),
          say('jungkook', 'the contest is coming. pick your category'),
          ask(opt('🌶️ Spicy', 'Spicy 🌶️', 'a', 'contest:spicy'), opt('🍬 Sweet', 'Sweet 🍬', 'b', 'contest:sweet'), opt('🥨 Crunchy', 'Crunchy 🥨', 'c', 'contest:crunch'), opt('🎲 Chaos', 'Chaos 🎲', 'd', 'contest:chaos')),
          label('a'), ...T('jungkook', 'spicy. you are brave', 'i will cry and win'), go('night'),
          label('b'), ...T('jungkook', 'sweet. dangerous. i accept'), go('night'),
          label('c'), ...T('jungkook', 'crunchy!! the loudest category', 'jin-hyung will hear us from the kitchen'), go('night'),
          label('d'), ...T('jungkook', 'CHAOS. i LOVE it', 'no rules. just snacks'), go('night'),
          label('night'),
          ...T('jungkook', 'okay serious for a second', 'i am standing in front of the fridge', 'i am not hungry. i am just looking', 'okay i am hungry', 'also i keep replaying closer to you', 'not literally. the song'),
          say('jungkook', 'do you have a favorite part?'),
          ask(opt('🎶 The beginning', 'The beginning 🎶', 'm1'), opt('💫 The feeling in the middle', 'The feeling in the middle 💫', 'm2'), opt('🌙 The ending', 'The ending 🌙', 'm3'), opt('💜 All of it', 'All of it 💜', 'm4')),
          label('m1'), ...T('jungkook', 'the beginning. like opening a door slowly', 'i love that you pick the quiet part'), go('fin'),
          label('m2'), ...T('jungkook', 'the middle. where it gets close', 'that is my favorite too. do not tell anyone'), go('fin'),
          label('m3'), ...T('jungkook', 'the ending. where it settles', 'you listen all the way through. respect'), go('fin'),
          label('m4'), ...T('jungkook', 'ALL OF IT. correct', 'fight me. (with snacks)'), go('fin'),
          label('fin'),
          ...T('jungkook', 'okay. the contest starts on the 29th', 'train. eat well. i will be ready', '(i will lose. but i will be ready)'),
          clue('jungkook', 'last clue from me: the plan came from someone who thinks you are really, really important. we just helped', 'c7'), stick('jungkook', 'snack'), END ], '20:00'),

        sc('ny', '2027-01-01', [...T('jungkook', 'HAPPY NEW YEAR {name}!!', 'new year, new snacks', 'okay serious for one second', 'i am really glad you are here', 'ok back to snacks'), END ]),
        sc('hello', '2026-12-20', [
          ...T('jungkook', '{name}!!!', 'i challenge you', 'to a snack contest', 'winner picks the next movie'),
          W('seat:jungkook', say('jungkook', 'also you chose me for dinner so i am extra motivated')),
          ...Qs('jungkook', 'do you accept?', [['😤 Accepted', 'Accepted 😤', ['YES. i love the confidence', 'i will still win']], ['🥲 I am scared', 'I am scared 🥲', ['good. fear makes snacks taste better', 'just kidding. i will be gentle']]]),
          say('jungkook', "i'm already hungry"), END ], '22:00'),
        sc('result', '2026-12-29', [
          say('jungkook', 'contest result'),
          W('contest:spicy', say('jungkook', 'category: spicy. i cried. you did not. i lost')), W('contest:sweet', say('jungkook', 'category: sweet. i ate too fast. you won with style')),
          W('contest:crunch', say('jungkook', 'category: crunchy. jin-hyung heard everything. i lost')), W('contest:chaos', say('jungkook', 'category: chaos. no rules. i lost anyway')),
          ...T('jungkook', 'do not tell anyone'),
          ...Qs('jungkook', 'the winner picks the next movie. what is it?', [['😂 Comedy', 'Comedy 😂', ['comedy. perfect for snacks']], ['💥 Action', 'Action 💥', ['action. i will provide the sound effects']], ['🧸 Animated', 'Animated 🧸', ['animated. soft and warm. yes']]]),
          say('jungkook', 'i will bring the snacks. all of them'), END ], '21:00'),
        sc('song', '2026-12-25', [
          say('jungkook', '{name}!! this one is mine'), say('jungkook', 'there is a fireplace. and a bunny. he is tired from christmas'),
          ask(opt('🐰 A bunny Santa?', 'A bunny Santa? 🐰', 'a'), opt('🎧 Play it', 'Play it 🎧', 'b')),
          label('a'), say('jungkook', 'do not ask. watch'), go('z'),
          label('b'), say('jungkook', 'ok ok ok. i am nervous. i will eat something'), go('z'),
          label('z'), song('jungkook', 'the_christmas_song'), say('jungkook', 'so?? how was it', { pause: 1200 }),
          ask(opt('🔥 The fire was so cozy', 'The fire was so cozy 🔥', 'r1'), opt('🐰 The bunny!!', 'The bunny!! 🐰', 'r2'), opt('🔁 Again', 'Again 🔁', 'r3')),
          label('r1'), say('jungkook', 'the fire is the best character'), go('f'),
          label('r2'), say('jungkook', 'his name is jjangguk. he is a professional chiller'), go('f'),
          label('r3'), say('jungkook', 'it lives in Moments. he never leaves'), go('f'),
          label('f'), stick('jungkook', 'snack'), END ], '21:00')
      ] }
    },

    /* stickers: placeholder emoji cards tagged by mood. Add your own image later with {img:'img/x.png'} */
    stickers: [
      { id: 'lol',     mood: 'laugh',   emoji: '😂', label: 'Dying' },
      { id: 'dad',     mood: 'laugh',   emoji: '🥁', label: 'Dad joke' },
      { id: 'love',    mood: 'heart',   emoji: '🥰', label: 'Love it' },
      { id: 'letter',  mood: 'heart',   emoji: '💌', label: 'For you' },
      { id: 'shock',   mood: 'shocked', emoji: '😱', label: 'No way' },
      { id: 'twist',   mood: 'shocked', emoji: '🫢', label: 'Plot twist' },
      { id: 'noodles', mood: 'hungry',  emoji: '🍜', label: 'Starving' },
      { id: 'snack',   mood: 'hungry',  emoji: '🍪', label: 'Snack time' },
      { id: 'scarf',   mood: 'cozy',    emoji: '🧣', label: 'So cozy' },
      { id: 'blanket', mood: 'cozy',    emoji: '😴', label: 'Nap mode' },
      { id: 'tree',    mood: 'festive', emoji: '🎄', label: 'Merry!' },
      { id: 'santa',   mood: 'festive', emoji: '🎅', label: 'Ho ho ho' }
    ],
    stickerReplies: {
      laugh: [seq(M('jungkook', 'i can hear this sticker 😭'), M('jhope', 'AHAHA same!! ㅋㅋㅋ')), seq(M('jimin', 'now i am laughing too'), M('suga', '...ok that was funny')), seq(M('jin', 'what do you call a sleeping bull?', 'a bulldozer'), M('suga', 'i hate that i smiled'))],
      heart: [seq(M('v', 'aww. we love you more'), M('jin', 'come eat. i am saying it with love')), seq(M('jimin', 'my heart 🥹'), M('rm', 'received with gratitude')), seq(M('jhope', 'LOVE RECEIVED!! ahaha'), M('jungkook', 'ok now i am blushing'))],
      shocked: [seq(M('jhope', 'WHAT?? what did i miss?? ahaha'), M('jungkook', 'tell us everything')), seq(M('rm', 'should i be worried?'), M('v', 'i am screaming. quietly. like snow')), seq(M('jin', 'did somebody burn something', 'it was not me'), M('suga', 'it was you'))],
      hungry: [seq(M('jin', 'say no more. kitchen is open'), M('jungkook', 'i will set the table!!')), seq(M('jimin', 'same!! ramen at midnight?'), M('suga', 'i will bring it. do not tell jin')), seq(M('jungkook', 'FINALLY someone who gets it', 'what are we eating'), M('rm', 'you ate 20 minutes ago'))],
      cozy: [seq(M('suga', 'finally, someone who understands'), M('jimin', 'blankets, tea, and this chat')), seq(M('v', 'cozy mode: on'), M('jhope', 'i will bring the hot chocolate!!')), seq(M('rm', 'a good blanket might be the most underrated invention'), M('jin', 'i am sending a blanket and soup'))],
      festive: [seq(M('jhope', 'HO HO HOOOO 🎅 ahaha'), M('jin', 'the star is ready. is everyone else?')), seq(M('jimin', 'it feels like Christmas now 🎄'), M('v', 'play the music!!')), seq(M('suga', 'ok. fine. merry christmas'), M('jhope', 'HE SAID IT ㅋㅋㅋ'))]
    },
    dmSticker: {
      rm: ['i like that one. i am saving it somewhere. i will lose it.', 'a good sticker. thank you'],
      jin: ['a sticker worthy of worldwide handsome', 'ahaha i love it. send more'],
      suga: ['ok. fair', '...good one'],
      jhope: ['AHAHA i love that one!!', 'ㅋㅋㅋ you made my day'],
      jimin: ['aww 🥹 i love it', 'you are so sweet'],
      v: ['this sticker has a lot of feelings in it', 'i will think about it for the next hour'],
      jungkook: ['HAHA that is so good', 'okay i need to send one back']
    },

    polls: {
      tree: { q: 'Christmas tree: real or fake?', options: ['Real 🌲', 'Fake 🎄', 'The inflatable reindeer 🦌'], votes: [3, 3, 1], react: {
        0: seq(M('jin', 'REAL. the smell. the drama. the needles everywhere'), M('suga', '...fine')),
        1: seq(M('suga', 'finally. peace'), M('jin', 'i feel betrayed. in my own chat')),
        2: seq(M('jin', 'THE REINDEER GETS A VOTE'), M('jhope', 'ahaha ㅋㅋㅋ it is looking at us right now')) } },
      movie: { q: 'Movie night pick?', options: ['Cozy classic 🎞️', 'Something funny 😂', 'Animated and warm 🧸'], votes: [2, 3, 2], react: {
        0: seq(M('rm', 'a quiet classic. i will probably fall asleep'), M('jimin', 'i will cover you with a blanket')),
        1: seq(M('jhope', 'FUNNY!! ahaha good call'), M('jungkook', 'i will bring snacks. all of them')),
        2: seq(M('v', 'animated and warm. like a lamp that is also a movie'), M('suga', 'ok. i like this one')) } }
    },
    quizzes: { snack: { results: {
      jin: seq(M('jin', 'you are... ME. a host with dramatic energy 🍲', 'obviously correct'), M('jhope', 'ahaha it fits so well')),
      jungkook: seq(M('jungkook', 'YOU ARE ME. chaotic snack energy 🍜'), M('jimin', 'oh no. there are two of them now')),
      jimin: seq(M('jimin', 'you are... me?? 🥹 warm, sharing, a little sweet'), M('v', 'that is the nicest result')),
      suga: seq(M('suga', 'you are me. quiet, comfortable, nap-adjacent'), M('rm', 'that is the most peaceful result')),
      _: seq(M('rm', 'a perfect tie. a mysterious snack personality'), M('jhope', 'ahaha the quiz broke')) } } },
    cards: { countdown: { title: 'Countdown to the new year' }, recap: { title: 'Your season with us' } },
    letter: { lines: ['Happy New Year, Mae ji.', 'Another year again with you, and you are still the best person in my life.', 'I love to keep going forward with you.', 'You are the best.'] },

    /* Moments: little posts that appear on their dates. art = emoji on a colored card (swap for images later) */
    moments: [
      MO('m1', '2026-12-20', 'jin', '🥟', 'dumplings for the group photo. hands off, jungkook.', [L('jungkook', 'too late'), L('jimin', 'hyung 😂')]),
      MO('m2', '2026-12-21', 'v', '🌙', 'a street lamp. i have thoughts about it', [L('rm', 'share the thoughts'), L('v', 'later. they are still forming')]),
      MO('m3', '2026-12-22', 'jimin', '🍪', 'cookie testing. quality control is serious work', [L('jin', 'do not eat the batch'), L('jungkook', 'too late')]),
      MO('m4', '2026-12-23', 'rm', '🔑', 'looking for my keys. found a receipt from 2019', [L('suga', 'keys are in your coat'), L('rm', '...they were')]),
      MO('m5', '2026-12-24', 'jhope', '🦌', 'the reindeer is on top of the tree. do not ask ahaha', [L('jin', 'it chose the spot itself')]),
      MO('m6', '2026-12-25', 'suga', '🧦', 'socks. you know the rest', [L('jungkook', 'NOT AGAIN'), L('jimin', 'warm socks are nice 🥹')]),
      MO('m7', '2026-12-26', 'jungkook', '🍜', 'it is 2am. the fridge is open. send help', [L('jin', 'close the fridge'), L('jungkook', 'i cannot')]),
      MO('m8', '2026-12-28', 'jimin', '❄️', 'first real snow here. quiet and soft', [L('v', 'it hums'), L('jhope', 'send photos!!')]),
      MO('m9', '2026-12-30', 'v', '🎷', 'jazz for the last days of the year', [L('suga', 'send me the playlist')]),
      MO('m10', '2026-12-31', 'jhope', '🎆', 'COUNTDOWN SOON ahaha', [L('jungkook', 'i am ready. i have snacks')], '12:00'),
      Object.assign(MO('ms2', '2026-12-25', 'jimin', '🐥', 'christmas love, decorated by the chick. press play', [L('jungkook', 'the chick is the real star')], '20:00'), { song: 'christmas_love' }),
      Object.assign(MO('ms3', '2026-12-25', 'jungkook', '🔥', 'the fireplace one. the bunny is chilling', [L('jimin', 'he looks so comfortable')], '21:00'), { song: 'the_christmas_song' }),
      Object.assign(MO('ms1', '2026-12-25', 'jimin', '❄️', 'our song for you, {name}. press play, turn the volume up', [L('jungkook', 'we made the snow globe. you can watch it any time')], '09:00'), { song: 'mistletoe' }),
      MO('m11', '2027-01-01', 'rm', '🌅', 'a new page. let us write it kindly', [L('jimin', 'together 🥹')])
    ],

        /* ---- the 13 daily episodes shown on the home screen (placeholders: each points at an existing scene; episodes get rewritten next) ---- */
    days: [
      { date: '2026-12-20', thread: 'group', scene: 'd1', title: 'Welcome, {name}', teaser: 'The group just noticed you came online. Act normal, everyone.' },
      { date: '2026-12-21', thread: 'jin', scene: 'd2', title: 'Kitchen Diaries', teaser: 'Jin has a serious question about food. And a joke.' },
      { date: '2026-12-22', thread: 'group', scene: 'd3', title: 'Cookie day', teaser: 'Jimin wants cookies. Jin wants control of the kitchen. You decide who gets the first one.' },
      { date: '2026-12-23', thread: 'jhope', scene: 'd4', title: 'A check-in', teaser: 'J-Hope wants to know how your heart is today.' },
      { date: '2026-12-24', thread: 'group', scene: 'd5', title: 'Christmas Eve', teaser: 'The tree is up. Kind of. Choose an ornament.' },
      { date: '2026-12-25', thread: 'group', scene: 'd6', title: 'Merry Christmas', teaser: 'Dinner, gifts, and a message from all seven of us.' },
      { date: '2026-12-26', thread: 'jungkook', scene: 'd7', title: 'The snack contest', teaser: 'Jungkook is standing in front of the fridge again.' },
      { date: '2026-12-27', thread: 'v', scene: 'd8', title: 'Winter night', teaser: 'V is awake and thinking about music.' },
      { date: '2026-12-28', thread: 'jimin', scene: 'd9', title: 'The small things', teaser: 'Jimin has a few gentle questions for you.' },
      { date: '2026-12-29', thread: 'group', scene: 'd10', title: 'Snack energy quiz', teaser: 'Which member’s snack energy are you?' },
      { date: '2026-12-30', thread: 'jin', scene: 'd11', title: 'Leftovers', teaser: 'There is a virtual box with your name on it.' },
      { date: '2026-12-31', thread: 'group', scene: 'd12', title: 'The last night', teaser: 'Your word for the year, and one good thing from it.' },
      { date: '2027-01-01', thread: 'group', scene: 'd13', title: 'A new year', teaser: 'Happy New Year, from all of us. And a note each.' }
    ],
    /* looks that switch on by date (see style.css). title/sub appear on the opening splash */
    themes: [
      { id: 'eve', date: '2026-12-24', sub: 'Tomorrow is a surprise', title: 'Christmas Eve' },
      { id: 'xmas', from: '2026-12-25', to: '2026-12-31', sub: 'It’s here', title: 'Merry Christmas' },
      { id: 'ny', date: '2027-01-01', sub: 'Tap anywhere ✨', title: 'Happy New Year, Mae ji', fireworks: true, button: 'Open my messages' }
    ],
    /* the big note shown after she closes the letter (and from the 💜 Final note button on Jan 1) */
    finale: { sub: 'Happy New Year', title: 'Mae ji 💜', lines: ['Thank you for going through all of this.', 'I hope you love it.', 'Lots and lots of love, and so much happiness.', 'You are never alone. We all love you.'], sign: '— {from}' },

    /* ---- songs: you add the audio files yourself (see notes). scene = which animation in scenes.js; duration = fallback seconds ---- */
    songs: {
      mistletoe: { title: 'Mistletoe', by: 'Jimin & Jungkook', audioSrc: 'audio/mistletoe.mp3', duration: 194, scene: 'globe', note: 'Merry Christmas,\nMae 💜' },
      christmas_love: { title: 'Christmas Love', by: 'Jimin', audioSrc: 'audio/christmas_love.mp3', duration: 198, scene: 'tree', note: 'Merry Christmas,\nMae 💜' },
      the_christmas_song: { title: 'The Christmas Song', by: 'Jungkook', audioSrc: 'audio/the_christmas_song.mp3', duration: 200, scene: 'fireplace', note: 'Merry Christmas,\nMae 💜' }
    },

    voices: VO
  };
})();
