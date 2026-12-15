import { listItems } from "@/actions/items";
import { AppNav } from "@/components/app-nav";
import ItemsClient from "./items-client";

export const instant = false;

export default async function ItemsPage() {
  const items = await listItems();
  return (
    <>
      <AppNav />
      <ItemsClient initialItems={items} />
    </>
  );
}
