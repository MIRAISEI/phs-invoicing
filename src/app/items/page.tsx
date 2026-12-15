import { listItems } from "@/actions/items";
import ItemsClient from "./items-client";

export const instant = false;

export default async function ItemsPage() {
  const items = await listItems();
  return <ItemsClient initialItems={items} />;
}
