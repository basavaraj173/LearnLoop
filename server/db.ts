import fs from 'fs';
import path from 'path';
import { MongoClient, type Db, type Document } from 'mongodb';
import type {
  UserDoc,
  TopicDoc,
  PuzzleDoc,
  QuizQuestionDoc,
  PuzzleAttemptDoc,
  QuizAttemptDoc,
  UserProgressDoc,
  DailyActivityDoc,
  AchievementDoc,
  UserAchievementDoc,
} from './types.ts';

type Filter<T> = Partial<Record<keyof T, unknown>>;

export interface CollectionStore<T extends { _id: string }> {
  find(filter?: Filter<T>): Promise<T[]>;
  findOne(filter: Filter<T>): Promise<T | null>;
  insertOne(doc: T): Promise<T>;
  insertMany(docs: T[]): Promise<void>;
  updateOne(filter: Filter<T>, update: { $set?: Partial<T>; $inc?: Partial<Record<keyof T, number>> }): Promise<boolean>;
  deleteOne(filter: Filter<T>): Promise<boolean>;
  countDocuments(filter?: Filter<T>): Promise<number>;
}

interface DiskDatabase {
  users: UserDoc[];
  topics: TopicDoc[];
  puzzles: PuzzleDoc[];
  quizQuestions: QuizQuestionDoc[];
  puzzleAttempts: PuzzleAttemptDoc[];
  quizAttempts: QuizAttemptDoc[];
  userProgress: UserProgressDoc[];
  dailyActivity: DailyActivityDoc[];
  achievements: AchievementDoc[];
  userAchievements: UserAchievementDoc[];
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DATA_FILE = path.join(DATA_DIR, 'learnloop-mongo.json');

function matchesFilter<T extends Record<string, unknown>>(doc: T, filter?: Filter<T>): boolean {
  if (!filter) return true;
  for (const [key, expected] of Object.entries(filter)) {
    if (expected === undefined) continue;
    const actual = doc[key];
    if (expected !== null && typeof expected === 'object' && !Array.isArray(expected)) {
      const ops = expected as Record<string, unknown>;
      if ('$in' in ops && Array.isArray(ops.$in)) {
        if (!ops.$in.includes(actual)) return false;
      }
      if ('$gte' in ops && typeof ops.$gte === 'string' && typeof actual === 'string') {
        if (actual < ops.$gte) return false;
      }
      if ('$lte' in ops && typeof ops.$lte === 'string' && typeof actual === 'string') {
        if (actual > ops.$lte) return false;
      }
      continue;
    }
    if (actual !== expected) return false;
  }
  return true;
}

class LocalMongoStore {
  private state: DiskDatabase;

  constructor() {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(DATA_FILE)) {
      try {
        const raw = fs.readFileSync(DATA_FILE, 'utf-8');
        this.state = JSON.parse(raw) as DiskDatabase;
      } catch {
        this.state = this.emptyState();
      }
    } else {
      this.state = this.emptyState();
      this.persist();
    }
  }

  private emptyState(): DiskDatabase {
    return {
      users: [],
      topics: [],
      puzzles: [],
      quizQuestions: [],
      puzzleAttempts: [],
      quizAttempts: [],
      userProgress: [],
      dailyActivity: [],
      achievements: [],
      userAchievements: [],
    };
  }

  private persist() {
    const tmpFile = `${DATA_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(this.state, null, 2), 'utf-8');
    fs.renameSync(tmpFile, DATA_FILE);
  }

  collection<K extends keyof DiskDatabase>(name: K): CollectionStore<DiskDatabase[K][number]> {
    type Doc = DiskDatabase[K][number];
    const getArr = () => this.state[name] as unknown as Doc[];
    const persist = () => this.persist();

    return {
      async find(filter?: Filter<Doc>): Promise<Doc[]> {
        return getArr()
          .filter((doc) => matchesFilter(doc as unknown as Record<string, unknown>, filter))
          .map((doc) => structuredClone(doc));
      },
      async findOne(filter: Filter<Doc>): Promise<Doc | null> {
        const found = getArr().find((doc) =>
          matchesFilter(doc as unknown as Record<string, unknown>, filter),
        );
        return found ? structuredClone(found) : null;
      },
      async insertOne(doc: Doc): Promise<Doc> {
        getArr().push(structuredClone(doc));
        persist();
        return structuredClone(doc);
      },
      async insertMany(docs: Doc[]): Promise<void> {
        for (const doc of docs) {
          getArr().push(structuredClone(doc));
        }
        persist();
      },
      async updateOne(
        filter: Filter<Doc>,
        update: { $set?: Partial<Doc>; $inc?: Partial<Record<keyof Doc, number>> },
      ): Promise<boolean> {
        const arr = getArr();
        const idx = arr.findIndex((doc) =>
          matchesFilter(doc as unknown as Record<string, unknown>, filter),
        );
        if (idx === -1) return false;
        const target = arr[idx] as unknown as Record<string, unknown>;
        if (update.$set) {
          for (const [k, v] of Object.entries(update.$set)) {
            if (v !== undefined) target[k] = structuredClone(v);
          }
        }
        if (update.$inc) {
          for (const [k, delta] of Object.entries(update.$inc)) {
            if (typeof delta === 'number') {
              const cur = typeof target[k] === 'number' ? (target[k] as number) : 0;
              target[k] = cur + delta;
            }
          }
        }
        persist();
        return true;
      },
      async deleteOne(filter: Filter<Doc>): Promise<boolean> {
        const arr = getArr();
        const idx = arr.findIndex((doc) =>
          matchesFilter(doc as unknown as Record<string, unknown>, filter),
        );
        if (idx === -1) return false;
        arr.splice(idx, 1);
        persist();
        return true;
      },
      async countDocuments(filter?: Filter<Doc>): Promise<number> {
        if (!filter) return getArr().length;
        return getArr().filter((doc) =>
          matchesFilter(doc as unknown as Record<string, unknown>, filter),
        ).length;
      },
    };
  }
}

function wrapMongoCollection<T extends { _id: string }>(db: Db, name: string): CollectionStore<T> {
  const col = db.collection<Document>(name);
  return {
    async find(filter?: Filter<T>): Promise<T[]> {
      const docs = await col.find((filter ?? {}) as Document).toArray();
      return docs as unknown as T[];
    },
    async findOne(filter: Filter<T>): Promise<T | null> {
      const doc = await col.findOne(filter as Document);
      return (doc as unknown as T) ?? null;
    },
    async insertOne(doc: T): Promise<T> {
      await col.insertOne(doc as unknown as Document);
      return doc;
    },
    async insertMany(docs: T[]): Promise<void> {
      if (docs.length === 0) return;
      await col.insertMany(docs as unknown as Document[]);
    },
    async updateOne(filter, update): Promise<boolean> {
      const mongoUpdate: Document = {};
      if (update.$set) mongoUpdate.$set = update.$set;
      if (update.$inc) mongoUpdate.$inc = update.$inc;
      const res = await col.updateOne(filter as Document, mongoUpdate);
      return res.matchedCount > 0;
    },
    async deleteOne(filter): Promise<boolean> {
      const res = await col.deleteOne(filter as Document);
      return res.deletedCount > 0;
    },
    async countDocuments(filter?: Filter<T>): Promise<number> {
      return col.countDocuments((filter ?? {}) as Document);
    },
  };
}

export interface DatabaseCollections {
  users: CollectionStore<UserDoc>;
  topics: CollectionStore<TopicDoc>;
  puzzles: CollectionStore<PuzzleDoc>;
  quizQuestions: CollectionStore<QuizQuestionDoc>;
  puzzleAttempts: CollectionStore<PuzzleAttemptDoc>;
  quizAttempts: CollectionStore<QuizAttemptDoc>;
  userProgress: CollectionStore<UserProgressDoc>;
  dailyActivity: CollectionStore<DailyActivityDoc>;
  achievements: CollectionStore<AchievementDoc>;
  userAchievements: CollectionStore<UserAchievementDoc>;
  mode: 'mongodb' | 'local-mongo-store';
}

let cachedDb: DatabaseCollections | null = null;

export async function getDatabase(): Promise<DatabaseCollections> {
  if (cachedDb) return cachedDb;

  const mongoUri = process.env.MONGODB_URI?.trim();
  if (mongoUri) {
    try {
      const client = new MongoClient(mongoUri, { serverSelectionTimeoutMS: 4000 });
      await client.connect();
      const db = client.db();
      await db.command({ ping: 1 });
      console.log('Connected to MongoDB');
      cachedDb = {
        users: wrapMongoCollection<UserDoc>(db, 'users'),
        topics: wrapMongoCollection<TopicDoc>(db, 'topics'),
        puzzles: wrapMongoCollection<PuzzleDoc>(db, 'puzzles'),
        quizQuestions: wrapMongoCollection<QuizQuestionDoc>(db, 'quizQuestions'),
        puzzleAttempts: wrapMongoCollection<PuzzleAttemptDoc>(db, 'puzzleAttempts'),
        quizAttempts: wrapMongoCollection<QuizAttemptDoc>(db, 'quizAttempts'),
        userProgress: wrapMongoCollection<UserProgressDoc>(db, 'userProgress'),
        dailyActivity: wrapMongoCollection<DailyActivityDoc>(db, 'dailyActivity'),
        achievements: wrapMongoCollection<AchievementDoc>(db, 'achievements'),
        userAchievements: wrapMongoCollection<UserAchievementDoc>(db, 'userAchievements'),
        mode: 'mongodb',
      };
      return cachedDb;
    } catch (err) {
      console.warn('MONGODB_URI provided but connection failed; falling back to local persistent MongoDB store:', (err as Error).message);
    }
  }

  const local = new LocalMongoStore();
  cachedDb = {
    users: local.collection('users'),
    topics: local.collection('topics'),
    puzzles: local.collection('puzzles'),
    quizQuestions: local.collection('quizQuestions'),
    puzzleAttempts: local.collection('puzzleAttempts'),
    quizAttempts: local.collection('quizAttempts'),
    userProgress: local.collection('userProgress'),
    dailyActivity: local.collection('dailyActivity'),
    achievements: local.collection('achievements'),
    userAchievements: local.collection('userAchievements'),
    mode: 'local-mongo-store',
  };
  return cachedDb;
}
