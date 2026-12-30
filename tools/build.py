"""Builds build/web/index.html (one page for a browser) and build/app (the files that go inside the Android app)."""
import glob, json, os, re, shutil
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
read = lambda f: open(f, encoding='utf-8').read()
rules = re.sub(r"\nif \(typeof module.*", "", read('game/rules.js'))
page = read('game/index.src.html').replace('/*CSS*/', read('game/game.css')).replace('/*RULES*/', rules).replace('/*GAME*/', read('game/game.js'))
# Phones with an old Android WebView can't read these, and one of them stops the whole script.
too_new = re.search(r"\?\?=|\|\|=|&&=|\.at\(|\.replaceAll\(|\.findLast|structuredClone|Object\.hasOwn", page)
if too_new:
    raise SystemExit('too new for older phones: ' + too_new.group())
web_fonts = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500&family=Syne:wght@700&display=swap">'
app_fonts = '<style>@font-face{font-family:"Space Grotesk";src:url(SpaceGrotesk-Medium.ttf)}@font-face{font-family:Syne;src:url(Syne-Bold.ttf)}</style>'

# The browser version is one page, so it carries the level files inside it. The app opens them one by one.
files = ',\n'.join(json.dumps(f) + ': ' + json.dumps(json.load(open(f, encoding='utf-8')), separators=(',', ':')).replace('<', '\\u003c') for f in sorted(glob.glob('levels/*.json')))
os.makedirs('build/web', exist_ok=True)
open('build/web/index.html', 'w', encoding='utf-8').write(page.replace('<!--FONTS-->', web_fonts).replace('<script>', '<script>window.LEVEL_FILES = {\n' + files + '\n};</script>\n<script>', 1))

os.makedirs('build/app', exist_ok=True)
open('build/app/index.html', 'w', encoding='utf-8').write(page.replace('<!--FONTS-->', app_fonts))
for f in glob.glob('game/fonts/*.ttf'):
    shutil.copy(f, 'build/app')
shutil.copytree('levels', 'build/app/levels', dirs_exist_ok=True)
