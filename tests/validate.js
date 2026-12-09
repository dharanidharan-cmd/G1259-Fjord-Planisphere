const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');

function readProjectFile(name) {
  return fs.readFileSync(path.join(ROOT, name), 'utf8');
}

function normDeg(deg) {
  let d = deg % 360;
  if (d > 180) d -= 360;
  if (d <= -180) d += 360;
  return d;
}

function runChecks() {
  // 1. Verify JS files parse cleanly
  for (const file of ['audio.js', 'levels.js', 'script.js']) {
    const src = readProjectFile(file);
    new vm.Script(src, { filename: file });
  }

  // 2. Load levels.js in a minimal window sandbox and validate progression data
  const levelsSrc = readProjectFile('levels.js');
  const sandbox = { window: {} };
  vm.runInNewContext(levelsSrc, sandbox, { filename: 'levels.js' });

  const levels = sandbox.window.FJORD_LEVELS;
  assert.ok(Array.isArray(levels), 'FJORD_LEVELS must be an array');
  assert.equal(levels.length, 5, 'Expected 5 progressive levels');

  levels.forEach((lvl, idx) => {
    assert.equal(lvl.id, idx + 1, `Level ${idx} id mismatch`);
    assert.ok(lvl.timeLimit > 0, `Level ${lvl.id} timeLimit must be positive`);
    assert.ok(lvl.toleranceDeg > 0 && lvl.toleranceDeg < 45, `Level ${lvl.id} toleranceDeg invalid`);
    assert.ok(Array.isArray(lvl.machines) && lvl.machines.length >= 1, `Level ${lvl.id} needs >= 1 machine`);

    lvl.machines.forEach((machine) => {
      assert.ok(Array.isArray(machine.rings) && machine.rings.length >= 1, `Machine ${machine.label} needs rings`);
      let prevRatio = 0;
      machine.rings.forEach((ring) => {
        assert.ok(ring.radiusRatio > prevRatio && ring.radiusRatio < 1, `Invalid radiusRatio in ${machine.label}`);
        prevRatio = ring.radiusRatio;
        assert.ok(Array.isArray(ring.stars) && ring.stars.length >= 2, `Ring ${ring.name} needs >= 2 stars`);
        assert.ok(
          Math.abs(normDeg(ring.startOffsetDeg - ring.targetAngle)) > lvl.toleranceDeg,
          `Ring ${ring.name} in Round ${lvl.id} starts already aligned`
        );
      });

      assert.ok(Array.isArray(machine.links) && machine.links.length >= 1, `Machine ${machine.label} needs links`);
      machine.links.forEach(([r1, s1, r2, s2]) => {
        assert.ok(machine.rings[r1] && machine.rings[r1].stars[s1], `Invalid link source [${r1},${s1}] in ${machine.label}`);
        assert.ok(machine.rings[r2] && machine.rings[r2].stars[s2], `Invalid link target [${r2},${s2}] in ${machine.label}`);
      });
    });
  });

  // 3. Verify every getElementById reference in script.js exists in index.html
  const html = readProjectFile('index.html');
  const scriptSrc = readProjectFile('script.js');
  const idMatches = [...scriptSrc.matchAll(/getElementById\(\s*['"]([^'"]+)['"]\s*\)/g)];
  assert.ok(idMatches.length > 0, 'Expected DOM ID lookups in script.js');

  for (const match of idMatches) {
    const id = match[1];
    assert.ok(
      html.includes(`id="${id}"`) || html.includes(`id='${id}'`),
      `Missing element #${id} in index.html`
    );
  }

  console.log(`All validation checks passed (${levels.length} levels, ${idMatches.length} DOM IDs verified).`);
}

runChecks();
