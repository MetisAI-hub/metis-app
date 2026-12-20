"""Builds the Metis website pages from shared parts.
Run: python3 website-build/build.py   (writes into website/)"""
from pathlib import Path
R = Path(__file__).resolve().parent
OUT = R.parent / 'website'
part = lambda n: (R / n).read_text()
sec = lambda n: (R / 'sections' / f'{n}.html').read_text()

APP = [('how-it-works', 'How it works', 'A round in Agon, the verdict and the seven-stage method.'),
       ('drills', 'Drills', 'Ten drills for every hard moment in a sale.'),
       ('playbook', 'Playbook', 'The principles behind every line, and what Metis never coaches.'),
       ('ladder', 'Ladder', 'Rank by training. Your corner man keeps you honest.')]

PAGES = {
 'index':        ('Metis: the AI sparring partner for salespeople', None, ['hero', 'bot', 'explore', 'price', 'get']),
 'how-it-works': ('How Metis works', 'how-it-works', ['round', 'method', 'get']),
 'drills':       ('Drills | Metis', 'drills', ['drills', 'get']),
 'playbook':     ('Playbook | Metis', 'playbook', ['book', 'never', 'get']),
 'ladder':       ('The Ladder | Metis', 'ladder', ['ladder', 'get']),
 'faq':          ('FAQ | Metis', 'faq', ['faq', 'get']),
}

def href(p): return './' if p == 'index' else f'{p}.html'

def cur(p, me): return ' aria-current="page"' if p == me else ''

def header(me):
    drop = ''.join(f'<a href="{href(p)}"{cur(p, me)}><b>{t}</b><span>{d}</span></a>' for p, t, d in APP)
    allinks = drop + f'<a href="index.html#price"><b>Pricing</b><span>A$15 a week. One plan.</span></a><a href="faq.html"{cur("faq", me)}><b>FAQ</b><span>Straight answers.</span></a>'
    return f'''<header class="top">
 <div class="bar">
  <a class="logo" href="./" aria-label="Metis home"><svg aria-hidden="true"><use href="#needle"/></svg>METIS</a>
  <nav class="links" aria-label="Main">
   <details class="menu"><summary>The app</summary><div class="drop">{drop}</div></details>
   <a href="index.html#price">Pricing</a>
   <a href="faq.html"{cur("faq", me)}>FAQ</a>
  </nav>
  <details class="menu burger"><summary aria-label="Menu"><i></i></summary><div class="drop">{allinks}</div></details>
  <a class="btn sm" href="#get">Get Metis</a>
 </div>
</header>'''

def explore():
    cards = ''.join(f'<a href="{href(p)}"><b>{t}</b><span>{d}</span><i>See {t.lower()}</i></a>' for p, t, d in APP)
    return f'''<section class="band" id="explore">
 <div class="in">
  <h2>Inside Metis</h2>
  <p class="lede">Train in Agon. Learn it in the Playbook. Prove it on the Ladder.</p>
  <div class="explore">{cards}</div>
 </div>
</section>
'''

head = part('head.html')
for page, (title, me, parts) in PAGES.items():
    h = head.replace('<title>Metis: the AI sparring partner for salespeople</title>', f'<title>{title}</title>')
    url = 'https://metissales.com/' + ('' if page == 'index' else page)
    h = h.replace('<link rel="canonical" href="https://metissales.com/">', f'<link rel="canonical" href="{url}">')
    h = h.replace('<meta property="og:url" content="https://metissales.com/">', f'<meta property="og:url" content="{url}">')
    body = ''.join(explore() if s == 'explore' else sec(s) for s in parts)
    if page != 'index':
        body = body.replace('<section class="band', '<section class="band lead', 1)
    html = f'''{h}
<link rel="stylesheet" href="styles.css">
</head>
<body>

{part('symbol.html')}

{header(me)}

<main id="top">

{body}
</main>

{part('footer.html')}

<script src="site.js"></script>
</body>
</html>
'''
    (OUT / f'{page}.html').write_text(html)
    print('wrote', page)
