"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { gardeEtatNavigateur } from "@/lib/google/termes";

/** Un lien écrit par le serveur qui garde ce que seul le navigateur connaît :
 *  la grappe choisie, le mot-clé ouvert et le cluster déplié des Groupes de
 *  termes (`PARAMS_NAVIGATEUR`, retirés des paramètres serveur par
 *  `sansEtatNavigateur`). Sans lui, changer de vue ou de tri les perdrait —
 *  un lien énumère ce qu'il change (`CLAUDE.md` §8). */
export function LienGardeEtat({
  href,
  className,
  children,
  ...reste
}: {
  href: string;
  className?: string;
  children: ReactNode;
  "aria-current"?: "page" | "true";
  title?: string;
}) {
  const url = useSearchParams();
  return (
    <Link href={gardeEtatNavigateur(href, url)} scroll={false} className={className} {...reste}>
      {children}
    </Link>
  );
}
