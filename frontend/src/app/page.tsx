"use client";
import Login from "./login/page";
import Demo from "./demo/page";
import { isSupabaseConfigured } from "@/lib/supabaseClient";
export default function Home() {
  return isSupabaseConfigured() ? <Login /> : <Demo />;
}
