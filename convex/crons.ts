import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

// Photos uploaded but never published (see convex/uploads.ts).
crons.daily("clean up unused photo uploads", { hourUTC: 11 }, internal.uploads.cleanupUploads, {});

export default crons;
