import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

crons.interval(
  "expire-expired-links",
  { minutes: 5 },
  internal.links.expireLinksInternal
);

export default crons;
