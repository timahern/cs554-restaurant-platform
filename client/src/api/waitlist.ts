import api from "./client";

import type {
  JoinWaitlistInput,
  MyWaitlistEntry,
  WaitlistEntry,
} from "../types/waitlist";

export const waitlistApi = {
  join: async (data: JoinWaitlistInput): Promise<WaitlistEntry> => {
    const response = await api.post("/waitlist", data);

    return response.data.entry;
  },

  getMine: async (): Promise<MyWaitlistEntry[]> => {
    const response = await api.get("/waitlist/mine");

    return response.data.entries;
  },

  cancel: async (waitlistId: string): Promise<WaitlistEntry> => {
    const response = await api.delete(`/waitlist/${waitlistId}`);

    return response.data.entry;
  },
};
