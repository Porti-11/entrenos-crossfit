# Pasa los textos legales (exportados del documento en markdown) a legal.js, que la app enseña en «Textos legales»
import re, json, sys, html
src = open(sys.argv[1]).read().split('\n')
VER = sys.argv[2]
def inline(s):
    s = s.replace('\\[', '\ue000').replace('\\]', '\ue001')   # corchetes escapados: huecos como [NIF], no enlaces
    s = re.sub(r'\\([*_#.+!>()`-])', r'\1', s)
    s = html.escape(s, quote=False)
    s = re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', s)
    s = re.sub(r'\[([^\]]+)\]\((https?://[^)\s]+)\)', lambda m: '<a href="%s" target="_blank" rel="noopener">%s</a>' % (m.group(2), m.group(1)), s)
    return s.replace('\ue000', '[').replace('\ue001', ']')
docs = {}; cur = None; i = 0
KEYS = {'1. Aviso legal': ('aviso', 'Aviso legal'), '2. Política de privacidad': ('privacidad', 'Política de privacidad'), '3. Condiciones de uso': ('condiciones', 'Condiciones de uso'), '3. Términos y condiciones': ('condiciones', 'Términos y condiciones'), '4. Contrato para boxes': ('contrato', 'Contrato para boxes')}
while i < len(src):
    l = src[i].rstrip()
    if l.startswith('## '):
        k = l[3:].strip()
        cur = KEYS.get(k)
        if cur: docs[cur[0]] = {'t': cur[1], 'b': []}
        i += 1; continue
    if not cur: i += 1; continue
    B = docs[cur[0]]['b']
    if not l.strip(): i += 1; continue
    if l.startswith('### '): B.append(['h', inline(l[4:].strip())]); i += 1; continue
    if l.startswith('|'):
        rows = []
        while i < len(src) and src[i].startswith('|'):
            cells = [c.strip() for c in src[i].strip().strip('|').split('|')]
            if not all(re.fullmatch(r':?-{3,}:?', c) for c in cells): rows.append([inline(c) for c in cells])
            i += 1
        B.append(['tb', rows]); continue
    if re.match(r'^[-*] ', l):
        it = []
        while i < len(src) and re.match(r'^[-*] ', src[i]): it.append(inline(src[i][2:].strip())); i += 1
        B.append(['ul', it]); continue
    if re.match(r'^\d+\. ', l):
        it = []
        while i < len(src) and re.match(r'^\d+\. ', src[i]): it.append(inline(re.sub(r'^\d+\. ', '', src[i]).strip())); i += 1
        B.append(['ol', it]); continue
    if l.startswith('>'): B.append(['q', inline(l.lstrip('> ').strip())]); i += 1; continue
    B.append(['p', inline(l.strip())]); i += 1
assert set(docs) == {'aviso', 'privacidad', 'condiciones', 'contrato'}, docs.keys()
out = '/* Textos legales de Wodia (versión ' + VER + '). Se generan con tools/legal_md2js.py desde el documento «Textos legales». */\nwindow.WODIA_LEGAL = ' + json.dumps({'ver': VER, 'docs': docs}, ensure_ascii=False, indent=0) + ';\n'
open('legal.js', 'w').write(out)
print({k: len(v['b']) for k, v in docs.items()}, len(out))
