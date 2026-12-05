import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = { title: "Connexion" };

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; erreur?: string }>;
}) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-5 py-10">
      <div className="mb-8">
        <p className="text-[28px] font-semibold tracking-tight">VBA</p>
        <p className="text-muted mt-2 text-[15px] leading-relaxed">
          Les notes de toute ta classe, fusionnées par l&apos;IA en un cours fidèle. Et ta classe
          qui bosse avec toi.
        </p>
      </div>
      <Suspense>
        <LoginForm searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
