import { Types } from "mongoose";

import Waitlist from "../models/Waitlist";
import { promoteWaitlist } from "./waitlistPromotionService";

const SWEEP_INTERVAL_MS = 60000;

let running = false;
let timer: ReturnType<typeof setInterval> | null = null;

interface WaitlistGroup {
  _id: {
    restaurantId: Types.ObjectId;
    date: string;
  };
}

export const sweepWaitlists = async () => {
  if (running) return;

  running = true;

  try {
    const groups = await Waitlist.aggregate<WaitlistGroup>([
      {
        $match: {
          status: "waiting",
        },
      },
      {
        $group: {
          _id: {
            restaurantId: "$restaurantId",
            date: "$date",
          },
        },
      },
    ]);

    for (const group of groups) {
      try {
        await promoteWaitlist(String(group._id.restaurantId), group._id.date);
      } catch (error) {
        console.error("Waitlist sweep group failed:", error);
      }
    }
  } finally {
    running = false;
  }
};

export const startWaitlistSweep = () => {
  if (timer !== null) return;

  const run = () => {
    void sweepWaitlists().catch((error) => {
      console.error("Waitlist sweep failed:", error);
    });
  };

  run();

  timer = setInterval(run, SWEEP_INTERVAL_MS);

  console.log("Waitlist background sweep started");
};

export const stopWaitlistSweep = () => {
  if (timer !== null) {
    clearInterval(timer);
    timer = null;
  }
};
