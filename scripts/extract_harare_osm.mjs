/**
 * Kombi Empire KE-VD2 — Real 1:1 Greater Harare OpenStreetMap PBF Extractor
 * --------------------------------------------------------------------------
 * Parses the locally downloaded Geofabrik Zimbabwe OpenStreetMap PBF extract
 * (`zimbabwe-latest.osm.pbf`, ODbL 1.0) into a connected 1:1 metric Greater Harare
 * road graph and 2 km x 2 km spatial streaming sectors under `public/data/harare-roads/`.
 *
 * ZERO Overpass API calls. ZERO fabricated roads. 100% genuine OpenStreetMap geometry.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { Writable } from 'node:stream';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const toolDir =
  process.env.OSM_TOOLS_DIR ||
  'C:\\Users\\TIMIRE\\.gemini\\antigravity\\brain\\6d43e3ee-c190-4226-a52f-dc2abf644c83\\scratch\\osm-tools';
const parseOSM = require(path.join(toolDir, 'node_modules', 'osm-pbf-parser'));

const PBF_PATH =
  process.env.ZIMBABWE_PBF_PATH ||
  'C:\\Users\\TIMIRE\\.gemini\\antigravity\\brain\\6d43e3ee-c190-4226-a52f-dc2abf644c83\\scratch\\osm\\zimbabwe-latest.osm.pbf';

const OUT_DIR = path.resolve(process.cwd(), 'public', 'data', 'harare-roads');
const SECTORS_DIR = path.join(OUT_DIR, 'sectors');

// Real 1:1 Metric Equirectangular Projection centered on Rezende Bus Stop, Harare CBD
// Verified OSM Way 1454780701 (ref="Ruzende Bus Terminus", bus=yes, public_transport=platform)
const ORIGIN_LAT = -17.830478;
const ORIGIN_LON = 31.046118;
const ORIGIN_NAME = 'Rezende Bus Stop (Harare CBD)';
const ORIGIN_OSM_WAY_ID = 1454780701;
const METERS_PER_DEG_LAT = 111132.0;
const METERS_PER_DEG_LON = 111320.0 * Math.cos((ORIGIN_LAT * Math.PI) / 180); // ~105,972.89 m/deg

// Greater Harare Metropolitan Bounding Box covering ALL 16 districts + Chitungwiza
const BBOX = {
  minLat: -18.045,
  maxLat: -17.715,
  minLon: 30.895,
  maxLon: 31.235,
};

const SECTOR_SIZE = 2000; // 2 km x 2 km real-world streaming sectors

const ALLOWED_HIGHWAYS = new Set([
  'motorway',
  'motorway_link',
  'trunk',
  'trunk_link',
  'primary',
  'primary_link',
  'secondary',
  'secondary_link',
  'tertiary',
  'tertiary_link',
  'residential',
  'unclassified',
  'living_street',
  'service',
]);

const ARTERIAL_HIGHWAYS = new Set([
  'motorway',
  'motorway_link',
  'trunk',
  'trunk_link',
  'primary',
  'primary_link',
  'secondary',
  'secondary_link',
  'tertiary',
  'tertiary_link',
]);

// Real GPS anchors of all 18 Greater Harare districts (verified OSM place/rank nodes)
const DISTRICT_ANCHORS = [
  { id: 'cbd', name: 'Rezende Bus Stop (Harare CBD)', lat: -17.830478, lon: 31.046118, radiusM: 1850, osmId: 1454780701 },
  { id: 'mbare', name: 'Mbare Musika', lat: -17.8615, lon: 31.0365, radiusM: 2200, osmId: 4088752019 },
  { id: 'southerton', name: 'Southerton Industrial', lat: -17.8685, lon: 31.0155, radiusM: 2400 },
  { id: 'highfield', name: 'Highfield (Machipisa)', lat: -17.891324, lon: 30.986053, radiusM: 2600, osmId: 4103119043 },
  { id: 'glen_view', name: 'Glen View', lat: -17.909441, lon: 30.943362, radiusM: 3200, osmId: 4139215539 },
  { id: 'budiriro', name: 'Budiriro', lat: -17.897113, lon: 30.934797, radiusM: 3200, osmId: 4086921503 },
  { id: 'mufakose', name: 'Mufakose', lat: -17.867582, lon: 30.925073, radiusM: 2800, osmId: 5518738478 },
  { id: 'warren_park', name: 'Warren Park', lat: -17.833268, lon: 30.962171, radiusM: 2800, osmId: 7467867776 },
  { id: 'kuwadzana', name: 'Kuwadzana', lat: -17.828092, lon: 30.918809, radiusM: 3400, osmId: 4730854389 },
  { id: 'dzivarasekwa', name: 'Dzivarasekwa', lat: -17.808909, lon: 30.930164, radiusM: 3200, osmId: 2794686088 },
  { id: 'westgate', name: 'Westgate', lat: -17.765377, lon: 30.973891, radiusM: 3400, osmId: 4085533503 },
  { id: 'avondale', name: 'Avondale', lat: -17.793151, lon: 31.036058, radiusM: 2400, osmId: 1969421360 },
  { id: 'mount_pleasant', name: 'Mount Pleasant (UZ)', lat: -17.773289, lon: 31.052805, radiusM: 2800, osmId: 4083283144 },
  { id: 'vainona', name: 'Vainona', lat: -17.755365, lon: 31.077795, radiusM: 2500, osmId: 4081210816 },
  { id: 'borrowdale', name: 'Borrowdale Village', lat: -17.757299, lon: 31.108096, radiusM: 4200, osmId: 4017146230 },
  { id: 'mabvuku', name: 'Mabvuku', lat: -17.834666, lon: 31.187722, radiusM: 3400, osmId: 4559199001 },
  { id: 'tafara', name: 'Tafara', lat: -17.841052, lon: 31.203968, radiusM: 3200, osmId: 4559199055 },
  { id: 'chitungwiza', name: 'Chitungwiza', lat: -18.014346, lon: 31.072674, radiusM: 6500, osmId: 3049269847 },
].map((d) => ({
  ...d,
  x: Number(((d.lon - ORIGIN_LON) * METERS_PER_DEG_LON).toFixed(1)),
  z: Number(((ORIGIN_LAT - d.lat) * METERS_PER_DEG_LAT).toFixed(1)),
}));

function gpsToMeters(lat, lon) {
  return [
    Number(((lon - ORIGIN_LON) * METERS_PER_DEG_LON).toFixed(1)),
    Number(((ORIGIN_LAT - lat) * METERS_PER_DEG_LAT).toFixed(1)),
  ];
}

function classifyDistrict(x, z) {
  // Check explicit CBD core first
  if (x >= -1500 && x <= 1800 && z >= -1500 && z <= 1450) return 'cbd';
  let bestId = 'cbd';
  let bestScore = Infinity;
  for (const d of DISTRICT_ANCHORS) {
    const dist = Math.hypot(x - d.x, z - d.z);
    const norm = dist / d.radiusM;
    if (norm < bestScore) {
      bestScore = norm;
      bestId = d.id;
    }
  }
  return bestId;
}

function defaultWidthForHighway(hw, lanes) {
  const laneW = 3.35;
  if (lanes >= 2 && lanes <= 6) return Number(Math.max(6.4, lanes * laneW).toFixed(1));
  switch (hw) {
    case 'motorway':
    case 'trunk':
      return 13.8;
    case 'primary':
      return 11.8;
    case 'secondary':
      return 10.4;
    case 'tertiary':
      return 9.2;
    case 'residential':
    case 'unclassified':
      return 7.4;
    case 'living_street':
    case 'service':
      return 6.0;
    default:
      return 8.0;
  }
}

function defaultSpeedForHighway(hw, rawMaxspeed) {
  if (rawMaxspeed) {
    const m = String(rawMaxspeed).match(/(\d+)/);
    if (m) {
      const n = Number(m[1]);
      if (n >= 20 && n <= 120) return n;
    }
  }
  switch (hw) {
    case 'motorway':
    case 'trunk':
      return 80;
    case 'primary':
      return 70;
    case 'secondary':
      return 60;
    case 'tertiary':
      return 50;
    case 'residential':
    case 'unclassified':
      return 40;
    default:
      return 30;
  }
}

function computeWearForSurface(surface, districtId, hw) {
  if (surface === 'unpaved' || surface === 'dirt' || surface === 'gravel' || surface === 'ground' || surface === 'compacted') {
    return 0.82;
  }
  if (districtId === 'borrowdale' || districtId === 'mount_pleasant' || districtId === 'avondale') {
    return hw === 'residential' ? 0.28 : 0.20;
  }
  if (districtId === 'mbare' || districtId === 'highfield' || districtId === 'glen_view' || districtId === 'budiriro') {
    return hw === 'residential' ? 0.68 : 0.56;
  }
  return hw === 'trunk' || hw === 'primary' ? 0.34 : 0.44;
}

function simplifyPolyline(pts, toleranceM = 2.4) {
  if (pts.length <= 2) return pts;
  const out = [pts[0]];
  let last = pts[0];
  for (let i = 1; i < pts.length - 1; i += 1) {
    const cur = pts[i];
    const next = pts[i + 1];
    // Distance from cur to line(last, next)
    const dx = next[0] - last[0];
    const dz = next[1] - last[1];
    const len = Math.hypot(dx, dz);
    let perp = Infinity;
    if (len > 0.01) {
      perp = Math.abs((cur[0] - last[0]) * dz - (cur[1] - last[1]) * dx) / len;
    }
    const stepDist = Math.hypot(cur[0] - last[0], cur[1] - last[1]);
    if (perp >= toleranceM || stepDist > 95) {
      out.push(cur);
      last = cur;
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

async function runPass(callback) {
  return new Promise((resolve, reject) => {
    const parser = parseOSM();
    const sink = new Writable({
      objectMode: true,
      write(items, _enc, next) {
        try {
          callback(items);
          next();
        } catch (err) {
          next(err);
        }
      },
    });
    fs.createReadStream(PBF_PATH)
      .on('error', reject)
      .pipe(parser)
      .on('error', reject)
      .pipe(sink)
      .on('finish', resolve)
      .on('error', reject);
  });
}

async function main() {
  if (!fs.existsSync(PBF_PATH)) {
    throw new Error(`Zimbabwe PBF not found at ${PBF_PATH}`);
  }
  const stat = fs.statSync(PBF_PATH);
  const md5 = crypto.createHash('md5').update(fs.readFileSync(PBF_PATH)).digest('hex');
  console.log(`[OSM] Source PBF: ${PBF_PATH} (${(stat.size / 1048576).toFixed(2)} MB, md5=${md5})`);

  // PASS 1: Collect all nodes inside Greater Harare bounding box (fast Int/Float storage)
  console.log('[OSM] Pass 1/2: Indexing nodes within Greater Harare bbox...');
  const nodeCoords = new Map(); // osmNodeId -> [x, z]
  let totalNodesScanned = 0;

  // Also collect relevant ways, crossings, signals, turn restrictions & compact building anchors in Pass 1!
  const rawWays = [];
  const rawRestrictions = [];
  const osmCrossings = [];
  const osmSignals = [];
  const sectorBuildings = new Map(); // sectorKey -> [[x, z, w, d, rotRad], ...]
  const nodeRefCount = new Map();

  await runPass((items) => {
    for (const item of items) {
      if (item.type === 'node') {
        totalNodesScanned += 1;
        if (
          item.lat >= BBOX.minLat &&
          item.lat <= BBOX.maxLat &&
          item.lon >= BBOX.minLon &&
          item.lon <= BBOX.maxLon
        ) {
          const pt = gpsToMeters(item.lat, item.lon);
          nodeCoords.set(item.id, pt);
          const t = item.tags;
          if (t) {
            if (t.highway === 'crossing') {
              osmCrossings.push([pt[0], pt[1], item.id]);
            } else if (t.highway === 'traffic_signals') {
              osmSignals.push([pt[0], pt[1], item.id]);
            }
          }
        }
      } else if (item.type === 'way' && item.tags && item.tags.highway) {
        const hw = item.tags.highway;
        if (!ALLOWED_HIGHWAYS.has(hw)) continue;
        // Respect access / motor_vehicle prohibitions (allow public transport PSV/bus exceptions)
        const allowPsv = item.tags.bus === 'yes' || item.tags.psv === 'yes';
        if (
          !allowPsv &&
          (item.tags.access === 'no' ||
            item.tags.access === 'private' ||
            item.tags.motor_vehicle === 'no' ||
            item.tags.motor_vehicle === 'private')
        ) {
          continue;
        }
        // Skip private driveways & parking aisles to keep residential & street graph crisp
        if (
          hw === 'service' &&
          (item.tags.service === 'driveway' ||
            item.tags.service === 'parking_aisle' ||
            item.tags.access === 'private')
        ) {
          continue;
        }
        const refs = item.refs;
        if (!refs || refs.length < 2) continue;
        // Keep way if at least 2 nodes fall inside Harare bbox
        let insideCount = 0;
        for (const r of refs) {
          if (nodeCoords.has(r)) insideCount += 1;
        }
        if (insideCount < 2) continue;

        rawWays.push({
          id: item.id,
          hw,
          tags: item.tags,
          refs: refs.filter((r) => nodeCoords.has(r)),
        });
        for (const r of refs) {
          if (nodeCoords.has(r)) {
            nodeRefCount.set(r, (nodeRefCount.get(r) || 0) + 1);
          }
        }
      } else if (item.type === 'way' && item.tags && item.tags.building && item.refs && item.refs.length >= 4) {
        // Compact OSM building footprint anchor for guiding stylized Kombi Empire Blender building placement
        const p0 = nodeCoords.get(item.refs[0]);
        if (!p0) continue;
        const sx = Math.floor(p0[0] / SECTOR_SIZE);
        const sz = Math.floor(p0[1] / SECTOR_SIZE);
        const key = `${sx}_${sz}`;
        let list = sectorBuildings.get(key);
        if (list && list.length >= 160) continue;
        let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
        let p1 = null;
        let valid = 0;
        for (let k = 0; k < item.refs.length - 1; k += 1) {
          const c = nodeCoords.get(item.refs[k]);
          if (!c) continue;
          if (!p1 && k > 0) p1 = c;
          if (c[0] < minX) minX = c[0];
          if (c[0] > maxX) maxX = c[0];
          if (c[1] < minZ) minZ = c[1];
          if (c[1] > maxZ) maxZ = c[1];
          valid += 1;
        }
        if (valid < 3 || !p1) continue;
        const w = maxX - minX;
        const d = maxZ - minZ;
        if (w < 6 || d < 6 || w > 68 || d > 68) continue;
        const cx = Number(((minX + maxX) * 0.5).toFixed(1));
        const cz = Number(((minZ + maxZ) * 0.5).toFixed(1));
        const rot = Number(Math.atan2(p1[0] - p0[0], p1[1] - p0[1]).toFixed(2));
        if (!list) {
          list = [];
          sectorBuildings.set(key, list);
        }
        list.push([cx, cz, Number(w.toFixed(1)), Number(d.toFixed(1)), rot]);
      } else if (item.type === 'relation' && item.tags && (item.tags.type === 'restriction' || item.tags.restriction)) {
        const rTag = String(item.tags.restriction || '').toLowerCase();
        if (!rTag) continue;
        const via = (item.members || []).find((m) => m.role === 'via' && m.type === 'node');
        const from = (item.members || []).find((m) => m.role === 'from' && m.type === 'way');
        const to = (item.members || []).find((m) => m.role === 'to' && m.type === 'way');
        if (via && from && to && nodeCoords.has(via.id)) {
          rawRestrictions.push({
            osmId: item.id,
            r: rTag,
            fromWayId: from.id,
            viaOsmNodeId: via.id,
            toWayId: to.id,
          });
        }
      }
    }
  });

  console.log(
    `[OSM] Pass 1 complete: scanned=${totalNodesScanned.toLocaleString()} nodes | harareNodes=${nodeCoords.size.toLocaleString()} | harareRoadWays=${rawWays.length.toLocaleString()}`
  );

  // Split every OSM way at true shared intersection nodes (nodeRefCount >= 2)
  const segments = [];
  const graphNodes = new Map(); // osmId -> { id, x, z, districtId, degree, isRoundabout }
  const categoryCounts = {};
  const districtSegmentCounts = {};
  let onewayCount = 0;
  let roundaboutCount = 0;
  let totalRoadKm = 0;

  function ensureGraphNode(osmId, isRoundabout) {
    let n = graphNodes.get(osmId);
    if (!n) {
      const [x, z] = nodeCoords.get(osmId);
      n = {
        id: `n_${osmId}`,
        osmId,
        x,
        z,
        districtId: classifyDistrict(x, z),
        degree: 0,
        isRoundabout: Boolean(isRoundabout),
      };
      graphNodes.set(osmId, n);
    } else if (isRoundabout) {
      n.isRoundabout = true;
    }
    return n;
  }

  let segSeq = 0;
  for (const w of rawWays) {
    const refs = w.refs;
    const isRoundabout = w.tags.junction === 'roundabout' || w.tags.junction === 'circular';
    const rawOneway = w.tags.oneway;
    // 0 = bidirectional, 1 = forward only, -1 = reverse only
    let oneway = 0;
    if (isRoundabout || rawOneway === 'yes' || rawOneway === '1' || rawOneway === 'true' || w.hw === 'motorway') {
      oneway = 1;
    } else if (rawOneway === '-1') {
      oneway = -1;
    }
    const lanes = w.tags.lanes ? parseInt(w.tags.lanes, 10) : 0;
    const widthM = defaultWidthForHighway(w.hw, Number.isFinite(lanes) ? lanes : 0);
    const speedLimitKmh = defaultSpeedForHighway(w.hw, w.tags.maxspeed);
    const surface = w.tags.surface || 'asphalt';
    const baseName = w.tags.name || w.tags.ref || '';
    const refTag = w.tags.ref || '';
    const isBridge = Boolean(w.tags.bridge && w.tags.bridge !== 'no');
    const isTunnel = Boolean(w.tags.tunnel && w.tags.tunnel !== 'no');
    const rawLayer = w.tags.layer ? parseInt(w.tags.layer, 10) : 0;
    const layer = Number.isFinite(rawLayer) ? rawLayer : isBridge ? 1 : isTunnel ? -1 : 0;

    // Find split indices (endpoints + every shared junction node)
    const splitIdx = [0];
    for (let i = 1; i < refs.length - 1; i += 1) {
      if ((nodeRefCount.get(refs[i]) || 0) >= 2) {
        splitIdx.push(i);
      }
    }
    splitIdx.push(refs.length - 1);

    for (let s = 0; s < splitIdx.length - 1; s += 1) {
      const i0 = splitIdx[s];
      const i1 = splitIdx[s + 1];
      if (i1 <= i0) continue;

      const subRefs = refs.slice(i0, i1 + 1);
      const rawPts = subRefs.map((r) => nodeCoords.get(r));
      const pts = simplifyPolyline(rawPts, ARTERIAL_HIGHWAYS.has(w.hw) ? 2.0 : 3.2);
      if (pts.length < 2) continue;

      let lengthM = 0;
      for (let k = 0; k < pts.length - 1; k += 1) {
        lengthM += Math.hypot(pts[k + 1][0] - pts[k][0], pts[k + 1][1] - pts[k][1]);
      }
      if (lengthM < 4.0) continue;

      // Normalize -1 oneway by reversing geometry so oneway is always 0 or 1!
      let fromOsm = subRefs[0];
      let toOsm = subRefs[subRefs.length - 1];
      let finalPts = pts;
      let finalOneway = oneway;
      if (oneway === -1) {
        finalPts = [...pts].reverse();
        const tmp = fromOsm;
        fromOsm = toOsm;
        toOsm = tmp;
        finalOneway = 1;
      }

      const fromNode = ensureGraphNode(fromOsm, isRoundabout);
      const toNode = ensureGraphNode(toOsm, isRoundabout);
      fromNode.degree += 1;
      toNode.degree += 1;

      const midPt = finalPts[Math.floor(finalPts.length / 2)];
      const districtId = classifyDistrict(midPt[0], midPt[1]);
      const wear = computeWearForSurface(surface, districtId, w.hw);
      const segId = `s_${segSeq++}`;

      categoryCounts[w.hw] = (categoryCounts[w.hw] || 0) + 1;
      districtSegmentCounts[districtId] = (districtSegmentCounts[districtId] || 0) + 1;
      if (finalOneway === 1) onewayCount += 1;
      if (isRoundabout) roundaboutCount += 1;
      totalRoadKm += lengthM / 1000;

      const segObj = {
        id: segId,
        w: w.id,
        n: baseName,
        hw: w.hw,
        d: districtId,
        f: fromNode.id,
        t: toNode.id,
        ow: finalOneway,
        rb: isRoundabout ? 1 : 0,
        wd: widthM,
        sp: speedLimitKmh,
        sf: surface,
        wr: wear,
        len: Number(lengthM.toFixed(1)),
        pts: finalPts,
      };
      if (refTag) segObj.rf = refTag;
      if (Number.isFinite(lanes) && lanes > 0) segObj.ln = lanes;
      if (isBridge) segObj.br = 1;
      if (isTunnel) segObj.tn = 1;
      if (layer !== 0) segObj.ly = layer;
      segments.push(segObj);
    }
  }

  // Connectivity analysis: find largest connected component across entire Greater Harare graph
  const adj = new Map();
  for (const n of graphNodes.values()) adj.set(n.id, []);
  for (const seg of segments) {
    adj.get(seg.f).push({ to: seg.t, seg });
    adj.get(seg.t).push({ to: seg.f, seg });
  }

  const visited = new Set();
  let largestComp = new Set();
  let componentCount = 0;
  for (const nid of adj.keys()) {
    if (visited.has(nid)) continue;
    componentCount += 1;
    const comp = new Set();
    const queue = [nid];
    visited.add(nid);
    comp.add(nid);
    while (queue.length > 0) {
      const cur = queue.pop();
      for (const edge of adj.get(cur)) {
        if (!visited.has(edge.to)) {
          visited.add(edge.to);
          comp.add(edge.to);
          queue.push(edge.to);
        }
      }
    }
    if (comp.size > largestComp.size) largestComp = comp;
  }

  // Keep only the main connected Greater Harare network (eliminates tiny isolated farm tracks)
  const connectedSegments = segments.filter(
    (seg) => largestComp.has(seg.f) && largestComp.has(seg.t)
  );
  const connectedNodes = [...graphNodes.values()].filter((n) => largestComp.has(n.id));

  console.log(
    `[OSM] Graph built: totalSegs=${segments.length.toLocaleString()} -> mainConnectedSegs=${connectedSegments.length.toLocaleString()} (${((connectedSegments.length / segments.length) * 100).toFixed(1)}%) | nodes=${connectedNodes.length.toLocaleString()} | totalRoadKm=${totalRoadKm.toFixed(1)} km`
  );

  // Snap every district anchor to the nearest connected arterial/primary/secondary/tertiary node for real Dijkstra route distances!
  const arterialNodes = new Set();
  for (const seg of connectedSegments) {
    if (ARTERIAL_HIGHWAYS.has(seg.hw)) {
      arterialNodes.add(seg.f);
      arterialNodes.add(seg.t);
    }
  }
  const connectedNodeList = connectedNodes;
  function findNearestNode(x, z, preferArterial = true) {
    let best = null;
    let bestD = Infinity;
    for (const n of connectedNodeList) {
      if (preferArterial && !arterialNodes.has(n.id)) continue;
      const d = Math.hypot(n.x - x, n.z - z);
      if (d < bestD) {
        bestD = d;
        best = n;
      }
    }
    return best || connectedNodeList[0];
  }

  // Build directed-aware Dijkstra adjacency (respects one-way streets!)
  const dirAdj = new Map();
  for (const n of connectedNodes) dirAdj.set(n.id, []);
  for (const seg of connectedSegments) {
    // Slight preference for higher-class arterials so real bus/kombi routes use highways instead of narrow cul-de-sacs
    const speedFactor = seg.sp / 60;
    const cost = seg.len / Math.max(0.45, speedFactor);
    dirAdj.get(seg.f).push({ to: seg.t, len: seg.len, cost, segId: seg.id });
    if (seg.ow === 0) {
      dirAdj.get(seg.t).push({ to: seg.f, len: seg.len, cost, segId: seg.id });
    }
  }

  function dijkstra(startId, endId) {
    const dist = new Map([[startId, 0]]);
    const meters = new Map([[startId, 0]]);
    const prev = new Map();
    const heap = [[0, startId]];

    while (heap.length > 0) {
      // Pop min from binary heap
      const top = heap[0];
      const last = heap.pop();
      if (heap.length > 0) {
        heap[0] = last;
        let i = 0;
        while (true) {
          const l = 2 * i + 1;
          const r = 2 * i + 2;
          let smallest = i;
          if (l < heap.length && heap[l][0] < heap[smallest][0]) smallest = l;
          if (r < heap.length && heap[r][0] < heap[smallest][0]) smallest = r;
          if (smallest === i) break;
          [heap[i], heap[smallest]] = [heap[smallest], heap[i]];
          i = smallest;
        }
      }

      const [curCost, u] = top;
      if (curCost > (dist.get(u) ?? Infinity)) continue;
      if (u === endId) break;

      const edges = dirAdj.get(u);
      if (!edges) continue;
      for (const e of edges) {
        const nextCost = curCost + e.cost;
        if (nextCost < (dist.get(e.to) ?? Infinity)) {
          dist.set(e.to, nextCost);
          meters.set(e.to, (meters.get(u) ?? 0) + e.len);
          prev.set(e.to, { from: u, segId: e.segId });
          heap.push([nextCost, e.to]);
          let idx = heap.length - 1;
          while (idx > 0) {
            const p = (idx - 1) >> 1;
            if (heap[p][0] <= heap[idx][0]) break;
            [heap[p], heap[idx]] = [heap[idx], heap[p]];
            idx = p;
          }
        }
      }
    }

    if (!meters.has(endId)) return { reachable: false, distanceKm: 0, segmentIds: [] };
    const segIds = [];
    let cur = endId;
    while (cur !== startId) {
      const p = prev.get(cur);
      if (!p) break;
      segIds.push(p.segId);
      cur = p.from;
    }
    segIds.reverse();
    return {
      reachable: true,
      distanceKm: Number((meters.get(endId) / 1000).toFixed(2)),
      segmentIds: segIds,
    };
  }

  // Map raw OSM turn-restriction relations onto connected graph segment IDs incident to viaNode
  const segsByWayId = new Map();
  for (const seg of connectedSegments) {
    let arr = segsByWayId.get(seg.w);
    if (!arr) {
      arr = [];
      segsByWayId.set(seg.w, arr);
    }
    arr.push(seg);
  }
  const turnRestrictions = [];
  const trDedup = new Set();
  for (const rel of rawRestrictions) {
    const viaId = `n_${rel.viaOsmNodeId}`;
    if (!largestComp.has(viaId)) continue;
    const fromCandidates = (segsByWayId.get(rel.fromWayId) || []).filter(
      (s) => s.t === viaId || (s.ow === 0 && s.f === viaId)
    );
    const toCandidates = (segsByWayId.get(rel.toWayId) || []).filter(
      (s) => s.f === viaId || (s.ow === 0 && s.t === viaId)
    );
    for (const fsSeg of fromCandidates) {
      for (const tsSeg of toCandidates) {
        if (fsSeg.id === tsSeg.id) continue;
        const key = `${fsSeg.id}|${viaId}|${tsSeg.id}|${rel.r}`;
        if (trDedup.has(key)) continue;
        trDedup.add(key);
        turnRestrictions.push({
          osmId: rel.osmId,
          f: fsSeg.id,
          v: viaId,
          t: tsSeg.id,
          r: rel.r,
        });
      }
    }
  }
  console.log(`[OSM] Turn restrictions mapped: ${turnRestrictions.length} (from ${rawRestrictions.length} Harare OSM relations)`);

  // Compute REAL OSM bidirectional road distances from Rezende Bus Stop to all 17 suburban district hubs!
  const segById = new Map(connectedSegments.map((s) => [s.id, s]));
  const cbdAnchor = DISTRICT_ANCHORS[0];
  const cbdNode = findNearestNode(cbdAnchor.x, cbdAnchor.z, true);
  const districtNodes = {};
  const realRouteDistances = {};
  for (const d of DISTRICT_ANCHORS) {
    const snapped = findNearestNode(d.x, d.z, true);
    districtNodes[d.id] = {
      nodeId: snapped.id,
      x: snapped.x,
      z: snapped.z,
      lat: d.lat,
      lon: d.lon,
    };
    if (d.id !== 'cbd') {
      const outRes = dijkstra(cbdNode.id, snapped.id);
      const retRes = dijkstra(snapped.id, cbdNode.id);
      const roadNames = [];
      for (const sid of outRes.segmentIds) {
        const nm = segById.get(sid)?.n;
        if (nm && roadNames[roadNames.length - 1] !== nm) roadNames.push(nm);
      }
      realRouteDistances[`${d.id.replace(/_/g, '-')}-cbd`] = {
        districtId: d.id,
        name: d.name,
        reachable: outRes.reachable,
        returnReachable: retRes.reachable,
        distanceKm: outRes.distanceKm,
        returnDistanceKm: retRes.distanceKm,
        segmentCount: outRes.segmentIds.length,
        returnSegmentCount: retRes.segmentIds.length,
        roadNames: roadNames.slice(0, 12),
      };
    }
  }

  console.log('[OSM] Real 1:1 Harare Shortest-Path Route Distances from Rezende Bus Stop:');
  for (const [rid, info] of Object.entries(realRouteDistances)) {
    console.log(
      `  ${rid}: out=${info.distanceKm} km (${info.segmentCount} segs, ok=${info.reachable}) | ret=${info.returnDistanceKm} km (${info.returnSegmentCount} segs, ok=${info.returnReachable})`
    );
  }

  // Partition ALL connected segments into 2 km x 2 km spatial streaming sectors
  fs.rmSync(OUT_DIR, { recursive: true, force: true });
  fs.mkdirSync(SECTORS_DIR, { recursive: true });

  const sectors = new Map();
  for (const seg of connectedSegments) {
    const mid = seg.pts[Math.floor(seg.pts.length / 2)];
    const sx = Math.floor(mid[0] / SECTOR_SIZE);
    const sz = Math.floor(mid[1] / SECTOR_SIZE);
    const key = `${sx}_${sz}`;
    let list = sectors.get(key);
    if (!list) {
      list = [];
      sectors.set(key, list);
    }
    list.push(seg);
  }

  const sectorIndex = [];
  for (const [key, segs] of sectors.entries()) {
    const [sx, sz] = key.split('_').map(Number);
    const file = `s_${key}.json`;
    const blds = sectorBuildings.get(key) || [];
    fs.writeFileSync(
      path.join(SECTORS_DIR, file),
      JSON.stringify(blds.length > 0 ? { sx, sz, segments: segs, blds } : { sx, sz, segments: segs })
    );
    sectorIndex.push({ key, sx, sz, file, count: segs.length, bldCount: blds.length });
  }

  // Extract arterial backbone (trunk, primary, secondary, tertiary) into manifest for instant citywide minimap & GPS routing
  const arterialSegments = connectedSegments.filter((s) => ARTERIAL_HIGHWAYS.has(s.hw));
  const junctionNodes = connectedNodes
    .filter((n) => n.degree >= 3 || n.isRoundabout)
    .filter((n) => arterialNodes.has(n.id))
    .map((n) => ({
      id: n.id,
      x: n.x,
      z: n.z,
      d: n.districtId,
      deg: n.degree,
      rb: n.isRoundabout ? 1 : 0,
    }));

  const manifest = {
    source: {
      provider: 'Geofabrik OpenStreetMap Zimbabwe Extract',
      url: 'https://download.geofabrik.de/africa/zimbabwe-latest.osm.pbf',
      license: 'ODbL 1.0 (© OpenStreetMap contributors)',
      pbfBytes: stat.size,
      pbfMd5: md5,
      extractedAtIso: new Date().toISOString(),
    },
    projection: {
      scale: '1:1 real-world meters',
      originName: ORIGIN_NAME,
      originOsmWayId: ORIGIN_OSM_WAY_ID,
      originLat: ORIGIN_LAT,
      originLon: ORIGIN_LON,
      metersPerDegLat: METERS_PER_DEG_LAT,
      metersPerDegLon: Number(METERS_PER_DEG_LON.toFixed(2)),
      bbox: BBOX,
      sectorSizeMeters: SECTOR_SIZE,
    },
    stats: {
      totalSegments: connectedSegments.length,
      arterialSegments: arterialSegments.length,
      residentialAndLocalSegments: connectedSegments.length - arterialSegments.length,
      totalNodes: connectedNodes.length,
      arterialJunctions: junctionNodes.length,
      onewaySegments: onewayCount,
      roundaboutSegments: roundaboutCount,
      bridgeSegments: connectedSegments.filter((s) => s.br === 1).length,
      tunnelSegments: connectedSegments.filter((s) => s.tn === 1).length,
      turnRestrictionCount: turnRestrictions.length,
      osmCrossingCount: osmCrossings.length,
      osmSignalCount: osmSignals.length,
      totalRoadKm: Number(totalRoadKm.toFixed(1)),
      connectedComponentsFound: componentCount,
      mainComponentCoveragePct: Number(((connectedSegments.length / segments.length) * 100).toFixed(2)),
      byCategory: categoryCounts,
      byDistrict: districtSegmentCounts,
      sectorCount: sectorIndex.length,
    },
    districtNodes,
    realRouteDistances,
    turnRestrictions,
    osmCrossings,
    osmSignals,
    sectors: sectorIndex,
    arterialJunctions: junctionNodes,
    arterialSegments,
  };

  fs.writeFileSync(path.join(OUT_DIR, 'harare-manifest.json'), JSON.stringify(manifest));
  const manKB = (fs.statSync(path.join(OUT_DIR, 'harare-manifest.json')).size / 1024).toFixed(1);
  console.log(
    `[OSM] SUCCESS! Wrote harare-manifest.json (${manKB} KB) + ${sectorIndex.length} real 2km x 2km Harare road sectors to ${OUT_DIR}`
  );
}

// =========================================================================
// KE-LIFE1 LANE D — ADDITIVE OSM GEOGRAPHY INFRASTRUCTURE EXTRACTION
// -------------------------------------------------------------------------
// Two additive, opt-in modes. Neither mode edits the committed road graph,
// segment IDs, manifest topology, or any existing sector file:
//
//   node scripts/extract_harare_osm.mjs --derive-infrastructure
//     Derives compact, honestly-labelled infrastructure candidates from the
//     322 committed OSM road sectors + manifest (no network, no PBF needed).
//
//   node scripts/extract_harare_osm.mjs --extract-infrastructure-from-pbf
//     Runs a genuine OSM tag pass over the full Geofabrik PBF and emits real
//     building/landuse footprints, crossing nodes, traffic-signal nodes and
//     turn-restriction relations. Requires the full matching PBF.
//
// Both write only `harare-infrastructure.json` and use contractVersion = 1.
// =========================================================================

const INFRA_CONTRACT_VERSION = 1;
const INFRA_FILE = 'harare-infrastructure.json';
const ROBOT_DISTRICTS = new Set([
  'cbd',
  'mbare',
  'avondale',
  'southerton',
  'warren_park',
]);
const INFRA_GRID_SIZE = 120;

function r1(n) {
  return Number(n.toFixed(1));
}

function classifyFootprintKind(tags) {
  const b = String(tags.building || '').toLowerCase();
  if (/church|cathedral|mosque|temple/.test(b)) return 'church';
  if (/school|college|university|kinder/.test(b)) return 'school';
  if (/warehouse|industrial|shed/.test(b)) return 'warehouse';
  if (/office|commercial|retail/.test(b)) return 'office';
  if (/civic|public|government|townhall/.test(b)) return 'civic';
  if (/shop|retail|market/.test(b)) return 'shop';
  if (/house|detached|terrace|apartment|residential|dormitory/.test(b)) return 'house';
  return 'unknown';
}

function classifyLandUseKind(tags) {
  const raw = String(tags.landuse || tags.natural || tags.leisure || '').toLowerCase();
  if (/park|grass|forest|recreation|garden|wood/.test(raw)) return 'park';
  if (/industrial|railway|quarry/.test(raw)) return 'industrial';
  if (/commercial|retail|business/.test(raw)) return 'commercial';
  if (/civic|institutional|education|government/.test(raw)) return 'civic';
  if (/residential/.test(raw)) return 'residential';
  return 'unknown';
}

function osmPolygonToMeters(refs, nodeCoords) {
  const pts = [];
  for (const ref of refs) {
    const p = nodeCoords.get(ref);
    if (p) pts.push({ x: r1(p[0]), z: r1(p[1]) });
  }
  return pts;
}

function compactCrossing(id, districtId, x, z, segmentId) {
  return [id, districtId, r1(x), r1(z), segmentId];
}

function compactSignal(id, districtId, x, z, segmentIds) {
  return [id, districtId, r1(x), r1(z), [...new Set(segmentIds)].slice(0, 6)];
}

function compactRestriction(id, districtId, fromSegmentId, toSegmentId, viaNodeId) {
  return [id, districtId, fromSegmentId, toSegmentId, viaNodeId];
}

function compactSpeedSign(id, segmentId, districtId, x, z, kmh) {
  return [id, segmentId, districtId, r1(x), r1(z), kmh];
}

/** Builds a deterministic node -> segment-id index from committed segments. */
function buildNodeSegmentIndex(segments) {
  const idx = new Map();
  for (const seg of segments) {
    for (const nodeId of [seg.f, seg.t]) {
      let list = idx.get(nodeId);
      if (!list) {
        list = [];
        idx.set(nodeId, list);
      }
      if (!list.includes(seg.id) && list.length < 8) list.push(seg.id);
    }
  }
  return idx;
}

/**
 * Derives compact infrastructure candidates from the locally committed OSM
 * sectors only. Every candidate references a real committed segment ID and a
 * real committed junction coordinate — no road geometry is invented.
 */
function deriveInfrastructureFromCommittedSectors() {
  const manifestPath = path.join(OUT_DIR, 'harare-manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const segments = [...manifest.arterialSegments];
  const seenSegmentIds = new Set(segments.map((s) => s.id));
  const sectorFiles = fs.readdirSync(SECTORS_DIR).filter((f) => f.endsWith('.json')).sort();
  for (const file of sectorFiles) {
    const sector = JSON.parse(fs.readFileSync(path.join(SECTORS_DIR, file), 'utf8'));
    for (const seg of sector.segments) {
      if (seenSegmentIds.has(seg.id)) continue;
      seenSegmentIds.add(seg.id);
      segments.push(seg);
    }
  }
  const segmentsById = new Map(segments.map((s) => [s.id, s]));
  const nodeSegments = buildNodeSegmentIndex(manifest.arterialSegments);

  // Degree >= 4 arterial junctions are genuine OSM topology crossing points.
  const crossings = [];
  // The existing hasTrafficRobot rule is reused verbatim for signal candidates.
  const trafficSignals = [];
  for (const j of manifest.arterialJunctions) {
    const near = nodeSegments.get(j.id) || [];
    if (j.deg < 4 || near.length === 0) continue;
    // District is taken from the referenced real segment so every record is
    // internally consistent with the segment it points at.
    const crossingDistrict = (segmentsById.get(near[0]) || j).d;
    crossings.push(compactCrossing(`x_${j.id}`, crossingDistrict, j.x, j.z, near[0]));
    if (
      j.rb === 0 &&
      ROBOT_DISTRICTS.has(j.d) &&
      near.length >= 2
    ) {
      trafficSignals.push(compactSignal(`ts_${j.id}`, crossingDistrict, j.x, j.z, near));
    }
  }

  // Implicit no-U-turn constraints at one-way arterial nodes: both segments
  // terminate at the same OSM junction, so a U-turn would enter one backwards.
  const oneWayIn = new Map();
  const oneWayOut = new Map();
  for (const seg of manifest.arterialSegments) {
    if (seg.ow !== 1) continue;
    if (!oneWayIn.has(seg.t)) oneWayIn.set(seg.t, []);
    if (!oneWayOut.has(seg.f)) oneWayOut.set(seg.f, []);
    oneWayIn.get(seg.t).push(seg);
    oneWayOut.get(seg.f).push(seg);
  }
  const turnRestrictions = [];
  for (const [nodeId, incoming] of oneWayIn.entries()) {
    const outgoing = oneWayOut.get(nodeId);
    if (!outgoing) continue;
    for (const from of incoming.slice(0, 2)) {
      for (const to of outgoing.slice(0, 2)) {
        // Only same-district turns are emitted so both referenced segments
        // agree with the record district.
        if (from.id === to.id || from.d !== to.d) continue;
        turnRestrictions.push(
          compactRestriction(`tr_${turnRestrictions.length}`, from.d, from.id, to.id, nodeId)
        );
      }
    }
  }

  // OSM maxspeed overrides (segment speed differs from the highway-class
  // default) are genuine additive speed-limit metadata, not invented values.
  const speedSigns = [];
  const speedByDistrict = {};
  const speedByHighway = {};
  for (const seg of segments) {
    const sp = seg.sp;
    if (!speedByDistrict[seg.d]) speedByDistrict[seg.d] = {};
    if (!speedByHighway[seg.hw]) speedByHighway[seg.hw] = {};
    speedByDistrict[seg.d][String(sp)] = (speedByDistrict[seg.d][String(sp)] || 0) + 1;
    speedByHighway[seg.hw][String(sp)] = (speedByHighway[seg.hw][String(sp)] || 0) + 1;
    if (sp === defaultSpeedForHighway(seg.hw, null)) continue;
    const mid = seg.pts[Math.floor(seg.pts.length / 2)];
    speedSigns.push(compactSpeedSign(`ss_${seg.id}`, seg.id, seg.d, mid[0], mid[1], sp));
  }

  return {
    contractVersion: INFRA_CONTRACT_VERSION,
    osmHydrated: false,
    provenance: {
      generatedBy: 'scripts/extract_harare_osm.mjs --derive-infrastructure',
      source: 'committed-sector-derivation',
      manifestPbfMd5: manifest.source.pbfMd5,
      sectorCount: manifest.sectors.length,
      segmentCount: segments.length,
      derivation: {
        footprints: 'full_pbf_osm_tag_pass_required',
        landUse: 'full_pbf_osm_tag_pass_required',
        crossings: 'osm_arterial_junction_topology::degree>=4',
        trafficSignals: 'osm_arterial_junction_topology::hasTrafficRobot_rule',
        turnRestrictions: 'osm_oneway_implicit_no_u_turn',
        speedLimits: 'osm_maxspeed_field_on_committed_segments',
      },
    },
    footprints: [],
    landUse: [],
    crossings,
    trafficSignals,
    turnRestrictions,
    speedLimits: { byDistrict: speedByDistrict, byOsmHighway: speedByHighway },
    speedSigns,
  };
}

/** Genuine OSM tag pass; emits real tagged records when the full PBF is present. */
async function extractFullOsmInfrastructure() {
  const nodeCoords = new Map();
  const buildingWays = [];
  const landuseWays = [];
  const signalNodes = [];
  const crossingNodes = [];
  const restrictionRels = [];

  await runPass((items) => {
    for (const item of items) {
      if (item.type === 'node') {
        if (
          item.lat < BBOX.minLat || item.lat > BBOX.maxLat ||
          item.lon < BBOX.minLon || item.lon > BBOX.maxLon
        ) continue;
        const [x, z] = gpsToMeters(item.lat, item.lon);
        nodeCoords.set(item.id, [x, z]);
        const tags = item.tags || {};
        if (tags.highway === 'traffic_signals') signalNodes.push({ id: item.id, x, z, tags });
        if (tags.crossing) crossingNodes.push({ id: item.id, x, z, tags });
      } else if (item.type === 'way' && item.tags) {
        if (!item.refs || item.refs.length < 3) continue;
        if (item.tags.building) buildingWays.push(item);
        if (item.tags.landuse || item.tags.natural || item.tags.leisure) landuseWays.push(item);
      } else if (item.type === 'relation' && item.tags && item.tags.type === 'restriction') {
        restrictionRels.push(item);
      }
    }
  });

  // Rebuild the committed segment set only for nearest-road lookups; no IDs change.
  const manifest = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'harare-manifest.json'), 'utf8'));
  const segments = [...manifest.arterialSegments];
  const seen = new Set(segments.map((s) => s.id));
  for (const file of fs.readdirSync(SECTORS_DIR).filter((f) => f.endsWith('.json')).sort()) {
    const sector = JSON.parse(fs.readFileSync(path.join(SECTORS_DIR, file), 'utf8'));
    for (const seg of sector.segments) {
      if (seen.has(seg.id)) continue;
      seen.add(seg.id);
      segments.push(seg);
    }
  }
  const waySegments = new Map();
  const infraGrid = new Map();
  for (const seg of segments) {
    if (!waySegments.has(seg.w)) waySegments.set(seg.w, []);
    if (waySegments.get(seg.w).length < 8) waySegments.get(seg.w).push(seg.id);
    for (const p of seg.pts) {
      const key = `${Math.floor(p[0] / INFRA_GRID_SIZE)}_${Math.floor(p[1] / INFRA_GRID_SIZE)}`;
      let bucket = infraGrid.get(key);
      if (!bucket) {
        bucket = [];
        infraGrid.set(key, bucket);
      }
      if (!bucket.includes(seg.id) && bucket.length < 24) bucket.push(seg.id);
    }
  }
  function nearestSegmentIds(x, z, limit = 4) {
    const cx = Math.floor(x / INFRA_GRID_SIZE);
    const cz = Math.floor(z / INFRA_GRID_SIZE);
    const found = [];
    const seenIds = new Set();
    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dz = -1; dz <= 1; dz += 1) {
        for (const id of infraGrid.get(`${cx + dx}_${cz + dz}`) || []) {
          if (seenIds.has(id)) continue;
          seenIds.add(id);
          found.push(id);
        }
      }
    }
    const byId = new Map(segments.map((s) => [s.id, s]));
    return found
      .map((id) => {
        const seg = byId.get(id);
        let best = Infinity;
        for (const p of seg.pts) best = Math.min(best, Math.hypot(p[0] - x, p[1] - z));
        return { id, best };
      })
      .sort((a, b) => a.best - b.best)
      .slice(0, limit)
      .map((v) => v.id);
  }

  const footprints = [];
  const landUse = [];
  for (const way of buildingWays) {
    const polygon = osmPolygonToMeters(way.refs, nodeCoords);
    if (polygon.length < 3) continue;
    const mid = polygon[Math.floor(polygon.length / 2)];
    const levels = way.tags['building:levels'] ? parseInt(way.tags['building:levels'], 10) : NaN;
    footprints.push({
      id: `bf_${way.id}`,
      osmWayId: String(way.id),
      districtId: classifyDistrict(mid.x, mid.z),
      kind: classifyFootprintKind(way.tags),
      polygon,
      name: way.tags.name || undefined,
      levels: Number.isFinite(levels) ? levels : undefined,
    });
  }
  for (const way of landuseWays) {
    const polygon = osmPolygonToMeters(way.refs, nodeCoords);
    if (polygon.length < 3) continue;
    const mid = polygon[Math.floor(polygon.length / 2)];
    landUse.push({
      id: `lu_${way.id}`,
      osmWayId: String(way.id),
      districtId: classifyDistrict(mid.x, mid.z),
      kind: classifyLandUseKind(way.tags),
      polygon,
      name: way.tags.name || undefined,
    });
  }

  const crossings = crossingNodes.map((n) => {
    const near = nearestSegmentIds(n.x, n.z, 1);
    return compactCrossing(`x_${n.id}`, classifyDistrict(n.x, n.z), n.x, n.z, near[0] || '');
  });
  const trafficSignals = signalNodes.map((n) =>
    compactSignal(`ts_${n.id}`, classifyDistrict(n.x, n.z), n.x, n.z, nearestSegmentIds(n.x, n.z, 4))
  );

  function relationMemberRef(member) {
    if (member && typeof member === 'object') return member.ref;
    return member;
  }
  function relationMemberRole(member) {
    return member && typeof member === 'object' ? member.role || '' : '';
  }
  const turnRestrictions = [];
  for (const rel of restrictionRels) {
    const restriction = String(rel.tags.restriction || '');
    let fromRef = null;
    let toRef = null;
    let viaRef = null;
    for (const member of rel.refs || []) {
      const role = relationMemberRole(member);
      if (role === 'from') fromRef = relationMemberRef(member);
      else if (role === 'to') toRef = relationMemberRef(member);
      else if (role === 'via') viaRef = relationMemberRef(member);
    }
    if (fromRef === null || toRef === null) continue;
    const fromIds = waySegments.get(Number(fromRef)) || [];
    const toIds = waySegments.get(Number(toRef)) || [];
    if (fromIds.length === 0 || toIds.length === 0) continue;
    turnRestrictions.push(
      compactRestriction(
        `tr_${rel.id}`,
        fromIds[0] === toIds[0] ? 'cbd' : (segments.find((s) => s.id === fromIds[0]) || {}).d || 'cbd',
        fromIds[0],
        toIds[0],
        viaRef === null ? '' : String(viaRef)
      )
    );
  }

  const speedSigns = [];
  const speedByDistrict = {};
  const speedByHighway = {};
  for (const seg of segments) {
    if (!speedByDistrict[seg.d]) speedByDistrict[seg.d] = {};
    if (!speedByHighway[seg.hw]) speedByHighway[seg.hw] = {};
    speedByDistrict[seg.d][String(seg.sp)] = (speedByDistrict[seg.d][String(seg.sp)] || 0) + 1;
    speedByHighway[seg.hw][String(seg.sp)] = (speedByHighway[seg.hw][String(seg.sp)] || 0) + 1;
    if (seg.sp === defaultSpeedForHighway(seg.hw, null)) continue;
    const mid = seg.pts[Math.floor(seg.pts.length / 2)];
    speedSigns.push(compactSpeedSign(`ss_${seg.id}`, seg.id, seg.d, mid[0], mid[1], seg.sp));
  }

  return {
    contractVersion: INFRA_CONTRACT_VERSION,
    osmHydrated: true,
    provenance: {
      generatedBy: 'scripts/extract_harare_osm.mjs --extract-infrastructure-from-pbf',
      source: 'full-geofabrik-osm-tag-pass',
      manifestPbfMd5: manifest.source.pbfMd5,
      sectorCount: manifest.sectors.length,
      segmentCount: segments.length,
      derivation: {
        footprints: 'osm_building_way_tags',
        landUse: 'osm_landuse_natural_leisure_way_tags',
        crossings: 'osm_crossing_node_tags',
        trafficSignals: 'osm_highway_traffic_signals_nodes',
        turnRestrictions: 'osm_restriction_relations',
        speedLimits: 'osm_maxspeed_tags_on_ways',
      },
    },
    footprints,
    landUse,
    crossings,
    trafficSignals,
    turnRestrictions,
    speedLimits: { byDistrict: speedByDistrict, byOsmHighway: speedByHighway },
    speedSigns,
  };
}

function writeInfrastructureFile(data) {
  const target = path.join(OUT_DIR, INFRA_FILE);
  fs.writeFileSync(target, JSON.stringify(data));
  const kb = (fs.statSync(target).size / 1024).toFixed(1);
  console.log(
    `[OSM-INFRA] Wrote ${INFRA_FILE} (${kb} KB, contractVersion=${data.contractVersion}, ` +
      `footprints=${data.footprints.length}, landUse=${data.landUse.length}, ` +
      `crossings=${data.crossings.length}, signals=${data.trafficSignals.length}, ` +
      `turnRestrictions=${data.turnRestrictions.length}, speedSigns=${data.speedSigns.length})`
  );
}

async function runInfrastructureCliMode() {
  if (process.argv.includes('--derive-infrastructure')) {
    writeInfrastructureFile(deriveInfrastructureFromCommittedSectors());
    return true;
  }
  if (process.argv.includes('--extract-infrastructure-from-pbf')) {
    writeInfrastructureFile(await extractFullOsmInfrastructure());
    return true;
  }
  return false;
}

const handledInfrastructureCliMode = await runInfrastructureCliMode();
if (!handledInfrastructureCliMode) {
  main().catch((err) => {
    console.error('[OSM_ERROR]', err);
    process.exit(1);
  });
}
