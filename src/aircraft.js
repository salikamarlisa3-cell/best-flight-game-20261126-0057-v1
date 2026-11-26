// Aurora Pass — the aeroplane: a small high-wing propeller tourer built from
// primitives, painted cream and teal. The nose points down -Z, the way the
// flight model expects, and the propeller is a separate group so the game
// can spin it with the throttle. Wheel bottoms sit at y = -1.05, matching
// the runway gear clearance the flight model uses.

export function buildAircraft(THREE) {
  const cream = new THREE.MeshLambertMaterial({ color: 0xf3e2c7 });
  const teal = new THREE.MeshLambertMaterial({ color: 0x1f7a72 });
  const darkMetal = new THREE.MeshLambertMaterial({ color: 0x2b2f36 });
  const tyre = new THREE.MeshLambertMaterial({ color: 0x17181c });
  const glass = new THREE.MeshPhongMaterial({ color: 0x1d2f42, shininess: 90, specular: 0xbfe3ff });

  const plane = new THREE.Group();

  // Fuselage: a tapered tube, wide at the engine and slim at the tail.
  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.56, 3.6, 12), cream);
  fuselage.rotation.x = Math.PI / 2;
  plane.add(fuselage);
  const cowling = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.57, 0.72, 12), teal);
  cowling.rotation.x = Math.PI / 2;
  cowling.position.z = -1.95;
  plane.add(cowling);
  const tailCone = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), cream);
  tailCone.position.z = 1.8;
  plane.add(tailCone);

  // Cabin glass.
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.58, 14, 10), glass);
  canopy.scale.set(0.92, 0.78, 1.5);
  canopy.position.set(0, 0.42, -0.35);
  plane.add(canopy);

  // High wing with teal tips, and the tail feathers.
  const wing = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.13, 1.2), cream);
  wing.position.set(0, 0.68, -0.3);
  plane.add(wing);
  for (const side of [-1, 1]) {
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.14, 1.2), teal);
    tip.position.set(side * 3.55, 0.68, -0.3);
    plane.add(tip);
    const light = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 8, 6),
      new THREE.MeshBasicMaterial({ color: side < 0 ? 0xff4b3e : 0x51ff7a }),
    );
    light.position.set(side * 3.95, 0.68, -0.3);
    plane.add(light);
  }
  const tailplane = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.1, 0.78), cream);
  tailplane.position.set(0, 0.26, 1.82);
  plane.add(tailplane);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.95, 0.85), teal);
  fin.position.set(0, 0.6, 1.86);
  plane.add(fin);

  // Fixed landing gear: two mains and a tail wheel.
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.5, 6), darkMetal);
    leg.position.set(side * 0.55, -0.62, -0.85);
    leg.rotation.z = side * 0.35;
    plane.add(leg);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.17, 12), tyre);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(side * 0.66, -0.8, -0.85);
    plane.add(wheel);
  }
  const tailWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.1, 10), tyre);
  tailWheel.rotation.z = Math.PI / 2;
  tailWheel.position.set(0, -0.3, 1.95);
  plane.add(tailWheel);

  // Propeller: spinner plus two blades, spun by the game loop.
  const propeller = new THREE.Group();
  propeller.position.z = -2.38;
  const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.5, 10), cream);
  spinner.rotation.x = -Math.PI / 2;
  spinner.position.z = -0.18;
  propeller.add(spinner);
  for (const angle of [0.5, 0.5 + Math.PI / 2]) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.17, 2.05, 0.05), darkMetal);
    blade.rotation.z = angle;
    propeller.add(blade);
  }
  plane.add(propeller);

  function spinPropeller(dt, throttle, engineOn) {
    if (!engineOn) return;
    propeller.rotation.z -= dt * (5 + throttle * 58);
    // A fast propeller reads as a blur disc; fade one in with the revs.
    blurDisc.material.opacity = Math.min(0.34, throttle * 0.4);
  }
  const blurDisc = new THREE.Mesh(
    new THREE.CircleGeometry(1.04, 24),
    new THREE.MeshBasicMaterial({ color: 0xdad4c4, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }),
  );
  blurDisc.position.z = -2.36;
  plane.add(blurDisc);

  return { group: plane, propeller, spinPropeller };
}
