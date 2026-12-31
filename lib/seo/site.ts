import { CONTACT } from "@/lib/site/contact";

export const SITE_URL = "https://highlanderrei.com";
export const SITE_NAME = "Highlander REI";
export const LEGAL_NAME = "Highlander REI LLC";
export const OFFER_URL = "https://highlanderbuyshomes.com/get-my-cash-offer";

export const SITE_CONTACT = {
  ...CONTACT,
  telephoneE164: "+14809192344",
};

export const ARIZONA_CITIES = [
  "Phoenix",
  "Mesa",
  "Scottsdale",
  "Chandler",
  "Gilbert",
  "Glendale",
  "Tempe",
  "Peoria",
  "Tucson",
  "Surprise",
  "Avondale",
  "Goodyear",
  "Buckeye",
  "Laveen",
  "South Phoenix",
  "Apache Junction",
] as const;

export const PUBLIC_STATIC_PATHS = [
  "/",
  "/sell",
  "/sell/cash",
  "/sell/flex",
  "/sell/areas",
  "/sell/situations",
  "/sell/guides",
  "/how-it-works",
  "/es/vender-casa-rapido-arizona",
  "/buy",
  "/buy/find-home",
  "/buy/investment-property",
  "/invest",
  "/get-started",
  "/contact",
  "/privacy",
  "/sms-terms",
] as const;
