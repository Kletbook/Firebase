import type { Express, Request, Response, NextFunction } from "express";
import { type Server } from "http";
import { storage } from "./storage";
import crypto from "crypto";

const VALID_SHOP_ITEMS: Record<string, number> = {
  s_happy: 0,
  s_cool: 150,
  s_love: 300,
  s_angry: 450,
  s_clown: 600,
  s_robot: 800,
  s_ghost: 1000,
};

function isAuthenticated(req: Request, res: Response, next: NextFunction) {
  const userId = req.headers["x-replit-user-id"];
  if (!userId) {
    return res.status(401).json({ message: "Not authenticated" });
  }
  next();
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  app.get("/api/auth/user", async (req, res) => {
    const replitUserId = req.headers["x-replit-user-id"] as string;
    const replitUserName = req.headers["x-replit-user-name"] as string;
    const replitProfileImage = req.headers["x-replit-user-profile-image"] as string;

    if (!replitUserId) {
      return res.json({ user: null });
    }

    let user = await storage.getUserByReplitId(replitUserId);
    if (!user) {
      user = await storage.createUser({
        username: replitUserName || "Anoniem",
        replitId: replitUserId,
        profileImage: replitProfileImage || null,
      });
    } else if (replitProfileImage && user.profileImage !== replitProfileImage) {
      await storage.updateUserStats(user.id, { profileImage: replitProfileImage });
    }

    return res.json({ user });
  });

  app.get("/api/stats", isAuthenticated, async (req, res) => {
    const replitUserId = req.headers["x-replit-user-id"] as string;
    const user = await storage.getUserByReplitId(replitUserId);
    if (!user) return res.status(404).json({ message: "User not found" });
    return res.json(user);
  });

  app.post("/api/stats/award", isAuthenticated, async (req, res) => {
    const replitUserId = req.headers["x-replit-user-id"] as string;
    const user = await storage.getUserByReplitId(replitUserId);
    if (!user) return res.status(404).json({ message: "User not found" });

    const { points, isWin } = req.body;
    const multiplier = user.prestigeMultiplier || 1;
    const totalPoints = points * multiplier;

    const updated = await storage.updateUserStats(user.id, {
      balance: (user.balance || 0) + totalPoints,
      lifetimePoints: (user.lifetimePoints || 0) + totalPoints,
      wins: (user.wins || 0) + (isWin ? 1 : 0),
    });
    return res.json(updated);
  });

  app.post("/api/stats/prestige", isAuthenticated, async (req, res) => {
    const replitUserId = req.headers["x-replit-user-id"] as string;
    const user = await storage.getUserByReplitId(replitUserId);
    if (!user) return res.status(404).json({ message: "User not found" });

    const newMultiplier = (user.prestigeMultiplier || 1) * 2;
    const updated = await storage.updateUserStats(user.id, {
      wins: 0,
      prestigeMultiplier: newMultiplier,
      equipped: { ...((user.equipped as any) || {}), badge: "b_new" },
    });
    return res.json(updated);
  });

  app.post("/api/shop/buy", isAuthenticated, async (req, res) => {
    const replitUserId = req.headers["x-replit-user-id"] as string;
    const user = await storage.getUserByReplitId(replitUserId);
    if (!user) return res.status(404).json({ message: "User not found" });

    const { itemId } = req.body;
    const cost = VALID_SHOP_ITEMS[itemId];
    if (cost === undefined) return res.status(400).json({ message: "Ongeldig item" });
    if (user.balance < cost) return res.status(400).json({ message: "Niet genoeg punten" });
    const inventory = user.inventory as string[];
    if (inventory.includes(itemId)) return res.status(400).json({ message: "Al gekocht" });

    const newInventory = [...inventory, itemId];
    const updated = await storage.updateUserStats(user.id, {
      balance: user.balance - cost,
      inventory: newInventory,
    });
    return res.json(updated);
  });

  app.post("/api/shop/equip", isAuthenticated, async (req, res) => {
    const replitUserId = req.headers["x-replit-user-id"] as string;
    const user = await storage.getUserByReplitId(replitUserId);
    if (!user) return res.status(404).json({ message: "User not found" });

    const { type, itemId } = req.body;
    if (type === "badge") return res.status(400).json({ message: "Badge wordt automatisch bepaald" });
    const inventory = user.inventory as string[];
    if (!inventory.includes(itemId)) return res.status(400).json({ message: "Niet in bezit" });

    const equipped = { ...((user.equipped as any) || {}), [type]: itemId };
    const updated = await storage.updateUserStats(user.id, { equipped });
    return res.json(updated);
  });

  app.get("/api/saves", isAuthenticated, async (req, res) => {
    const replitUserId = req.headers["x-replit-user-id"] as string;
    const user = await storage.getUserByReplitId(replitUserId);
    if (!user) return res.status(404).json({ message: "User not found" });

    const saves = await storage.getSaves(user.id);
    return res.json(saves);
  });

  app.post("/api/saves/:slotName", isAuthenticated, async (req, res) => {
    const replitUserId = req.headers["x-replit-user-id"] as string;
    const user = await storage.getUserByReplitId(replitUserId);
    if (!user) return res.status(404).json({ message: "User not found" });

    const save = await storage.upsertSave(user.id, req.params.slotName, req.body);
    return res.json(save);
  });

  app.get("/api/saves/:slotName", isAuthenticated, async (req, res) => {
    const replitUserId = req.headers["x-replit-user-id"] as string;
    const user = await storage.getUserByReplitId(replitUserId);
    if (!user) return res.status(404).json({ message: "User not found" });

    const save = await storage.getSave(user.id, req.params.slotName);
    return res.json(save || null);
  });

  app.delete("/api/saves/:slotName", isAuthenticated, async (req, res) => {
    const replitUserId = req.headers["x-replit-user-id"] as string;
    const user = await storage.getUserByReplitId(replitUserId);
    if (!user) return res.status(404).json({ message: "User not found" });

    await storage.deleteSave(user.id, req.params.slotName);
    return res.json({ ok: true });
  });

  app.get("/api/lobby", async (_req, res) => {
    const games = await storage.getLobbyGames();
    return res.json(games);
  });

  app.post("/api/lobby", isAuthenticated, async (req, res) => {
    const replitUserId = req.headers["x-replit-user-id"] as string;
    const user = await storage.getUserByReplitId(replitUserId);
    if (!user) return res.status(404).json({ message: "User not found" });

    const gameId = crypto.randomUUID().slice(0, 6).toUpperCase();
    const game = await storage.createLobbyGame({
      id: gameId,
      board: req.body.board,
      currentPlayer: "R",
      status: "pending",
      playerRId: user.id,
      playerRName: user.username,
      playerRProfile: req.body.profile,
    });
    return res.json(game);
  });

  app.get("/api/lobby/:id", async (req, res) => {
    const game = await storage.getLobbyGame(req.params.id);
    if (!game) return res.status(404).json({ message: "Game not found" });
    return res.json(game);
  });

  app.post("/api/lobby/:id/join", isAuthenticated, async (req, res) => {
    const replitUserId = req.headers["x-replit-user-id"] as string;
    const user = await storage.getUserByReplitId(replitUserId);
    if (!user) return res.status(404).json({ message: "User not found" });

    const game = await storage.getLobbyGame(req.params.id);
    if (!game || game.status !== "pending") {
      return res.status(400).json({ message: "Kan niet joinen" });
    }

    const updated = await storage.updateLobbyGame(req.params.id, {
      playerYId: user.id,
      playerYName: user.username,
      playerYProfile: req.body.profile,
      status: "active",
    });
    return res.json(updated);
  });

  app.post("/api/lobby/:id/move", isAuthenticated, async (req, res) => {
    const replitUserId = req.headers["x-replit-user-id"] as string;
    const user = await storage.getUserByReplitId(replitUserId);
    if (!user) return res.status(404).json({ message: "User not found" });

    const game = await storage.getLobbyGame(req.params.id);
    if (!game) return res.status(404).json({ message: "Game not found" });

    if (game.playerRId !== user.id && game.playerYId !== user.id) {
      return res.status(403).json({ message: "Niet jouw spel" });
    }

    const updated = await storage.updateLobbyGame(req.params.id, {
      board: req.body.board,
      currentPlayer: req.body.currentPlayer,
      winner: req.body.winner,
      isTie: req.body.isTie,
    });
    return res.json(updated);
  });

  app.delete("/api/lobby/:id", isAuthenticated, async (req, res) => {
    const replitUserId = req.headers["x-replit-user-id"] as string;
    const user = await storage.getUserByReplitId(replitUserId);
    if (!user) return res.status(404).json({ message: "User not found" });

    const game = await storage.getLobbyGame(req.params.id);
    if (game && game.playerRId !== user.id && game.playerYId !== user.id) {
      return res.status(403).json({ message: "Niet jouw spel" });
    }

    await storage.deleteLobbyGame(req.params.id);
    return res.json({ ok: true });
  });

  app.get("/api/rankings", async (_req, res) => {
    const topUsers = await storage.getTopUsers(20);
    return res.json(topUsers);
  });

  return httpServer;
}
