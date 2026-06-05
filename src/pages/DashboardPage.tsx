import React, { useEffect } from "react";
import { useUser } from "@clerk/clerk-react";
import { useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { ShortenForm } from "../features/links/components/ShortenForm";
import { LinksTable } from "../features/dashboard/components/LinksTable";
import { Card } from "../components/ui/Card";

export const DashboardPage = () => {
  const { user } = useUser();
  const syncUser = useMutation(api.users.syncUser);

  // Sync Clerk authentication profile with Convex database user record
  useEffect(() => {
    if (user) {
      const email = user.primaryEmailAddress?.emailAddress || "no-email@clerk.com";
      syncUser({
        clerkUserId: user.id,
        email,
      }).catch((err) => {
        console.error("Failed to sync Clerk profile to Convex: ", err);
      });
    }
  }, [user, syncUser]);

  return (
    <div className="flex flex-col gap-10 py-6 max-w-6xl w-full mx-auto">
      {/* Welcome banner */}
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-100">
          Link Workspace
        </h1>
        <p className="text-slate-400 text-xs font-semibold">
          {user ? `Logged in as ${user.firstName || user.username || "Developer"} (${user.primaryEmailAddress?.emailAddress})` : "Managing your short links"}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-10">
        {/* Shorten Action Area */}
        <section>
          {/* Quick link generation form. Success outputs are handled inside the links list natively */}
          <ShortenForm onSuccess={() => {}} />
        </section>

        {/* Links management table area */}
        <section className="flex flex-col gap-4">
          <h2 className="text-lg font-bold text-slate-200 uppercase tracking-wider">
            Shortened Links Manager
          </h2>
          <LinksTable />
        </section>
      </div>
    </div>
  );
};
