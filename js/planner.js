/* Pure planning rules. No DOM access, so the same file runs in the browser and in Node tests. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.Planner = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const DISK_SIZES_TB = [1, 2, 4, 6, 8, 10, 12, 16, 20, 24];

  // Working assumptions for the power and storage estimates. All are explained in the README.
  const ASSUMPTIONS = {
    cameraWatts: 6,
    recorderWatts: 15,
    routerWatts: 10,
    inverterEfficiency: 0.85,
    leadAcidUsable: 0.5,
    lithiumUsable: 0.8,
    batteryVolts: 12,
    diskHeadroom: 0.9,
  };

  const DEFAULTS = {
    home: "house",        // house | ground | middle | top
    floors: 2,
    bedrooms: 3,
    externalDoors: 2,     // hinged doors to the outside or a shared hall, main door included, roof door excluded
    glassDoors: 1,        // sliding or glazed doors to a terrace, garden or balcony
    reachableWindows: 4,  // reachable from the ground, a roof, a ledge or a neighbour's side
    frontSpace: true,     // private porch, drive or front yard
    rearSpace: true,      // private rear yard, lawn or service passage
    roof: "private",      // private | shared | none
    fuel: "piped",        // piped | lpg | none
    keyHolders: 4,
    rented: false,
    mbps: 4,
    retentionDays: 14,
    outageHours: 4,
  };

  const LIMITS = {
    floors: [1, 5], bedrooms: [1, 10], externalDoors: [1, 10], glassDoors: [0, 10],
    reachableWindows: [0, 40], keyHolders: [1, 20], mbps: [1, 16],
    retentionDays: [1, 90], outageHours: [0, 24],
  };

  const CHOICES = {
    home: ["house", "ground", "middle", "top"],
    roof: ["private", "shared", "none"],
    fuel: ["piped", "lpg", "none"],
  };

  function normalise(input) {
    const h = Object.assign({}, DEFAULTS, input);
    for (const key of Object.keys(LIMITS)) {
      const [min, max] = LIMITS[key];
      const n = Number(h[key]);
      const whole = Number.isFinite(n) && h[key] !== "" ? Math.round(n) : DEFAULTS[key];
      h[key] = Math.min(max, Math.max(min, whole));
    }
    for (const key of Object.keys(CHOICES)) {
      if (!CHOICES[key].includes(h[key])) h[key] = DEFAULTS[key];
    }
    // A flat inside a stacked townhouse is one level, and only the top one can have its own roof.
    if (h.home !== "house") h.floors = 1;
    if ((h.home === "ground" || h.home === "middle") && h.roof === "private") h.roof = "shared";
    if (h.home === "middle" || h.home === "top") { h.frontSpace = false; h.rearSpace = false; }
    return h;
  }

  function cameraSpots(h) {
    const spots = [];
    if (h.frontSpace) spots.push("Front, covering the gate or porch and the approach to the main door");
    if (h.rearSpace) spots.push("Rear yard or service passage, covering the back door");
    if (h.roof === "private") spots.push("Roof door or stair head, pointing at the door");
    return spots;
  }

  function buildItems(h) {
    const items = [];
    const add = (id, group, priority, name, qty, where, why) => {
      if (qty > 0) items.push({ id, group, priority, name, qty, where, why });
    };
    const roofDoor = h.roof === "private" ? 1 : 0;
    const lockedDoors = h.externalDoors + roofDoor;
    const roofText = roofDoor ? ", including the roof door" : "";

    // 1 = do first, 2 = do next, 3 = worth adding
    add("lock", "Doors and windows", 1, "Deadbolt or multi-point lock", lockedDoors,
      "Every outside door" + roofText,
      "Doors are the first thing to get right. The door should open from inside without hunting for a key.");
    add("strike", "Doors and windows", 1, "Reinforced strike plate with long screws", lockedDoors,
      "The frame side of each lock",
      "A strong lock in a weak frame still gives way. This is usually one of the cheapest fixes on the list.");
    add("glasslock", "Doors and windows", 1, "Secondary lock for a glass or sliding door", h.glassDoors,
      "Each balcony, terrace or garden door",
      "Many sliding doors rely on a light latch. A track lock or foot bolt adds a second hold.");
    add("winlock", "Doors and windows", 1, "Window lock", h.reachableWindows,
      "Each window reachable from the ground, a roof or a ledge",
      "Reachable windows need a real lock. If you fit grilles in a bedroom, choose ones that release from inside without a key.");
    add("viewer", "Doors and windows", 1, h.rented ? "Battery video doorbell or door viewer" : "Video doorbell or door viewer", 1,
      "Main door, at about face height",
      "See who is there before you open. Keep a shared hall or a neighbour's door out of the picture.");

    const contacts = lockedDoors + h.glassDoors;
    add("contact", "Alarm", 2, h.rented ? "Stick-on wireless door sensor" : "Door contact sensor", contacts,
      "Every outside door and glass door" + roofText,
      "Tells you a door has opened, and also tells you when one was left open at bedtime.");
    const motion = h.home === "house" ? 1 + (h.floors > 1 ? 1 : 0) : 1;
    add("motion", "Alarm", 2, "Indoor motion sensor", motion,
      h.home !== "house" ? "Hall or lounge that every route crosses"
        : h.floors > 1 ? "Ground floor hall, and the top of the stairs" : "Hall that every route crosses",
      "In a narrow home the stairs and hall catch almost any movement, so one or two sensors are enough.");
    add("siren", "Alarm", 2, "Siren with alarm hub", 1,
      "Central, near the stairs or main hall",
      "Choose a hub with its own battery so it still works in a power cut.");

    const spots = cameraSpots(h);
    add("camera", "Cameras and light", 2, h.rented ? "Wireless outdoor camera" : "Outdoor camera", spots.length,
      spots.join(". "),
      "Cover the ways in, not the whole street. Aim away from neighbours' windows, doors and yards.");
    const lights = [];
    if (h.frontSpace) lights.push("front");
    if (h.rearSpace) lights.push("rear");
    if (roofDoor) lights.push("roof door");
    if (!h.frontSpace) lights.push("main door");
    const lightText = lights.join(", ");
    add("light", "Cameras and light", 2, "Motion-sensor light", lights.length,
      lightText.charAt(0).toUpperCase() + lightText.slice(1),
      "Light helps the cameras, and helps you find the lock at night. In a shared hall, ask the management first.");

    add("smoke", "Fire and gas", 1, "Smoke alarm", h.bedrooms + h.floors,
      "Inside each bedroom, plus one outside the bedrooms or in the hall on every level",
      "Keep each at least 3 m from the stove. Linked alarms are best, because all of them sound together.");
    if (h.fuel !== "none") {
      add("gas", "Fire and gas", 1, h.fuel === "lpg" ? "LPG leak detector" : "Natural gas leak detector", 1,
        h.fuel === "lpg" ? "Kitchen, low on the wall near the floor" : "Kitchen, high on the wall near the ceiling",
        h.fuel === "lpg" ? "LPG is heavier than air and settles low. Follow the maker's mounting height."
          : "Natural gas is lighter than air and rises. Follow the maker's mounting height.");
      add("co", "Fire and gas", 1, "Carbon monoxide alarm", h.floors,
        "Outside the sleeping area, one on every level",
        "Gas heaters, geysers and stoves can produce carbon monoxide, which has no smell.");
    }
    add("extinguisher", "Fire and gas", 2, "Fire extinguisher", h.floors,
      h.floors > 1 ? "One on each level, with one by the kitchen exit" : "By the kitchen exit",
      "Place it on the way out, so you never have to pass the fire to reach it.");

    add("safe", "Everyday", 3, "Small safe, bolted down", 1,
      "Inside a fixed wardrobe or closet",
      "For documents, spare keys and jewellery. A loose safe can simply be carried away.");
    add("keys", "Everyday", 3, "Registered key or door code", h.keyHolders,
      "One for each person who needs access",
      "One key or code per person means you can cancel one without changing the lock for everyone.");
    return items;
  }

  function storage(cameras, mbps, days) {
    // 1 megabit per second, recorded all day, is 10.8 GB.
    const tb = cameras * mbps * 10.8 * days / 1000;
    const need = tb / ASSUMPTIONS.diskHeadroom;
    const disk = cameras === 0 ? 0 : DISK_SIZES_TB.find((size) => size >= need) || null;
    return { tb, disk };
  }

  function backup(cameras, hours) {
    const a = ASSUMPTIONS;
    const watts = a.routerWatts + (cameras ? cameras * a.cameraWatts + a.recorderWatts : 0);
    const wh = watts * hours / a.inverterEfficiency;
    return {
      watts,
      wh,
      leadAcidAh: Math.ceil(wh / (a.batteryVolts * a.leadAcidUsable)),
      lithiumAh: Math.ceil(wh / (a.batteryVolts * a.lithiumUsable)),
    };
  }

  function plan(input) {
    const home = normalise(input);
    const items = buildItems(home);
    const cameras = cameraSpots(home).length;
    return {
      home, items, cameras,
      storage: storage(cameras, home.mbps, home.retentionDays),
      backup: backup(cameras, home.outageHours),
    };
  }

  // owned and prices are maps of item id to number. Unpriced items are counted, never guessed.
  function budget(items, owned, prices) {
    let total = 0, unpriced = 0, toBuy = 0;
    for (const item of items) {
      const have = Math.max(0, Number(owned[item.id]) || 0);
      const buy = Math.max(0, item.qty - have);
      if (!buy) continue;
      toBuy += buy;
      const price = Number(prices[item.id]);
      if (price > 0) total += buy * price; else unpriced += 1;
    }
    return { total, unpriced, toBuy };
  }

  return { DEFAULTS, LIMITS, ASSUMPTIONS, normalise, plan, storage, backup, budget };
});
