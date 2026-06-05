import React from "react";
import { Link } from "react-router-dom";
import { Button } from "../components/ui/Button";

export const NotFoundPage = () => {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center gap-6 max-w-md mx-auto">
      <div className="text-6xl font-black bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent animate-pulse">
        404
      </div>
      <div>
        <h1 className="text-2xl font-bold text-slate-100">Page Not Found</h1>
        <p className="text-slate-400 text-xs mt-2 leading-relaxed">
          The page you are looking for does not exist, has been removed, or the address was entered incorrectly.
        </p>
      </div>
      <Link to="/">
        <Button className="font-bold py-3.5 px-6">
          Back to Homepage
        </Button>
      </Link>
    </div>
  );
};
