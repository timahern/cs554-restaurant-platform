import { Router, Response } from "express";
import jwt from "jsonwebtoken";
import { validationResult } from "express-validator";
import User from "../models/User";
import { authenticate } from "../middleware/auth";
import { AuthRequest, JwtPayload } from "../types";
import { registerValidation, loginValidation } from "../utils/validation";
import redisClient from "../config/redis";

const router = Router();

const JWT_SECRET = process.env.JWT_SECRET || "cs554-restaurant-platform-dev-secret";
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "7d";


const generateToken = (user: { _id: any; email: string; role: string }): string => {
  const payload: JwtPayload = {
    id: user._id.toString(),
    email: user.email,
    role: user.role as JwtPayload["role"],
  };
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN } as jwt.SignOptions);
};


router.post("/register", registerValidation, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      res.status(400).json({ errors: errors.array() });
      return;
    }

    const { email, password, firstName, lastName, role, phone } = req.body;

    
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      res.status(409).json({ error: "An account with this email already exists" });
      return;
    }

    
    const user = new User({ email, password, firstName, lastName, role, phone });
    await user.save();

  
    const token = generateToken(user);

    
    res.cookie("token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });

    res.status(201).json({
      message: "Registration successful",
      token,
      user: user.toJSON(),
    });
  } catch (error) {
    console.error("Registration error:", error);
    res.status(500).json({ error: "Server error during registration" });
  }
});


router.post("/login", loginValidation, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      res.status(400).json({ errors: errors.array() });
      return;
    }

    const { email, password } = req.body;

    
    const user = await User.findOne({ email }).select("+password");
    if (!user) {
      res.status(401).json({ error: "Invalid email or password" });
      return;
    }

    
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      res.status(401).json({ error: "Invalid email or password" });
      return;
    }

    
    const token = generateToken(user);

    
    try {
      await redisClient.setEx(
        `user:${user._id}`,
        3600,
        JSON.stringify(user.toJSON())
      );
    } catch (redisErr) {
      
      console.warn("Redis cache write failed:", redisErr);
    }

    
    res.cookie("token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    res.json({
      message: "Login successful",
      token,
      user: user.toJSON(),
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({ error: "Server error during login" });
  }
});


router.post("/logout", authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    
    if (req.user) {
      try {
        await redisClient.del(`user:${req.user.id}`);
      } catch (redisErr) {
        console.warn("Redis cache delete failed:", redisErr);
      }
    }

    
    res.clearCookie("token");
    res.json({ message: "Logged out successfully" });
  } catch (error) {
    console.error("Logout error:", error);
    res.status(500).json({ error: "Server error during logout" });
  }
});



router.get("/me", authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }

  
    try {
      const cached = await redisClient.get(`user:${req.user.id}`);
      if (cached) {
        res.json({ user: JSON.parse(cached) });
        return;
      }
    } catch (redisErr) {
      console.warn("Redis cache read failed:", redisErr);
    }

   
    const user = await User.findById(req.user.id);
    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    
    try {
      await redisClient.setEx(
        `user:${user._id}`,
        3600,
        JSON.stringify(user.toJSON())
      );
    } catch (redisErr) {
      console.warn("Redis cache write failed:", redisErr);
    }

    res.json({ user: user.toJSON() });
  } catch (error) {
    console.error("Get current user error:", error);
    res.status(500).json({ error: "Server error" });
  }
});

export default router;