# Genera la app instalable en dist/ con el mismo código que la página de Claude
import shutil, time, os
t = open('appsrc/app.html').read()
def put(tag, fn):
    global t
    t = t.replace('/*%s*/' % tag, open(fn).read().replace('</script', '<\\/script'))
for tag, fn in [('CSS', 'style.css'), ('ENGINE', 'engine.js'), ('EX', 'ex.js'), ('APP', 'app.js')]: put(tag, fn)
OUT = os.environ.get('OUT', 'dist')
os.makedirs(OUT + '/icons', exist_ok=True)
for _n in os.listdir('appsrc/icons'): shutil.copy('appsrc/icons/' + _n, OUT + '/icons/' + _n)
open(OUT + '/index.html', 'w').write(t)
ver = time.strftime('%Y%m%d-%H%M%S')
open(OUT + '/sw.js', 'w').write(open('appsrc/sw.js').read().replace('__VERSION__', ver))
shutil.copy('appsrc/manifest.webmanifest', OUT + '/manifest.webmanifest')
open(OUT + '/.nojekyll', 'w').write('')
open(OUT + '/README.md', 'w').write('# Wodia · Box Training\n\nWeb app instalable (diario de entrenos del box). Los entrenos se guardan solo en el dispositivo de quien la usa; este repositorio contiene únicamente la app.\n')
print(OUT, 'listo, versión', ver, len(t), 'bytes')
