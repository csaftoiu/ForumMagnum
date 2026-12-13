import React from "react";
import LessWrongOnlyLayout from "@/components/layout/LessWrongOnlyLayout";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <LessWrongOnlyLayout>{children}</LessWrongOnlyLayout>;
}
