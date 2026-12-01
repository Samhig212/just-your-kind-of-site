import type { DeliveryInfo } from "./store-rules";

export const WHATSAPP_PHONE = "5511933751995";
export const WHATSAPP_DISPLAY = "(11) 93375-1995";
export const PIX_KEY = "11933751995";
export const PIX_KEY_DISPLAY = "(11) 93375-1995";
export const PIX_MERCHANT_NAME = "WILLIAN ADEGA ELETRICA";
export const PIX_MERCHANT_CITY = "SAO PAULO";
export const INSTAGRAM_URL = "https://www.instagram.com/adega_eletrica?utm_source=ig_web_button_share_sheet&psln=ZDNlZDc0MzIxNw==";
export const INSTAGRAM_HANDLE = "@adega_eletrica";
export const STORE_ADDRESS = "R. Coleirinha, 65a - Colônia (Zona Sul), São Paulo - SP, 04895-260, Brasil";
export const STORE_HOURS = "09:00 - 22:00";
export const STORE_MAPS_URL =
  "https://www.google.com/maps/place/R.+Coleirinha,+65a+-+Col%C3%B4nia+(Zona+Sul),+S%C3%A3o+Paulo+-+SP,+04895-260";

export type CustomerSession = {
  isLoggedIn: boolean;
  email: string;
  name: string;
  phone: string;
  loggedAt?: string;
};

export const CUSTOMER_SESSION_KEY = "adega_customer_session";
export const AGE_VERIFIED_KEY = "adega_age_verified";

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
  document?: string;
  mode: "entrega" | "retirada";
  regionId: string;
  regionName: string;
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
  document: "",
  mode: "entrega",
  regionId: "",
  regionName: "Vargem Grande",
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
    window.dispatchEvent(new Event("customer-profile-updated"));
  } catch {
    // Ignore
  }
}

export function getCustomerSession(): CustomerSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(CUSTOMER_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.isLoggedIn) return parsed as CustomerSession;
    return null;
  } catch {
    return null;
  }
}

export function saveCustomerSession(session: Partial<CustomerSession>): void {
  if (typeof window === "undefined") return;
  try {
    const current = getCustomerSession() || {
      isLoggedIn: true,
      email: "",
      name: "",
      phone: "",
    };
    const updated: CustomerSession = {
      ...current,
      ...session,
      isLoggedIn: true,
      loggedAt: new Date().toISOString(),
    };
    localStorage.setItem(CUSTOMER_SESSION_KEY, JSON.stringify(updated));
    window.dispatchEvent(new Event("customer-auth-updated"));
  } catch {
    // Ignore
  }
}

export function clearCustomerSession(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(CUSTOMER_SESSION_KEY);
    window.dispatchEvent(new Event("customer-auth-updated"));
  } catch {
    // Ignore
  }
}

export function isAgeVerified(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(AGE_VERIFIED_KEY) === "true";
  } catch {
    return false;
  }
}

export function setAgeVerified(verified: boolean): void {
  if (typeof window === "undefined") return;
  try {
    if (verified) {
      localStorage.setItem(AGE_VERIFIED_KEY, "true");
    } else {
      localStorage.removeItem(AGE_VERIFIED_KEY);
    }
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

export function formatCpfCnpj(val: string): string {
  const digits = val.replace(/\D/g, "").slice(0, 14);
  if (digits.length <= 11) {
    if (digits.length <= 3) return digits;
    if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
    if (digits.length <= 9) return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
    return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
  } else {
    if (digits.length <= 12)
      return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8)}`;
    return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12, 14)}`;
  }
}
