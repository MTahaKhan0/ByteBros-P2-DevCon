import { openDB, type DBSchema, type IDBPDatabase } from 'idb';

/**
 * IndexedDB Schema for offline-first OR Scheduler.
 *
 * Stores:
 *   - schedules: Cached daily schedules for offline viewing
 *   - surgeries: Cached surgery data
 *   - pendingChanges: Queue of changes made while offline
 */

interface ORSchedulerDB extends DBSchema {
  schedules: {
    key: string; // date string YYYY-MM-DD
    value: {
      date: string;
      tenantId: string;
      data: unknown;
      cachedAt: number;
    };
    indexes: {
      'by-tenant': string;
      'by-cached-at': number;
    };
  };

  surgeries: {
    key: string; // surgery ID
    value: {
      id: string;
      tenantId: string;
      data: unknown;
      cachedAt: number;
    };
    indexes: {
      'by-tenant': string;
      'by-status': string;
    };
  };

  pendingChanges: {
    key: number; // auto-increment
    value: {
      id?: number;
      type: 'CREATE' | 'UPDATE' | 'DELETE';
      endpoint: string;
      method: string;
      body: unknown;
      createdAt: number;
      synced: boolean;
    };
    indexes: {
      'by-synced': number; // 0 or 1
    };
  };
}

const DB_NAME = 'bytebros-or-scheduler';
const DB_VERSION = 1;

let dbInstance: IDBPDatabase<ORSchedulerDB> | null = null;

/**
 * Get or create the IndexedDB database instance.
 */
export async function getDB(): Promise<IDBPDatabase<ORSchedulerDB>> {
  if (dbInstance) return dbInstance;

  dbInstance = await openDB<ORSchedulerDB>(DB_NAME, DB_VERSION, {
    upgrade(db) {
      // Schedules store
      if (!db.objectStoreNames.contains('schedules')) {
        const scheduleStore = db.createObjectStore('schedules', { keyPath: 'date' });
        scheduleStore.createIndex('by-tenant', 'tenantId');
        scheduleStore.createIndex('by-cached-at', 'cachedAt');
      }

      // Surgeries store
      if (!db.objectStoreNames.contains('surgeries')) {
        const surgeryStore = db.createObjectStore('surgeries', { keyPath: 'id' });
        surgeryStore.createIndex('by-tenant', 'tenantId');
        surgeryStore.createIndex('by-status', 'data.status');
      }

      // Pending changes queue
      if (!db.objectStoreNames.contains('pendingChanges')) {
        const changesStore = db.createObjectStore('pendingChanges', {
          keyPath: 'id',
          autoIncrement: true,
        });
        changesStore.createIndex('by-synced', 'synced');
      }
    },
  });

  return dbInstance;
}

/**
 * Cache a daily schedule for offline access.
 */
export async function cacheSchedule(date: string, tenantId: string, data: unknown) {
  const db = await getDB();
  await db.put('schedules', { date, tenantId, data, cachedAt: Date.now() });
}

/**
 * Get a cached daily schedule.
 */
export async function getCachedSchedule(date: string) {
  const db = await getDB();
  return db.get('schedules', date);
}

/**
 * Queue a change made while offline.
 */
export async function queueOfflineChange(change: {
  type: 'CREATE' | 'UPDATE' | 'DELETE';
  endpoint: string;
  method: string;
  body: unknown;
}) {
  const db = await getDB();
  await db.add('pendingChanges', {
    ...change,
    createdAt: Date.now(),
    synced: false,
  });
}

/**
 * Get all unsynced changes.
 */
export async function getUnsyncedChanges() {
  const db = await getDB();
  return db.getAllFromIndex('pendingChanges', 'by-synced', 0);
}

/**
 * Mark a change as synced.
 */
export async function markChangeSynced(id: number) {
  const db = await getDB();
  const change = await db.get('pendingChanges', id);
  if (change) {
    change.synced = true;
    await db.put('pendingChanges', change);
  }
}
