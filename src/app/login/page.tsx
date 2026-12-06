import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/auth/login-form";
import { APP_NAME, MASCOT_SRC } from "@/config/app";

export const metadata: Metadata = { title: "Connexion" };

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; erreur?: string }>;
}) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-5 py-10">
      <div className="mb-8 flex flex-col items-center text-center">
        {/* eslint-disable-next-line @next/next/no-img-element -- image fixe déjà à la bonne taille */}
        <img
          src={MASCOT_SRC[256]}
          alt=""
          width={128}
          height={128}
          className="mascot-hello size-32"
          fetchPriority="high"
        />
        <p className="mt-2 text-[34px] font-extrabold tracking-tight">{APP_NAME}</p>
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
