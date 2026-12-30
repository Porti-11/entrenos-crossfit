# Genera la app instalable en dist/ con el mismo código que la página de Claude
import shutil, time, os
t = open('appsrc/app.html').read()
def put(tag, fn):
    global t
    t = t.replace('/*%s*/' % tag, '\n'.join(open(f).read() for f in (fn if isinstance(fn, list) else [fn])).replace('</script', '<\\/script'))
for tag, fn in [('CSS', 'style.css'), ('ENGINE', 'engine.js'), ('EX', ['ex.js', 'catalogo.js', 'dib1.js', 'dib2.js', 'dib3.js', 'dib4.js', 'dib5.js', 'entradas.js', 'legal.js', 'azar.js']), ('APP', 'app.js')]: put(tag, fn)
# Servicio en internet (Supabase): dirección y clave pública. Sin esto la app funciona igual, sin la pestaña «Box».
import json
cloud = None
if os.environ.get('CLOUD_OFF'): cloud = None
elif os.environ.get('CLOUD_URL'): cloud = {'url': os.environ['CLOUD_URL'], 'key': os.environ.get('CLOUD_KEY', ''), 'vapid': os.environ.get('CLOUD_VAPID', '')}
elif os.path.exists('appsrc/cloud.json'): cloud = json.load(open('appsrc/cloud.json'))
assert t.count('window.CF_APP = true;') == 1
t = t.replace('window.CF_APP = true;', 'window.CF_APP = true; window.WODIA_CLOUD = %s; window.WODIA_LEGAL_ON = %s;' % (json.dumps(cloud), 'true' if os.environ.get('LEGAL_ON') else 'false'))
OUT = os.environ.get('OUT', 'dist')
os.makedirs(OUT + '/icons', exist_ok=True)
for _n in os.listdir('appsrc/icons'): shutil.copy('appsrc/icons/' + _n, OUT + '/icons/' + _n)
os.makedirs(OUT + '/fonts', exist_ok=True)
for _n in os.listdir('appsrc/fonts'): shutil.copy('appsrc/fonts/' + _n, OUT + '/fonts/' + _n)
open(OUT + '/index.html', 'w').write(t)
ver = time.strftime('%Y%m%d-%H%M%S')
open(OUT + '/sw.js', 'w').write(open('appsrc/sw.js').read().replace('__VERSION__', ver))
shutil.copy('appsrc/manifest.webmanifest', OUT + '/manifest.webmanifest')
open(OUT + '/.nojekyll', 'w').write('')
open(OUT + '/README.md', 'w').write('# Wodia · Box Training\n\nWeb app instalable (diario de entrenos del box). Los entrenos se guardan en el dispositivo de quien la usa y, si entra con su correo, en su cuenta. Este repositorio contiene únicamente la app.\n')
print(OUT, 'listo, versión', ver, len(t), 'bytes')
