/* ==========================================================================
   FJORD PLANISPHERE — Five-Round Progression & Constellation Definitions
   ========================================================================== */

(function () {
  // Angles in degrees where 0 = 3 o'clock, -90 = 12 o'clock (North Zenith).
  // Each star on a ring has `worldTargetAngle` (where it must end up to form
  // the constellation). We compute `localAngle = worldTargetAngle` and set
  // `targetAngle = 0`, then scramble `startAngle` so solving means rotating
  // each ring back to 0 deg (or within tolerance)!
  // Note: To prevent trivial "just point every ring straight up" tells, each ring
  // also gets a fixed `mountPhaseDeg` so its engraved brass notch isn't aligned
  // at 0 deg uniformly, and stars sit at varied constellation angles.

  function makeRing(name, radiusRatio, startOffsetDeg, stars) {
    return {
      name,
      radiusRatio,
      startOffsetDeg,
      targetAngle: 0,
      stars: stars.map((s, idx) => ({
        angleDeg: s.angleDeg,
        glyph: s.glyph || (idx === 0 ? 'anchor' : 'star'),
        size: s.size || (idx === 0 ? 1.25 : 1.0)
      }))
    };
  }

  const LEVELS = [
    {
      id: 1,
      code: '1/5',
      name: 'THE FROZEN AWAKENING',
      difficulty: 'Very Easy',
      theme: 'calm',
      description: 'Calm frozen fjord with one star-wheel ring and a simple 3-star constellation.',
      timeLimit: 105,
      basePressureRate: 0.28,
      spinPressurePerDeg: 0.015,
      wrongConfirmPenalty: 5,
      solvePressureRelief: 16,
      toleranceDeg: 12,
      tutorial: true,
      icebergs: {
        enabled: false,
        maxConcurrent: 0,
        spawnInterval: 99,
        warningDuration: 2.5,
        speed: 40,
        pattern: 'calm',
        chokePerSec: 0
      },
      machines: [
        {
          id: 0,
          label: 'GLACIER PLANISPHERE',
          nx: 0.5,
          ny: 0.62,
          radius: 146,
          constellationName: 'THE ICE CROWN',
          links: [
            [0, 0, 0, 1],
            [0, 1, 0, 2],
            [0, 2, 0, 0]
          ],
          rings: [
            makeRing('STAR WHEEL', 0.68, 108, [
              { angleDeg: -90, glyph: 'anchor', size: 1.35 },
              { angleDeg: 28, glyph: 'star', size: 1.05 },
              { angleDeg: 162, glyph: 'star', size: 1.05 }
            ])
          ]
        }
      ]
    },

    {
      id: 2,
      code: '2/5',
      name: 'WHISPERS OF THE NORTH',
      difficulty: 'Easy',
      theme: 'aurora',
      description: 'Wider fjord under the aurora borealis with two rings and the first calving iceberg.',
      timeLimit: 95,
      basePressureRate: 0.48,
      spinPressurePerDeg: 0.021,
      wrongConfirmPenalty: 6.5,
      solvePressureRelief: 18,
      toleranceDeg: 10,
      tutorial: false,
      icebergs: {
        enabled: true,
        maxConcurrent: 1,
        spawnInterval: 10.5,
        warningDuration: 2.5,
        speed: 62,
        pattern: 'drift',
        chokePerSec: 0.62
      },
      machines: [
        {
          id: 0,
          label: 'AURORA PLANISPHERE',
          nx: 0.5,
          ny: 0.62,
          radius: 148,
          constellationName: 'THE FROST SWAN',
          links: [
            [0, 0, 0, 1],
            [0, 0, 1, 0],
            [0, 1, 1, 1],
            [1, 0, 1, 1]
          ],
          rings: [
            makeRing('INNER RING', 0.44, -84, [
              { angleDeg: -95, glyph: 'anchor', size: 1.3 },
              { angleDeg: 58, glyph: 'star', size: 1.0 }
            ]),
            makeRing('OUTER RING', 0.77, 132, [
              { angleDeg: -22, glyph: 'diamond', size: 1.15 },
              { angleDeg: 148, glyph: 'star', size: 1.05 }
            ])
          ]
        }
      ]
    },

    {
      id: 3,
      code: '3/5',
      name: 'THE GLACIER MAZE',
      difficulty: 'Easy-Medium',
      theme: 'maze',
      description: 'Narrow glacier-walled channels, 5-star constellation, and two bouncing icebergs.',
      timeLimit: 90,
      basePressureRate: 0.68,
      spinPressurePerDeg: 0.026,
      wrongConfirmPenalty: 8,
      solvePressureRelief: 20,
      toleranceDeg: 9,
      tutorial: false,
      icebergs: {
        enabled: true,
        maxConcurrent: 2,
        spawnInterval: 7.5,
        warningDuration: 2.2,
        speed: 84,
        pattern: 'bouncing',
        chokePerSec: 0.88
      },
      machines: [
        {
          id: 0,
          label: 'CHASM PLANISPHERE',
          nx: 0.5,
          ny: 0.63,
          radius: 150,
          constellationName: 'THE GLACIER SERPENT',
          links: [
            [0, 0, 1, 0],
            [1, 0, 0, 1],
            [0, 1, 0, 2],
            [0, 2, 1, 1]
          ],
          rings: [
            makeRing('INNER RING', 0.45, 118, [
              { angleDeg: -115, glyph: 'anchor', size: 1.3 },
              { angleDeg: 12, glyph: 'star', size: 1.0 },
              { angleDeg: 132, glyph: 'star', size: 1.0 }
            ]),
            makeRing('OUTER RING', 0.78, -104, [
              { angleDeg: -42, glyph: 'diamond', size: 1.15 },
              { angleDeg: 175, glyph: 'star', size: 1.05 }
            ])
          ]
        }
      ]
    },

    {
      id: 4,
      code: '4/5',
      name: 'TWIN SKY GATES',
      difficulty: 'Medium',
      theme: 'twin',
      description: 'Split fjord channels with twin planisphere machines and two separate constellations.',
      timeLimit: 105,
      basePressureRate: 0.76,
      spinPressurePerDeg: 0.027,
      wrongConfirmPenalty: 8,
      solvePressureRelief: 16,
      toleranceDeg: 9,
      tutorial: false,
      icebergs: {
        enabled: true,
        maxConcurrent: 2,
        spawnInterval: 6.6,
        warningDuration: 2.0,
        speed: 96,
        pattern: 'split',
        chokePerSec: 0.85
      },
      machines: [
        {
          id: 0,
          label: 'WEST GATE',
          nx: 0.345,
          ny: 0.63,
          radius: 122,
          constellationName: 'NORTH BEACON',
          links: [
            [0, 0, 1, 0],
            [1, 0, 1, 1],
            [1, 1, 0, 1],
            [0, 1, 0, 0]
          ],
          rings: [
            makeRing('INNER RING', 0.44, -96, [
              { angleDeg: -90, glyph: 'anchor', size: 1.3 },
              { angleDeg: 82, glyph: 'star', size: 1.0 }
            ]),
            makeRing('OUTER RING', 0.77, 110, [
              { angleDeg: -18, glyph: 'diamond', size: 1.15 },
              { angleDeg: 156, glyph: 'star', size: 1.05 }
            ])
          ]
        },
        {
          id: 1,
          label: 'EAST GATE',
          nx: 0.655,
          ny: 0.63,
          radius: 122,
          constellationName: 'BOREAL FOX',
          links: [
            [0, 0, 1, 0],
            [1, 0, 0, 1],
            [0, 1, 0, 2],
            [0, 2, 1, 1]
          ],
          rings: [
            makeRing('INNER RING', 0.44, 128, [
              { angleDeg: -125, glyph: 'anchor', size: 1.3 },
              { angleDeg: 5, glyph: 'star', size: 1.0 },
              { angleDeg: 118, glyph: 'star', size: 1.0 }
            ]),
            makeRing('OUTER RING', 0.77, -78, [
              { angleDeg: -48, glyph: 'diamond', size: 1.15 },
              { angleDeg: 170, glyph: 'star', size: 1.05 }
            ])
          ]
        }
      ]
    },

    {
      id: 5,
      code: '5/5',
      name: 'THE FINAL PLANISPHERE',
      difficulty: 'Challenging',
      theme: 'finale',
      description: 'Twin 3-ring planispheres, rapid pressure surge, and multi-pattern calving icebergs.',
      timeLimit: 95,
      basePressureRate: 0.98,
      spinPressurePerDeg: 0.03,
      wrongConfirmPenalty: 9,
      solvePressureRelief: 18,
      toleranceDeg: 8,
      tutorial: false,
      icebergs: {
        enabled: true,
        maxConcurrent: 3,
        spawnInterval: 5.0,
        warningDuration: 1.8,
        speed: 115,
        pattern: 'surge',
        chokePerSec: 1.02
      },
      machines: [
        {
          id: 0,
          label: 'WEST GATE',
          nx: 0.345,
          ny: 0.63,
          radius: 126,
          constellationName: "LEVIATHAN'S EYE",
          links: [
            [0, 0, 1, 0],
            [1, 0, 2, 0],
            [2, 0, 0, 1],
            [0, 1, 1, 1],
            [1, 1, 2, 1]
          ],
          rings: [
            makeRing('INNER RING', 0.33, 94, [
              { angleDeg: -90, glyph: 'anchor', size: 1.25 },
              { angleDeg: 68, glyph: 'star', size: 1.0 }
            ]),
            makeRing('MIDDLE RING', 0.58, -112, [
              { angleDeg: -22, glyph: 'diamond', size: 1.1 },
              { angleDeg: 142, glyph: 'star', size: 1.0 }
            ]),
            makeRing('OUTER RING', 0.82, 146, [
              { angleDeg: 32, glyph: 'diamond', size: 1.15 },
              { angleDeg: -148, glyph: 'star', size: 1.05 }
            ])
          ]
        },
        {
          id: 1,
          label: 'EAST GATE',
          nx: 0.655,
          ny: 0.63,
          radius: 126,
          constellationName: 'ASTRAL SOVEREIGN',
          links: [
            [0, 0, 1, 0],
            [1, 0, 2, 0],
            [0, 0, 0, 1],
            [0, 1, 1, 1],
            [1, 1, 2, 1]
          ],
          rings: [
            makeRing('INNER RING', 0.33, -124, [
              { angleDeg: -132, glyph: 'anchor', size: 1.25 },
              { angleDeg: 22, glyph: 'star', size: 1.0 }
            ]),
            makeRing('MIDDLE RING', 0.58, 86, [
              { angleDeg: -56, glyph: 'diamond', size: 1.1 },
              { angleDeg: 112, glyph: 'star', size: 1.0 }
            ]),
            makeRing('OUTER RING', 0.82, -68, [
              { angleDeg: -92, glyph: 'diamond', size: 1.15 },
              { angleDeg: 164, glyph: 'star', size: 1.05 }
            ])
          ]
        }
      ]
    }
  ];

  window.FJORD_LEVELS = LEVELS;
})();
