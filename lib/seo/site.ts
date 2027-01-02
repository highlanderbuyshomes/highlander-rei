import { CONTACT } from "@/lib/site/contact";

export const SITE_URL = "https://highlanderrei.com";
export const SITE_NAME = "Highlander REI";
export const LEGAL_NAME = "Highlander REI LLC";
export const OFFER_PATH = "/sell/cash";
export const OFFER_URL = `${SITE_URL}${OFFER_PATH}`;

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
  "Queen Creek",
  "San Tan Valley",
  "Maricopa",
  "Casa Grande",
  "El Mirage",
  "Tolleson",
  "Maryvale",
  "West Phoenix",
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
