// Aurora Pass — screenshot poses. The kit's flow serves the game and loads
// it with ?shot=<name>&seed=7 (see shots.json); each pose puts the real game
// into a real state — engine running, HUD live, rings honestly marked — and
// freezes it there, so every screenshot is the game itself, never a mock-up.

function headingTo(from, to) {
  return Math.atan2(to.x - from.x, -(to.z - from.z));
}

function pitchTo(from, to) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dz = to.z - from.z;
  const flat = Math.sqrt(dx * dx + dz * dz);
  return Math.atan2(dy, flat);
}

export function applyShotPose(game, mode) {
  if (mode === 'start') {
    // Title screen over the parked plane, camera held at a fixed angle.
    game.menuFrozen = true;
    game.menuOrbitPhase = 2.5;
    return;
  }

  // startRun() replaces the plane and mission objects (resetPlane /
  // resetMission), so capture them only after it has run — capturing them
  // before would pose an orphaned object the game no longer reads.
  game.startRun();
  const plane = game.plane;
  const mission = game.mission;

  if (mode === 'cover') {
    // Airborne off Aurora Field and banking for the first ring. The pose
    // sits on the ring's own axis, opposite ring two, so the torus faces
    // the camera full-on with its light pillar — and past it the course
    // runs on toward the north-east island, the whole promise of the run
    // in one frame.
    const target = game.world.rings[0].position;
    plane.pos.set(-175, 128, -375);
    plane.heading = headingTo(plane.pos, target);
    plane.pitch = pitchTo(plane.pos, target);
    plane.bank = 0.25;
    plane.speed = 38;
    plane.throttle = 0.75;
    mission.timeLeft = 228;
    game.snapCamera();
    return;
  }

  if (mode === 'play') {
    // Mid-course: five rings banked, lining up on the sixth above the
    // southern island, pillar of light on the target.
    game.world.setNextRing(5);
    mission.ringsDone = 5;
    mission.score = 810;
    mission.timeLeft = 149;
    mission.fuel = 63;
    const target = game.world.rings[5].position;
    plane.pos.set(target.x + 130, target.y + 12, target.z + 165);
    plane.heading = headingTo(plane.pos, target);
    plane.pitch = pitchTo(plane.pos, target);
    plane.bank = 0.38;
    plane.speed = 41;
    plane.throttle = 0.66;
    game.snapCamera();
    return;
  }

  if (mode === 'end') {
    // Home again: every ring threaded, on final approach to Aurora Field
    // with the mission-complete sheet over the view.
    game.world.setNextRing(game.world.rings.length);
    mission.ringsDone = game.world.rings.length;
    mission.score = 2310;
    mission.timeLeft = 87;
    mission.fuel = 41;
    plane.pos.set(0, 37, -460);
    const threshold = { x: 0, y: 15, z: -190 };
    plane.heading = headingTo(plane.pos, threshold);
    plane.pitch = pitchTo(plane.pos, threshold);
    plane.bank = 0.03;
    plane.speed = 25;
    plane.throttle = 0.32;
    game.snapCamera();
    game.completeMission();
  }
}
