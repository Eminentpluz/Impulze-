import { redirect } from "next/navigation";

/** Backwards-compatible route: Alpha Hunter is now the discovery view inside Pulse Radar. */
export default function AlphaHunterRedirect(){
  redirect("/radar?view=discovery");
}
