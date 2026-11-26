// Aurora Pass — every tunable number of the game in one place: the shape of
// the archipelago, the ring course, the flight model's feel and the mission's
// economy of points, time and fuel. Nothing else in the game hard-codes these.

export const CONFIG = {
  // The world is generated from this seed, so every player flies the same
  // islands; ?seed= in the URL overrides it for exploring other layouts.
  seed: 7,

  world: {
    extent: 4400,          // the heightfield is extent x extent metres
    segments: 200,         // heightfield resolution (segments per side)
    seaLevel: 0,
  },

  // Island bumps of the heightfield: centre, radius and peak height (m).
  // The main island is a low dome under the field with its real hill pushed
  // east, so the strip sits in a broad flat valley instead of a slot between
  // two slopes; the outer islands carry the relief the course flies over.
  islands: [
    { x: 0, z: 0, radius: 520, height: 30 },
    { x: 330, z: -40, radius: 260, height: 66 },
    { x: 950, z: -700, radius: 320, height: 62 },
    { x: -1050, z: -500, radius: 280, height: 54 },
    { x: -700, z: 800, radius: 300, height: 66 },
    { x: 800, z: 750, radius: 260, height: 50 },
    { x: 150, z: -1250, radius: 220, height: 44 },
    { x: -150, z: 1350, radius: 190, height: 38 },
    { x: 1300, z: 150, radius: 120, height: 24 },
    { x: -1350, z: 250, radius: 150, height: 30 },
  ],

  // Aurora Field: a flat strip along the main island's spine, running
  // north-south (take off toward -z). Land gently here to refuel.
  runway: {
    x: 0,
    zMin: -190,
    zMax: 190,
    halfWidth: 15,
    shoulder: 60,          // plateau half-width: the flat valley the field sits in
    plateau: 14,           // strip height above the sea, metres
    gearClearance: 1.05,   // aircraft origin height when the wheels touch
  },

  // The 12 aurora rings, in flying order: a loop out over the northern
  // islands, back down the west side and home. y is the centre height.
  rings: [
    { x: 0, y: 74, z: -520 },
    { x: 430, y: 96, z: -880 },
    { x: 950, y: 112, z: -700 },
    { x: 1360, y: 84, z: -140 },
    { x: 800, y: 98, z: 750 },
    { x: 260, y: 124, z: 1160 },
    { x: -150, y: 92, z: 1350 },
    { x: -700, y: 104, z: 800 },
    { x: -1050, y: 88, z: -500 },
    { x: -460, y: 132, z: -960 },
    { x: 150, y: 78, z: -1250 },
    { x: -60, y: 56, z: -350 },
  ],
  ringRadius: 11,          // fly-through radius of one ring, metres
  ringTube: 0.7,

  flight: {
    maxThrustAccel: 16,    // m/s^2 at full throttle
    dragFactor: 0.0038,    // quadratic drag
    gravity: 9.8,
    stallSpeed: 14,        // m/s; below this the nose drops and controls mush
    maxSpeed: 64,
    pitchRate: 0.85,       // rad/s at full stick
    rollRate: 1.7,
    rudderRate: 0.35,
    brakeDrag: 0.05,       // extra drag factor while the air brake is out
  },

  mission: {
    timeLimit: 240,        // seconds on the clock at take-off
    fuelStart: 100,
    fuelBurnBase: 0.22,    // per second, idle
    fuelBurnThrottle: 0.55,// extra per second at full throttle
    ringScore: 150,
    ringCentreBonus: 50,   // threading the middle of a ring pays extra
    ringTimeBonus: 6,      // seconds handed back per ring
    ringFuelBonus: 6,      // fuel handed back per ring
    timeBonusPerSecond: 5, // score per second left on the clock at the win
    startScore: 0,
  },

  // Golden-hour palette, shared by the scene and the page furniture.
  colours: {
    skyTop: 0x2e5d8f,
    skyHorizon: 0xffb36b,
    skyLow: 0xf7d08a,
    fog: 0xe9a06b,
    sun: 0xffc07a,
    sea: 0x14607a,
    seaDeep: 0x0d3d52,
    sand: 0xdbb878,
    grass: 0x4e8140,
    forest: 0x27633c,
    rock: 0x7d7268,
    peak: 0xcfc4b0,
  },
};
