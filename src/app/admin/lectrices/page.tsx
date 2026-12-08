"use client";

import { AdminAnalytics } from "@/components/admin-analytics";
import { PageHeader } from "@/components/bureau/ui";

export default function ReadersPage() {
  return (
    <>
      <PageHeader title="Lectrices" subtitle="Qui utilise Lisoria et ce qui est recherché. Visible par toi seule." />
      <AdminAnalytics />
    </>
  );
}
