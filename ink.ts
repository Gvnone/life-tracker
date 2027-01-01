// Everything the app draws as figures: the bosses, you, your companion and the owl of the shop, as flat facets that turn into dots.
// Plain functions with no React in them, so the web's canvas, a phone's SVG and the tests all use the same picture.

// A facet a line: how light it is (0 to 255) or which part it is, then its corners. A corner with a + moves when the mouth opens.
export type Part = 'eye' | 'red' | 'cape' | '';
type Facet = { light: number; part: Part; at: [x: number, y: number, moves: boolean][] };
const facets = (text: string, twin = true): Facet[] => {
  const half = text.trim().split('\n').map(line => {
    const [kind, ...points] = line.trim().split(' '), light = Number(kind);
    return { light: light || 0, part: (Number.isNaN(light) ? kind : '') as Part, at: points.map(p => [...p.split(',').map(parseFloat), p.endsWith('+')] as Facet['at'][number]) };
  });
  // A boss is its right half, and that half mirrored a little darker, so the light comes from one side.
  return !twin ? half : [1, -1].flatMap(side => half.map(f => ({ ...f, light: side > 0 ? f.light : f.light * 0.72, at: f.at.map(([x, y, m]) => [50 + side * x, y, m] as [number, number, boolean]) })));
};

// On a field 100 wide and 118 high; x counts from the middle.
export const FOES: Record<string, Facet[]> = {
  'Stone Golem': facets(`
    48 26,98 50,80 50,118 0,118 0,108
    96 30,96 50,80 50,92 34,108
    170 38,88 50,80 50,85 40,93
    64 0,8 13,2 30,9 42,23 48,46 44,66 49,82 40,98 0,98
    168 0,8 13,2 18,13 14,27 0,30
    92 13,2 30,9 34,20 22,27 14,27 18,13
    128 30,9 42,23 44,33 30,33 22,27 34,20
    30 0,30 14,27 30,33 44,33 46,40 6,46 0,44
    214 0,36 7,38 27,28 46,33 47,46 28,42 6,51 0,48
    4 4,53 28,43 43,46 38,61 13,64
    eye 11,56 33,46 35,51 28,58 14,61
    84 43,46 48,46 44,66 36,76 31,64 38,61
    156 13,64 31,64 27,74 14,79 9,73
    110 31,64 36,76 26,84 14,79 27,74
    196 0,49 6,52 11,67 5,74 0,74
    60 5,74 11,67 9,76 3,78 0,78 0,74
    4 0,81 20,84 38,77 36,92+ 18,97+ 0,95+
    244 1,80 9,81 9,90 1,89
    190 12,82 21,83 20,92 12,91
    222 25,82 33,79 31,89 25,90
    72 0,94+ 18,96+ 37,90+ 49,82 42,107+ 18,115+ 0,116+
    150 0,98+ 13,99+ 18,114+ 0,116+
    104 13,99+ 30,95+ 34,109+ 18,114+
    234 4,95+ 13,96+ 12,86+ 5,86+
    186 17,96+ 27,93+ 26,84+ 18,87+
    0 20,3 23,4 19,13 26,20 21,28 17,20 15,13
    0 40,60 47,57 41,68 45,76 39,82 36,72
    0 8,100+ 11,101+ 9,107+ 13,113+ 9,114+ 5,107+
  `),
  'Swamp Hydra': facets(`
    46 16,118 27,86 36,60 38,32 50,28 50,74 44,96 42,118
    92 40,36 50,30 50,60 43,58
    74 38,64 48,62 45,80 36,80
    62 22,42 46,38 36,51 50,58 35,63 46,77 28,78
    120 24,46 38,42 32,52 26,54
    110 25,58 40,59 32,64
    98 24,8 34,0 45,5 50,17 48,31 38,38 28,31 22,19
    178 24,8 34,0 40,3 37,14 27,16
    215 23,15 39,9 47,12 38,17 27,20
    eye 28,20 41,14 41,19 33,22
    4 24,26 46,25 41,35 31,33
    250 27,26 31,26 30,33
    250 38,26 42,25 40,33
    82 0,31 13,31 25,42 31,58 27,74 20,86 0,88
    165 0,31 13,31 17,43 7,51 0,52
    112 13,31 25,42 27,48 17,43
    8 5,53 15,46 31,45 28,59 13,62
    218 3,49 27,40 32,46 14,51 5,55
    eye 9,57 26,49 26,55 17,60
    2 18,51 20,50 20,59 18,59
    176 0,53 6,56 13,68 13,77 0,78
    110 13,61 28,60 26,73 18,79 13,77
    2 5,69 10,71 9,75 5,74
    5 0,80 13,79 26,74 25,93+ 13,105+ 0,107+
    red 0,92+ 5,92+ 8,104+ 3,102+ 0,105+
    255 7,79 13,78 10,97
    255 18,77 23,75 20,87
    240 1,80 5,80 3,85
    78 26,73 32,77 28,98+ 14,113+ 0,115+ 0,106+ 12,103+ 23,92+
    140 0,106+ 9,105+ 13,113+ 0,115+
    250 13,103+ 18,98+ 14,91+
  `),
  'Night Wolf': facets(`
    70 6,32 15,0 29,14 36,42 20,40
    22 14,12 25,20 30,38 18,36
    120 6,32 15,0 14,12 17,36 10,36
    58 0,30 8,31 22,36 36,41 41,55 50,66 40,67 45,79 34,76 36,90 24,86 0,80
    92 22,36 36,41 41,55 30,58 24,46
    150 0,30 8,31 15,40 5,50 0,56
    100 8,31 22,36 26,44 15,40
    38 30,58 41,55 50,66 40,67 45,79 34,76 36,90 26,84 24,68
    12 4,52 13,46 33,37 37,46 27,58 12,60
    200 3,49 33,34 35,39 14,48 4,54
    eye 10,55 29,44 27,51 17,56
    215 0,54 6,55 12,68 8,72 0,70
    165 6,55 14,60 24,70 27,80 18,74 12,68
    100 14,60 24,64 31,78 27,80 24,70
    70 27,78 31,78 28,94+ 15,109+ 0,111+ 0,103+ 12,101+
    6 0,72 9,73 18,74 27,81 24,92+ 12,103+ 0,105+
    red 0,93+ 8,93+ 11,101+ 0,104+
    255 11,73 18,74 15.5,89
    255 20,76 25,80 21.5,87
    255 4,72 9,73 6.5,79
    255 0,72 3,72 1,77
    255 13,102+ 18,97+ 13.5,90+
    255 7,103+ 11,102+ 9,97+
    8 0,61 8,61 7,67 2,71 0,71
    120 1,62 5,62 4,63.5 1,63.5
  `),
  'Rust Knight': facets(`
    44 16,98 32,84 50,88 50,118 0,118 0,104
    128 32,86 50,90 50,99 27,99
    88 27,99 50,99 50,108 24,109
    190 36,88 44,72 47,90
    150 0,0 7,2 12,10 8,22 0,24
    78 7,2 20,1 25,12 18,24 8,22 12,10
    120 20,1 31,7 32,18 22,22 25,12
    62 27,38 38,32 45,20 43,2 50,14 50,30 43,44 31,54
    168 28,36 38,32 45,20 43,2 47,10 47,24 40,36 30,44
    92 0,18 17,21 29,34 33,52 31,80 18,98 0,106
    196 0,18 17,21 20,37 0,35
    128 17,21 29,34 32,45 21,45 20,37
    0 2,50 32,43 34,57 4,64
    222 0,41 32,34 34,44 5,51 0,52
    eye 8,55 27,49.5 27,55 12,60
    112 4,64 33,57 31,80 18,98 4,103
    160 4,64 18,61 16,97 4,103
    240 0,41 4,42 4,103 0,105
    0 8,70 11,69 11,75 8,76
    0 14,69 17,68 17,74 14,75
    0 21,67 24,66 24,72 21,73
    0 8,79 11,78 11,84 8,85
    0 14,78 17,77 17,83 14,84
    0 21,76 24,75 23,81 21,82
    0 8,88 11,87 11,92 8,93
    0 14,87 17,86 16,91 14,92
    30 27,58 33,57 31,80 24,90
  `),
  'Ash Drake': facets(`
    150 11,27 23,22 38,11 46,0 48,17 37,32 25,38
    66 25,38 37,32 48,17 48,28 36,41 29,45
    118 30,46 50,38 36,55
    70 0,20 10,24 26,36 35,52 31,66 37,77 28,88 0,84
    172 0,20 10,24 16,38 6,50 0,53
    112 10,24 26,36 29,45 16,38
    7 5,53 18,44 36,43 31,57 14,61
    222 3,49 18,39 37,38 33,45 16,49 6,56
    eye 10,57 29,46 27,53 18,58
    146 0,52 6,55 15,65 19,77 10,81 0,79
    212 0,52 4,54 7,66 0,69
    0 5,69 13,71 11,76 5,74
    96 14,61 31,57 33,68 26,81 19,77 15,65
    138 32,59 50,61 34,69
    104 32,71 47,80 30,82
    5 0,81 10,82 19,78 28,82 25,95+ 12,105+ 0,107+
    red 0,95+ 7,95+ 10,103+ 0,106+
    255 8,81 14,80 11.5,93
    255 17,78 22,79 19.5,89
    245 2,80 6,81 4,87
    240 24,80 28,82 25.5,88
    76 27,81 33,79 29,99+ 14,113+ 0,115+ 0,106+ 11,104+ 24,94+
    136 0,106+ 9,106+ 13,113+ 0,118+
    250 11,104+ 17,99+ 13,92+
    250 20,97+ 24,93+ 20,89+
    250 5,106+ 9,105+ 7,99+
  `),
  'Dune Serpent': facets(`
    62 0,4 17,5 34,15 46,36 46,62 35,88 20,106 16,118 0,118
    104 14,10 32,18 42,37 41,60 31,84 16,102 12,70 24,44
    40 34,18 44,36 38,38 28,24
    40 44,46 43,60 35,56 37,46
    40 40,68 34,82 26,74 32,64
    206 27,28 36,34 35,46 27,41 23,34
    0 29,33 33,36 32,41 28,38
    136 0,8 11,9 22,18 27,33 23,47 14,56 0,58
    212 0,8 11,9 15,22 6,33 0,35
    160 11,9 22,18 25,28 15,22
    6 3,39 14,31 28,28 25,43 11,46
    240 1,35 15,26 28,23 27,30 13,34 3,41
    eye 7,43 23,33 22,39 14,44
    176 0,38 5,42 9,51 6,56 0,56
    0 3,47 6,48 5,51 3,50
    5 0,56 9,55 21,48 24,66+ 13,83+ 0,86+
    255 6,54 13,53 9.5,76
    230 16,51 20,48 18,60
    red 0,68+ 3,69+ 3,86+ 9,99+ 6,99+ 0,90+
    92 21,46 27,44 28,68+ 15,90+ 0,93+ 0,85+ 12,81+ 22,65+
    150 0,85+ 10,84+ 14,90+ 0,93+
    170 0,96 13,93 15,100 0,103
    120 0,105 15,102 15,109 0,112
    170 0,114 14,111 14,118 0,118
  `),
  'Storm Harpy': facets(`
    40 20,118 28,86 38,66 50,18 50,118
    96 40,66 50,22 50,52 44,72
    72 34,78 46,70 50,58 50,80 40,92
    110 29,94 42,88 50,82 50,104 36,108
    84 0,0 7,16 0,26
    180 0,0 3,12 0,18
    150 9,0 15,19 5,24 5,12
    104 21,3 24,25 13,24 12,14
    140 33,8 31,33 21,29 21,18
    84 43,18 36,42 27,36 30,26
    96 0,19 17,23 29,36 33,50 28,66 16,80 0,86
    64 28,46 44,50 32,57
    110 28,56 42,64 28,67
    72 24,66 36,77 21,76
    170 0,19 17,23 19,37 6,47 0,48
    120 17,23 29,36 31,44 19,37
    7 4,50 17,42 34,38 31,54 13,60
    240 2,46 16,36 35,31 33,40 15,45 4,53
    eye 9,56 28,43 27,50 17,57
    2 18,49 21,48 21,54 18,55
    130 13,60 30,55 27,66 16,76 11,68
    235 0,48 6,52 12,64 8,72 0,74
    160 6,52 12,64 10,73 5,71
    5 0,72 10,72 6,86+ 0,90+
    235 0,70 7,71 3,88 0,97
    150 7,70 11,71 6,85 2,95 3,86
    104 4,92+ 11,75+ 13,80+ 8,94+ 0,103+ 0,97+
  `),
  'Bog Troll': facets(`
    46 26,106 50,92 50,118 0,118 0,108
    88 34,104 50,94 50,104 40,112
    60 33,42 50,28 48,46 37,57
    124 37,43 47,34 45,45 38,51
    180 0,2 5,15 0,17
    140 7,0 11,15 3,16
    100 15,4 16,17 8,17
    84 0,13 17,14 31,23 39,42 41,66 46,82 38,96 0,96
    150 0,13 17,14 25,27 0,32
    110 17,14 31,23 36,34 25,27
    132 0,32 25,27 36,34 16,38 0,40
    204 0,39 15,37 36,32 40,42 19,47 6,51 0,50
    8 7,51 19,47 38,44 35,56 13,60
    eye 13,55 29,48 30,53 19,58
    178 0,49 6,52 16,66 14,76 0,78
    110 6,52 16,66 14,76 9,76 9,64
    0 4,70 11,70 10,75 4,75
    124 35,55 41,66 32,78 17,77 16,64
    2 24,64 28,63 29,67 25,68
    220 26,61 29,60 30,63 27,64
    5 0,81 18,80 38,76 38,88+ 20,96+ 0,95+
    235 3,80 10,80 7,88
    220 13,80 19,79 16,86
    100 0,93+ 20,94+ 38,86+ 47,82 38,104+ 17,114+ 0,115+
    156 0,97+ 13,98+ 18,113+ 0,115+
    250 20,95+ 31,91+ 30,66+ 25,78+
    160 27,93+ 31,91+ 30,66+
    240 5,95+ 12,95+ 9,87+
  `),
  'Gloom Eye': facets(`
    76 6,100 16,92 14,106 18,118 9,118
    110 21,94 31,86 30,102 38,118 29,118
    76 35,82 43,70 45,88 50,100 45,106
    170 4,9 9,0 14,10
    170 19,11 29,0 31,17
    170 36,22 50,9 45,34
    120 46,42 50,40 50,54 46,54
    88 0,7 19,9 37,22 48,44 46,66 34,88 17,101 0,105
    236 0,17 17,20 31,31 40,47 39,64 30,80 16,91 0,95
    150 40,47 39,64 30,80 16,91 0,95 0,88 14,84 27,73 35,59
    red 38,52 24,55 38,54.5
    red 35,68 22,64 34,70.5
    red 26,82 15,72 23.5,83.5
    30 0,29 14,33 23,45 24,62 15,76 0,81
    eye 0,32 12,36 20,47 21,61 13,73 0,78
    0 0,35 5,45 7,56 5,67 0,75
    255 9,40 15,42 14,49 9,47
    134 0,7 19,9 37,22 48,44 41,47 31,34 17,27 0,25
    190 0,7 19,9 24,18 0,15
    240 0,25 17,27 31,34 41,47 38,49 29,39 16,32 0,30
    64 48,44 46,66 34,88 17,101 0,105 0,94 16,90 30,79 39,63 41,47
    112 34,88 17,101 0,105 0,99 16,95 30,83
  `),
  'Chest Mimic': facets(`
    98 0,3 30,3 42,11 46,34 0,36
    150 0,3 30,3 36,7 0,10
    70 36,18 44,20 46,34 37,34
    40 0,18 45,18 45,20 0,20
    214 12,3 20,3 21,36 12,36
    140 18,3 20,3 21,36 18.5,36
    190 38,8 42,11 48,38 42,38
    200 0,32 48,32 49,40 0,41
    4 0,41 47,40 46,76+ 0,76+
    eye 7,57 28,46 29,53 15,60
    255 1,41 9,41 5,54
    240 10,41 18,41 14,52
    255 19,41 28,41 23.5,50
    240 30,41 38,40 34,52
    255 39,40 47,40 43,50
    238 0,24 7,24 8,46 0,49
    0 0,30 2.5,31 2,40 0,40
    76 0,78+ 47,78+ 45,116 0,116
    130 0,78+ 30,78+ 28,96 0,98
    56 0,97 45,96 45,98 0,99
    206 12,78+ 20,78+ 20,116 12,116
    190 40,78+ 47,78+ 45,116 39,116
    180 0,74+ 48,73+ 49,81+ 0,82+
    255 10,75+ 18,75+ 14,63+
    240 20,75+ 28,75+ 24,65+
    255 30,75+ 38,74+ 34,62+
    240 39,74+ 46,74+ 43,66+
    red 0,66+ 7,67+ 10,80+ 8,102 3,109 0,109
    0 0,72+ 1,72+ 1.5,100 0,100
  `),
  // The shop is hers.
  owl: facets(`
    50 0,16 14,18 31,26 40,46 44,74 40,98 50,118 0,118
    88 40,60 50,78 50,118 38,118 34,90
    126 42,74 50,86 50,98 41,92
    110 40,92 49,102 48,112 40,108
    96 12,22 26,14 40,0 38,22 34,34
    170 20,19 40,0 33,18 26,24
    120 0,16 14,18 12,34 0,40
    72 0,22 6,24 0,34
    190 0,40 12,30 30,28 38,34 28,36 12,40 3,47
    60 1,50 7,39 19,35 32,39 38,51 34,64 22,71 9,68
    205 3,50 9,41 19,37 31,41 36,51 32,62 22,68 10,65
    eye 7,51 12,44 20,41 28,45 31,52 27,59 19,63 11,60
    0 14,52 17,47 21,47 24,52 21,57 17,57
    255 21,45 25,47 23,50 20,48
    240 0,50 4,55 5,66 0,77
    140 4,55 5,66 0,77 2,64
    100 4,68 22,72 34,66 36,86 20,112 0,116 0,80
    180 0,82 6,78 10,86 4,92 0,90
    150 10,86 17,80 22,88 14,95 4,92
    130 0,94 7,97 4,104 0,105
    170 14,95 22,92 24,100 15,106 8,100
  `),
};

// You from the chest up, on a field 100 wide and 146 high. What your class carries stands behind the hood.
const GEAR: Record<string, string> = {
  Novice: `
    96 20,20 25,17 44,82 34,86
    190 20,20 25,17 27,23 40,80 34,86
  `,
  Warrior: `
    110 8,12 18,0 26,8 46,80 28,88
    235 8,12 18,0 19,12 37,84 28,88
    0 18,18 20,17 36,76 34,77
  `,
  Ranger: `
    40 9,36 12,36 26,96 22,97
    225 1,14 9,26 14,52 7,43
    170 16,11 9,26 14,52 21,38
    40 26,24 29,24 38,80 34,82
    225 17,4 26,15 31,40 23,32
    170 33,0 26,15 31,40 37,26
    110 13,66 38,58 44,96 18,104
    60 13,66 38,58 39,63 14,71
  `,
  Guardian: `
    96 24,30 32,28 44,90 34,92
    64 -4,18 34,4 43,32 4,46
    140 -4,18 34,4 36,11 -2,25
    215 -4,18 0,16.5 8,44.5 4,46
    180 30,5.5 34,4 43,32 39,33.5
  `,
  Mage: `
    110 20,30 26,29 40,92 32,94
    170 8,24 14,8 17,24 23,32 14,34
    170 34,22 31,4 27,20 21,31 29,32
    red 21,5 29,14 24,26 16,27 12,16
    255 19,10 23,12 20,17 16,16
  `,
  Sage: `
    225 54,4 72,8 87,19 96,35 98,54 92,74 80,90 40,90 22,80 11,64 9,46 14,28 25,14 39,6
    0 54,11 69,14 82,23 89,37 91,54 86,71 76,84 44,84 28,75 18,61 16,46 20,32 30,20 42,13
  `,
};
const HOOD = `
  28 52,30 74,40 86,64 82,86 96,104 112,146 -6,146 6,116 26,94 24,66 34,42
  66 52,30 34,42 24,66 26,94 34,86 36,62 44,46 58,36
  105 52,30 74,40 86,64 80,62 70,47 56,38
  0 56,40 70,48 80,64 78,84 64,94 46,88 38,66 44,48
  eye 45,63 60,71 59,77 49,73
  eye 80,63 68,71 69,77 77,73
  cape 26,94 46,90 64,98 82,88 96,104 80,102 84,112 66,106 62,118 50,104 36,114 34,102 12,116
  48 12,116 34,104 36,116 30,146 18,146
`;
export const YOU = Object.fromEntries(Object.entries(GEAR).map(([look, gear]) => [look, facets(gear + HOOD.trimStart(), false)]));

// Your companion, on a field of 100 by 100.
export const FRIENDS: Record<string, Facet[]> = {
  slime: facets(`
    96 0,14 14,18 28,34 40,60 46,84 40,96 0,98
    190 0,14 14,18 20,34 8,44 0,42
    140 14,18 28,34 34,56 20,50 20,34
    240 6,28 12,28 14,36 8,38
    0 8,54 26,46 28,64 12,68
    eye 12,56 24,51 25,61 14,64
    0 0,76 16,72 12,84 0,88
    255 3,76 9,75 6,82
  `),
  cat: facets(`
    40 8,30 18,0 34,22 42,52
    110 16,24 20,8 29,22 30,34
    44 0,26 14,26 32,34 44,56 40,78 24,94 0,98
    84 0,26 14,26 18,44 6,56 0,54
    64 14,26 32,34 38,48 18,44
    0 8,54 34,44 38,56 14,64
    eye 12,57 33,47 33,56 17,62
    2 24,49 27,48 27,60 24,60
    170 0,68 6,68 10,78 4,84 0,82
    230 0,68 5,68 2,73 0,74
    200 16,76 48,68 48,70 16,79
    200 16,81 46,84 46,86 16,84
    255 4,84 9,83 7,91
  `),
  owl: facets(`
    60 0,12 14,16 34,28 44,54 42,82 26,98 0,100
    110 10,18 42,0 34,30 22,30
    180 0,34 10,26 30,24 38,32 26,34 10,38 4,46
    210 4,52 10,38 24,34 38,42 40,58 30,70 12,68
    eye 9,53 14,43 25,40 34,46 34,58 26,64 14,62
    0 17,53 20,47 25,47 28,53 24,59 20,59
    240 0,52 5,60 5,70 0,80
    150 0,82 10,78 14,90 6,98 0,96
  `),
  dragon: facets(`
    150 10,28 20,24 32,8 42,0 38,22 26,36
    70 0,22 10,26 28,36 38,54 34,70 38,80 28,94 0,96
    165 0,22 10,26 16,40 6,54 0,54
    110 10,26 28,36 30,46 16,40
    0 6,56 34,44 32,60 14,66
    eye 10,58 30,48 29,58 17,63
    150 0,56 8,58 18,72 14,82 0,82
    0 5,70 11,71 9,75 5,74
    118 32,60 48,56 36,70
    5 0,84 16,82 28,78 24,92 0,94
    255 8,84 13,83 10.5,90
    255 18,82 23,80 20.5,88
  `),
};

type Dot = { x: number; y: number; light: number; part: Part; edge: boolean };
// A figure as a grid of dots, `cols` across; the last facet over a spot wins. `x` and `y` count dots, light goes from 0 to 1.
export function sample(figure: Facet[], cols: number, high = 1.18, open = 0): Dot[] {
  const rows = Math.round(cols * high), k = cols / 100, cells: (Facet | undefined)[] = Array(cols * rows);
  for (const f of figure) {
    const at = f.at.map(([x, y, moves]) => [x * k, (y + (moves ? open : 0)) * k]);
    for (let y = 0; y < rows; y++) {
      const line = y + 0.5, cuts: number[] = [];
      at.forEach(([x0, y0], i) => {
        const [x1, y1] = at[(i + 1) % at.length];
        if (y0 <= line !== y1 <= line) cuts.push(x0 + ((line - y0) / (y1 - y0)) * (x1 - x0));
      });
      cuts.sort((a, b) => a - b);
      for (let i = 0; i < cuts.length; i += 2) for (let x = Math.max(0, Math.ceil(cuts[i] - 0.5)); x < Math.min(cols, cuts[i + 1] - 0.5); x++) cells[y * cols + x] = f;
    }
  }
  const has = (x: number, y: number) => x >= 0 && x < cols && y >= 0 && (y >= rows || !!cells[y * cols + x]);
  return cells.flatMap((f, i) => {
    const x = i % cols, y = Math.floor(i / cols);
    return f ? [{ x, y, light: f.light / 255, part: f.part, edge: !(has(x + 1, y) && has(x - 1, y) && has(x, y + 1) && has(x, y - 1)) }] : [];
  });
}

export type Mark = { d: string; fill?: string; stroke?: string; width?: number };
const mixed = new Map<string, string>();
// `a` faded towards `b` (black unless given): k = 1 keeps it.
export const mix = (a: string, k: number, b = '#000000') => {
  const key = a + k + b, at = (s: string, i: number) => parseInt(s.slice(i, i + 2), 16);
  if (!mixed.has(key)) mixed.set(key, `#${[1, 3, 5].map(i => Math.round(at(a, i) * k + at(b, i) * (1 - k)).toString(16).padStart(2, '0')).join('')}`);
  return mixed.get(key)!;
};
// The same "random" number for the same seed, so every picture can be drawn again.
export const rnd = (n: number) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

const n1 = (v: number) => Math.round(v * 10) / 10;
export const shape = (points: number[][]) => `M${points.map(p => p.map(n1).join(' ')).join('L')}Z`;
// Round dots, one path for every colour and size: a dot is a line with no length and round ends.
function dots(list: { x: number; y: number; r: number; color: string }[]): Mark[] {
  const out = new Map<string, Mark>();
  for (const { x, y, r, color } of list) {
    const width = Math.round(r * 5) / 2.5, mark = out.get(color + width) ?? { d: '', stroke: color, width };
    if (!width) continue;
    mark.d += `M${n1(x)} ${n1(y)}h.01`;
    out.set(color + width, mark);
  }
  return [...out.values()];
}
// Whole cells as one flat shape, a run at a time; `grow` makes it a little larger all round.
const blocks = (cells: Dot[], q: number, color: string, grow = 0): Mark[] => {
  let d = '';
  cells.forEach((c, i) => {
    const prev = cells[i - 1];
    if (prev && prev.y === c.y && prev.x === c.x - 1) return;
    let end = i;
    while (cells[end + 1]?.y === c.y && cells[end + 1].x === cells[end].x + 1) end++;
    d += `M${n1(c.x * q)} ${n1(c.y * q)}h${n1((end - i + 1) * q)}v${n1(q)}h${n1((i - end - 1) * q)}z`;
  });
  return d ? [{ d, fill: color, stroke: color, width: 2 * grow + 0.6 }] : [];
};

// Two skins for the same picture. Ink: black, white and one red. Colour: dots of light, amber (or the colour you bought) against the boss's own.
export const RED = '#ff1f2d', PINK = '#ff2e63';
const HUES: Record<string, string> = {
  'Stone Golem': '#2fb4c4', 'Swamp Hydra': '#2fd072', 'Night Wolf': '#6258e0', 'Rust Knight': '#ff6a2d', 'Ash Drake': '#f0344f',
  'Dune Serpent': '#e8b93c', 'Storm Harpy': '#5b8dff', 'Bog Troll': '#93c43a', 'Gloom Eye': '#e14bb8', 'Chest Mimic': '#d08045', owl: '#6258e0',
};
export const hue = (foe = '') => HUES[foe] ?? '#6258e0';
const ramp = (stops: string[], light: number) => {
  const v = Math.round(Math.min(1, light) * 12) / 12 * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(v));
  return mix(stops[i + 1], v - i, stops[i]);
};

// A figure on black, `wide` across. `cols` is how fine its dots are.
export function foe(name: string, wide: number, { hot, open = 0, cols = hot ? 56 : 80 }: { hot?: boolean; open?: number; cols?: number } = {}): Mark[] {
  const cells = sample(FOES[name] ?? FOES['Night Wolf'], cols, 1.18, open * 5), q = wide / cols, base = hue(name), eyes = cells.filter(c => c.part === 'eye');
  const at = (c: Dot, r: number, color: string) => ({ x: (c.x + 0.5) * q, y: (c.y + 0.5) * q, r: r * q, color });
  if (hot) {
    const stops = [mix(base, 0.18), mix(base, 0.5), base, mix(base, 0.45, '#ffffff'), '#ffffff'];
    return [...dots(eyes.map(c => at(c, 1.3, 'rgba(255,230,0,0.2)'))), ...dots(cells.map(c => at(c, 0.48, c.part === 'eye' ? '#fff27a' : c.part === 'red' ? PINK : ramp(stops, c.light))))];
  }
  return [
    ...blocks(cells, q, '#000000', 1),
    ...dots(cells.filter(c => c.part !== 'eye').map(c => at(c, c.edge ? 0.66 : c.part === 'red' ? 0.3 : Math.min(0.8, 0.13 + c.light * 1.05), '#ffffff'))),
    ...blocks(eyes, q, RED),
  ];
}
// Its bare shape: the flash when a blow lands, or a boss you haven't met, of which you only see the eyes.
export const shadow = (name: string, wide: number, color: string, eyes = '', cols = 80): Mark[] => {
  const cells = sample(FOES[name] ?? FOES['Night Wolf'], cols, 1.18, eyes ? 0 : 5);
  return [...blocks(cells, wide / cols, color), ...(eyes ? blocks(cells.filter(c => c.part === 'eye'), wide / cols, eyes) : [])];
};
// A figure on white paper: you, or a friend. In colour it is lit by `led`, and the collar has the colour of your rank.
export function pal(figure: Facet[], wide: number, high: number, { led, cape, cols = led ? 52 : 74 }: { led?: string; cape?: string; cols?: number } = {}): Mark[] {
  const cells = sample(figure, cols, high), q = wide / cols, at = (c: Dot, r: number, color: string) => ({ x: (c.x + 0.5) * q, y: (c.y + 0.5) * q, r: r * q, color });
  const light = (c: Dot) => (c.part === 'cape' ? 0.33 : c.light);
  if (led) {
    const stops = ['#0c0700', mix(led, 0.22), mix(led, 0.46), '#fff0cd'];
    return dots(cells.map(c => at(c, 0.52, c.part === 'eye' ? '#ffffff' : c.part === 'red' ? PINK : c.part === 'cape' && cape ? mix(cape, 0.85) : ramp(stops, light(c)))));
  }
  return [
    ...blocks(cells, q, '#ffffff', 1.4),
    ...dots(cells.filter(c => c.part === '' || c.part === 'cape').map(c => at(c, c.edge ? 0.8 : (1 - Math.min(1, light(c) * 1.7)) * 0.82, '#000000'))),
    ...blocks(cells.filter(c => c.part === 'red'), q, RED),
  ];
}

// Where everything stands on a page 390 wide, and where your side of it ends.
export const FOE = { x: 122, y: 60, w: 280, h: 332 }, ME = { x: -54, y: 26, w: 300, h: 440 }, PET = { x: -4, y: 214, w: 76, h: 76 };
export const cut = (y: number, shift = 0) => 236 + shift - y * 0.42;
// Speed lines towards the spot where blows land.
export const AIM = { x: 262, y: 210 };
const rays = (seed: number, color: string, count: number, near: number): Mark => ({
  fill: color,
  d: Array.from({ length: count }, (_, i) => {
    const a = (i / count) * 2 * Math.PI + rnd(i * seed) * 0.06, r = near + rnd(i * seed + 9) * 90, w = 0.002 + rnd(i * seed + 77) * 0.012;
    return shape([[a, r], [a - w, 900], [a + w, 900]].map(([b, len]) => [AIM.x + Math.cos(b) * len, AIM.y + Math.sin(b) * len]));
  }).join(''),
});
type Area = { x: number; y: number; w: number; h: number };
const flat = ({ x, y, w, h }: Area, fill: string): Mark => ({ d: `M${x} ${y}h${w}v${h}h${-w}z`, fill });
const field = ({ x, y, w, h }: Area, r: number, color: string) =>
  dots(Array.from({ length: Math.ceil(w / 5) * Math.ceil(h / 5) }, (_, i) => ({ x: x + (i % Math.ceil(w / 5)) * 5 + 2.5, y: y + Math.floor(i / Math.ceil(w / 5)) * 5 + 2.5, r, color })));
// Your side of the page, and the boss's.
export function paper(area: Area, seed: number, led = ''): Mark[] {
  if (led) return [flat(area, led), ...field(area, 1.1, mix(led, 0.86))];
  const cols = Math.ceil(area.w / 5), shade = Array.from({ length: cols * 95 }, (_, i) => ({ i: i % cols, j: Math.floor(i / cols) }));
  return [
    flat(area, '#ffffff'),
    ...dots(shade.map(({ i, j }) => ({ x: area.x + i * 5 + (j % 2) * 2.5, y: area.y + j * 5, r: Math.max(0, (j - 34) / 60) * 1.9, color: '#000000' }))),
    rays(seed + 3, '#000000', 90, 200),
  ];
}
export const dark = (area: Area, seed: number, name = '', hot = false): Mark[] =>
  hot ? [flat(area, '#0b0a12'), ...field(area, 1.2, mix(hue(name), 0.2)), rays(seed, mix(hue(name), 0.75), 70, 190)] : [flat(area, '#000000'), rays(seed, '#ffffff', 110, 175)];

// Three claws tear along a line; `to` is how far they are (0 to 1).
export function claw(x0: number, y0: number, x1: number, y1: number, w: number, seed: number, to = 1) {
  const len = Math.hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / len, ny = (x1 - x0) / len, up: number[][] = [], down: number[][] = [];
  for (let i = 0; i <= 14; i++) {
    const q = (i / 14) * to, bow = Math.sin(q * 3.14) * 9, th = w * Math.sin(Math.min(1, q * 1.25 + 0.06) * 3) * (0.75 + rnd(i + seed) * 0.5);
    const x = x0 + (x1 - x0) * q + nx * bow, y = y0 + (y1 - y0) * q + ny * bow;
    up.push([x + nx * th, y + ny * th]);
    down.unshift([x - nx * th, y - ny * th]);
  }
  return shape([...up, ...down]);
}
// The burst where a blow lands. Large, it is how the colour comes in.
export const star = (x: number, y: number, r: number, seed: number) =>
  shape(Array.from({ length: 26 }, (_, i) => {
    const a = (i / 26) * 2 * Math.PI + 0.2, q = r * (i % 2 ? 0.42 : 0.75 + rnd(i + seed) * 0.5);
    return [x + Math.cos(a) * q, y + Math.sin(a) * q];
  }));
// The sounds a manga writes next to a blow: "don!!" and "zan". Strokes on a field 100 wide, one sign under the other.
const SIGNS = {
  do: 'M36 6V94M36 42L74 62M64 10L72 27M84 4L92 21', n: 'M12 24L36 40M12 90L52 78L88 28', za: 'M6 36H94M30 12V62M68 12V54L36 94M82 0L88 15M96 -2L102 13', bang: 'M34 4L31 64M31 80V94M66 4L63 64M63 80V94',
};
export const NOISE = { don: [SIGNS.do, SIGNS.n, SIGNS.bang], zan: [SIGNS.za, SIGNS.n] };
