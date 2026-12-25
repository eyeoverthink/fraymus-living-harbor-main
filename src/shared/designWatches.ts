// src/shared/designWatches.ts
// Author: Fraymus / Harborblock Architectural Design Watch System
// Tracks imported GLB, Blender, and 3D architectural assets, polygon budgets, SHA-256 preflights, and slot promotions.

export type DesignWatchSlot = 'lighthouse' | 'boat' | 'tree' | 'prop' | 'architecture';
export type DesignWatchStatus = 'staged' | 'verified' | 'approved' | 'promoted' | 'archived';

export interface DesignWatchItem {
  id: string;
  assetId?: string; // the staged model this watch follows, when there is one
  name: string;
  fileType: 'glb' | 'gltf' | 'blender' | 'json';
  slot: DesignWatchSlot;
  triangleCount: number;
  sha256: string;
  status: DesignWatchStatus;
  revision: number;
  timestamp: number;
  dimensions: { width: number; height: number; depth: number };
  sourceUri?: string;
  notes?: string;
}

export class DesignWatchRegistry {
  private watches: Map<string, DesignWatchItem> = new Map();
  private maxCapacity: number;

  constructor(maxCapacity = 500) {
    this.maxCapacity = maxCapacity;
  }

  public registerWatch(input: Omit<DesignWatchItem, 'id' | 'timestamp'>): DesignWatchItem {
    const id = `watch-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const timestamp = Date.now();
    const item: DesignWatchItem = { ...input, id, timestamp };

    if (this.watches.size >= this.maxCapacity) {
      const oldest = Array.from(this.watches.values()).sort((a, b) => a.timestamp - b.timestamp)[0];
      if (oldest) this.watches.delete(oldest.id);
    }

    this.watches.set(id, item);
    return item;
  }

  public updateStatus(id: string, status: DesignWatchStatus): boolean {
    const item = this.watches.get(id);
    if (!item) return false;
    item.status = status;
    return true;
  }

  public promoteWatch(id: string, newRevision: number): boolean {
    const item = this.watches.get(id);
    if (!item) return false;
    item.status = 'promoted';
    item.revision = newRevision;
    return true;
  }

  public removeWatch(id: string): boolean {
    return this.watches.delete(id);
  }

  public getWatch(id: string): DesignWatchItem | undefined {
    return this.watches.get(id);
  }

  public getAllWatches(): DesignWatchItem[] {
    return Array.from(this.watches.values()).sort((a, b) => b.timestamp - a.timestamp);
  }

  public getStats() {
    const all = this.getAllWatches();
    const totalTris = all.reduce((sum, w) => sum + w.triangleCount, 0);
    const byStatus = all.reduce((acc, w) => {
      acc[w.status] = (acc[w.status] || 0) + 1;
      return acc;
    }, {} as Record<DesignWatchStatus, number>);

    return {
      count: all.length,
      totalTriangles: totalTris,
      byStatus,
    };
  }

  public exportJson(): string {
    return JSON.stringify(this.getAllWatches(), null, 2);
  }

  public importJson(jsonStr: string): number {
    try {
      const parsed = JSON.parse(jsonStr);
      if (!Array.isArray(parsed)) return 0;
      let count = 0;
      for (const item of parsed) {
        if (item && typeof item === 'object' && item.id && item.name) {
          this.watches.set(item.id, item as DesignWatchItem);
          count++;
        }
      }
      return count;
    } catch {
      return 0;
    }
  }
}

export const globalDesignWatchRegistry = new DesignWatchRegistry();
