import { PIX_KEY, PIX_MERCHANT_CITY, PIX_MERCHANT_NAME } from "./cart";

function tlv(id: string, value: string): string {
  const len = String(value.length).padStart(2, "0");
  return `${id}${len}${value}`;
}

function crc16Ccitt(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

function normalizeAscii(text: string, maxLen: number): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9 ]/g, "")
    .trim()
    .toUpperCase()
    .slice(0, maxLen);
}

/**
 * Formata a chave PIX de telefone no padrão exigido pelo Banco Central (+55DDDNUMERO).
 */
export function formatPixPhoneKey(rawPhone: string = PIX_KEY): string {
  const digits = rawPhone.replace(/\D/g, "");
  if (digits.startsWith("55") && digits.length >= 12) {
    return `+${digits}`;
  }
  return `+55${digits}`;
}

/**
 * Gera o código PIX Copia e Cola (BR Code / padrão EMV do Banco Central)
 * pronto para pagamento com valor exato do pedido.
 */
export function generatePixPayload({
  amount,
  txid = "ADEGAELETRICA",
  key = PIX_KEY,
  merchantName = PIX_MERCHANT_NAME,
  merchantCity = PIX_MERCHANT_CITY,
}: {
  amount?: number;
  txid?: string;
  key?: string;
  merchantName?: string;
  merchantCity?: string;
}): string {
  const formattedKey = formatPixPhoneKey(key);
  const gui = tlv("00", "br.gov.bcb.pix");
  const keyField = tlv("01", formattedKey);
  const merchantAccountInfo = tlv("26", `${gui}${keyField}`);

  const cleanTxid =
    txid
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^A-Za-z0-9]/g, "")
      .slice(0, 25) || "***";

  const parts = [
    tlv("00", "01"), // Payload Format Indicator
    merchantAccountInfo,
    tlv("52", "0000"), // Merchant Category Code
    tlv("53", "986"), // Currency (BRL)
    ...(amount && amount > 0 ? [tlv("54", amount.toFixed(2))] : []),
    tlv("58", "BR"), // Country Code
    tlv("59", normalizeAscii(merchantName, 25) || "ADEGA ELETRICA"),
    tlv("60", normalizeAscii(merchantCity, 15) || "SAO PAULO"),
    tlv("62", tlv("05", cleanTxid)),
  ];

  const payloadWithoutCrc = `${parts.join("")}6304`;
  const crc = crc16Ccitt(payloadWithoutCrc);
  return `${payloadWithoutCrc}${crc}`;
}

/**
 * Retorna a URL da imagem do QR Code PIX para exibição imediata ao cliente.
 */
export function getPixQrCodeUrl(payload: string, size = 260): string {
  return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&margin=8&data=${encodeURIComponent(payload)}`;
}
