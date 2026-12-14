import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import connectDB from "./config/db";
import { connectRedis } from "./config/redis";
import authRoutes from "./routes/auth";
import userRoutes from "./routes/users";
import Review from "./models/Review";
import reviewRoutes from "./routes/reviews";
import restaurantRoutes from "./routes/restaurants";
import tableRoutes from "./routes/tables";
import reservationRoutes from "./routes/reservations";
import restaurantReservationRoutes from "./routes/restaurantReservations";
import waitlistRoutes from "./routes/waitlist";
import { registerWaitlistListeners } from "./services/waitlistPromotionService";
import notificationRoutes from "./routes/notifications";
import { startWaitlistSweep } from "./services/waitlistSweepService";

const app = express();
const PORT = process.env.PORT || 3001;


app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    credentials: true,
  })
);
app.use(express.json());
app.use(cookieParser());


app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use(
  "/api/restaurants/:restaurantId/tables",
  tableRoutes
);
app.use(
  "/api/restaurants/:restaurantId",
  restaurantReservationRoutes
);
app.use("/api/restaurants/:restaurantId/reviews", reviewRoutes);
app.use("/api/restaurants", restaurantRoutes);
app.use("/api/reservations", reservationRoutes);
app.use("/api/waitlist", waitlistRoutes);
app.use("/api/notifications", notificationRoutes);

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});


const start = async () => {
  try {
    await connectDB();
    await Review.init();
    await connectRedis();
    registerWaitlistListeners();
    startWaitlistSweep();
    
    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
};

start();