import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/hub/db", () => ({ kvGet: vi.fn(), kvSet: vi.fn() }));
vi.mock("@/lib/db", () => ({ prisma: {} }));
vi.mock("@/lib/hub/text-lines", () => ({ telnyxSms: vi.fn() }));
vi.mock("./portal", () => ({}));
vi.mock("./listings", () => ({}));

const { dueNow } = await import("./send");
const { homesText, smsNumber } = await import("./texts");

// 2027-01-04 is a Monday. 16:xx UTC = 9am Arizona.
const at = (iso: string) => new Date(iso);

describe("twice-a-week alerts", () => {
  it("go out Monday and Thursday at 9am Arizona", () => {
    expect(dueNow("twice_weekly", at("2027-01-04T16:45:00Z"), null)).toBe(true);
    expect(dueNow("twice_weekly", at("2027-01-07T16:45:00Z"), null)).toBe(true);
  });
  it("not other days or hours, and not twice in one morning", () => {
    expect(dueNow("twice_weekly", at("2027-01-05T16:45:00Z"), null)).toBe(false);
    expect(dueNow("twice_weekly", at("2027-01-04T15:45:00Z"), null)).toBe(false);
    expect(dueNow("twice_weekly", at("2027-01-04T16:45:00Z"), "2027-01-04T16:10:00Z")).toBe(false);
  });
  it("daily is 7am, instant every run, off never", () => {
    expect(dueNow("daily", at("2027-01-05T14:45:00Z"), null)).toBe(true);
    expect(dueNow("instant", at("2027-01-05T03:45:00Z"), null)).toBe(true);
    expect(dueNow("off", at("2027-01-04T16:45:00Z"), null)).toBe(false);
  });
});

describe("home texts", () => {
  const brand = { name: "Steven Culebro", brokerage: "eXp Realty" };
  it("come from Steven with the link and STOP line", () => {
    const t = homesText({ brand, firstName: "Azucena", fresh: 3, total: 166, area: "Avondale", link: "https://stevenculebro.com/homes/abc" });
    expect(t).toBe("Hi Azucena, it's Steven Culebro with eXp Realty. 3 new homes in Avondale just hit the market for you. You're just one click away from your dream home: https://stevenculebro.com/homes/abc Reply STOP to opt out.");
  });
  it("with nothing new, say how many fit", () => {
    expect(homesText({ brand, firstName: "A", fresh: 0, total: 1, area: "", link: "L" })).toContain("1 home fits what you're looking for. You're just one click away from your dream home: L");
  });
  it("go in Spanish for Spanish leads", () => {
    expect(homesText({ brand, firstName: "Azucena", fresh: 3, total: 9, area: "Avondale", link: "L", lang: "es" })).toBe(
      "Hola Azucena, soy Steven Culebro de eXp Realty. Acaban de salir al mercado 3 casas nuevas en Avondale para ti. Estás a un solo clic de la casa de tus sueños: L Responde STOP para cancelar.",
    );
  });
  it("normalize US numbers", () => {
    expect(smsNumber("(602) 780-1049")).toBe("+16027801049");
    expect(smsNumber("1-602-780-1049")).toBe("+16027801049");
    expect(smsNumber("780-1049")).toBeNull();
  });
});
