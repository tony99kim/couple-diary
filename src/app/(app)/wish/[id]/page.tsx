import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ChevronLeft } from "lucide-react";
import { getPeople } from "@/lib/data";
import { todayKST } from "@/lib/time";
import { VisitForm } from "@/components/visit-form";
import { Loading } from "@/components/ui";

export default function WishRecord(props: PageProps<"/wish/[id]">) {
  return (
    <>
      <Link href="/wish" className="flex w-fit items-center gap-1 text-sm text-stone-400">
        <ChevronLeft className="size-4" /> 위시리스트
      </Link>
      <Suspense fallback={<Loading />}>
        <Record {...props} />
      </Suspense>
    </>
  );
}

async function Record({ params }: PageProps<"/wish/[id]">) {
  const { id } = await params;
  const { supabase } = await getPeople();
  const { data: w } = await supabase.from("wishes").select("id, kind, title, visited_on, review, photos").eq("id", id).maybeSingle();
  if (!w) notFound();
  return (
    <>
      <div>
        <p className="text-sm font-medium text-brand-500">{w.kind === "food" ? "먹었어요!" : "다녀왔어요!"}</p>
        <h1 className="text-[26px] font-extrabold tracking-tight text-stone-900">{w.title}</h1>
      </div>
      <VisitForm id={w.id} today={todayKST()} initial={{ visited_on: w.visited_on, review: w.review, photos: w.photos ?? [] }} />
    </>
  );
}
