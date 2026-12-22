/** Currencies to choose from. The amount is the visitor's own: nothing is converted. */
export const currencies = ["EUR", "USD", "GBP", "CHF", "AUD", "BDT", "BRL", "CAD", "CNY", "DKK", "IDR", "INR", "JPY", "KRW", "MAD", "MXN", "NOK", "PKR", "PLN", "RUB", "SAR", "SEK", "TRY", "UAH", "VND", "ZAR"] as const;
export type Currency = (typeof currencies)[number];

/** People times hours times the price of an hour. */
export const costOf = (personMinutes: number, rate: number): number => (personMinutes / 60) * rate;
