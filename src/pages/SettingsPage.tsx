import React from "react";
import { ApiKeyManager } from "../features/settings/components/ApiKeyManager";
import { useUser } from "@clerk/clerk-react";
import { Card } from "../components/ui/Card";

export const SettingsPage = () => {
  const { user } = useUser();

  return (
    <div className="flex flex-col gap-10 py-6 max-w-6xl w-full mx-auto">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-100">
          Developer Settings
        </h1>
        <p className="text-slate-400 text-xs mt-1">
          Configure API credentials and developer access points.
        </p>
      </div>

      {/* User profile card */}
      <section>
        <Card className="border-slate-800 bg-slate-900/20 max-w-xl">
          <div className="flex items-center gap-4">
            <img
              src={user?.imageUrl}
              className="w-14 h-14 rounded-full border border-slate-700 bg-slate-950 p-0.5"
              alt="Avatar"
            />
            <div className="flex flex-col">
              <h3 className="text-base font-bold text-slate-200">
                {user?.fullName || user?.username || "Account Owner"}
              </h3>
              <span className="text-xs text-slate-400 font-medium">
                {user?.primaryEmailAddress?.emailAddress}
              </span>
              <div className="mt-1.5 flex gap-2">
                <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-indigo-500/10 text-indigo-400 border border-indigo-500/25 uppercase">
                  Free Tier
                </span>
                <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-800 text-slate-400 border border-slate-700/60 uppercase">
                  API Enabled
                </span>
              </div>
            </div>
          </div>
        </Card>
      </section>

      {/* API Key management section */}
      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-bold text-slate-200 uppercase tracking-wider">
          Programmatic Keys
        </h2>
        <ApiKeyManager />
      </section>
    </div>
  );
};
