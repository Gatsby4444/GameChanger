import "server-only";
import { redirect } from "next/navigation";
import { getMyProfile, type MyProfile } from "./profile";

/**
 * Toute page connectée passe par ici : élève connecté (sinon /login) et prénom
 * renseigné (sinon /bienvenue, puis retour à la page demandée).
 */
export async function requireReadyProfile(currentPath: string): Promise<MyProfile> {
  const profile = await getMyProfile();
  if (!profile.firstName) {
    redirect(`/bienvenue?next=${encodeURIComponent(currentPath)}`);
  }
  return profile;
}
