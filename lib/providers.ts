import type { Cart, ID, Plan, Snack } from "./model";
export type Desired = ID & { quantity: number };
export type Change = {
  reducedQuantityItems?: {
    spinId: string;
    itemName: string;
    requestedQuantity: number;
    cappedQuantity: number;
  }[];
  removedOutOfStockItems?: ID[];
  warning?: boolean;
};
export type Sample = {
  query: string;
  products: number;
  variants: number;
  available: number;
  examples: string[];
};
export interface IMCPProvider {
  labels?: string[];
  sample?(
    addressId: string,
    query: "Roasted chana" | "Makhana",
  ): Promise<Sample>;
  live: boolean;
  writable: boolean;
  addresses(): Promise<string[]>;
  cart(): Promise<Cart>;
  search(
    addressId: string,
    categories: Plan["categories"],
  ): Promise<{ items: Snack[]; excluded: string[] }>;
  update(selectedAddressId: string, items: Desired[]): Promise<Change>;
  onCall?: (event: string) => void;
  beforeApproval?(): void;
  close?(): Promise<void>;
}
export class Refused extends Error {}
export class RateLimit extends Error {}
