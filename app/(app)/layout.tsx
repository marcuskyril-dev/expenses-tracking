import type { ReactNode } from "react";
import { AppHeader } from "@/components/app/app-header";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <AppHeader />

      <div className="flex flex-1">
        <div className="mx-auto w-full max-w-content flex-1 px-gutter py-6">
          {children}
        </div>
      </div>
    </div>
  );
}
