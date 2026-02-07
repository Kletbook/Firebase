import { users, gameSaves, lobbyGames, type User, type InsertUser, type GameSave, type LobbyGame } from "@shared/schema";
import { db } from "./db";
import { eq, and, desc } from "drizzle-orm";

export interface IStorage {
  getUser(id: number): Promise<User | undefined>;
  getUserByReplitId(replitId: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUserStats(userId: number, updates: Partial<User>): Promise<User | undefined>;
  getTopUsers(limit: number): Promise<User[]>;

  getSaves(userId: number): Promise<GameSave[]>;
  getSave(userId: number, slotName: string): Promise<GameSave | undefined>;
  upsertSave(userId: number, slotName: string, data: Partial<GameSave>): Promise<GameSave>;
  deleteSave(userId: number, slotName: string): Promise<void>;

  getLobbyGames(): Promise<LobbyGame[]>;
  getLobbyGame(id: string): Promise<LobbyGame | undefined>;
  createLobbyGame(game: Partial<LobbyGame> & { id: string }): Promise<LobbyGame>;
  updateLobbyGame(id: string, updates: Partial<LobbyGame>): Promise<LobbyGame | undefined>;
  deleteLobbyGame(id: string): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: number): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByReplitId(replitId: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.replitId, replitId));
    return user;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(insertUser).returning();
    return user;
  }

  async updateUserStats(userId: number, updates: Partial<User>): Promise<User | undefined> {
    const [user] = await db.update(users).set(updates).where(eq(users.id, userId)).returning();
    return user;
  }

  async getTopUsers(limit: number): Promise<User[]> {
    return db.select().from(users).orderBy(desc(users.wins)).limit(limit);
  }

  async getSaves(userId: number): Promise<GameSave[]> {
    return db.select().from(gameSaves).where(eq(gameSaves.userId, userId));
  }

  async getSave(userId: number, slotName: string): Promise<GameSave | undefined> {
    const [save] = await db.select().from(gameSaves).where(
      and(eq(gameSaves.userId, userId), eq(gameSaves.slotName, slotName))
    );
    return save;
  }

  async upsertSave(userId: number, slotName: string, data: Partial<GameSave>): Promise<GameSave> {
    const existing = await this.getSave(userId, slotName);
    if (existing) {
      const [updated] = await db.update(gameSaves)
        .set({ ...data, timestamp: new Date() })
        .where(and(eq(gameSaves.userId, userId), eq(gameSaves.slotName, slotName)))
        .returning();
      return updated;
    }
    const [created] = await db.insert(gameSaves).values({
      userId,
      slotName,
      board: data.board || "[]",
      currentPlayer: data.currentPlayer || "R",
      ...data,
    }).returning();
    return created;
  }

  async deleteSave(userId: number, slotName: string): Promise<void> {
    await db.delete(gameSaves).where(
      and(eq(gameSaves.userId, userId), eq(gameSaves.slotName, slotName))
    );
  }

  async getLobbyGames(): Promise<LobbyGame[]> {
    return db.select().from(lobbyGames).where(eq(lobbyGames.status, "pending"));
  }

  async getLobbyGame(id: string): Promise<LobbyGame | undefined> {
    const [game] = await db.select().from(lobbyGames).where(eq(lobbyGames.id, id));
    return game;
  }

  async createLobbyGame(game: Partial<LobbyGame> & { id: string }): Promise<LobbyGame> {
    const [created] = await db.insert(lobbyGames).values({
      id: game.id,
      board: game.board || "[]",
      currentPlayer: game.currentPlayer || "R",
      status: game.status || "pending",
      playerRId: game.playerRId,
      playerRName: game.playerRName,
      playerRProfile: game.playerRProfile,
    }).returning();
    return created;
  }

  async updateLobbyGame(id: string, updates: Partial<LobbyGame>): Promise<LobbyGame | undefined> {
    const [updated] = await db.update(lobbyGames).set(updates).where(eq(lobbyGames.id, id)).returning();
    return updated;
  }

  async deleteLobbyGame(id: string): Promise<void> {
    await db.delete(lobbyGames).where(eq(lobbyGames.id, id));
  }
}

export const storage = new DatabaseStorage();
