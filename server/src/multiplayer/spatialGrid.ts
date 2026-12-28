/**
 * KE-MP1 — 2D Spatial Hash Grid for Multiplayer Interest Management
 * -----------------------------------------------------------------
 * Partitions Greater Harare into `250 m × 250 m` cells so server broadcasts
 * only inspect nearby cells (`650 m` visibility radius, `180 m` interaction
 * radius) instead of O(N^2) global broadcasting.
 */

export interface SpatialEntry {
  readonly id: string;
  x: number;
  z: number;
}

export class SpatialHashGrid<T extends SpatialEntry> {
  private readonly cellSize: number;
  private readonly cells = new Map<string, Set<string>>();
  private readonly itemCellKey = new Map<string, string>();
  private readonly items = new Map<string, T>();

  constructor(cellSizeMeters = 250) {
    this.cellSize = Math.max(50, cellSizeMeters);
  }

  private cellCoord(v: number): number {
    return Math.floor(v / this.cellSize);
  }

  private cellKey(cx: number, cz: number): string {
    return `${cx},${cz}`;
  }

  public upsert(item: T): void {
    const cx = this.cellCoord(item.x);
    const cz = this.cellCoord(item.z);
    const nextKey = this.cellKey(cx, cz);
    const prevKey = this.itemCellKey.get(item.id);
    if (prevKey && prevKey !== nextKey) {
      const prevSet = this.cells.get(prevKey);
      if (prevSet) {
        prevSet.delete(item.id);
        if (prevSet.size === 0) this.cells.delete(prevKey);
      }
    }
    if (prevKey !== nextKey) {
      let bucket = this.cells.get(nextKey);
      if (!bucket) {
        bucket = new Set<string>();
        this.cells.set(nextKey, bucket);
      }
      bucket.add(item.id);
      this.itemCellKey.set(item.id, nextKey);
    }
    this.items.set(item.id, item);
  }

  public remove(id: string): void {
    const prevKey = this.itemCellKey.get(id);
    if (prevKey) {
      const prevSet = this.cells.get(prevKey);
      if (prevSet) {
        prevSet.delete(id);
        if (prevSet.size === 0) this.cells.delete(prevKey);
      }
      this.itemCellKey.delete(id);
    }
    this.items.delete(id);
  }

  public queryRadius(x: number, z: number, radiusMeters: number, excludeId?: string): T[] {
    const rSq = radiusMeters * radiusMeters;
    const minCx = this.cellCoord(x - radiusMeters);
    const maxCx = this.cellCoord(x + radiusMeters);
    const minCz = this.cellCoord(z - radiusMeters);
    const maxCz = this.cellCoord(z + radiusMeters);
    const out: T[] = [];

    for (let cx = minCx; cx <= maxCx; cx += 1) {
      for (let cz = minCz; cz <= maxCz; cz += 1) {
        const bucket = this.cells.get(this.cellKey(cx, cz));
        if (!bucket) continue;
        for (const id of bucket) {
          if (id === excludeId) continue;
          const item = this.items.get(id);
          if (!item) continue;
          const dx = item.x - x;
          const dz = item.z - z;
          if (dx * dx + dz * dz <= rSq) {
            out.push(item);
          }
        }
      }
    }
    return out;
  }

  public size(): number {
    return this.items.size;
  }
}
