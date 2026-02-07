import { pgTable, text, serial, integer, boolean, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  replitId: text("replit_id").notNull().unique(),
  profileImage: text("profile_image"),
  balance: integer("balance").notNull().default(0),
  lifetimePoints: integer("lifetime_points").notNull().default(0),
  wins: integer("wins").notNull().default(0),
  inventory: jsonb("inventory").notNull().$type<string[]>().default(["s_happy"]),
  equipped: jsonb("equipped").notNull().$type<{ badge: string; smiley: string }>().default({ badge: "b_new", smiley: "s_happy" }),
  prestigeMultiplier: integer("prestige_multiplier").notNull().default(1),
  createdAt: timestamp("created_at").defaultNow(),
});

export const gameSaves = pgTable("game_saves", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  slotName: text("slot_name").notNull(),
  board: text("board").notNull(),
  currentPlayer: text("current_player").notNull(),
  winner: text("winner"),
  isTie: boolean("is_tie").notNull().default(false),
  gameMode: text("game_mode"),
  aiDifficulty: jsonb("ai_difficulty"),
  scoreR: integer("score_r").notNull().default(0),
  scoreY: integer("score_y").notNull().default(0),
  targetScore: integer("target_score").notNull().default(1),
  playerName: text("player_name"),
  summary: text("summary"),
  timestamp: timestamp("timestamp").defaultNow(),
});

export const lobbyGames = pgTable("lobby_games", {
  id: text("id").primaryKey(),
  board: text("board").notNull(),
  currentPlayer: text("current_player").notNull().default("R"),
  winner: text("winner"),
  isTie: boolean("is_tie").notNull().default(false),
  playerRId: integer("player_r_id"),
  playerRName: text("player_r_name"),
  playerRProfile: jsonb("player_r_profile"),
  playerYId: integer("player_y_id"),
  playerYName: text("player_y_name"),
  playerYProfile: jsonb("player_y_profile"),
  status: text("status").notNull().default("pending"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  replitId: true,
  profileImage: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
export type GameSave = typeof gameSaves.$inferSelect;
export type LobbyGame = typeof lobbyGames.$inferSelect;
