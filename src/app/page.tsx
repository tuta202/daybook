import { redirect } from "next/navigation";

// The proxy sends signed-in people to /today and everyone else to /login; this is only the fallback.
export default function Home() {
  redirect("/today");
}
