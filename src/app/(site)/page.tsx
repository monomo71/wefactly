import { redirect } from "next/navigation";
import { connection } from "next/server";

import { pageMetadata, renderPage } from "./render-page";

export async function generateMetadata() {
  await connection();
  return pageMetadata("");
}

/** De homepage. Staat de website uit, dan kom je meteen in de app. */
export default async function HomePage() {
  await connection();
  return (await renderPage("")) ?? redirect("/dashboard");
}
