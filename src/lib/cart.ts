import type { DeliveryInfo } from "./store-rules";

export const WHATSAPP_PHONE = "5511999999999";

export type PaymentMethod =
  | "Pix"
  | "Cartão de crédito"
  | "Cartão de débito"
  | "Dinheiro"
  | "Não informado";

export type CustomerProfile = {
  name: string;
  phone: string;
  email: string;
  mode: "entrega" | "retirada";
  cep: string;
  street: string;
  number: string;
  complement: string;
  neighborhood: string;
  city: string;
  reference: string;
  paymentMethod: PaymentMethod;
  needsChange: boolean;
  changeFor: string;
};

const DEFAULT_PROFILE: CustomerProfile = {
  name: "",
  phone: "",
  email: "",
  mode: "entrega",
  cep: "",
  street: "",
  number: "",
  complement: "",
  neighborhood: "",
  city: "São Paulo",
  reference: "",
  paymentMethod: "Pix",
  needsChange: false,
  changeFor: "",
};

export const CART_STORAGE_KEY = "adega_cart";
export const CUSTOMER_STORAGE_KEY = "adega_customer";

export function getSavedCart(): Record<string, number> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveCart(cart: Record<string, number>): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    // Trigger custom event so other components or tabs can sync immediately
    window.dispatchEvent(new Event("cart-updated"));
  } catch {
    // Ignore localStorage write failures
  }
}

export function clearCart(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(CART_STORAGE_KEY);
    window.dispatchEvent(new Event("cart-updated"));
  } catch {
    // Ignore
  }
}

export function getSavedCustomer(): CustomerProfile {
  if (typeof window === "undefined") return DEFAULT_PROFILE;
  try {
    const raw = localStorage.getItem(CUSTOMER_STORAGE_KEY);
    if (!raw) return DEFAULT_PROFILE;
    return { ...DEFAULT_PROFILE, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PROFILE;
  }
}

export function saveCustomer(profile: Partial<CustomerProfile>): void {
  if (typeof window === "undefined") return;
  try {
    const current = getSavedCustomer();
    const updated = { ...current, ...profile };
    localStorage.setItem(CUSTOMER_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Ignore
  }
}

export function formatFullAddress(c: CustomerProfile): string {
  if (c.mode === "retirada") {
    return "Retirada na loja física (Willian Adega Elétrica)";
  }
  const parts: string[] = [];
  if (c.street) {
    let line = c.street;
    if (c.number) line += `, ${c.number}`;
    if (c.complement) line += ` (${c.complement})`;
    parts.push(line);
  }
  if (c.neighborhood) parts.push(c.neighborhood);
  if (c.city) parts.push(c.city);
  if (c.cep) parts.push(`CEP: ${c.cep}`);
  if (c.reference) parts.push(`Ref: ${c.reference}`);
  return parts.join(" - ") || "Endereço não informado";
}

export function toDeliveryInfo(c: CustomerProfile): DeliveryInfo {
  if (c.mode === "retirada") {
    return {
      mode: "retirada",
      name: c.name.trim(),
      phone: c.phone.trim().replace(/\D/g, ""),
    };
  }
  return {
    mode: "entrega",
    name: c.name.trim(),
    phone: c.phone.trim().replace(/\D/g, ""),
    address: formatFullAddress(c),
  };
}

export function formatPhone(val: string): string {
  const digits = val.replace(/\D/g, "").slice(0, 11);
  if (digits.length <= 2) return digits;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10)
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`;
}

export function formatCep(val: string): string {
  const digits = val.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 5) return digits;
  return `${digits.slice(0, 5)}-${digits.slice(5, 8)}`;
}
