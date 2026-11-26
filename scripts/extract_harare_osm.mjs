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

// Real 1:1 Metric Equirectangular Projection centered on Harare CBD (-17.8292, 31.0522)
const ORIGIN_LAT = -17.8292;
const ORIGIN_LON = 31.0522;
const METERS_PER_DEG_LAT = 111132.0;
const METERS_PER_DEG_LON = 111320.0 * Math.cos((ORIGIN_LAT * Math.PI) / 180); // ~105,976 m/deg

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

// Real GPS anchors of all 16 Greater Harare districts
const DISTRICT_ANCHORS = [
  { id: 'cbd', name: 'Harare CBD', lat: -17.8292, lon: 31.0522, radiusM: 1850 },
  { id: 'mbare', name: 'Mbare Musika', lat: -17.8585, lon: 31.0415, radiusM: 2200 },
  { id: 'southerton', name: 'Southerton Industrial', lat: -17.8685, lon: 31.0155, radiusM: 2400 },
  { id: 'highfield', name: 'Highfield (Machipisa)', lat: -17.8895, lon: 30.9965, radiusM: 2600 },
  { id: 'glen_view', name: 'Glen View', lat: -17.9055, lon: 30.9540, radiusM: 3200 },
  { id: 'budiriro', name: 'Budiriro', lat: -17.9010, lon: 30.9165, radiusM: 3400 },
  { id: 'warren_park', name: 'Warren Park', lat: -17.8355, lon: 30.9850, radiusM: 2800 },
  { id: 'kuwadzana', name: 'Kuwadzana', lat: -17.8325, lon: 30.9355, radiusM: 3600 },
  { id: 'dzivarasekwa', name: 'Dzivarasekwa', lat: -17.8015, lon: 30.9395, radiusM: 3400 },
  { id: 'westgate', name: 'Westgate', lat: -17.7745, lon: 30.9685, radiusM: 3600 },
  { id: 'avondale', name: 'Avondale', lat: -17.7985, lon: 31.0385, radiusM: 2400 },
  { id: 'mount_pleasant', name: 'Mount Pleasant (UZ)', lat: -17.7785, lon: 31.0540, radiusM: 3000 },
  { id: 'borrowdale', name: 'Borrowdale Village', lat: -17.7565, lon: 31.1045, radiusM: 4800 },
  { id: 'mabvuku', name: 'Mabvuku', lat: -17.8350, lon: 31.1745, radiusM: 3600 },
  { id: 'tafara', name: 'Tafara', lat: -17.8260, lon: 31.2015, radiusM: 3200 },
  { id: 'chitungwiza', name: 'Chitungwiza', lat: -17.9920, lon: 31.0785, radiusM: 6500 },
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

  // Also collect relevant ways during Pass 1 since PBF files store nodes before ways!
  const rawWays = [];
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
          nodeCoords.set(item.id, gpsToMeters(item.lat, item.lon));
        }
      } else if (item.type === 'way' && item.tags && item.tags.highway) {
        const hw = item.tags.highway;
        if (!ALLOWED_HIGHWAYS.has(hw)) continue;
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

      segments.push({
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
      });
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

  // Compute REAL OSM road distances from Harare CBD Central Rank to all 15 suburban district hubs!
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
      const res = dijkstra(cbdNode.id, snapped.id);
      realRouteDistances[`${d.id.replace(/_/g, '-')}-cbd`] = {
        districtId: d.id,
        name: d.name,
        reachable: res.reachable,
        distanceKm: res.distanceKm,
        segmentCount: res.segmentIds.length,
      };
    }
  }

  console.log('[OSM] Real 1:1 Harare Shortest-Path Route Distances from CBD:');
  for (const [rid, info] of Object.entries(realRouteDistances)) {
    console.log(`  ${rid}: ${info.distanceKm} km (${info.segmentCount} real OSM segments, reachable=${info.reachable})`);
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
    fs.writeFileSync(path.join(SECTORS_DIR, file), JSON.stringify({ sx, sz, segments: segs }));
    sectorIndex.push({ key, sx, sz, file, count: segs.length });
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
      totalRoadKm: Number(totalRoadKm.toFixed(1)),
      connectedComponentsFound: componentCount,
      mainComponentCoveragePct: Number(((connectedSegments.length / segments.length) * 100).toFixed(2)),
      byCategory: categoryCounts,
      byDistrict: districtSegmentCounts,
      sectorCount: sectorIndex.length,
    },
    districtNodes,
    realRouteDistances,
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

main().catch((err) => {
  console.error('[OSM_ERROR]', err);
  process.exit(1);
});
