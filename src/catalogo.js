/* Catálogo de ejercicios: nivel, material, músculos, cómo se hace, progresiones (familias) y escalados.
   Los ejercicios sin fotogramas salen «sin dibujo» hasta que se dibujen. */
(function (Fig) {
  'use strict';
  var byId = {};
  Fig.LIB.forEach(function (e) { byId[e.id] = e; });
  function addAlso(e, also) { if (!also || !also.length) return; e.also = (e.also || []).slice(); also.forEach(function (c) { if (c !== e.cat && e.also.indexOf(c) < 0) e.also.push(c); }); }
  // I(id, nivel 1-4, material, músculos, cómo se hace (si no tenía), también en otras categorías)
  function I(id, nv, mat, mus, tip, also) {
    var e = byId[id]; if (!e) return;
    e.nv = nv; e.mat = mat; e.mus = mus;
    if (tip && !e.tip) e.tip = tip;
    addAlso(e, also);
  }
  // E(id, nombre, categoría, nivel, material, músculos, cómo se hace, otros nombres, también en)
  function E(id, n, cat, nv, mat, mus, tip, alias, also) {
    if (byId[id]) { I(id, nv, mat, mus, tip, also); return; }
    var e = { id: id, n: n, cat: cat, nv: nv, mat: mat, mus: mus, tip: tip, alias: alias || [], lab: [], f: [] };
    addAlso(e, also);
    Fig.LIB.push(e); byId[id] = e;
  }
  Fig.catI = I; Fig.catE = E; Fig.catById = byId;

  /* ---------- ejercicios que ya tenían dibujo ---------- */
  I('sentadilla-al-aire', 1, 'Sin material', 'Cuádriceps y glúteos, aductores, core', '', ['fun']);
  I('burpee', 1, 'Sin material', 'Pecho y piernas, hombro, tríceps, core', '', ['fun']);
  I('flexion', 1, 'Sin material', 'Pecho, tríceps, hombro', '', ['pmp']);
  I('dominada', 2, 'Barra de dominadas', 'Dorsal, bíceps, espalda, antebrazo');
  I('toes-to-bar', 3, 'Barra de dominadas', 'Abdomen, flexores de cadera, dorsal, agarre', '', ['cor']);
  I('abdominal', 1, 'AbMat o esterilla', 'Abdomen, flexores de cadera', '', ['cor']);
  I('plancha', 1, 'Sin material', 'Abdomen, oblicuos, hombro, glúteos', '', ['cor', 'pmp']);
  I('escaladores', 1, 'Sin material', 'Core y hombro, flexores de cadera, cuádriceps, cardio', '', ['cor', 'pmp']);
  I('zancada', 1, 'Sin material', 'Cuádriceps y glúteos, aductores, core', '', ['pmp']);
  I('salto-al-cajon', 2, 'Cajón', 'Cuádriceps y glúteos, gemelos, isquios');
  I('comba', 1, 'Comba', 'Gemelos, hombro, cardio');
  I('correr', 1, 'Ninguno', 'Piernas, glúteos, cardio');
  I('remo', 1, 'Remo de aire', 'Cuádriceps y dorsal, glúteos, espalda, bíceps, core');
  I('peso-muerto', 2, 'Barra y discos', 'Isquios y glúteos, lumbares, espalda, trapecio, agarre', '', ['pmp']);
  I('sentadilla-trasera', 2, 'Barra, discos y rack', 'Cuádriceps y glúteos, aductores, lumbares, core', '', ['pmp']);
  I('sentadilla-frontal', 2, 'Barra, discos y rack', 'Cuádriceps y glúteos, core, espalda', '', ['pmp']);
  I('sentadilla-overhead', 2, 'Pica o barra', 'Cuádriceps y glúteos, hombro, core, espalda');
  I('press-estricto', 1, 'Barra y discos', 'Hombro y tríceps, trapecio, core', '', ['pmp']);
  I('push-press', 2, 'Barra y discos', 'Hombro y tríceps, cuádriceps, glúteos, core');
  I('thruster', 2, 'Barra y discos', 'Cuádriceps y hombro, glúteos, tríceps, core');
  I('clean', 3, 'Barra y discos', 'Glúteos y piernas, espalda, trapecio, core');
  I('snatch', 3, 'Barra y discos', 'Glúteos y piernas, hombro, espalda, trapecio, core');
  I('press-de-banca', 2, 'Barra, discos y banco', 'Pecho y tríceps, hombro', '', ['pmp']);
  I('remo-con-barra', 2, 'Barra y discos', 'Dorsal y espalda, bíceps, lumbares', '', ['pmp']);
  I('kettlebell-swing', 1, 'Kettlebell', 'Glúteos e isquios, lumbares, core, hombro', '', ['fun']);
  I('goblet-squat', 1, 'Kettlebell o mancuerna', 'Cuádriceps y glúteos, aductores, core', '', ['fun']);
  I('wall-ball', 2, 'Balón medicinal y diana', 'Cuádriceps y hombro, glúteos, tríceps, core');
  I('paseo-del-granjero', 1, 'Kettlebells o mancuernas', 'Agarre, trapecio, core', '', ['fun']);
  I('slam-ball', 1, 'Slam ball', 'Dorsal y core, hombro, glúteos', '', ['fun']);
  I('american-kb-swing', 2, 'Kettlebell', 'Glúteos e isquios, hombro, core');
  I('kb-snatch', 3, 'Kettlebell', 'Glúteos y hombro, isquios, agarre, core');
  I('kb-clean', 2, 'Kettlebell', 'Glúteos e isquios, hombro, bíceps, agarre');
  I('kb-press', 2, 'Kettlebell', 'Hombro, tríceps');
  I('turkish-get-up', 2, 'Kettlebell', 'Hombro y core, glúteos, piernas', '', ['fun']);
  I('kb-deadlift', 1, 'Kettlebell', 'Glúteos e isquios, lumbares, agarre');
  I('kb-thruster', 2, 'Kettlebell', 'Cuádriceps y hombro, glúteos, tríceps, core');
  I('kb-front-rack-lunge', 2, 'Kettlebell', 'Cuádriceps y glúteos, core');
  I('sumo-deadlift-high-pull', 2, 'Barra o kettlebell', 'Glúteos y trapecio, isquios, aductores, hombro');
  I('skierg', 1, 'SkiErg', 'Dorsal y tríceps, core, glúteos');
  I('sled-push', 1, 'Trineo', 'Cuádriceps y glúteos, gemelos, hombro, core', '', ['fun']);
  I('sled-pull', 1, 'Trineo y cuerda', 'Dorsal y bíceps, agarre, glúteos', '', ['fun']);
  I('burpee-broad-jump', 2, 'Sin material', 'Piernas y glúteos, pecho, hombro, core');
  I('sandbag-lunge', 2, 'Sandbag', 'Cuádriceps y glúteos', '', ['pes']);
  I('air-bike', 1, 'Bici de aire', 'Piernas y brazos, hombro, cardio');
  I('dip', 2, 'Paralelas', 'Pecho y tríceps, hombro', '', ['gym']);
  I('chin-up', 2, 'Barra de dominadas', 'Dorsal y bíceps, antebrazo');
  I('pistol-squat', 3, 'Sin material', 'Cuádriceps y glúteos, core, equilibrio', '', ['gim']);
  I('jump-squats', 2, 'Sin material', 'Cuádriceps y glúteos, gemelos');
  I('inverted-row', 1, 'Barra baja', 'Dorsal y espalda, bíceps, core', '', ['fun']);
  I('hanging-leg-raise', 2, 'Barra de dominadas', 'Abdomen y flexores de cadera, agarre', '', ['cor']);
  I('l-sit', 2, 'Paralelas o paralettes', 'Abdomen y flexores de cadera, tríceps', '', ['cor']);
  I('front-lever', 4, 'Barra de dominadas', 'Dorsal y core, hombro');
  I('pike-push-up', 1, 'Sin material', 'Hombro y tríceps, core', '', ['gym']);
  I('hollow-hold', 1, 'Sin material', 'Abdomen', '', ['cor']);
  I('handstand-push-up', 3, 'Pared y esterilla', 'Hombro y tríceps, trapecio, core');
  I('handstand-walk', 3, 'Sin material', 'Hombro, core');
  I('handstand-hold', 2, 'Pared', 'Hombro, core');
  I('wall-walk', 2, 'Pared', 'Hombro, core');
  I('ring-muscle-up', 3, 'Anillas', 'Dorsal y pecho, tríceps, bíceps, core');
  I('bar-muscle-up', 3, 'Barra de dominadas', 'Dorsal y pecho, tríceps, bíceps, core');
  I('ring-dip', 2, 'Anillas', 'Pecho y tríceps, hombro, core', '', ['cal']);
  I('ring-row', 1, 'Anillas', 'Dorsal y espalda, bíceps', '', ['fun']);
  I('rope-climb', 2, 'Cuerda de trepa', 'Dorsal y bíceps, antebrazo, piernas, core');
  I('chest-to-bar', 3, 'Barra de dominadas', 'Dorsal y bíceps, espalda, core');
  I('knees-to-elbows', 1, 'Barra de dominadas', 'Abdomen, flexores de cadera', '', ['cor']);
  I('ghd-sit-up', 3, 'GHD', 'Abdomen, flexores de cadera', '', ['cor']);
  I('hollow-rock', 2, 'Sin material', 'Abdomen', '', ['cor']);
  I('power-clean', 2, 'Barra y discos', 'Glúteos y piernas, espalda, trapecio, core');
  I('hang-clean', 2, 'Barra y discos', 'Glúteos y piernas, espalda, trapecio, core');
  I('clean-and-jerk', 3, 'Barra y discos', 'Glúteos y piernas, hombro, tríceps, espalda, trapecio, core');
  I('split-jerk', 3, 'Barra y discos', 'Hombro y piernas, tríceps, core');
  I('push-jerk', 2, 'Barra y discos', 'Hombro y piernas, tríceps, core');
  I('power-snatch', 2, 'Barra y discos', 'Glúteos y piernas, hombro, espalda, trapecio, core');
  I('hang-snatch', 2, 'Barra y discos', 'Glúteos y piernas, hombro, espalda, trapecio, core');
  I('snatch-balance', 2, 'Barra y discos', 'Piernas y hombro, core');
  I('clean-pull', 2, 'Barra y discos', 'Isquios y glúteos, trapecio, espalda');
  I('romanian-deadlift', 2, 'Barra o mancuernas', 'Isquios y glúteos, lumbares, agarre');
  I('dumbbell-snatch', 2, 'Mancuerna', 'Glúteos y hombro, isquios, core');
  I('devil-press', 3, 'Mancuernas', 'Glúteos y hombro, pecho, tríceps, isquios, core');
  I('dumbbell-thruster', 2, 'Mancuernas', 'Cuádriceps y hombro, glúteos, tríceps, core');
  I('box-step-up', 1, 'Cajón o banco', 'Cuádriceps y glúteos', '', ['hyx', 'fun']);
  I('plate-squat', 1, 'Disco', 'Cuádriceps y glúteos, core', '', ['pmp']);
  I('plate-overhead-squat', 1, 'Disco', 'Cuádriceps y glúteos, hombro, core');
  I('plate-overhead-lunge', 2, 'Disco', 'Cuádriceps y glúteos, hombro, core');
  I('plate-halo', 1, 'Disco', 'Hombro');
  I('plate-front-raise', 1, 'Disco', 'Hombro', '', ['pmp']);
  I('pvc-pass-through', 1, 'Pica o goma', 'Hombro (movilidad)');
  I('good-morning', 2, 'Pica o barra', 'Isquios y lumbares, glúteos');
  I('burgener-down-and-up', 1, 'Pica o barra', 'Piernas y trapecio, hombro, técnica de arrancada');
  I('muscle-snatch', 2, 'Pica o barra', 'Hombro y trapecio, piernas');
  I('muscle-clean', 2, 'Pica o barra', 'Trapecio y bíceps, hombro, piernas');
  I('behind-the-neck-press', 2, 'Pica o barra', 'Hombro, tríceps');
  I('worlds-greatest-stretch', 1, 'Sin material', 'Cadera, columna (movilidad)');
  I('samson-stretch', 1, 'Sin material', 'Flexores de cadera (movilidad)');
  I('knee-to-wall', 1, 'Pared', 'Tobillo (movilidad)');
  I('quadruped-rockback', 1, 'Sin material', 'Cadera (movilidad)');
  I('glute-bridge', 1, 'Sin material', 'Glúteos e isquios', '', ['pmp', 'cor']);
  I('bird-dog', 1, 'Sin material', 'Core, lumbares', '', ['cor']);
  I('dead-bug', 1, 'Sin material', 'Abdomen', '', ['cor']);
  I('inchworm', 1, 'Sin material', 'Isquios, hombro, core');
  I('arm-circles', 1, 'Sin material', 'Hombro (movilidad)');
  I('leg-swings', 1, 'Sin material', 'Cadera (movilidad)');
  I('scap-pull-up', 1, 'Barra de dominadas', 'Dorsal, trapecio bajo', '', ['cal']);

  // categorías nuevas
  Fig.CATS = Fig.CATS.concat([['fun', 'Funcional'], ['pmp', 'Pump'], ['cor', 'Core']]);

  /* ---------- Peso corporal ---------- */
  E('sentadilla-asistida', 'Assisted Squat', 'gim', 1, 'Soporte o anillas', 'Cuádriceps y glúteos', 'Agarrado a un soporte o a las anillas, baja a la sentadilla completa ayudándote con los brazos lo justo.', ['sentadilla asistida', 'sentadilla agarrado'], ['cal']);
  E('sentadilla-a-cajon', 'Box Squat', 'gim', 1, 'Cajón o banco', 'Cuádriceps y glúteos', 'Siéntate atrás hasta tocar el cajón sin dejarte caer y vuelve a subir empujando con todo el pie.', ['sentadilla a cajón', 'sentadilla al banco', 'sentadilla a caja']);
  E('sentadilla-con-pausa', 'Pause Air Squat', 'gim', 1, 'Sin material', 'Cuádriceps y glúteos', 'Sentadilla al aire con 2 o 3 segundos quieto abajo, sin perder la espalda recta.', ['sentadilla con pausa', 'pause squat']);
  E('sentadilla-sumo', 'Sumo Squat', 'gim', 1, 'Sin material', 'Aductores, glúteos', 'Pies más anchos que los hombros y puntas abiertas; las rodillas siguen la dirección de los pies.', ['sentadilla sumo'], ['pmp']);
  E('sentadilla-cosaca', 'Cossack Squat', 'gim', 2, 'Sin material', 'Aductores, cuádriceps', 'Pies muy abiertos, baja hacia un lado con la otra pierna estirada y la punta hacia arriba.', ['sentadilla cosaca', 'cosaca'], ['mov']);
  E('zancada-bulgara', 'Bulgarian Split Squat', 'gim', 2, 'Banco o cajón', 'Cuádriceps y glúteos', 'Pie de atrás apoyado en el banco; baja recto sin que la rodilla de delante se vaya hacia dentro.', ['zancada búlgara', 'sentadilla búlgara', 'búlgara'], ['cal', 'pmp']);
  E('shrimp-squat', 'Shrimp Squat', 'cal', 3, 'Sin material', 'Cuádriceps y glúteos', 'A una pierna, agarra el pie de atrás y baja hasta tocar el suelo con la rodilla, con control.', ['sentadilla gamba', 'shrimp'], ['gim']);
  E('pistol-asistida', 'Assisted Pistol', 'cal', 2, 'Soporte, anillas o goma', 'Cuádriceps y glúteos', 'Agarrado a algo, baja a una pierna con la otra estirada al frente; usa los brazos lo mínimo.', ['pistol asistida', 'sentadilla a una pierna asistida'], ['gim', 'gym']);
  E('zancada-estatica', 'Split Squat', 'gim', 1, 'Sin material', 'Cuádriceps y glúteos', 'Con un pie delante y otro detrás, baja y sube sin mover los pies; la rodilla de atrás casi toca el suelo.', ['zancada estática', 'split squat']);
  E('zancada-atras', 'Reverse Lunge', 'gim', 1, 'Sin material', 'Cuádriceps y glúteos', 'Da un paso largo hacia atrás, baja la rodilla casi al suelo y vuelve con el tronco recto.', ['zancada atrás', 'zancada hacia atrás', 'reverse lunge'], ['pmp']);
  E('zancada-caminando', 'Walking Lunge', 'gim', 1, 'Sin material', 'Cuádriceps y glúteos', 'Avanza alternando piernas en zancadas; la rodilla de atrás toca suave el suelo.', ['zancada caminando', 'zancadas caminando', 'walking lunges'], ['hyx']);
  E('zancada-con-salto', 'Jumping Lunge', 'gim', 2, 'Sin material', 'Cuádriceps y glúteos, gemelos', 'Desde la zancada, salta y cambia de pierna en el aire; cae con control.', ['zancada con salto', 'jumping lunges', 'zancadas saltando']);
  E('zancada-lateral', 'Lateral Lunge', 'gim', 1, 'Sin material', 'Aductores, glúteos', 'Paso grande al lado, lleva la cadera atrás con la otra pierna estirada y vuelve.', ['zancada lateral', 'side lunge'], ['pmp']);
  E('puente-una-pierna', 'Single-Leg Glute Bridge', 'gim', 1, 'Sin material', 'Glúteos e isquios', 'Puente de glúteo con un pie en el suelo y la otra pierna arriba; la cadera no se cae hacia el lado libre.', ['puente a una pierna', 'puente de glúteo a una pierna'], ['cor']);
  E('peso-muerto-una-pierna', 'Single-Leg Deadlift', 'gim', 2, 'Sin material o mancuerna', 'Isquios y glúteos', 'Sobre una pierna, lleva la cadera atrás con la espalda recta y la pierna libre en línea con el tronco.', ['peso muerto a una pierna', 'single leg rdl'], ['cal']);
  E('nordic-curl-goma', 'Banded Nordic Curl', 'cal', 2, 'Goma y anclaje para los pies', 'Isquios', 'De rodillas con los pies sujetos y una goma al pecho, déjate caer hacia delante lo más lento posible.', ['nordic con goma', 'curl nórdico con goma'], ['gim']);
  E('nordic-curl', 'Nordic Curl', 'cal', 3, 'Anclaje para los pies', 'Isquios', 'De rodillas con los pies sujetos, cae hacia delante lo más lento posible con la cadera estirada.', ['curl nórdico', 'nordic'], ['gim']);
  E('flexion-pared', 'Wall Push-up', 'gim', 1, 'Pared', 'Pecho, tríceps, hombro', 'De pie frente a la pared, manos al ancho de hombros; cuerpo recto al bajar el pecho a la pared.', ['flexión en pared', 'flexiones en pared'], ['cal']);
  E('flexion-inclinada', 'Incline Push-up', 'gim', 1, 'Banco o cajón', 'Pecho, tríceps, hombro', 'Manos en un banco o cajón y el cuerpo recto como una tabla; cuanto más bajo el apoyo, más difícil.', ['flexión inclinada', 'flexiones inclinadas'], ['cal']);
  E('flexion-rodillas', 'Knee Push-up', 'gim', 1, 'Sin material', 'Pecho, tríceps, hombro', 'Flexión apoyando las rodillas; cadera alineada con la espalda.', ['flexión de rodillas', 'flexiones de rodillas'], ['pmp']);
  E('hand-release-push-up', 'Hand-Release Push-up', 'gim', 1, 'Sin material', 'Pecho, tríceps', 'Baja el pecho al suelo, levanta las manos un instante y vuelve a empujar.', ['flexión con despegue de manos', 'hand release', 'hrpu']);
  E('flexion-diamante', 'Diamond Push-up', 'cal', 2, 'Sin material', 'Tríceps, pecho', 'Manos juntas bajo el pecho formando un diamante y codos pegados al bajar.', ['flexión diamante', 'flexiones diamante'], ['gim', 'pmp']);
  E('flexion-declinada', 'Decline Push-up', 'gim', 2, 'Cajón o banco', 'Pecho alto, hombro', 'Pies en un cajón y manos en el suelo; el cuerpo sigue recto.', ['flexión declinada', 'flexiones declinadas'], ['cal']);
  E('pseudo-planche-push-up', 'Pseudo Planche Push-up', 'cal', 3, 'Sin material o paralettes', 'Hombro, pecho, core', 'Manos a la altura de la cadera con los dedos hacia fuera y el cuerpo inclinado hacia delante.', ['flexión pseudo planche', 'pppu']);
  E('flexion-arquero', 'Archer Push-up', 'cal', 3, 'Sin material', 'Pecho, tríceps', 'Manos muy abiertas; baja hacia un brazo mientras el otro queda estirado al lado.', ['flexión arquero', 'archer push up']);
  E('flexion-una-mano', 'One-Arm Push-up', 'cal', 4, 'Sin material', 'Pecho, tríceps, core', 'Pies abiertos, una mano bajo el pecho; baja sin girar la cadera.', ['flexión a una mano', 'flexión a un brazo']);
  E('up-down', 'Up-Down', 'gim', 1, 'Sin material', 'Piernas y pecho, hombro, core', 'Al suelo hasta tumbarte y de pie otra vez, sin flexión ni salto.', ['up down', 'tumbarse y levantarse']);
  E('burpee-paso-atras', 'Step-Back Burpee', 'gim', 1, 'Sin material', 'Pecho y piernas, hombro, tríceps, core', 'Manos al suelo, pies atrás de uno en uno, vuelve igual y ponte de pie sin saltar.', ['burpee sin salto', 'burpee paso atrás']);
  E('burpee-sobre-barra', 'Lateral Burpee Over Bar', 'gim', 2, 'Barra', 'Pecho y piernas, hombro, tríceps, core', 'Burpee al lado de la barra y salto lateral por encima con los dos pies a la vez.', ['burpee sobre la barra', 'burpee lateral', 'lateral burpee']);
  E('bar-facing-burpee', 'Bar-Facing Burpee', 'gim', 2, 'Barra', 'Pecho y piernas, hombro, tríceps, core', 'Burpee de cara a la barra y salto por encima con los dos pies a la vez.', ['burpee frente a la barra', 'bfb']);
  E('burpee-box-jump', 'Burpee Box Jump-over', 'gim', 2, 'Cajón', 'Piernas y pecho, glúteos, hombro, tríceps, core', 'Burpee frente al cajón y salto al cajón o por encima; arriba, de pie del todo si se pide.', ['burpee con salto al cajón', 'bbjo', 'burpee box jump']);
  E('burpee-dominada', 'Burpee Pull-up', 'gim', 2, 'Barra de dominadas', 'Pecho y dorsal, piernas, bíceps, tríceps, hombro, core', 'Burpee bajo la barra, salta a colgarte y sube la barbilla por encima.', ['burpee con dominada', 'burpee pull up'], ['gym']);
  E('salto-vertical', 'Vertical Jump', 'gim', 1, 'Sin material', 'Cuádriceps y glúteos, gemelos', 'Brazos atrás, salta lo más alto posible y cae suave con las rodillas hacia fuera.', ['salto vertical', 'salto']);
  E('box-jump-over', 'Box Jump-over', 'gim', 2, 'Cajón', 'Cuádriceps y glúteos, gemelos, potencia', 'Salta al cajón y pasa al otro lado, apoyando o por encima.', ['salto por encima del cajón', 'box jump over']);
  E('broad-jump', 'Broad Jump', 'gim', 2, 'Sin material', 'Glúteos, cuádriceps', 'Brazos atrás y salto lo más lejos posible; cae con los pies juntos y las rodillas dobladas.', ['salto horizontal', 'salto de longitud'], ['hyx']);
  E('tuck-jump', 'Tuck Jump', 'gim', 2, 'Sin material', 'Cuádriceps y glúteos, abdomen, gemelos', 'Salta y lleva las rodillas al pecho en el aire; cae suave.', ['salto rodillas al pecho', 'tuck jumps']);
  E('jumping-jacks', 'Jumping Jacks', 'gim', 1, 'Sin material', 'Gemelos, hombro, cardio', 'Salta abriendo piernas y brazos a la vez y vuelve a cerrar.', ['saltos de tijera', 'jumping jack'], ['mov', 'car']);
  E('bear-crawl', 'Bear Crawl', 'gim', 1, 'Sin material', 'Hombro y core, cuádriceps', 'A cuatro patas con las rodillas a un palmo del suelo, avanza mano y pie contrarios con la espalda plana.', ['paso de oso', 'gateo de oso'], ['mov', 'fun']);

  /* ---------- Gymnastics ---------- */
  E('colgado-activo', 'Active Hang', 'gym', 1, 'Barra de dominadas', 'Dorsal, trapecio bajo', 'Colgado con los brazos rectos y los hombros lejos de las orejas, el cuerpo quieto.', ['colgado activo', 'active hang'], ['cal']);
  E('dominada-salto', 'Jumping Pull-up', 'gym', 1, 'Barra y cajón', 'Dorsal, bíceps', 'Desde un cajón, salta para llegar con la barbilla por encima de la barra y baja lento.', ['dominada con salto', 'jumping pull up']);
  E('dominada-negativa', 'Negative Pull-up', 'gym', 1, 'Barra de dominadas', 'Dorsal, bíceps', 'Empieza arriba con la barbilla sobre la barra y baja en 3 a 5 segundos hasta los brazos estirados.', ['dominada negativa', 'negativas', 'pull up negativo'], ['cal']);
  E('dominada-goma', 'Banded Pull-up', 'gym', 1, 'Barra y goma', 'Dorsal, bíceps', 'Goma bajo los pies o las rodillas para ayudar; con el tiempo, goma más fina.', ['dominada con goma', 'dominada asistida', 'banded pull up'], ['cal']);
  E('kip-swing', 'Kip Swing', 'gym', 2, 'Barra de dominadas', 'Dorsal y core, hombro', 'Colgado, alterna posición hueca y arco empujando la barra hacia abajo con los brazos rectos.', ['balanceo kipping', 'kip', 'balanceos']);
  E('kipping-pull-up', 'Kipping Pull-up', 'gym', 2, 'Barra de dominadas', 'Dorsal y core, bíceps, hombro', 'Con el balanceo kipping sube la cadera y termina el tirón con los brazos hasta la barbilla sobre la barra.', ['dominada kipping', 'dominada con kipping', 'kipping']);
  E('butterfly-pull-up', 'Butterfly Pull-up', 'gym', 3, 'Barra de dominadas', 'Dorsal y core, bíceps, hombro', 'Dominada en círculo continuo, muy rápida; solo cuando la estricta y la kipping salen bien.', ['dominada butterfly', 'butterfly']);
  E('dominada-lastre', 'Weighted Pull-up', 'cal', 3, 'Barra y cinturón de lastre', 'Dorsal, bíceps', 'Dominada estricta con peso colgado de un cinturón o una mancuerna entre los pies.', ['dominada con lastre', 'dominada lastrada'], ['gym']);
  E('hanging-knee-raise', 'Hanging Knee Raise', 'gym', 1, 'Barra de dominadas', 'Abdomen, flexores de cadera', 'Colgado y sin balancearte, sube las rodillas al pecho y bájalas con control.', ['rodillas al pecho colgado', 'elevación de rodillas'], ['cor']);
  E('t2b-alterno', 'Alternating Toes to Bar', 'gym', 2, 'Barra de dominadas', 'Abdomen, dorsal', 'Toes to bar llevando primero un pie a la barra y luego el otro.', ['toes to bar alterno', 't2b alterno']);
  E('pike-push-up-cajon', 'Box Pike Push-up', 'gym', 2, 'Cajón', 'Hombro, tríceps', 'Pies o rodillas en el cajón y cadera encima de los hombros; baja la cabeza al suelo delante de las manos.', ['flexión pike en cajón', 'pike con pies en cajón', 'box hspu'], ['cal']);
  E('hspu-negativa', 'Negative Handstand Push-up', 'gym', 3, 'Pared y esterilla', 'Hombro, tríceps', 'En pino contra la pared, baja la cabeza al suelo en 3 a 5 segundos.', ['negativa de hspu', 'hspu negativa']);
  E('hspu-kipping', 'Kipping Handstand Push-up', 'gym', 3, 'Pared y esterilla', 'Hombro, tríceps, cadera', 'Cabeza abajo, rodillas al pecho y patada hacia arriba a la vez que empujas.', ['hspu kipping', 'flexión en pino con kipping']);
  E('hspu-deficit', 'Deficit Handstand Push-up', 'gym', 4, 'Pared y discos', 'Hombro, tríceps', 'Manos en alto sobre discos o paralettes para bajar más allá de la cabeza.', ['hspu con déficit', 'deficit hspu']);
  E('pino-nariz-pared', 'Chest-to-Wall Handstand', 'gym', 2, 'Pared', 'Hombro, core', 'Sube andando por la pared hasta quedar de cara a ella, con la nariz casi tocando; brazos bloqueados y cuerpo hueco.', ['pino de cara a la pared', 'pino nariz a la pared'], ['cal']);
  E('shoulder-taps-pino', 'Handstand Shoulder Taps', 'gym', 3, 'Pared', 'Hombro, core', 'En pino de cara a la pared, pasa el peso a un brazo y toca el hombro con la otra mano.', ['toques de hombro en pino', 'shoulder taps']);
  E('freestanding-handstand', 'Freestanding Handstand', 'cal', 3, 'Sin material', 'Hombro, core', 'Pino sin pared, corrigiendo el equilibrio con los dedos y el cuerpo recto.', ['pino libre', 'pino sin pared'], ['gym']);
  E('bmu-transicion-baja', 'Low Bar Muscle-up Transition', 'gym', 2, 'Barra baja', 'Dorsal, pecho, tríceps', 'En una barra a la altura de la cadera, pasa de colgado a apoyado por encima, como salir de una piscina.', ['salir de la piscina', 'transición en barra baja']);
  E('box-bar-muscle-up', 'Box Bar Muscle-up', 'gym', 2, 'Barra y cajón', 'Dorsal, pecho, tríceps', 'Muscle-up en barra con los pies en un cajón para ayudarte en el tirón.', ['muscle up con cajón', 'bmu con cajón']);
  E('false-grip-hang', 'False Grip Hang', 'gym', 2, 'Anillas', 'Antebrazo, dorsal', 'Colgado de las anillas con la muñeca por encima de la anilla (agarre falso).', ['agarre falso colgado', 'false grip']);
  E('false-grip-ring-row', 'False Grip Ring Row', 'gym', 2, 'Anillas', 'Dorsal, bíceps, antebrazo', 'Remo en anillas manteniendo el agarre falso todo el rato.', ['remo con agarre falso']);
  E('ring-pull-up', 'Ring Pull-up', 'gym', 2, 'Anillas', 'Dorsal, bíceps', 'Dominada en anillas llevándolas hasta el pecho.', ['dominada en anillas']);
  E('low-ring-transition', 'Low Ring Muscle-up Transition', 'gym', 2, 'Anillas bajas', 'Dorsal, pecho', 'Con los pies en el suelo, pasa del tirón al fondo pegado a las anillas.', ['transición en anillas bajas', 'transición muscle up']);
  E('banded-muscle-up', 'Banded Ring Muscle-up', 'gym', 3, 'Anillas y goma', 'Dorsal, pecho, tríceps', 'Muscle-up en anillas con una goma bajo los pies para quitar peso.', ['muscle up con goma']);
  E('strict-muscle-up', 'Strict Ring Muscle-up', 'gym', 4, 'Anillas', 'Dorsal, pecho, tríceps', 'Muscle-up en anillas con agarre falso y sin kipping: tirón, transición y fondo.', ['muscle up estricto', 'muscle-up estricto'], ['cal']);
  E('rope-pull-lying', 'Rope Pull from Floor', 'gym', 1, 'Cuerda de trepa', 'Dorsal, bíceps, agarre', 'Tumbado bajo la cuerda, tira mano sobre mano hasta ponerte de pie y vuelve a bajar.', ['tirones de cuerda tumbado', 'remo en cuerda']);
  E('rope-foot-lock', 'Rope Foot Lock', 'gym', 2, 'Cuerda de trepa', 'Piernas, agarre, dorsal', 'Colgado de la cuerda, bloquéala entre los pies (J-hook o S-wrap) y ponte de pie sobre ella.', ['bloqueo de pies en cuerda', 'j hook', 's wrap']);
  E('legless-rope-climb', 'Legless Rope Climb', 'gym', 4, 'Cuerda de trepa', 'Dorsal, bíceps, agarre', 'Sube la cuerda solo con los brazos, mano sobre mano, sin usar las piernas.', ['trepa sin piernas', 'legless']);
  E('support-hold', 'Support Hold', 'cal', 1, 'Paralelas o anillas', 'Tríceps y hombro, pecho, core', 'Apoyado arriba con los brazos bloqueados y los hombros lejos de las orejas.', ['apoyo en paralelas', 'support'], ['gym']);
  E('dip-negativo', 'Negative Dip', 'cal', 1, 'Paralelas', 'Pecho, tríceps', 'Desde arriba, baja en 3 a 5 segundos hasta el fondo y vuelve a subir de un salto.', ['fondo negativo', 'negativas de fondos'], ['gym']);
  E('straight-bar-dip', 'Straight Bar Dip', 'cal', 2, 'Barra de dominadas', 'Tríceps, pecho', 'Apoyado sobre una barra recta, baja el pecho hacia ella y empuja.', ['fondo en barra recta', 'fondos en barra'], ['gym']);

  /* ---------- Calistenia ---------- */
  E('arch-hold', 'Arch Hold', 'cal', 1, 'Sin material', 'Lumbares, glúteos', 'Boca abajo, levanta brazos y piernas a la vez y aguanta.', ['posición de arco', 'arco', 'superman hold'], ['cor', 'gym']);
  E('archer-row', 'Archer Row', 'cal', 2, 'Barra baja o anillas', 'Dorsal, bíceps', 'Remo tirando hacia un brazo mientras el otro queda estirado al lado.', ['remo arquero']);
  E('skin-the-cat', 'Skin the Cat', 'cal', 2, 'Anillas o barra', 'Hombro, dorsal', 'Colgado, pasa las piernas entre los brazos hasta colgar por detrás y vuelve igual.', ['piel de gato'], ['gym']);
  E('german-hang', 'German Hang', 'cal', 2, 'Anillas', 'Hombro (movilidad)', 'Colgado por detrás de las anillas con los hombros estirados; entra poco a poco.', ['colgado alemán'], ['mov']);
  E('tuck-front-lever', 'Tuck Front Lever', 'cal', 2, 'Barra de dominadas', 'Dorsal, core', 'Colgado con los brazos rectos, rodillas al pecho y la espalda horizontal.', ['front lever encogido', 'tuck front']);
  E('adv-tuck-front-lever', 'Advanced Tuck Front Lever', 'cal', 3, 'Barra de dominadas', 'Dorsal, core', 'Como el tuck, con la espalda plana y la cadera abierta a 90 grados.', ['front lever encogido avanzado']);
  E('one-leg-front-lever', 'One-Leg Front Lever', 'cal', 3, 'Barra de dominadas', 'Dorsal, core', 'Front lever con una pierna estirada y la otra encogida.', ['front lever a una pierna']);
  E('straddle-front-lever', 'Straddle Front Lever', 'cal', 3, 'Barra de dominadas', 'Dorsal, core', 'Front lever con las piernas rectas y abiertas.', ['front lever con piernas abiertas', 'straddle front']);
  E('tuck-front-lever-row', 'Tuck Front Lever Row', 'cal', 3, 'Barra de dominadas', 'Dorsal', 'Desde el tuck front lever, tira la barra hacia el cuerpo y vuelve sin perder la posición.', ['remo en tuck front lever']);
  E('front-lever-row', 'Front Lever Row', 'cal', 4, 'Barra de dominadas', 'Dorsal', 'Remo manteniendo el front lever completo.', ['remo en front lever']);
  E('tuck-back-lever', 'Tuck Back Lever', 'cal', 2, 'Anillas o barra', 'Hombro, bíceps, core', 'Boca abajo bajo las anillas, rodillas encogidas y brazos rectos.', ['back lever encogido']);
  E('adv-tuck-back-lever', 'Advanced Tuck Back Lever', 'cal', 3, 'Anillas o barra', 'Hombro, bíceps, core', 'Como el tuck, con la espalda plana y la cadera abierta.', ['back lever encogido avanzado']);
  E('straddle-back-lever', 'Straddle Back Lever', 'cal', 3, 'Anillas o barra', 'Hombro, core', 'Back lever con las piernas rectas y abiertas.', ['back lever con piernas abiertas']);
  E('back-lever', 'Back Lever', 'cal', 3, 'Anillas o barra', 'Hombro, bíceps, core', 'Cuerpo recto boca abajo, horizontal, colgado de las anillas.', ['palanca trasera']);
  E('frog-stand', 'Frog Stand', 'cal', 1, 'Sin material', 'Hombro, muñeca', 'Rodillas apoyadas sobre los codos y el peso en las manos, en equilibrio.', ['apoyo de rana', 'cuervo', 'crow pose']);
  E('planche-lean', 'Planche Lean', 'cal', 2, 'Sin material', 'Hombro, pecho', 'En plancha con los brazos rectos, adelanta los hombros por delante de las manos.', ['inclinación de planche']);
  E('tuck-planche', 'Tuck Planche', 'cal', 3, 'Sin material o paralettes', 'Hombro, core', 'Brazos rectos, rodillas al pecho y cadera a la altura de los hombros, pies en el aire.', ['planche encogida']);
  E('adv-tuck-planche', 'Advanced Tuck Planche', 'cal', 3, 'Sin material o paralettes', 'Hombro, core', 'Como la tuck, con la espalda plana y la cadera más abierta.', ['planche encogida avanzada']);
  E('straddle-planche', 'Straddle Planche', 'cal', 4, 'Sin material o paralettes', 'Hombro, core', 'Planche con las piernas rectas y abiertas en horizontal.', ['planche con piernas abiertas']);
  E('planche', 'Planche', 'cal', 4, 'Sin material o paralettes', 'Hombro, core', 'Cuerpo recto y horizontal sostenido solo con las manos.', ['plancha completa en el aire', 'full planche']);
  E('tuck-l-sit', 'Tuck L-sit', 'cal', 1, 'Paralelas o paralettes', 'Abdomen, tríceps', 'Apoyado con los brazos rectos, rodillas al pecho y la cadera en el aire.', ['l-sit encogido', 'tuck sit'], ['cor', 'gym']);
  E('v-sit', 'V-sit', 'cal', 3, 'Paralelas o suelo', 'Abdomen, flexores de cadera', 'Como el L-sit con las piernas por encima de la horizontal.', ['v sit'], ['cor']);
  E('press-handstand', 'Press to Handstand', 'cal', 4, 'Sin material', 'Hombro, core', 'Sube al pino sin patada, llevando la cadera por encima de las manos.', ['press a pino', 'press handstand'], ['gym']);
  E('archer-pull-up', 'Archer Pull-up', 'cal', 3, 'Barra de dominadas', 'Dorsal, bíceps', 'Agarre muy ancho; sube hacia una mano con el otro brazo estirado.', ['dominada arquero']);
  E('typewriter-pull-up', 'Typewriter Pull-up', 'cal', 3, 'Barra de dominadas', 'Dorsal', 'Arriba de la dominada, desplázate de una mano a la otra sin bajar.', ['dominada máquina de escribir']);
  E('l-sit-pull-up', 'L-sit Pull-up', 'cal', 3, 'Barra de dominadas', 'Dorsal, abdomen', 'Dominada con las piernas en L todo el rato.', ['dominada en l', 'dominada l-sit'], ['gym']);
  E('one-arm-pull-up', 'One-Arm Pull-up', 'cal', 4, 'Barra de dominadas', 'Dorsal, bíceps', 'Dominada con un brazo, sin girar el cuerpo.', ['dominada a una mano', 'dominada a un brazo']);
  E('vertical-flag', 'Vertical Flag', 'cal', 2, 'Barra vertical', 'Oblicuos, hombro', 'Agarrado a una barra vertical, sube el cuerpo en vertical, pegado a ella.', ['bandera vertical']);
  E('human-flag', 'Human Flag', 'cal', 4, 'Barra vertical', 'Oblicuos, dorsal, hombro', 'Cuerpo horizontal de lado, sujeto a la barra vertical con los brazos rectos.', ['bandera humana', 'bandera']);
  E('bulgarian-ring-dip', 'Bulgarian Ring Dip', 'cal', 3, 'Anillas', 'Pecho, tríceps', 'Fondo en anillas abriéndolas hacia fuera al bajar.', ['fondo búlgaro en anillas']);
  E('weighted-dip', 'Weighted Dip', 'cal', 3, 'Paralelas y lastre', 'Pecho, tríceps', 'Fondo en paralelas con peso colgado de un cinturón.', ['fondo con lastre', 'fondos lastrados'], ['gym']);
  E('dragon-flag', 'Dragon Flag', 'cal', 3, 'Banco', 'Abdomen', 'Tumbado agarrado detrás de la cabeza, sube el cuerpo recto y bájalo despacio sin doblar la cadera.', ['bandera del dragón'], ['cor']);

  /* ---------- Weightlifting ---------- */
  E('snatch-push-press', 'Snatch Push Press', 'wl', 1, 'Pica o barra', 'Hombro y piernas, tríceps, core', 'Con agarre de arrancada y la barra en la nuca, pequeña flexión y empuje arriba.', ['push press con agarre de arrancada']);
  E('heaving-snatch-balance', 'Heaving Snatch Balance', 'wl', 2, 'Barra', 'Piernas, hombro', 'Barra en la nuca con agarre ancho: impulso de piernas y recíbela arriba en media sentadilla.', ['heaving snatch balance']);
  E('drop-snatch', 'Drop Snatch', 'wl', 2, 'Barra', 'Piernas, hombro', 'Desde la nuca y sin flexión previa, cae rápido a la sentadilla con la barra arriba.', ['drop snatch']);
  E('snatch-pull', 'Snatch Pull', 'wl', 2, 'Barra y discos', 'Isquios y glúteos, trapecio, espalda', 'Como la arrancada sin meterse debajo: tirón hasta la extensión completa.', ['tirón de arrancada']);
  E('snatch-high-pull', 'Snatch High Pull', 'wl', 2, 'Barra y discos', 'Trapecio y hombro, glúteos, isquios', 'Tirón de arrancada terminando con los codos altos y la barra hasta el pecho.', ['tirón alto de arrancada', 'high pull']);
  E('snatch-deadlift', 'Snatch Deadlift', 'wl', 2, 'Barra y discos', 'Isquios y glúteos, espalda, cuádriceps, agarre', 'Peso muerto con agarre ancho y la misma postura de salida que la arrancada.', ['peso muerto de arrancada']);
  E('med-ball-clean', 'Medicine Ball Clean', 'wl', 1, 'Balón medicinal', 'Glúteos y piernas, espalda, bíceps, core', 'Del suelo, extiende cadera y piernas, encoge los hombros y métete debajo a sentadilla con el balón al pecho.', ['cargada con balón', 'med ball clean'], ['pes']);
  E('jerk-desde-nuca', 'Behind-the-Neck Jerk', 'wl', 2, 'Barra', 'Hombro y piernas, tríceps, core', 'Envión con la barra en la nuca: flexión, empuje y meterse debajo.', ['jerk tras nuca', 'envión desde nuca']);
  E('block-snatch', 'Block Snatch', 'wl', 2, 'Barra y tacos', 'Glúteos y piernas, hombro, espalda, trapecio, core', 'Arrancada saliendo desde tacos a la altura de la rodilla o del muslo.', ['arrancada desde tacos', 'arrancada desde bloques']);
  E('block-clean', 'Block Clean', 'wl', 2, 'Barra y tacos', 'Glúteos y piernas, espalda, trapecio, core', 'Cargada saliendo desde tacos a la altura de la rodilla o del muslo.', ['cargada desde tacos', 'cargada desde bloques']);

  /* ---------- Fuerza con barra ---------- */
  E('sentadilla-pausa-barra', 'Pause Back Squat', 'bar', 2, 'Barra, discos y rack', 'Cuádriceps y glúteos', 'Sentadilla trasera con 2 o 3 segundos abajo sin rebotar.', ['sentadilla con pausa con barra']);
  E('box-squat-barra', 'Barbell Box Squat', 'bar', 2, 'Barra, rack y cajón', 'Glúteos e isquios, cuádriceps, lumbares', 'Sentadilla con barra sentándote atrás en el cajón sin relajarte.', ['sentadilla a cajón con barra']);
  E('peso-muerto-sumo', 'Sumo Deadlift', 'bar', 2, 'Barra y discos', 'Glúteos y aductores, isquios, cuádriceps, espalda', 'Pies muy abiertos y agarre por dentro de las piernas; sube con el pecho alto.', ['peso muerto sumo', 'sumo']);
  E('deficit-deadlift', 'Deficit Deadlift', 'bar', 3, 'Barra y plataforma', 'Isquios y glúteos, espalda, cuádriceps, agarre', 'Peso muerto subido a un disco o plataforma para tener más recorrido.', ['peso muerto con déficit']);
  E('hip-thrust', 'Barbell Hip Thrust', 'bar', 2, 'Barra, discos y banco', 'Glúteos, isquios, core', 'Espalda apoyada en el banco y barra en la cadera; súbela apretando glúteos sin arquear.', ['hip thrust', 'empuje de cadera'], ['fun']);
  E('close-grip-bench', 'Close-Grip Bench Press', 'bar', 2, 'Barra y banco', 'Tríceps, pecho', 'Press de banca con las manos al ancho de hombros y los codos pegados.', ['press banca agarre estrecho', 'press de tríceps estrecho', 'tricep narrow press'], ['pmp']);
  E('pendlay-row', 'Pendlay Row', 'bar', 2, 'Barra y discos', 'Dorsal y espalda, bíceps, lumbares', 'Tronco horizontal; tira la barra desde el suelo al pecho en cada repetición.', ['remo pendlay']);
  E('cluster', 'Cluster', 'bar', 3, 'Barra y discos', 'Glúteos y piernas, hombro, tríceps, espalda, core', 'Cargada completa y, desde el fondo de la sentadilla, sube directo al thruster.', ['cluster', 'cargada y thruster'], ['wl']);
  E('barbell-lunge', 'Barbell Lunge', 'bar', 2, 'Barra y discos', 'Cuádriceps y glúteos', 'Zancadas con la barra en la espalda o al frente, tronco recto.', ['zancada con barra'], ['pmp']);
  E('barbell-overhead-lunge', 'Barbell Overhead Lunge', 'bar', 3, 'Barra', 'Cuádriceps y glúteos, hombro, core', 'Zancadas con la barra bloqueada encima de la cabeza.', ['zancada overhead con barra', 'overhead lunge']);
  E('barbell-shrug', 'Barbell Shrug', 'bar', 1, 'Barra', 'Trapecio, antebrazo', 'Sube los hombros hacia las orejas sin doblar los codos.', ['encogimiento con barra', 'shrug']);
  E('barbell-curl', 'Barbell Curl', 'bar', 1, 'Barra', 'Bíceps', 'Codos pegados al cuerpo y quietos; sube la barra sin balancearte.', ['curl de bíceps con barra', 'curl con barra'], ['pmp']);
  E('skull-crusher', 'Skull Crusher', 'bar', 1, 'Barra Z o mancuernas', 'Tríceps', 'Tumbado, codos apuntando arriba y quietos; baja la barra a la frente y estira.', ['press francés', 'extensión de tríceps tumbado'], ['pmp']);

  /* ---------- Kettlebell, mancuernas, balón y sandbag ---------- */
  E('one-arm-kb-swing', 'One-Arm Kettlebell Swing', 'kb', 2, 'Kettlebell', 'Glúteos e isquios, core, hombro, agarre', 'Balanceo a una mano sin girar el tronco; la cadera lanza la kettlebell.', ['swing a una mano', 'balanceo a una mano']);
  E('kb-high-pull', 'Kettlebell High Pull', 'kb', 2, 'Kettlebell', 'Glúteos y trapecio, hombro, isquios', 'Del balanceo, tira la kettlebell hacia el pecho con el codo alto y vuelve al balanceo.', ['tirón alto con kettlebell']);
  E('kb-push-press', 'Kettlebell Push Press', 'kb', 2, 'Kettlebell', 'Hombro y piernas, tríceps, core', 'Desde la posición de rack, pequeña flexión y empuje arriba con ayuda de las piernas.', ['push press con kettlebell']);
  E('double-kb-clean', 'Double Kettlebell Clean', 'kb', 3, 'Dos kettlebells', 'Glúteos y espalda, isquios, hombro, bíceps', 'Cargada con una kettlebell en cada mano hasta la posición de rack.', ['cargada con dos kettlebells', 'doble cargada']);
  E('double-kb-front-squat', 'Double Kettlebell Front Squat', 'kb', 2, 'Dos kettlebells', 'Cuádriceps y glúteos, core', 'Sentadilla con dos kettlebells en rack, codos cerca del cuerpo.', ['sentadilla frontal con dos kettlebells']);
  E('kb-rack-carry', 'Kettlebell Rack Carry', 'kb', 2, 'Kettlebells', 'Core y hombro, trapecio, piernas', 'Camina con las kettlebells en rack sin que se muevan.', ['paseo en rack', 'front rack carry'], ['fun']);
  E('kb-row', 'Kettlebell Row', 'kb', 1, 'Kettlebell', 'Dorsal, espalda, bíceps', 'Espalda plana inclinada, tira la kettlebell hacia la cadera.', ['remo con kettlebell']);
  E('dumbbell-clean', 'Dumbbell Clean', 'pes', 1, 'Mancuernas', 'Glúteos y piernas, espalda, trapecio, agarre', 'Sube las mancuernas pegadas al cuerpo hasta los hombros con un salto de cadera.', ['cargada con mancuerna', 'db clean']);
  E('db-clean-and-jerk', 'Dumbbell Clean and Jerk', 'pes', 2, 'Mancuerna', 'Glúteos y piernas, hombro, tríceps, core', 'Cargada de la mancuerna al hombro y empuje arriba con ayuda de las piernas.', ['cargada y envión con mancuerna', 'db clean and jerk']);
  E('man-maker', 'Man Maker', 'pes', 3, 'Mancuernas', 'Pecho y hombro, piernas, dorsal, tríceps, core', 'Flexión sobre las mancuernas, remo con cada brazo, cargada y thruster.', ['man maker']);
  E('renegade-row', 'Renegade Row', 'pes', 2, 'Mancuernas', 'Dorsal y core, bíceps, hombro', 'En plancha sobre las mancuernas, rema con un brazo sin girar la cadera.', ['remo renegado'], ['cor']);
  E('db-shoulder-press', 'Dumbbell Shoulder Press', 'pes', 1, 'Mancuernas', 'Hombro, tríceps, trapecio', 'Codos un poco por delante; empuja arriba sin arquear la zona lumbar.', ['press de hombro con mancuernas', 'press militar con mancuernas'], ['pmp']);
  E('db-lunge', 'Dumbbell Lunge', 'pes', 1, 'Mancuernas', 'Cuádriceps y glúteos', 'Zancadas con una mancuerna en cada mano o en los hombros, paso largo.', ['zancada con mancuernas'], ['hyx']);
  E('db-row', 'Dumbbell Row', 'pes', 1, 'Mancuerna y banco', 'Dorsal, espalda, bíceps', 'Una mano y una rodilla en el banco; tira la mancuerna hacia la cadera.', ['remo con mancuerna', 'remo a una mano']);
  E('db-bench-press', 'Dumbbell Bench Press', 'pes', 1, 'Mancuernas y banco', 'Pecho, tríceps', 'Tumbado en el banco, baja las mancuernas al pecho con control y empuja.', ['press de banca con mancuernas'], ['pmp']);
  E('side-throw', 'Medicine Ball Side Throw', 'pes', 1, 'Balón medicinal y pared', 'Oblicuos, hombro, core', 'De lado a la pared, gira desde la cadera y lanza el balón con fuerza.', ['lanzamiento lateral con balón'], ['fun', 'cor']);
  E('sandbag-clean', 'Sandbag Clean', 'pes', 1, 'Sandbag', 'Glúteos y espalda, isquios, bíceps, core', 'Del suelo al pecho abrazando el saco con un salto de cadera.', ['cargada de sandbag', 'cargada con saco'], ['fun']);
  E('sandbag-carry', 'Sandbag Bear Hug Carry', 'pes', 1, 'Sandbag', 'Core y espalda, bíceps, piernas', 'Camina con el saco abrazado alto contra el pecho.', ['paseo con sandbag', 'paseo con saco'], ['fun']);
  E('sandbag-over-shoulder', 'Sandbag Over Shoulder', 'pes', 2, 'Sandbag o D-ball', 'Glúteos y espalda, isquios, bíceps, core', 'Abraza el saco, extiende la cadera y pásalo por encima del hombro.', ['sandbag al hombro', 'saco por encima del hombro'], ['fun', 'hyx']);

  /* ---------- Hyrox ---------- */
  E('compromised-run', 'Compromised Run', 'hyx', 2, 'Cinta o pista', 'Piernas, cardio', 'Corre 1 km justo después de una estación, a ritmo controlado aunque las piernas pesen.', ['carrera cansada', 'carrera tras estación', 'roxzone'], ['car']);
  E('seated-rope-pull', 'Seated Rope Pull', 'hyx', 1, 'Cuerda y trineo', 'Dorsal, bíceps', 'Sentado en el suelo, tira de la cuerda mano sobre mano hasta traer el trineo.', ['remo con cuerda sentado', 'tirón de cuerda sentado'], ['fun']);

  /* ---------- Cardio ---------- */
  E('double-under', 'Double Under', 'car', 2, 'Comba', 'Gemelos, cardio', 'La comba pasa dos veces por cada salto: salto algo más alto y muñecas más rápidas, codos pegados.', ['double unders', 'dobles', 'comba doble', 'du'], ['gym']);
  E('crossovers', 'Crossovers', 'car', 3, 'Comba', 'Gemelos, hombro', 'Salto a la comba cruzando los brazos delante en el aire.', ['comba cruzada', 'cruzados']);
  E('triple-under', 'Triple Under', 'car', 4, 'Comba', 'Gemelos', 'La comba pasa tres veces por cada salto.', ['triples', 'comba triple']);
  E('bike-erg', 'BikeErg', 'car', 1, 'Bici erg', 'Cuádriceps y glúteos, gemelos, cardio', 'Pedalea a cadencia alta con el tronco quieto.', ['bike erg', 'bici erg']);
  E('shuttle-run', 'Shuttle Run', 'car', 1, 'Conos', 'Piernas, cardio', 'Ida y vuelta entre dos líneas; frena bajo y toca la línea con la mano.', ['ida y vuelta', 'carrera de lanzadera'], ['fun']);
  E('hill-sprint', 'Hill Sprint', 'car', 2, 'Cuesta', 'Glúteos y cuádriceps, isquios, gemelos, cardio', 'Sprint corto cuesta arriba con rodillas altas y brazos fuertes.', ['sprint en cuesta', 'cuestas']);

  /* ---------- Pump ---------- */
  E('bottom-half-squat', 'Bottom Half Squat', 'pmp', 2, 'Barra de Pump', 'Cuádriceps y glúteos', 'Baja a sentadilla y sube solo hasta la mitad antes de volver a bajar.', ['media sentadilla abajo', 'bottom halves']);
  E('pulse-squat', 'Pulse Squat', 'pmp', 1, 'Barra o sin material', 'Cuádriceps y glúteos', 'Abajo en la sentadilla, pequeños rebotes sin subir del todo.', ['sentadilla con pulsos', 'pulsos de sentadilla']);
  E('wide-fly', 'Plate Wide Fly', 'pmp', 1, 'Discos y step', 'Pecho', 'Tumbado, brazos casi rectos con un disco en cada mano: abre y cierra.', ['aperturas con discos', 'aperturas']);
  E('dead-row', 'Dead Row', 'pmp', 1, 'Barra de Pump', 'Espalda, glúteos', 'Peso muerto hasta las rodillas y desde ahí remo de la barra al ombligo.', ['peso muerto y remo', 'deadrow']);
  E('clean-and-press', 'Clean and Press', 'pmp', 2, 'Barra de Pump', 'Glúteos y hombro, piernas, tríceps, espalda, core', 'Cargada de potencia ligera a los hombros y press arriba.', ['cargada y press', 'clean & press'], ['bar']);
  E('upright-row', 'Upright Row', 'pmp', 1, 'Barra de Pump', 'Hombro, trapecio', 'Sube la barra pegada al cuerpo con los codos por encima de las manos.', ['remo al mentón', 'remo vertical'], ['bar']);
  E('overhead-tricep-extension', 'Overhead Tricep Extension', 'pmp', 1, 'Disco o mancuerna', 'Tríceps', 'Disco detrás de la cabeza con los codos quietos y estira los brazos arriba.', ['extensión de tríceps con disco', 'extensión de tríceps por encima'], ['pes']);
  E('tricep-kickback', 'Tricep Kickback', 'pmp', 1, 'Disco o mancuerna', 'Tríceps', 'Inclinado, codo alto y fijo; estira el brazo hacia atrás.', ['patada de tríceps', 'kickback'], ['pes']);
  E('bench-dip', 'Bench Dip', 'pmp', 1, 'Step o banco', 'Tríceps', 'Manos en el step detrás de ti; baja doblando los codos y sube.', ['fondos en banco', 'fondos en step'], ['gim']);
  E('plate-curl', 'Plate Curl', 'pmp', 1, 'Disco', 'Bíceps', 'Curl de bíceps con un disco cogido con las dos manos.', ['curl con disco']);
  E('pulse-lunge', 'Pulse Lunge', 'pmp', 2, 'Disco o sin material', 'Cuádriceps y glúteos', 'Abajo en la zancada, pequeños rebotes sin subir del todo.', ['zancada con pulsos', 'pulsos de zancada']);
  E('arnold-press', 'Arnold Press', 'pmp', 1, 'Discos o mancuernas', 'Hombro, tríceps, trapecio', 'Empieza con las palmas hacia ti y gíralas mientras empujas arriba.', ['press arnold'], ['pes']);
  E('lateral-raise', 'Lateral Raise', 'pmp', 1, 'Discos o mancuernas', 'Hombro, trapecio', 'Codos algo doblados; sube los brazos de lado hasta la altura de los hombros.', ['elevaciones laterales', 'elevación lateral'], ['pes']);
  E('rear-delt-fly', 'Rear Delt Fly', 'pmp', 1, 'Discos o mancuernas', 'Hombro posterior', 'Inclinado hacia delante, abre los brazos hacia atrás.', ['pájaro', 'aperturas posteriores'], ['pes']);

  /* ---------- Funcional ---------- */
  E('trx-row', 'Suspension Row', 'fun', 1, 'Correas de suspensión', 'Dorsal, bíceps', 'Cuerpo recto colgado de las correas; tira el pecho hacia las manos. Más horizontal, más difícil.', ['remo en suspensión', 'remo en trx', 'trx row']);
  E('trx-push-up', 'Suspension Push-up', 'fun', 2, 'Correas de suspensión', 'Pecho y core, tríceps, hombro', 'Flexión con las manos en las correas sin que se abran hacia fuera.', ['flexión en suspensión', 'flexión en trx']);
  E('trx-squat', 'Suspension Squat', 'fun', 1, 'Correas de suspensión', 'Cuádriceps y glúteos', 'Agarrado a las correas, baja a la sentadilla completa con buena postura.', ['sentadilla en trx', 'sentadilla con suspensión']);
  E('trx-pistol', 'Suspension Pistol', 'fun', 2, 'Correas de suspensión', 'Cuádriceps y glúteos, core, equilibrio', 'Pistol agarrado a las correas, ayudándote lo justo.', ['pistol en trx'], ['cal']);
  E('trx-knee-tuck', 'Suspension Knee Tuck', 'fun', 2, 'Correas de suspensión', 'Core', 'Pies en las correas en plancha; lleva las rodillas al pecho.', ['rodillas al pecho en trx', 'knee tuck'], ['cor']);
  E('trx-pike', 'Suspension Pike', 'fun', 3, 'Correas de suspensión', 'Core, hombro', 'Pies en las correas en plancha; sube la cadera con las piernas rectas.', ['pike en trx'], ['cor']);
  E('battle-rope-waves', 'Battle Rope Waves', 'fun', 1, 'Cuerdas de batida', 'Hombro y core, antebrazo, cardio', 'En media sentadilla, mueve los brazos alternando rápido para hacer ondas.', ['ondas con cuerdas', 'battle rope', 'cuerdas de batida']);
  E('battle-rope-slams', 'Battle Rope Slams', 'fun', 1, 'Cuerdas de batida', 'Hombro y dorsal, core, cardio', 'Sube las dos cuerdas a la vez y golpea el suelo con fuerza.', ['golpes con cuerdas', 'rope slams']);
  E('landmine-press', 'Landmine Press', 'fun', 1, 'Landmine o barra en un rincón', 'Hombro y pecho, tríceps, core', 'Empuja la punta de la barra hacia arriba y delante, sin arquear.', ['press landmine', 'press con mina']);
  E('landmine-rotation', 'Landmine Rotation', 'fun', 2, 'Landmine', 'Oblicuos, hombro, core', 'Brazos rectos con la barra arriba; llévala de lado a lado girando desde la cadera.', ['giros con landmine', 'rotación landmine'], ['cor']);
  E('landmine-row', 'Landmine Row', 'fun', 1, 'Landmine', 'Dorsal, espalda, bíceps', 'Con la barra entre las piernas, inclinado, tira hacia el pecho.', ['remo landmine']);
  E('pallof-press', 'Pallof Press', 'fun', 1, 'Goma o polea', 'Core (anti-rotación)', 'De lado al anclaje, empuja la goma al frente sin dejar que te gire.', ['press pallof', 'pallof'], ['cor']);
  E('band-pull-apart', 'Band Pull-Apart', 'fun', 1, 'Goma', 'Hombro posterior', 'Brazos rectos delante; abre la goma hasta el pecho juntando escápulas.', ['separaciones con goma', 'pull apart'], ['mov']);
  E('face-pull', 'Face Pull', 'fun', 1, 'Goma o polea', 'Hombro posterior', 'Tira de la goma hacia la cara con los codos altos.', ['face pull', 'tirón a la cara']);
  E('suitcase-carry', 'Suitcase Carry', 'fun', 1, 'Kettlebell o mancuerna', 'Oblicuos, agarre', 'Camina con una sola carga en una mano sin inclinarte.', ['paseo de maleta', 'maleta'], ['cor']);
  E('overhead-carry', 'Overhead Carry', 'fun', 2, 'Kettlebell, mancuerna o disco', 'Hombro y core, trapecio, tríceps', 'Camina con la carga bloqueada arriba y las costillas abajo.', ['paseo overhead', 'paseo con peso arriba']);
  E('agility-ladder', 'Agility Ladder', 'fun', 1, 'Escalera de agilidad', 'Gemelos, cuádriceps, coordinación', 'Apoyos rápidos con la parte delantera del pie en cada hueco.', ['escalera de agilidad', 'escalera']);
  E('skater-jump', 'Skater Jump', 'fun', 1, 'Sin material', 'Glúteos y cuádriceps, aductores, equilibrio', 'Salta de lado y cae en una pierna, como un patinador.', ['saltos laterales', 'patinador', 'skater'], ['gim']);
  E('hurdle-hops', 'Hurdle Hops', 'fun', 2, 'Vallas bajas', 'Cuádriceps y glúteos, gemelos, potencia', 'Saltos seguidos por encima de vallas bajas con poco tiempo en el suelo.', ['saltos de vallas', 'vallas']);
  E('tire-flip', 'Tire Flip', 'fun', 3, 'Neumático', 'Glúteos y piernas, espalda, pecho, bíceps', 'Pecho contra la rueda; empuja con piernas y cadera y voltéala.', ['volteo de neumático', 'rueda']);
  E('sledgehammer', 'Sledgehammer Strike', 'fun', 2, 'Maza y neumático', 'Core y hombro, dorsal, agarre', 'Golpe a la rueda con la maza, cambiando de mano en cada golpe.', ['mazazo', 'golpe con maza']);

  /* ---------- Core ---------- */
  E('knee-plank', 'Knee Plank', 'cor', 1, 'Sin material', 'Abdomen', 'Plancha apoyando antebrazos y rodillas, cuerpo recto de rodillas a hombros.', ['plancha de rodillas']);
  E('side-plank', 'Side Plank', 'cor', 1, 'Sin material', 'Oblicuos', 'De lado sobre el antebrazo con la cadera alta y el cuerpo en línea.', ['plancha lateral'], ['pmp']);
  E('copenhagen-plank', 'Copenhagen Plank', 'cor', 3, 'Banco', 'Aductores, oblicuos', 'Plancha lateral con la pierna de arriba apoyada en el banco; levanta la cadera.', ['plancha copenhague']);
  E('ab-wheel', 'Ab Wheel Rollout', 'cor', 2, 'Rueda abdominal', 'Abdomen, dorsal', 'De rodillas, sal lejos con la rueda sin hundir la zona lumbar y vuelve.', ['rueda abdominal', 'rollout']);
  E('ring-rollout', 'Ring Rollout', 'cor', 2, 'Anillas', 'Abdomen', 'Como la rueda abdominal pero con las anillas bajas.', ['rollout en anillas']);
  E('standing-ab-wheel', 'Standing Ab Wheel', 'cor', 4, 'Rueda abdominal', 'Abdomen, dorsal', 'Rueda abdominal desde de pie, con las piernas rectas.', ['rueda abdominal de pie']);
  E('crunch', 'Crunch', 'cor', 1, 'Esterilla', 'Abdomen', 'Despega los hombros del suelo con el cuello relajado y baja despacio.', ['encogimiento abdominal', 'abdominal corto'], ['pmp']);
  E('oblique-crunch', 'Oblique Crunch', 'cor', 1, 'Esterilla', 'Oblicuos', 'Crunch girando el hombro hacia la rodilla contraria.', ['crunch oblicuo', 'abdominal oblicuo'], ['pmp']);
  E('alternating-v-up', 'Alternating V-up', 'cor', 1, 'Esterilla', 'Abdomen', 'Tumbado, sube a la vez el tronco y una pierna recta; alterna.', ['v-up alterno', 'v up alterno']);
  E('v-up', 'V-up', 'cor', 2, 'Esterilla', 'Abdomen', 'Tumbado, sube a la vez brazos y piernas rectos hasta tocarte los pies.', ['v up', 'abdominal en v']);
  E('ghd-hip-extension', 'GHD Hip Extension', 'cor', 2, 'GHD', 'Glúteos, lumbares', 'Cadera apoyada en el GHD; baja el tronco y sube hasta quedar recto.', ['extensión de cadera en ghd', 'hiperextensiones']);
  E('superman', 'Superman', 'cor', 1, 'Sin material', 'Lumbares, glúteos', 'Boca abajo, levanta brazos y piernas a la vez y vuelve.', ['superman']);
  E('reverse-hyper', 'Reverse Hyperextension', 'cor', 2, 'Banco o máquina', 'Glúteos, lumbares', 'Tronco apoyado y quieto; sube las piernas hasta la horizontal.', ['hiperextensión inversa', 'reverse hyper']);
  E('windshield-wipers', 'Windshield Wipers', 'cor', 3, 'Barra de dominadas', 'Oblicuos', 'Colgado con las piernas arriba, gíralas de lado a lado.', ['limpiaparabrisas']);
  E('russian-twist', 'Russian Twist', 'cor', 1, 'Balón o disco', 'Oblicuos', 'Sentado con el tronco atrás, gira de lado a lado desde las costillas.', ['giro ruso', 'giros rusos'], ['pmp']);
  E('plank-shoulder-taps', 'Plank Shoulder Taps', 'cor', 1, 'Sin material', 'Core, hombro', 'En plancha alta con los pies abiertos, toca el hombro contrario sin mover la cadera.', ['toques de hombro en plancha'], ['pmp']);
  E('cross-crawl', 'Cross Crawl', 'cor', 1, 'Sin material', 'Core', 'En plancha, lleva la rodilla al codo contrario alternando.', ['rodilla al codo en plancha'], ['pmp']);

  /* ---------- Calentamiento y movilidad ---------- */
  E('scap-push-up', 'Scapular Push-up', 'mov', 1, 'Sin material', 'Serrato, escápulas', 'En plancha con los brazos rectos, junta y separa las escápulas sin doblar los codos.', ['flexión escapular', 'flexiones escapulares']);
  E('cat-camel', 'Cat-Camel', 'mov', 1, 'Sin material', 'Columna (movilidad)', 'A cuatro patas, redondea y arquea la espalda despacio.', ['gato camello', 'gato vaca']);
  E('thoracic-rotation', 'Thoracic Rotation', 'mov', 1, 'Sin material', 'Columna dorsal (movilidad)', 'A cuatro patas con una mano detrás de la cabeza, gira abriendo el codo hacia el techo.', ['rotación torácica']);
  E('squat-sky-reach', 'Squat Sky Reach', 'mov', 1, 'Sin material', 'Cadera, tobillo, hombro', 'Abajo en la sentadilla, levanta un brazo al techo y luego el otro.', ['sentadilla con alcance al cielo']);
  E('deep-squat-hold', 'Deep Squat Hold', 'mov', 1, 'Sin material', 'Cadera, tobillo (movilidad)', 'Quieto abajo en sentadilla con los talones en el suelo y los codos empujando las rodillas.', ['sentadilla profunda mantenida', 'aguantar abajo']);
  E('couch-stretch', 'Couch Stretch', 'mov', 1, 'Pared o banco', 'Flexores de cadera, cuádriceps', 'Rodilla de atrás contra la pared y pie hacia arriba; aprieta el glúteo.', ['estiramiento de sofá']);
  E('pigeon-stretch', 'Pigeon Stretch', 'mov', 1, 'Sin material', 'Glúteo (movilidad)', 'Pierna de delante doblada en el suelo y la de atrás estirada, cadera recta.', ['paloma', 'estiramiento de paloma']);
  E('ninety-ninety', '90/90 Hip Switch', 'mov', 1, 'Sin material', 'Cadera (movilidad)', 'Sentado con las dos rodillas a 90 grados, gira las piernas de un lado al otro.', ['90 90', 'noventa noventa']);
  E('wrist-prep', 'Wrist Prep', 'mov', 1, 'Sin material', 'Muñeca (movilidad)', 'A cuatro patas, balancéate en varias direcciones con las manos apoyadas.', ['preparación de muñecas', 'movilidad de muñecas']);
  E('dead-hang', 'Dead Hang', 'mov', 1, 'Barra de dominadas', 'Agarre, dorsal, hombro', 'Colgado relajado de la barra 20 a 30 segundos.', ['colgado pasivo', 'colgarse']);
  E('arch-hang', 'Arch Hang', 'mov', 1, 'Barra de dominadas', 'Dorsal, escápulas', 'Colgado, lleva el pecho hacia la barra con los brazos rectos.', ['colgado en arco'], ['cal']);
  E('foam-roller', 'Foam Rolling', 'mov', 1, 'Foam roller', 'Varias zonas', 'Pasadas lentas sobre el rodillo, parando en las zonas cargadas.', ['foam roller', 'rodillo', 'automasaje']);
  E('high-knees', 'High Knees', 'mov', 1, 'Sin material', 'Flexores de cadera y cuádriceps, gemelos, core, cardio', 'Corre en el sitio subiendo las rodillas a la altura de la cadera.', ['rodillas arriba', 'skipping'], ['car']);
  E('butt-kicks', 'Butt Kicks', 'mov', 1, 'Sin material', 'Isquios, gemelos, cardio', 'Corre en el sitio llevando los talones al glúteo.', ['talones al glúteo', 'patadas de glúteo']);

  /* ---------- Box de CrossFit: los que faltaban (Open, Games y clases) ---------- */
  // Halterofilia y fuerza
  E('shoulder-to-overhead', 'Shoulder to Overhead', 'wl', 2, 'Barra', 'Hombro y piernas, tríceps, core', 'De los hombros a arriba del todo como quieras: press, push press o jerk. Vale cuando acabas con los brazos bloqueados y el cuerpo recto.', ['s2oh', 'stoh', 'del hombro arriba', 'hombros arriba'], ['bar']);
  E('ground-to-overhead', 'Ground to Overhead', 'wl', 2, 'Barra y discos', 'Glúteos y piernas, hombro, espalda, core', 'Del suelo arriba del todo como quieras: arrancada o cargada y envión. Vale cuando acabas con los brazos bloqueados y el cuerpo recto.', ['g2oh', 'gtoh', 'del suelo arriba', 'suelo arriba'], ['bar']);
  E('barbell-front-rack-lunge', 'Barbell Front Rack Lunge', 'bar', 2, 'Barra y discos', 'Cuádriceps y glúteos, core', 'Zancadas con la barra apoyada delante en los hombros y los codos altos; el tronco no se va adelante.', ['zancada con barra delante', 'zancada en rack', 'front rack lunge']);
  E('hang-power-clean', 'Hang Power Clean', 'wl', 2, 'Barra y discos', 'Glúteos y piernas, espalda, trapecio, core', 'Desde colgado, con la barra por encima de las rodillas: salto de cadera y recibe la barra en los hombros en media sentadilla.', ['hpc', 'cargada de fuerza colgante', 'cargada colgante de fuerza']);
  E('hang-power-snatch', 'Hang Power Snatch', 'wl', 2, 'Barra y discos', 'Glúteos y piernas, hombro, espalda, trapecio, core', 'Desde colgado, con la barra por encima de las rodillas: salto de cadera y recibe la barra arriba en media sentadilla con los brazos bloqueados.', ['hps', 'arrancada de fuerza colgante', 'arrancada colgante de fuerza']);
  E('power-jerk', 'Power Jerk', 'wl', 2, 'Barra', 'Hombro y piernas, tríceps, core', 'Barra en los hombros: flexión, empuje fuerte y salta a abrir un poco los pies para recibirla arriba en media sentadilla.', ['envión de potencia', 'envión de fuerza con salto']);
  E('pause-front-squat', 'Pause Front Squat', 'bar', 2, 'Barra, discos y rack', 'Cuádriceps y glúteos, core, espalda', 'Sentadilla frontal con 2 o 3 segundos quieto abajo, codos altos y sin rebotar.', ['sentadilla frontal con pausa', 'front squat con pausa']);
  E('clean-deadlift', 'Clean Deadlift', 'wl', 2, 'Barra y discos', 'Isquios y glúteos, espalda, cuádriceps, agarre', 'Peso muerto con el agarre y la postura de la cargada: hombros por delante de la barra y espalda firme.', ['peso muerto de cargada']);
  E('clean-high-pull', 'Clean High Pull', 'wl', 2, 'Barra y discos', 'Trapecio y piernas, hombro, glúteos', 'Tirón de cargada terminando con los codos altos y la barra a la altura del pecho.', ['tirón alto de cargada']);
  E('zercher-squat', 'Zercher Squat', 'bar', 3, 'Barra, discos y rack', 'Cuádriceps y glúteos, core, espalda, bíceps', 'Barra en el hueco de los codos y pegada al cuerpo; baja a sentadilla con el pecho alto.', ['sentadilla zercher', 'zercher']);
  E('split-clean', 'Split Clean', 'wl', 3, 'Barra y discos', 'Glúteos y piernas, espalda, trapecio, core', 'Cargada recibiendo la barra en los hombros con las piernas en tijera; luego junta los pies.', ['cargada en tijera']);
  E('split-snatch', 'Split Snatch', 'wl', 3, 'Barra y discos', 'Glúteos y piernas, hombro, espalda, trapecio, core', 'Arrancada recibiendo la barra arriba con las piernas en tijera; luego junta los pies.', ['arrancada en tijera']);
  E('sots-press', 'Sots Press', 'wl', 3, 'Pica o barra', 'Hombro, core, movilidad', 'Sentado abajo en la sentadilla con la barra en la nuca: empújala arriba sin levantarte.', ['press sots', 'press en sentadilla'], ['mov']);
  E('tall-clean', 'Tall Clean', 'wl', 2, 'Barra', 'Trapecio y piernas, hombro, técnica de cargada', 'De puntillas con la barra en la cadera: métete rápido debajo y recíbela en sentadilla, sin salto.', ['cargada alta', 'cargada desde de pie'], ['mov']);
  E('tall-snatch', 'Tall Snatch', 'wl', 2, 'Pica o barra', 'Hombro y trapecio, piernas, core, técnica de arrancada', 'De puntillas con la barra en la cadera: métete rápido debajo y recíbela arriba en sentadilla.', ['arrancada alta', 'arrancada desde de pie'], ['mov']);
  E('bear-complex', 'Bear Complex', 'bar', 3, 'Barra y discos', 'Glúteos y piernas, hombro, espalda, tríceps, core', 'Sin soltar la barra: power clean, front squat, push press, back squat y push press. Eso es una repetición.', ['complejo del oso', 'the bear'], ['wl']);
  E('floor-press', 'Floor Press', 'bar', 2, 'Barra, discos y rack', 'Pecho, tríceps', 'Tumbado en el suelo: baja hasta que los codos toquen el suelo, pausa y empuja.', ['press desde el suelo', 'press de suelo'], ['pmp']);
  E('incline-bench-press', 'Incline Bench Press', 'bar', 2, 'Barra y banco inclinado', 'Pecho alto, hombro', 'Press de banca con el respaldo inclinado: baja la barra a la parte alta del pecho y empuja.', ['press inclinado', 'press de banca inclinado'], ['pmp']);
  // Gimnásticos
  E('ring-push-up', 'Ring Push-up', 'gym', 2, 'Anillas', 'Pecho, tríceps, core', 'Flexión con las manos en anillas bajas sin que se abran; arriba, gira un poco las palmas hacia fuera.', ['flexión en anillas', 'flexiones en anillas'], ['cal']);
  E('pegboard', 'Pegboard Climb', 'gym', 4, 'Pegboard y dos clavijas', 'Dorsal, bíceps, agarre', 'Colgado de las dos clavijas, súbelas de agujero en agujero alternando los brazos, sin ayudarte de las piernas.', ['pegboard', 'peg board', 'tablero de clavijas', 'escalada en pegboard'], ['cal']);
  E('strict-toes-to-bar', 'Strict Toes-to-Bar', 'gym', 3, 'Barra de dominadas', 'Abdomen, dorsal', 'Colgado y sin balanceo, sube las dos piernas a la vez, juntas y estiradas, hasta tocar la barra con los pies.', ['toes to bar estricto', 't2b estricto', 'pies a la barra estricto'], ['cal']);
  E('strict-knees-to-elbows', 'Strict Knees-to-Elbows', 'gym', 2, 'Barra de dominadas', 'Abdomen', 'Colgado y sin balanceo, sube las rodillas hasta tocar los codos.', ['rodillas a los codos estricto', 'k2e estricto'], ['cal']);
  E('strict-chest-to-bar', 'Strict Chest-to-Bar Pull-up', 'gym', 3, 'Barra de dominadas', 'Dorsal, bíceps', 'Dominada sin balanceo hasta tocar la barra con el pecho.', ['c2b estricto', 'pecho a barra estricto', 'chest to bar estricto'], ['cal']);
  E('jumping-chest-to-bar', 'Jumping Chest-to-Bar Pull-up', 'gym', 1, 'Barra de dominadas y cajón', 'Dorsal, piernas', 'Ayúdate de un salto para llevar el pecho a la barra y baja despacio.', ['c2b con salto', 'pecho a barra con salto']);
  E('jumping-bar-muscle-up', 'Jumping Bar Muscle-up', 'gym', 2, 'Barra baja o cajón', 'Dorsal, tríceps', 'Con la barra a la altura del pecho, salta, pasa el pecho por encima y estira los brazos.', ['muscle up con salto', 'bmu con salto']);
  E('strict-bar-muscle-up', 'Strict Bar Muscle-up', 'gym', 4, 'Barra de dominadas', 'Dorsal, tríceps, pecho', 'Sin balanceo: dominada alta, pasa el pecho por encima de la barra y estira los brazos.', ['bar muscle up estricto', 'bmu estricto'], ['cal']);
  E('wall-facing-hspu', 'Wall-facing Handstand Push-up', 'gym', 4, 'Pared y esterilla', 'Hombro, tríceps', 'En pino de cara a la pared: baja hasta tocar el suelo con la cabeza y empuja, sin apoyar la cara en la pared.', ['hspu de cara a la pared', 'flexión en pino de cara a la pared', 'wall facing hspu']);
  E('freestanding-hspu', 'Freestanding Handstand Push-up', 'cal', 4, 'Esterilla', 'Hombro, tríceps, equilibrio', 'Flexión en pino sin pared: baja con control y empuja sin perder el equilibrio.', ['hspu libre', 'flexión en pino libre', 'hspu sin pared'], ['gym']);
  E('ring-l-sit', 'Ring L-sit', 'gym', 3, 'Anillas', 'Abdomen, hombro', 'Apoyado en las anillas con los brazos rectos y pegados al cuerpo, piernas estiradas al frente en L.', ['l-sit en anillas', 'l sit en anillas'], ['cal']);
  E('handstand-pirouette', 'Handstand Pirouette', 'gym', 4, 'Esterilla', 'Hombro, equilibrio', 'En pino, gira media vuelta o una entera moviendo una mano y luego la otra, sin caer.', ['pirueta en pino', 'pirouette'], ['cal']);
  E('ring-forward-roll', 'Forward Roll from Support', 'gym', 3, 'Anillas', 'Core, hombro', 'Desde el apoyo en anillas, sube la cadera, rueda adelante con los brazos pegados al cuerpo y baja despacio hasta quedar colgado.', ['voltereta adelante en anillas', 'forward roll'], ['cal']);
  E('ring-backward-roll', 'Backward Roll to Support', 'gym', 3, 'Anillas', 'Core, hombro', 'Colgado de las anillas, sube las piernas, rueda atrás pasando boca abajo y empuja hasta quedar en apoyo con los brazos rectos.', ['voltereta atrás en anillas', 'voltereta al apoyo', 'backward roll'], ['cal']);
  E('pull-over', 'Pull-over', 'gym', 2, 'Barra de dominadas', 'Dorsal, abdomen', 'Colgado, tira de la barra hacia la cadera y pasa por encima rodando hasta quedar apoyado arriba.', ['vuelta a la barra', 'dominada con vuelta'], ['cal']);
  E('glide-kip', 'Glide Kip', 'gym', 4, 'Barra baja', 'Abdomen, dorsal', 'Desliza los pies al frente colgado de la barra, sube los pies a la barra y empuja hasta quedar apoyado encima.', ['kip deslizado', 'kip de gimnasia'], ['cal']);
  E('shoot-through', 'Shoot-through', 'gym', 2, 'Paralelas bajas', 'Hombro, core', 'En plancha con las manos en las paralelas, pasa las piernas entre los brazos hasta quedar sentado y vuelve atrás.', ['paso de piernas', 'shoot through'], ['cal']);
  E('back-scale', 'Back Scale', 'gym', 2, 'Sin material', 'Glúteos, espalda, equilibrio', 'Sobre una pierna, inclina el tronco al frente y sube la otra pierna atrás hasta quedar en horizontal.', ['balanza atrás', 'avión', 'equilibrio en balanza'], ['mov']);
  E('front-scale', 'Front Scale', 'gym', 2, 'Sin material', 'Cadera, abdomen, equilibrio', 'Sobre una pierna, sube la otra estirada al frente lo más alto posible y aguanta con el tronco recto.', ['balanza al frente', 'equilibrio con pierna al frente'], ['mov']);
  E('inverted-burpee', 'Inverted Burpee', 'gym', 4, 'Esterilla', 'Core y piernas, glúteos, hombro', 'Burpee y, al levantarte, siéntate y rueda atrás hasta apoyarte en los hombros con las piernas arriba; vuelve rodando y ponte de pie.', ['burpee invertido'], ['gim']);
  // Mancuernas, kettlebell, saco y objetos
  E('db-overhead-walking-lunge', 'Dumbbell Overhead Walking Lunge', 'pes', 2, 'Mancuerna', 'Cuádriceps y glúteos, hombro, core', 'Zancadas caminando con una mancuerna arriba y el brazo bloqueado. Cambia de brazo cuando toque.', ['zancada con mancuerna arriba', 'db overhead lunge', 'overhead lunge con mancuerna', 'zancada overhead con mancuerna']);
  E('db-hang-clean-and-jerk', 'Dumbbell Hang Clean and Jerk', 'pes', 2, 'Mancuerna', 'Glúteos y piernas, hombro, tríceps, core', 'Desde colgado, con la mancuerna junto a la rodilla: súbela al hombro con un salto de cadera y empújala arriba con ayuda de las piernas.', ['db hang clean to overhead', 'hang clean to overhead con mancuerna', 'cargada colgante y envión con mancuerna']);
  E('lateral-burpee-over-db', 'Lateral Burpee Over Dumbbell', 'gim', 1, 'Mancuerna', 'Pecho y piernas, hombro, tríceps, core', 'Burpee al lado de la mancuerna y salto lateral por encima de ella, con los dos pies en el aire.', ['burpee lateral sobre mancuerna', 'burpee sobre mancuerna', 'burpee over dumbbell'], ['pes']);
  E('db-box-step-up', 'Dumbbell Box Step-up', 'pes', 1, 'Mancuerna y cajón', 'Cuádriceps y glúteos', 'Sube al cajón con la mancuerna en la mano o en el hombro, estira del todo arriba y baja de un pie en un pie.', ['subidas al cajón con mancuerna', 'step up con mancuerna', 'db step up', 'box step over', 'db box step over'], ['gim']);
  E('db-front-squat', 'Dumbbell Front Squat', 'pes', 1, 'Mancuernas', 'Cuádriceps y glúteos', 'Mancuernas apoyadas en los hombros y codos altos; baja a sentadilla completa.', ['sentadilla frontal con mancuernas', 'db front squat']);
  E('db-push-press', 'Dumbbell Push Press', 'pes', 1, 'Mancuernas', 'Hombro y piernas, tríceps, core', 'Mancuernas en los hombros: pequeña flexión de piernas y empuje arriba hasta bloquear los brazos.', ['push press con mancuernas', 'db push press']);
  E('plate-ground-to-overhead', 'Plate Ground to Overhead', 'pes', 1, 'Disco', 'Glúteos y hombro, piernas, espalda, core', 'Coge el disco del suelo y súbelo con los brazos rectos hasta arriba en un solo movimiento, ayudándote de la cadera.', ['disco del suelo arriba', 'plate g2oh', 'disco arriba'], ['fun']);
  E('db-front-rack-lunge', 'Dumbbell Front Rack Lunge', 'pes', 1, 'Mancuernas', 'Cuádriceps y glúteos', 'Zancadas con las mancuernas apoyadas en los hombros y el tronco recto.', ['zancada con mancuernas en los hombros', 'db front rack lunge']);
  E('db-hang-power-clean', 'Dumbbell Hang Power Clean', 'pes', 1, 'Mancuernas', 'Glúteos y piernas, espalda, trapecio, agarre', 'Desde colgado, con las mancuernas junto a las rodillas: salto de cadera y recíbelas en los hombros en media sentadilla.', ['cargada colgante con mancuernas', 'db hang power clean']);
  E('db-deadlift', 'Dumbbell Deadlift', 'pes', 1, 'Mancuernas', 'Isquios y glúteos', 'Mancuernas a los lados: baja llevando la cadera atrás con la espalda recta y sube apretando glúteos.', ['peso muerto con mancuernas', 'db deadlift']);
  E('db-overhead-squat', 'Dumbbell Overhead Squat', 'pes', 3, 'Mancuerna', 'Cuádriceps y glúteos, hombro, core', 'Con una mancuerna arriba y el brazo bloqueado, baja a sentadilla sin que se mueva el brazo.', ['sentadilla overhead con mancuerna', 'db ohs', 'sentadilla con mancuerna arriba']);
  E('db-goblet-lunge', 'Dumbbell Goblet Lunge', 'pes', 1, 'Mancuerna o kettlebell', 'Cuádriceps y glúteos', 'Zancadas con una mancuerna sujeta en vertical delante del pecho.', ['zancada goblet', 'zancada con mancuerna al pecho'], ['kb']);
  E('db-curl', 'Dumbbell Curl', 'pes', 1, 'Mancuernas', 'Bíceps', 'Codos pegados y quietos: sube las mancuernas girando las palmas hacia arriba, sin balancearte.', ['curl con mancuernas', 'curl de bíceps con mancuernas'], ['pmp']);
  E('sandbag-to-shoulder', 'Sandbag to Shoulder', 'pes', 2, 'Sandbag', 'Glúteos y espalda, isquios, bíceps, core', 'Del suelo, sube el saco al pecho y con un salto de cadera déjalo sobre un hombro. Alterna el hombro.', ['saco al hombro', 'cargada de saco al hombro'], ['fun', 'hyx']);
  E('db-push-jerk', 'Dumbbell Push Jerk', 'pes', 2, 'Mancuernas', 'Hombro y piernas, tríceps, core', 'Mancuernas en los hombros: flexión, empuje y métete debajo en media sentadilla con los brazos bloqueados.', ['push jerk con mancuernas', 'envión con mancuernas']);
  E('db-squat-snatch', 'Dumbbell Squat Snatch', 'pes', 3, 'Mancuerna', 'Glúteos y piernas, hombro, espalda, core', 'Arrancada con mancuerna recibiéndola arriba en sentadilla completa.', ['arrancada con mancuerna en sentadilla', 'db squat snatch']);
  E('sandbag-front-squat', 'Sandbag Front Squat', 'pes', 1, 'Sandbag', 'Cuádriceps y glúteos, core, espalda', 'Saco abrazado alto contra el pecho; baja a sentadilla con el tronco recto.', ['sentadilla con saco', 'sentadilla con sandbag'], ['fun']);
  E('kb-clean-and-jerk', 'Kettlebell Clean and Jerk', 'kb', 2, 'Kettlebell', 'Glúteos y piernas, hombro, tríceps, core', 'Cargada de la kettlebell al rack y, desde ahí, flexión, empuje y métete debajo con el brazo bloqueado.', ['cargada y envión con kettlebell', 'kb clean and jerk']);
  E('kb-windmill', 'Kettlebell Windmill', 'kb', 2, 'Kettlebell', 'Oblicuos, hombro, cadera', 'Kettlebell arriba con el brazo bloqueado: lleva la cadera atrás y baja la otra mano hacia el pie sin dejar de mirar la pesa.', ['molino con kettlebell', 'windmill', 'molino'], ['mov', 'cor']);
  E('kb-halo', 'Kettlebell Halo', 'kb', 1, 'Kettlebell', 'Hombro (movilidad)', 'Sujeta la kettlebell por los cuernos y rodéala alrededor de la cabeza, cerca del cuello.', ['halo con kettlebell'], ['mov']);
  E('kb-single-leg-deadlift', 'Kettlebell Single-Leg Deadlift', 'kb', 2, 'Kettlebell', 'Isquios y glúteos, equilibrio', 'Sobre una pierna, baja la kettlebell hacia el suelo con la otra pierna atrás y la espalda recta.', ['peso muerto a una pierna con kettlebell', 'kb single leg deadlift']);
  E('med-ball-chest-pass', 'Medicine Ball Chest Pass', 'pes', 1, 'Balón medicinal y pared', 'Pecho, tríceps', 'Balón al pecho: lánzalo fuerte contra la pared con los dos brazos, recógelo y repite.', ['pase de pecho', 'lanzamiento de pecho', 'chest pass'], ['fun']);
  E('med-ball-overhead-throw', 'Medicine Ball Overhead Throw', 'pes', 1, 'Balón medicinal', 'Glúteos y piernas, hombro, core', 'Balón detrás de la cabeza: lánzalo fuerte al frente o contra la pared usando todo el cuerpo.', ['lanzamiento por encima de la cabeza', 'overhead throw', 'lanzamiento de balón por encima'], ['fun']);
  E('yoke-carry', 'Yoke Carry', 'fun', 3, 'Yugo (yoke)', 'Piernas y core, espalda, trapecio', 'Yugo en la espalda como en la sentadilla: camina con pasos cortos y rápidos sin que se balancee.', ['paseo con yugo', 'yugo', 'yoke'], ['pes']);
  // Cardio, máquinas y Hyrox
  E('sled-drag', 'Sled Drag', 'hyx', 1, 'Trineo y cuerda o asas', 'Cuádriceps y glúteos', 'De cara al trineo y agarrado a la cuerda o las asas, camina hacia atrás con pasos cortos y la cadera baja.', ['arrastre de trineo hacia atrás', 'trineo hacia atrás', 'backward sled drag'], ['fun']);
  E('assault-runner', 'Assault Runner', 'car', 1, 'Cinta curva', 'Piernas, cardio', 'Corre en la cinta curva: la cinta la mueves tú y, cuanto más adelante pisas, más rápido va.', ['cinta curva', 'curved treadmill', 'cinta de correr curva'], ['hyx']);
  E('swim', 'Swim', 'car', 2, 'Piscina', 'Dorsal y hombro, pecho, tríceps, piernas, core, cardio', 'Nada a crol con brazadas largas y la cara en el agua, respirando de lado.', ['nadar', 'natación', 'crol']);
  // Calentamiento y movilidad
  E('downward-dog', 'Downward Dog', 'mov', 1, 'Esterilla', 'Isquios, gemelos, hombro', 'Manos y pies en el suelo con la cadera arriba, en forma de V: empuja el suelo y lleva los talones abajo.', ['perro boca abajo', 'down dog']);
  E('down-dog-to-cobra', 'Down Dog to Cobra', 'mov', 1, 'Esterilla', 'Columna, hombro, cadera', 'Desde el perro boca abajo, baja la cadera al suelo y sube el pecho con los brazos estirados (cobra); vuelve.', ['perro a cobra', 'cobra', 'perro boca abajo a cobra']);
  E('monster-walk', 'Lateral Band Walk', 'mov', 1, 'Goma pequeña', 'Glúteo medio', 'Goma por encima de las rodillas o en los tobillos, en media sentadilla: pasos laterales sin juntar los pies.', ['monster walk', 'paseo con goma', 'pasos laterales con goma', 'band walk'], ['fun']);
  E('toy-soldiers', 'Toy Soldiers', 'mov', 1, 'Sin material', 'Isquios (movilidad)', 'Caminando, sube una pierna recta al frente y toca la punta del pie con la mano contraria.', ['soldaditos', 'patadas de soldado', 'frankensteins']);
  E('arch-rock', 'Arch Rock', 'gym', 2, 'Sin material', 'Lumbares, glúteos, hombro', 'Boca abajo en arco, con brazos y piernas arriba: balancéate adelante y atrás sin perder la forma.', ['balanceo en arco', 'superman rock'], ['cor']);
  E('pogo-hops', 'Pogo Hops', 'mov', 1, 'Sin material', 'Gemelos, tobillos', 'Saltitos rápidos con las piernas casi rectas, rebotando con la parte delantera del pie.', ['pogos', 'saltitos de tobillo', 'pogo jumps'], ['car']);
  E('a-skips', 'A-Skips', 'mov', 1, 'Sin material', 'Flexores de cadera, gemelos, técnica de carrera', 'Sube una rodilla a la altura de la cadera mientras das un saltito con la otra pierna; alterna y acompaña con los brazos.', ['skipping a', 'a skip'], ['car']);
  E('lateral-shuffle', 'Lateral Shuffle', 'mov', 1, 'Sin material', 'Glúteos y cuádriceps, aductores, gemelos, agilidad', 'En media sentadilla, desplázate de lado con pasos rápidos sin cruzar ni juntar los pies.', ['desplazamiento lateral', 'shuffle', 'pasos laterales'], ['fun']);
  E('carioca', 'Carioca', 'mov', 1, 'Sin material', 'Cadera, coordinación', 'Desplázate de lado cruzando un pie por delante y luego por detrás del otro, girando la cadera.', ['paso cruzado lateral', 'grapevine'], ['fun']);
  E('crab-walk', 'Crab Walk', 'mov', 1, 'Sin material', 'Tríceps, glúteos, hombro', 'Sentado con manos y pies en el suelo, sube la cadera y camina hacia atrás o hacia delante como un cangrejo.', ['paso de cangrejo', 'cangrejo'], ['gim']);
  E('spiderman-lunge', 'Spiderman Lunge', 'mov', 1, 'Sin material', 'Cadera (movilidad)', 'Desde plancha, lleva un pie junto a la mano del mismo lado, deja caer la cadera y vuelve; alterna.', ['zancada spiderman', 'spiderman con zancada']);
  E('wall-slides', 'Wall Slides', 'mov', 1, 'Pared', 'Hombro, escápulas (movilidad)', 'Espalda y brazos pegados a la pared en forma de W: sube los brazos deslizando sin despegarlos.', ['deslizamientos en la pared', 'ángeles en la pared', 'wall angels']);
  E('childs-pose', "Child's Pose", 'mov', 1, 'Esterilla', 'Espalda, cadera (estiramiento)', 'De rodillas, siéntate sobre los talones y estira los brazos al frente con la frente en el suelo. Respira despacio.', ['postura del niño', 'postura del bebé', 'balasana']);
  // Core y accesorios
  E('ghd-back-extension', 'GHD Back Extension', 'cor', 2, 'GHD', 'Lumbares, glúteos', 'Cadera fija en el GHD: baja redondeando la espalda y súbela poco a poco hasta quedar recto.', ['extensión de espalda en ghd', 'back extension']);
  E('ghd-hip-and-back-extension', 'GHD Hip and Back Extension', 'cor', 2, 'GHD', 'Glúteos, lumbares', 'Las dos en una: baja redondeando la espalda y sube primero con la cadera y después desenrollando la espalda.', ['extensión de cadera y espalda en ghd', 'hip and back extension']);
  E('lying-leg-raise', 'Lying Leg Raise', 'cor', 1, 'Esterilla', 'Abdomen', 'Tumbado boca arriba, sube las piernas rectas hasta la vertical y bájalas despacio sin despegar la zona lumbar.', ['elevación de piernas tumbado', 'elevaciones de piernas en el suelo'], ['pmp']);
  E('flutter-kicks', 'Flutter Kicks', 'cor', 1, 'Esterilla', 'Abdomen', 'Tumbado con las piernas rectas un poco despegadas del suelo: muévelas arriba y abajo alternando, rápido.', ['patadas de tijera', 'tijeras', 'flutter'], ['pmp']);
  E('bicycle-crunch', 'Bicycle Crunch', 'cor', 1, 'Esterilla', 'Oblicuos, abdomen', 'Tumbado, lleva el codo a la rodilla contraria mientras estiras la otra pierna; alterna como pedaleando.', ['bicicleta', 'crunch bicicleta', 'abdominal bicicleta'], ['pmp']);
  E('glute-ham-raise', 'Glute-Ham Raise', 'cor', 3, 'GHD', 'Isquios y glúteos', 'En el GHD con las rodillas en el apoyo: baja el cuerpo recto hasta la horizontal y sube tirando con los isquios.', ['ghr', 'curl nórdico en ghd'], ['cal']);
  E('calf-raise', 'Calf Raise', 'pmp', 1, 'Escalón o sin material', 'Gemelos', 'Ponte de puntillas lo más alto posible, aguanta un segundo arriba y baja despacio.', ['elevación de talones', 'elevaciones de gemelos', 'puntillas'], ['fun']);
  E('plank-jacks', 'Plank Jacks', 'cor', 1, 'Sin material', 'Core, hombro, cardio', 'En plancha alta, abre y cierra los pies con un saltito, como en los jumping jacks, sin subir la cadera.', ['jumping jacks en plancha', 'plancha con saltos'], ['gim']);

  /* ---------- dibujos que ya sirven para otro ejercicio ---------- */
  function samePic(id, from) { var a = byId[id], b = byId[from]; if (!a || !b) return; ['f', 'lab', 'loop', 'm', 'md', 'ti', 'ik'].forEach(function (k) { if (b[k] !== undefined) a[k] = b[k]; }); }
  samePic('double-under', 'comba'); samePic('crossovers', 'comba'); samePic('triple-under', 'comba');
  // «double unders» ya tiene su propia ficha
  if (byId.comba) byId.comba.alias = (byId.comba.alias || []).filter(function (a) { return !/double|doble/i.test(a); }).concat(['single unders', 'saltos simples']);
  ['clean', 'snatch'].forEach(function (id) { if (byId[id]) byId[id].alias = byId[id].alias.filter(function (x) { return !/de fuerza|colgad/i.test(x); }); });
  // un «otro nombre» que es el nombre de otro ejercicio se quita (p. ej. «power clean» en Clean): así cada nombre lleva a su ficha
  (function () {
    function nk(s) { return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); }
    var names = {}; Fig.LIB.forEach(function (e) { names[nk(e.n)] = e.id; });
    Fig.LIB.forEach(function (e) { e.alias = (e.alias || []).filter(function (a) { var o = names[nk(a)]; return !o || o === e.id; }); });
  })();

  /* ---------- progresiones: cada familia va del más fácil al más difícil ---------- */
  Fig.FAM = [];
  function F(id, n, steps, esc) { Fig.FAM.push({ id: id, n: n, s: steps.filter(function (x) { return byId[x]; }), esc: esc }); }
  F('sentadilla', 'Sentadilla', ['sentadilla-asistida', 'sentadilla-a-cajon', 'sentadilla-al-aire', 'sentadilla-con-pausa', 'zancada-bulgara', 'shrimp-squat', 'pistol-asistida', 'pistol-squat'], 'Si no sale, sentadilla a un cajón o agarrado. Para impacto bajo, sin saltos.');
  F('zancada', 'Zancada', ['zancada-estatica', 'zancada-atras', 'zancada', 'zancada-caminando', 'zancada-con-salto'], 'Si cuesta el equilibrio, zancada estática o agarrado a algo. Sin impacto: sin salto.');
  F('bisagra', 'Bisagra de cadera', ['glute-bridge', 'puente-una-pierna', 'peso-muerto-una-pierna', 'nordic-curl-goma', 'nordic-curl'], 'El nordic se escala con goma o haciendo solo la bajada.');
  F('flexion', 'Flexión', ['flexion-pared', 'flexion-inclinada', 'flexion-rodillas', 'flexion', 'hand-release-push-up', 'flexion-diamante', 'pseudo-planche-push-up', 'flexion-arquero', 'flexion-una-mano'], 'Si no sale, manos en un banco o en la pared antes que de rodillas: así el cuerpo trabaja recto.');
  F('burpee', 'Burpee', ['up-down', 'burpee-paso-atras', 'burpee', 'burpee-sobre-barra', 'bar-facing-burpee', 'burpee-box-jump', 'burpee-dominada'], 'Sin impacto: burpee con paso atrás. Sin flexión: up-down.');
  F('saltos', 'Saltos', ['salto-vertical', 'box-step-up', 'salto-al-cajon', 'box-jump-over', 'broad-jump', 'tuck-jump'], 'Si no puedes saltar, subidas al cajón (step-ups). Cajón más bajo para empezar.');
  F('dominada', 'Dominada', ['colgado-activo', 'scap-pull-up', 'ring-row', 'dominada-salto', 'dominada-negativa', 'dominada-goma', 'dominada', 'kip-swing', 'kipping-pull-up', 'jumping-chest-to-bar', 'chest-to-bar', 'butterfly-pull-up', 'strict-chest-to-bar'], 'En clase: dominada con salto o remo en anillas. Material: barra, anillas, gomas y cajón.');
  F('t2b', 'Toes to bar', ['hanging-knee-raise', 'knees-to-elbows', 't2b-alterno', 'toes-to-bar', 'strict-knees-to-elbows', 'strict-toes-to-bar'], 'Si no sale, rodillas al pecho colgado o V-ups en el suelo.');
  F('hspu', 'Flexión en pino', ['pike-push-up', 'pike-push-up-cajon', 'hspu-negativa', 'handstand-push-up', 'hspu-kipping', 'hspu-deficit', 'wall-facing-hspu', 'freestanding-hspu'], 'En clase: flexión pike con pies en cajón. Material: pared lisa y esterilla o AbMat para la cabeza.');
  F('hsw', 'Caminar en pino', ['wall-walk', 'pino-nariz-pared', 'shoulder-taps-pino', 'freestanding-handstand', 'handstand-walk'], 'En clase: toques de hombro en la pared o wall walks.');
  F('bmu', 'Muscle-up en barra', ['kip-swing', 'bmu-transicion-baja', 'box-bar-muscle-up', 'jumping-bar-muscle-up', 'bar-muscle-up', 'strict-bar-muscle-up'], 'Si no sale: dominadas pecho a barra + fondos en barra.');
  F('rmu', 'Muscle-up en anillas', ['ring-row', 'ring-pull-up', 'false-grip-hang', 'false-grip-ring-row', 'ring-dip', 'low-ring-transition', 'banded-muscle-up', 'ring-muscle-up', 'strict-muscle-up'], 'Antes de empezar, unas 5 dominadas, 5 fondos y 10 flexiones. Si no sale: dominadas en anillas + fondos.');
  F('cuerda', 'Trepa de cuerda', ['rope-pull-lying', 'rope-foot-lock', 'rope-climb', 'legless-rope-climb'], 'Si no sale: tirones de cuerda desde el suelo. Material: cuerda y colchoneta debajo.');
  F('fondos', 'Fondos', ['support-hold', 'dip-negativo', 'dip', 'ring-dip', 'bulgarian-ring-dip', 'weighted-dip'], 'Si no sale: fondos con goma, solo la bajada o fondos en banco.');
  F('front-lever', 'Front lever', ['colgado-activo', 'scap-pull-up', 'tuck-front-lever', 'adv-tuck-front-lever', 'one-leg-front-lever', 'straddle-front-lever', 'front-lever', 'front-lever-row'], 'Sube de paso al aguantar 10 a 20 segundos limpios. Una goma bajo la cadera ayuda.');
  F('back-lever', 'Back lever', ['skin-the-cat', 'german-hang', 'tuck-back-lever', 'adv-tuck-back-lever', 'straddle-back-lever', 'back-lever'], 'Calienta bien los hombros y los codos; entra poco a poco en el German hang.');
  F('planche', 'Planche', ['frog-stand', 'planche-lean', 'tuck-planche', 'adv-tuck-planche', 'straddle-planche', 'planche'], 'Calienta las muñecas antes. Una goma bajo la cadera ayuda; las paralettes quitan carga a las muñecas.');
  F('l-sit', 'L-sit y V-sit', ['tuck-l-sit', 'l-sit', 'ring-l-sit', 'v-sit'], 'Si no sale, una pierna estirada y la otra encogida.');
  F('pino', 'Pino', ['pino-nariz-pared', 'handstand-hold', 'freestanding-handstand', 'handstand-pirouette', 'press-handstand'], 'Empieza de cara a la pared; para salir, rueda o gira de lado.');
  F('oap', 'Dominada a una mano', ['dominada-lastre', 'archer-pull-up', 'typewriter-pull-up', 'one-arm-pull-up'], 'Ayúdate con una toalla o una goma en la otra mano.');
  F('bandera', 'Bandera humana', ['vertical-flag', 'human-flag'], 'Haz solo la bajada con una rodilla doblada antes de la bandera completa.');
  F('remo-h', 'Remo (tirón horizontal)', ['ring-row', 'inverted-row', 'archer-row', 'tuck-front-lever-row', 'front-lever-row'], 'Cuanto más vertical está el cuerpo, más fácil.');
  F('arrancada', 'Arrancada', ['burgener-down-and-up', 'muscle-snatch', 'snatch-push-press', 'sentadilla-overhead', 'heaving-snatch-balance', 'drop-snatch', 'snatch-balance', 'hang-power-snatch', 'hang-snatch', 'power-snatch', 'split-snatch', 'snatch'], 'Aprende con pica o barra vacía, de arriba abajo: colgado alto, colgado y suelo. Sin movilidad arriba: arrancada con mancuerna.');
  F('cargada', 'Cargada', ['med-ball-clean', 'sentadilla-frontal', 'romanian-deadlift', 'muscle-clean', 'hang-power-clean', 'hang-clean', 'power-clean', 'split-clean', 'clean', 'clean-and-jerk'], 'Escalar es bajar carga, empezar desde colgado o recibir en media sentadilla (power).');
  F('envion', 'Envión', ['press-estricto', 'push-press', 'push-jerk', 'power-jerk', 'split-jerk'], 'Empieza bajando y aguantando la flexión de piernas antes de empujar.');
  F('ohs', 'Sentadilla overhead', ['plate-overhead-squat', 'db-overhead-squat', 'sentadilla-overhead', 'sots-press', 'snatch-balance'], 'Empieza con pica o disco; si faltan hombros, sentadilla frontal.');
  F('sentadilla-carga', 'Sentadilla con carga', ['goblet-squat', 'db-front-squat', 'sentadilla-frontal', 'pause-front-squat', 'sentadilla-trasera', 'sentadilla-pausa-barra', 'zercher-squat', 'sentadilla-overhead'], 'Escalar: menos carga o kettlebell en lugar de barra.');
  F('peso-muerto', 'Peso muerto', ['good-morning', 'kb-deadlift', 'db-deadlift', 'romanian-deadlift', 'peso-muerto', 'clean-deadlift', 'deficit-deadlift'], 'Aprende la bisagra con una pica en la espalda antes de cargar.');
  F('press-v', 'Press vertical', ['db-shoulder-press', 'db-push-press', 'press-estricto', 'push-press', 'push-jerk'], 'Escalar: mancuernas o menos carga.');
  F('press-h', 'Press horizontal', ['flexion', 'ring-push-up', 'floor-press', 'db-bench-press', 'press-de-banca', 'incline-bench-press', 'close-grip-bench'], 'Con barra, siempre con seguros o alguien que ayude.');
  F('remo-carga', 'Remo con carga', ['ring-row', 'db-row', 'remo-con-barra', 'pendlay-row'], 'Escalar: mancuerna a una mano con apoyo en banco.');
  F('thruster', 'Thruster', ['sentadilla-frontal', 'push-press', 'dumbbell-thruster', 'thruster', 'cluster'], 'Escalar: mancuernas o balón; menos carga.');
  F('kb-balanceo', 'Kettlebell: balanceo', ['kb-deadlift', 'kb-single-leg-deadlift', 'kettlebell-swing', 'one-arm-kb-swing', 'american-kb-swing'], 'El balanceo americano se escala al ruso (hasta el pecho).');
  F('kb-balistico', 'Kettlebell: cargada y arrancada', ['one-arm-kb-swing', 'kb-high-pull', 'kb-clean', 'kb-snatch'], 'La cargada y la arrancada salen del balanceo a una mano: primero que ese salga bien.');
  F('kb-press', 'Kettlebell: press', ['kb-halo', 'kb-windmill', 'turkish-get-up', 'kb-press', 'kb-push-press', 'kb-clean-and-jerk', 'double-kb-clean', 'double-kb-front-squat'], 'El press sale del levantamiento turco; escalar es bajar peso.');
  F('mancuernas', 'Mancuernas', ['dumbbell-clean', 'db-hang-power-clean', 'db-clean-and-jerk', 'db-hang-clean-and-jerk', 'dumbbell-snatch', 'db-squat-snatch', 'devil-press', 'man-maker'], 'Escalar: menos peso o una sola mancuerna.');
  F('sandbag', 'Sandbag', ['sandbag-clean', 'sandbag-carry', 'sandbag-front-squat', 'sandbag-lunge', 'sandbag-to-shoulder', 'sandbag-over-shoulder'], 'Escalar: saco más ligero o kettlebell.');
  F('comba', 'Comba', ['comba', 'double-under', 'crossovers', 'triple-under'], 'En clase: cada doble se cambia por 2 o 3 saltos simples.');
  F('hyx-pull', 'Arrastre de trineo', ['seated-rope-pull', 'sled-pull', 'sled-drag'], 'Sin trineo: arrastra un peso con cuerda o tira de una goma.');
  F('hyx-bbj', 'Burpee con salto horizontal', ['broad-jump', 'burpee', 'burpee-broad-jump'], 'Primero burpee y salto por separado; luego en tandas de 5.');
  F('hyx-lunge', 'Zancadas con carga', ['zancada-caminando', 'db-lunge', 'db-goblet-lunge', 'db-front-rack-lunge', 'sandbag-lunge', 'db-overhead-walking-lunge'], 'Escalar: saco más ligero o mancuernas.');
  F('cuerdas', 'Cuerdas de batida', ['battle-rope-waves', 'battle-rope-slams'], 'Escalar: cuerda más fina o tramos más cortos.');
  F('anti-rotacion', 'Anti-rotación', ['plank-shoulder-taps', 'pallof-press', 'suitcase-carry'], 'Escalar: goma más suave o carga más ligera.');
  F('transportes', 'Transportes', ['paseo-del-granjero', 'suitcase-carry', 'kb-rack-carry', 'overhead-carry', 'yoke-carry'], 'Escalar: menos peso o tramos más cortos.');
  F('anti-extension', 'Anti-extensión', ['knee-plank', 'plancha', 'hollow-hold', 'ab-wheel', 'ring-rollout', 'standing-ab-wheel'], 'Escalar: apoyar rodillas o acortar la palanca.');
  F('extension', 'Extensión de espalda', ['superman', 'arch-rock', 'ghd-hip-extension', 'ghd-back-extension', 'ghd-hip-and-back-extension', 'reverse-hyper'], 'Empieza sin peso y con poco recorrido.');
  F('abs-suelo', 'Abdominales en el suelo', ['crunch', 'flutter-kicks', 'bicycle-crunch', 'abdominal', 'lying-leg-raise', 'alternating-v-up', 'v-up', 'ghd-sit-up'], 'El GHD sit-up se empieza con poco recorrido: puede dar agujetas fuertes.');
  F('abs-colgado', 'Abdominales colgado', ['hanging-knee-raise', 'hanging-leg-raise', 'toes-to-bar', 'windshield-wipers'], 'Si no sale, rodillas al pecho o V-ups.');
  F('lateral', 'Core lateral', ['side-plank', 'copenhagen-plank'], 'Escalar: plancha lateral de rodillas.');
  F('mov-hombro', 'Movilidad de hombro', ['arm-circles', 'wall-slides', 'pvc-pass-through', 'dead-hang', 'arch-hang'], 'En los pases con pica, acerca las manos poco a poco.');
  F('mov-cadera', 'Movilidad de cadera', ['squat-sky-reach', 'spiderman-lunge', 'deep-squat-hold', 'sentadilla-cosaca'], 'Agárrate a algo para bajar más al principio.');
  F('gim-suelo', 'Gimnasia en el suelo y en la barra', ['back-scale', 'front-scale', 'shoot-through', 'pull-over', 'glide-kip', 'inverted-burpee'], 'Empieza con poco recorrido y una colchoneta; el glide kip y el pull-over se aprenden en una barra baja.');
  F('gim-anillas', 'Volteretas en anillas', ['support-hold', 'ring-l-sit', 'ring-forward-roll', 'ring-backward-roll'], 'Anillas a la altura del pecho al principio, para poder poner los pies si hace falta.');
  F('mov-columna', 'Movilidad de columna', ['childs-pose', 'cat-camel', 'downward-dog', 'down-dog-to-cobra', 'thoracic-rotation', 'worlds-greatest-stretch'], 'Despacio y sin dolor.');
})(typeof window !== 'undefined' ? window.Fig : require('./engine.js'));
