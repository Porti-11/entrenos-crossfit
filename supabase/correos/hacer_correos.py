# Genera los correos de Wodia (en español) para Supabase Auth.
import json, os, html
LOGO = 'https://porti-11.github.io/entrenos-crossfit/icons/icon-192.png'
def page(title, text, button=None, note='', code=None):
    btn = ('<p style="text-align:center;margin:0 0 22px"><a href="{{ .ConfirmationURL }}" '
           'style="display:inline-block;background:#e8540f;color:#ffffff;text-decoration:none;font-weight:700;font-size:16px;padding:14px 24px;border-radius:10px">'
           + button + '</a></p>') if button else ''
    cod = ('<p style="text-align:center;margin:0 0 22px"><span style="display:inline-block;font-size:30px;font-weight:800;letter-spacing:.18em;'
           'background:#f3eee6;padding:12px 18px;border-radius:10px">' + code + '</span></p>') if code else ''
    return ('<div style="background:#faf7f2;padding:24px 12px;font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,Helvetica,Arial,sans-serif;color:#1b1c1e">'
            '<div style="max-width:480px;margin:0 auto;background:#ffffff;border:1px solid #ece6dc;border-radius:14px;padding:28px 24px">'
            '<div style="text-align:center;margin:0 0 18px"><img src="' + LOGO + '" width="56" height="56" alt="Wodia" style="border-radius:12px">'
            '<div style="font-weight:800;letter-spacing:.1em;font-size:18px;margin-top:6px">WODIA</div></div>'
            '<h1 style="font-size:21px;line-height:1.25;margin:0 0 12px">' + title + '</h1>'
            '<p style="font-size:15px;line-height:1.55;margin:0 0 22px">' + text + '</p>'
            + btn + cod +
            ('<p style="font-size:13px;line-height:1.5;color:#6b6b6b;margin:0">' + note + '</p>' if note else '') +
            '</div><p style="text-align:center;font-size:12px;color:#8a8a8a;margin:14px 0 0">Wodia · Box Training</p></div>')
C = {
  'confirmation': ('Confirma tu cuenta de Wodia', page('¡Bienvenido a Wodia!',
      'Toca el botón para confirmar tu correo y activar tu cuenta.', 'Confirmar mi cuenta',
      'Si tienes Wodia instalada en el móvil, después de confirmar entra en la app con tu correo y tu contraseña.<br><br>Si no te has registrado en Wodia, ignora este correo.')),
  'recovery': ('Cambia tu contraseña de Wodia', page('Cambia tu contraseña',
      'Has pedido cambiar la contraseña de tu cuenta de Wodia. Toca el botón y pon una nueva.', 'Poner contraseña nueva',
      'El enlace caduca en 1 hora y solo sirve una vez. Si no lo has pedido tú, ignora este correo: tu contraseña no cambia.')),
  'magic_link': ('Tu enlace para entrar en Wodia', page('Entra en Wodia',
      'Toca el botón para entrar en tu cuenta.', 'Entrar en Wodia',
      'El enlace caduca en 1 hora y solo sirve una vez. Si no lo has pedido tú, ignora este correo.')),
  'email_change': ('Confirma tu nuevo correo en Wodia', page('Confirma tu nuevo correo',
      'Toca el botón para usar <b>{{ .NewEmail }}</b> como tu correo en Wodia.', 'Confirmar correo',
      'Si no lo has pedido tú, ignora este correo.')),
  'invite': ('Te han invitado a Wodia', page('Te han invitado a Wodia',
      'Toca el botón para crear tu cuenta y empezar a usar Wodia.', 'Aceptar la invitación')),
  'reauthentication': ('{{ .Token }} es tu código de Wodia', page('Tu código de Wodia',
      'Escribe este código en la app para confirmar que eres tú.', None,
      'Caduca enseguida. Si no lo has pedido tú, ignora este correo.', code='{{ .Token }}')),
}
def payload():
    p = {}
    for k, (subj, body) in C.items():
        p['mailer_subjects_' + k] = subj
        p['mailer_templates_' + k + '_content'] = body
    return p
if __name__ == '__main__':
    d = os.path.dirname(os.path.abspath(__file__))
    json.dump(payload(), open(os.path.join(d, 'correos.json'), 'w'), ensure_ascii=False, indent=1)
    demo = {'{{ .ConfirmationURL }}': 'https://porti-11.github.io/entrenos-crossfit/#ejemplo', '{{ .NewEmail }}': 'ana@ejemplo.com', '{{ .Token }}': '48213907'}
    for k, (subj, body) in C.items():
        b = body
        for a, z in demo.items(): b = b.replace(a, z)
        open(os.path.join(d, 'vista_' + k + '.html'), 'w').write('<!doctype html><meta charset="utf-8"><title>' + html.escape(subj) + '</title><body style="margin:0">' + b)
    print('ok', len(C))
